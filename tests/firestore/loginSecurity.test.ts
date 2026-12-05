/**
 * @jest-environment node
 */
import bcrypt from "bcryptjs";
import { openTestDb, uniqueUserId } from "@/tests/helpers/firestoreEmulator";
import { authenticate, type AuthDeps } from "@/lib/auth";
import { AccountRepository } from "@/lib/repositories/accountRepository";
import { CaptchaService, CAPTCHA_TTL_SECONDS } from "@/lib/security/captcha";
import { LoginLimiter, LOGIN_LIMITS } from "@/lib/security/loginLimiter";
import { makeLoginHandler } from "@/lib/loginHandler";

// Sprint 3: lockout and CAPTCHA against the Firestore emulator, with a fake clock.
const { db, close } = openTestDb();
let clock = Date.UTC(2026, 11, 4, 15, 0, 0);
const now = () => clock;
const deps: AuthDeps = { accounts: new AccountRepository(db, now), limiter: new LoginLimiter(db, now), captcha: new CaptchaService(db, now) };
const PASSWORD = "Ledger-Lantern-58!";
const MIN = 60 * 1000;

async function newAccount(): Promise<string> {
  const username = uniqueUserId("u").replace(/^test-/, "").slice(0, 32);
  await deps.accounts.createAccount({
    username,
    email: `${username}@charlotte.edu`,
    name: "Test Student",
    major: "Accounting",
    passwordHash: await bcrypt.hash(PASSWORD, 4),
  });
  return username;
}

/** A challenge with a known answer, as the browser would get it. */
async function captcha(answer = 9) {
  const c = await deps.captcha.createChallenge({ text: "6 + 3 = ?", answer });
  return { captchaToken: c.token, captchaAnswer: String(answer) };
}

const login = (username: string, password: string, extra = {}) => authenticate({ username, password, ...extra }, deps);

afterAll(close);

