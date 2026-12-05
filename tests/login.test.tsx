import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginForm from "@/components/loginForm";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

function mockFetch(status: number, body: object) {
  global.fetch = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }) as jest.Mock;
}

/** Login answers in order; GET /api/captcha always returns a question. */
function mockServer(...logins: [number, object][]) {
  global.fetch = jest.fn(async (url: string) => {
    if (url === "/api/captcha") return { ok: true, status: 200, json: async () => ({ ok: true, token: "tok", image: "data:image/svg+xml;base64,PHN2Zy8+" }) };
    const [status, body] = logins.shift()!;
    return { ok: status < 400, status, json: async () => body };
  }) as jest.Mock;
}

async function fillAndSubmit(username: string, password: string) {
  const user = userEvent.setup();
  if (username) await user.type(screen.getByLabelText("Username"), username);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

beforeEach(() => {
  push.mockReset();
  render(<LoginForm />);
});

describe("Issue #1: Student login page", () => {
  it("shows username and password fields and a login button", () => {
    expect(screen.getByLabelText("Username")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
  });

  it("validates empty fields without calling the server", async () => {
    mockFetch(200, {});
    await fillAndSubmit("", "");
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter your username and password.");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("shows an error message when the credentials are wrong", async () => {
    mockFetch(401, { ok: false, error: "Incorrect username or password." });
    await fillAndSubmit("jalvarez", "WrongPassword1");
    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect username or password.");
    expect(push).not.toHaveBeenCalled();
  });

  it("redirects to the dashboard after a successful login", async () => {
    mockFetch(200, { ok: true, redirectTo: "/dashboard" });
    await fillAndSubmit("jalvarez", "Roadmap-Ready-42!");
    expect(global.fetch).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({ method: "POST" }));
    expect(push).toHaveBeenCalledWith("/dashboard");
  });

  it("links to the sign-up page", () => {
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup");
  });
});

describe("Sprint 3: CAPTCHA and lockout on the login form", () => {
  it("shows the math CAPTCHA and the attempts-left warning when the server asks, then sends the answer", async () => {
    mockServer(
      [401, { ok: false, error: "Incorrect username or password.", captchaRequired: true, attemptsLeft: 2 }],
      [200, { ok: true, redirectTo: "/dashboard" }],
    );
    await fillAndSubmit("jalvarez", "WrongPassword1");
    expect(await screen.findByRole("img", { name: /math problem/ })).toBeInTheDocument();
    expect(screen.getByText("2 attempts left before login is paused for 15 minutes.")).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Answer the math question to continue.");

    await user.type(screen.getByLabelText("Answer to the math problem"), "9");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    const loginCalls = (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === "/api/auth/login");
    expect(JSON.parse(loginCalls[1][1].body)).toMatchObject({ captchaToken: "tok", captchaAnswer: "9" });
    expect(push).toHaveBeenCalledWith("/dashboard");
  });

  it("disables the login button with a countdown while the account is locked", async () => {
    mockServer([429, { ok: false, error: "Too many failed attempts. Try again in 15 minutes.", retryAfterSeconds: 900, captchaRequired: true }]);
    await fillAndSubmit("jalvarez", "WrongPassword1");
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again in 15 minutes.");
    expect(screen.getByRole("button", { name: /Try again in 1[45]:\d\d/ })).toBeDisabled();
  });
});
