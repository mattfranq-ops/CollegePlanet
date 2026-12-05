import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignupForm from "@/components/signupForm";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

let signupResponses: [number, object][] = [];
beforeEach(async () => {
  push.mockReset();
  global.fetch = jest.fn(async (url: string) => {
    if (url === "/api/captcha") return { ok: true, status: 200, json: async () => ({ ok: true, token: "tok", image: "data:image/svg+xml;base64,PHN2Zy8+" }) };
    const [status, body] = signupResponses.shift()!;
    return { ok: status < 400, status, json: async () => body };
  }) as jest.Mock;
  // The form loads its CAPTCHA question as soon as it renders; let that finish inside act().
  await act(async () => {
    render(<SignupForm />);
  });
});

const signupCalls = () => (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === "/api/auth/signup");

async function fillValid(user = userEvent.setup()) {
  await user.type(screen.getByLabelText("Full name"), "Kevin Doan");
  await user.type(screen.getByLabelText("UNC Charlotte email"), "kdoan@charlotte.edu");
  await user.type(screen.getByLabelText("Username"), "kdoan");
  await user.type(screen.getByLabelText("Major"), "Accounting");
  await user.type(screen.getByLabelText("CollegePlanet password"), "Ledger-Lantern-58!");
  await user.type(screen.getByLabelText("Confirm password"), "Ledger-Lantern-58!");
  await user.click(screen.getByRole("checkbox"));
  await user.type(screen.getByLabelText("Answer to the math problem"), "9");
  return user;
}

describe("Sprint 3: sign-up with a CollegePlanet-only password", () => {
  it("tells the student not to reuse their NinerNET password and shows a CAPTCHA", async () => {
    expect(screen.getByText(/Don't use your NinerNET password/)).toBeInTheDocument();
    expect(await screen.findByRole("img", { name: /math problem/ })).toBeInTheDocument();
  });

  it("ticks off the password rules as the student types", async () => {
    await screen.findByRole("img", { name: /math problem/ });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("CollegePlanet password"), "uncc");
    expect(screen.getByText("A lowercase letter").closest("li")).toHaveClass("pass");
    expect(screen.getByText("An uppercase letter").closest("li")).toHaveClass("fail");
    expect(screen.getByText("Weak")).toBeInTheDocument();
  });

  it("shows field errors without calling the server", async () => {
    await screen.findByRole("img", { name: /math problem/ });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("CollegePlanet password"), "Niner-Pride-2026");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Check the highlighted fields.");
    expect(screen.getByText(/uses a school word/)).toBeInTheDocument();
    expect(screen.getByText(/not your NinerNET password\.$/)).toBeInTheDocument();
    expect(signupCalls()).toHaveLength(0);
  });

  it("creates the account and goes to the dashboard", async () => {
    signupResponses = [[201, { ok: true, redirectTo: "/dashboard" }]];
    await screen.findByRole("img", { name: /math problem/ });
    const user = await fillValid();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(JSON.parse(signupCalls()[0][1].body)).toMatchObject({ username: "kdoan", newPasswordConfirmed: true, captchaToken: "tok", captchaAnswer: "9" });
    expect(push).toHaveBeenCalledWith("/dashboard");
  });

  it("shows the server's error and loads a new question when the username is taken", async () => {
    signupResponses = [[409, { ok: false, error: "That username is taken.", fieldErrors: { username: "That username is taken. Pick another." }, refreshCaptcha: true }]];
    await screen.findByRole("img", { name: /math problem/ });
    const user = await fillValid();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("That username is taken. Pick another.")).toBeInTheDocument();
    const captchaLoads = (global.fetch as jest.Mock).mock.calls.filter(([url]) => url === "/api/captcha");
    expect(captchaLoads.length).toBeGreaterThanOrEqual(2);
  });
});