describe("Sprint 3: limited login attempts", () => {
  it("logs in with the right password and stores only a bcrypt hash", async () => {
    const username = await newAccount();
    const stored = (await db.collection("accounts").doc(username).get()).data()!;
    expect(stored.passwordHash).toMatch(/^\$2[ab]\$/);
    expect(JSON.stringify(stored)).not.toContain(PASSWORD);
    expect(await login(username, PASSWORD)).toMatchObject({ ok: true, student: { username } });
  });

  it("asks for a CAPTCHA after 3 failures and warns when 2 attempts are left", async () => {
    const username = await newAccount();
    expect(await login(username, "Wrong-Guess-1")).toMatchObject({ status: 401, captchaRequired: false });
    expect(await login(username, "Wrong-Guess-2")).toMatchObject({ status: 401, captchaRequired: false });
    expect(await login(username, "Wrong-Guess-3")).toMatchObject({ status: 401, captchaRequired: true, attemptsLeft: 2 });
    // Without a CAPTCHA answer the password isn't even checked, even when it is right.
    expect(await login(username, PASSWORD)).toEqual({ ok: false, status: 400, captchaRequired: true, error: "Answer the math question to continue." });
    expect(await login(username, PASSWORD, { ...(await captcha()), captchaAnswer: "8" })).toMatchObject({ status: 400, captchaRequired: true });
    expect(await login(username, PASSWORD, await captcha())).toMatchObject({ ok: true });
  });

  it("locks the username for 15 minutes after 5 failures, even for the right password", async () => {
    const username = await newAccount();
    for (let i = 0; i < 3; i++) await login(username, "Wrong-Guess");
    expect(await login(username, "Wrong-Guess", await captcha())).toMatchObject({ status: 401, attemptsLeft: 1 });
    const locked = await login(username, "Wrong-Guess", await captcha());
    expect(locked).toMatchObject({ ok: false, status: 429, retryAfterSeconds: 15 * 60 });
    expect(locked.ok === false && locked.error).toContain("Try again in 15 minutes");

    clock += 14 * MIN;
    expect(await login(username, PASSWORD, await captcha())).toMatchObject({ status: 429, retryAfterSeconds: 60 });

    clock += 1 * MIN;
    expect(await login(username, PASSWORD, await captcha())).toMatchObject({ ok: true });
    expect((await db.collection("loginAttempts").doc(username).get()).exists).toBe(false);
  });

  it("doubles the lockout each time it happens again before a successful login", async () => {
    const username = await newAccount();
    const fail = async () => login(username, "Wrong-Guess", await captcha());
    for (let i = 0; i < LOGIN_LIMITS.maxFailures; i++) await fail();
    clock += 15 * MIN;
    let result = await fail();
    for (let i = 1; i < LOGIN_LIMITS.maxFailures; i++) result = await fail();
    expect(result).toMatchObject({ status: 429, retryAfterSeconds: 30 * 60 });
  });

  it("forgets old failures after the 15-minute window", async () => {
    const username = await newAccount();
    await login(username, "Wrong-Guess");
    await login(username, "Wrong-Guess");
    clock += 16 * MIN;
    expect(await login(username, "Wrong-Guess")).toMatchObject({ status: 401, captchaRequired: false });
  });

  it("counts unknown usernames too, with the same message, so it can't be used to find accounts", async () => {
    const ghost = "nobody-" + Date.now();
    const first = await login(ghost, "Wrong-Guess");
    expect(first).toEqual({ ok: false, status: 401, error: "Incorrect username or password.", captchaRequired: false });
    for (let i = 0; i < 2; i++) await login(ghost, "Wrong-Guess");
    for (let i = 0; i < 2; i++) await login(ghost, "Wrong-Guess", await captcha());
    expect(await login(ghost, "Wrong-Guess", await captcha())).toMatchObject({ status: 429 });
  });

  it("returns 429 with a Retry-After header from the login API", async () => {
    const username = await newAccount();
    const POST = makeLoginHandler(() => deps);
    const req = async (body: object) =>
      POST(new Request("http://localhost/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
    for (let i = 0; i < 3; i++) await req({ username, password: "Wrong-Guess" });
    for (let i = 0; i < 2; i++) await req({ username, password: "Wrong-Guess", ...(await captcha()) });
    const res = await req({ username, password: PASSWORD, ...(await captcha()) });
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe(String(15 * 60));
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("Sprint 3: math CAPTCHA", () => {
  it("draws the question as an SVG image without the answer or the question text in it", async () => {
    const c = await deps.captcha.createChallenge({ text: "6 + 3 = ?", answer: 9 });
    const svg = Buffer.from(c.image.split(",")[1], "base64").toString();
    expect(c.image).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(svg).toContain("<path");
    expect(svg).not.toMatch(/<text|6 \+ 3/);
    const payload = JSON.parse(Buffer.from(c.token.split(".")[1], "base64url").toString());
    expect(Object.keys(payload).sort()).toEqual(["exp", "iat", "jti", "mac"]);
  });

  it("accepts the right answer once, and rejects wrong, reused, expired and tampered tokens", async () => {
    const make = () => deps.captcha.createChallenge({ text: "8 x 7 = ?", answer: 56 });
    const good = await make();
    expect(await deps.captcha.verify(good.token, "56")).toBe(true);
    expect(await deps.captcha.verify(good.token, "56")).toBe(false); // replay

    expect(await deps.captcha.verify((await make()).token, "55")).toBe(false);
    expect(await deps.captcha.verify((await make()).token, "fifty-six")).toBe(false);
    expect(await deps.captcha.verify(undefined, "56")).toBe(false);

    const tampered = (await make()).token.slice(0, -3) + "abc";
    expect(await deps.captcha.verify(tampered, "56")).toBe(false);

    const old = await make();
    clock += (CAPTCHA_TTL_SECONDS + 1) * 1000;
    expect(await deps.captcha.verify(old.token, "56")).toBe(false);
  });
});

describe("Sprint 3: accounts", () => {
  it("rejects a taken username or school email", async () => {
    const username = await newAccount();
    const base = { email: "other@charlotte.edu", name: "X Y", major: "IS", passwordHash: "h" };
    await expect(deps.accounts.createAccount({ ...base, username: username.toUpperCase() })).rejects.toMatchObject({ code: "already-exists" });
    await expect(deps.accounts.createAccount({ ...base, username: username + "x", email: `${username}@charlotte.edu` })).rejects.toMatchObject({
      code: "already-exists",
      fieldErrors: { email: "That email already has an account. Log in instead." },
    });
  });
});
