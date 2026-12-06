/**
 * @jest-environment node
 */
import "@/tests/helpers/firestoreEmulator";
import { POST as signup } from "@/app/api/employer/signup/route";
import { CaptchaService } from "@/lib/security/captcha";
import { authenticateEmployer } from "@/lib/employerAuth";
import { EMPLOYER_COOKIE } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";

const newUsername = () => `emp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function form(overrides: Record<string, unknown> = {}) {
  const challenge = await new CaptchaService(getDb()).createChallenge({ text: "4 + 5 = ?", answer: 9 });
  return {
    company: "Example Research",
    username: newUsername(),
    password: "Silver-Lantern-58!",
    confirmPassword: "Silver-Lantern-58!",
    captchaToken: challenge.token,
    captchaAnswer: "9",
    ...overrides,
  };
}

const submit = (body: object) =>
  signup(new Request("http://localhost/api/employer/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));

describe("POST /api/employer/signup", () => {
  it("rejects invalid passwords before creating an employer", async () => {
    const accountUsername = newUsername();
    const response = await submit(await form({ username: accountUsername, password: "short", confirmPassword: "short" }));
    expect(response.status).toBe(400);
    expect((await response.json()).fieldErrors.password).toBeTruthy();
    expect((await getDb().collection("employers").doc(accountUsername).get()).exists).toBe(false);
  });

  it("creates an employer with a bcrypt hash and signs them in", async () => {
    const accountUsername = newUsername();
    const response = await submit(await form({ username: accountUsername }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, redirectTo: "/employer/dashboard" });
    expect(response.headers.get("set-cookie")).toContain(`${EMPLOYER_COOKIE}=`);

    const stored = (await getDb().collection("employers").doc(accountUsername).get()).data()!;
    expect(stored.passwordHash).toMatch(/^\$2[ab]\$12\$/);
    expect(stored.company).toBe("Example Research");
    expect(await authenticateEmployer(accountUsername, "Silver-Lantern-58!")).toMatchObject({ ok: true, employer: { username: accountUsername } });
  });

  it("returns 409 when an employer username is already taken", async () => {
    const accountUsername = newUsername();
    expect((await submit(await form({ username: accountUsername }))).status).toBe(201);
    const response = await submit(await form({ username: accountUsername }));
    expect(response.status).toBe(409);
    expect((await response.json()).fieldErrors.username).toMatch(/taken/);
  });
});
