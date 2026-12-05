import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebase/admin";
import { hashPassword } from "@/lib/auth";
import { AccountRepository } from "@/lib/repositories/accountRepository";
import { RepositoryError } from "@/lib/repositories/errors";
import { CaptchaService } from "@/lib/security/captcha";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";
import { validateSignupInput } from "@/lib/validation";
import type { SignupRequest } from "@/types/auth";

const str = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * POST: create a student account with a CollegePlanet-only password (Sprint 3).
 * Checks every field, the password rules and the CAPTCHA, stores only a bcrypt hash,
 * then signs the student in.
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Send the sign-up form as JSON." }, { status: 400 });
  }

  const input: SignupRequest = {
    name: str(body.name),
    email: str(body.email),
    username: str(body.username),
    major: str(body.major),
    password: str(body.password),
    confirmPassword: str(body.confirmPassword),
    newPasswordConfirmed: body.newPasswordConfirmed === true,
    captchaToken: str(body.captchaToken),
    captchaAnswer: str(body.captchaAnswer),
  };

  const fieldErrors = validateSignupInput(input);
  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json({ ok: false, error: "Check the highlighted fields.", fieldErrors }, { status: 400 });
  }

  try {
    const db = getDb();
    if (!(await new CaptchaService(db).verify(input.captchaToken, input.captchaAnswer))) {
      return NextResponse.json(
        {
          ok: false,
          error: "Check the highlighted fields.",
          refreshCaptcha: true,
          fieldErrors: { captchaAnswer: "That answer wasn't right, or the question expired. Try the new question." },
        },
        { status: 400 },
      );
    }

    const student = await new AccountRepository(db).createAccount({
      username: input.username,
      email: input.email,
      name: input.name,
      major: input.major,
      passwordHash: await hashPassword(input.password),
    });

    const response = NextResponse.json({ ok: true, redirectTo: "/dashboard", student }, { status: 201 });
    response.cookies.set(SESSION_COOKIE, await createSession(student), sessionCookieOptions);
    return response;
  } catch (err) {
    if (err instanceof RepositoryError) {
      return NextResponse.json({ ok: false, error: err.message, fieldErrors: err.fieldErrors, refreshCaptcha: true }, { status: err.status });
    }
    console.error("Sign-up failed:", err);
    return NextResponse.json({ ok: false, error: "We couldn't reach the database. Try again in a moment." }, { status: 503 });
  }
}
