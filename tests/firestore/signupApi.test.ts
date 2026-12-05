/**
 * @jest-environment node
 */
import { openTestDb } from "@/tests/helpers/firestoreEmulator";
import { POST } from "@/app/api/auth/signup/route";
import { GET as getCaptcha } from "@/app/api/captcha/route";
import { CaptchaService } from "@/lib/security/captcha";
import { SESSION_COOKIE } from "@/lib/session";

// Sprint 3: POST /api/auth/signup against the Firestore emulator.
const { db, close } = openTestDb();
afterAll(close);

const id = `s${Date.now().toString(36)}`;
async function form(overrides: Record<string, unknown> = {}) {
  const c = await new CaptchaService(db).createChallenge({ text: "4 + 5 = ?", answer: 9 });
  return {
    name: "Kevin Doan",
    email: `${id}@charlotte.edu`,
    username: id,
    major: "Accounting",
    password: "Ledger-Lantern-58!",
    confirmPassword: "Ledger-Lantern-58!",
    newPasswordConfirmed: true,
    captchaToken: c.token,
    captchaAnswer: "9",
    ...overrides,
  };
}
const signup = async (body: object) =>
  POST(new Request("http://localhost/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));

describe("Sprint 3: POST /api/auth/signup", () => {
  it("GET /api/captcha returns an image and a token", async () => {
    const res = await getCaptcha();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, image: expect.stringMatching(/^data:image\/svg/), token: expect.any(String) });
  });

  it("400 with field errors for a weak or reused-looking password, without creating anything", async () => {
    const res = await signup(await form({ password: "Niner-2026-Go!", confirmPassword: "Niner-2026-Go!", newPasswordConfirmed: false }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.fieldErrors.password).toMatch(/school word/);
    expect(body.fieldErrors.newPasswordConfirmed).toMatch(/NinerNET/);
    expect((await db.collection("accounts").doc(id).get()).exists).toBe(false);
  });

  it("400 when the CAPTCHA answer is wrong", async () => {
    const res = await signup(await form({ captchaAnswer: "10" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ refreshCaptcha: true, fieldErrors: { captchaAnswer: expect.any(String) } });
  });

  it("201: creates the account with a bcrypt hash, a profile, and signs the student in", async () => {
    const res = await signup(await form());
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ ok: true, redirectTo: "/dashboard", student: { username: id } });
    expect(res.headers.get("set-cookie")).toContain(`${SESSION_COOKIE}=`);
    const account = (await db.collection("accounts").doc(id).get()).data()!;
    expect(account.passwordHash).toMatch(/^\$2[ab]\$12\$/);
    expect((await db.collection("users").doc(account.uid).get()).get("username")).toBe(id);
  });

  it("409 when the username is already taken", async () => {
    const res = await signup(await form({ email: `other-${id}@charlotte.edu` }));
    expect(res.status).toBe(409);
    expect((await res.json()).fieldErrors.username).toMatch(/taken/);
  });
});
