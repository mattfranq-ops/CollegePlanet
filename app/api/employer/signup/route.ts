import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebase/admin";
import { hashPassword } from "@/lib/auth";
import { createEmployerSession, EMPLOYER_COOKIE } from "@/lib/employerSession";
import { EmployerRepository } from "@/lib/repositories/employerRepository";
import { RepositoryError } from "@/lib/repositories/errors";
import { CaptchaService } from "@/lib/security/captcha";
import { sessionCookieOptions } from "@/lib/session";
import { validateEmployerSignupInput } from "@/lib/validation";
import type { EmployerSignupRequest } from "@/lib/validation";

const str = (value: unknown) => (typeof value === "string" ? value : "");

/** POST: create an employer account with a bcrypt-hashed password, then sign them in. */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = ((await request.json()) ?? {}) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Send the sign-up form as JSON." }, { status: 400 });
  }

  const input: EmployerSignupRequest = {
    company: str(body.company),
    username: str(body.username),
    password: str(body.password),
    confirmPassword: str(body.confirmPassword),
    captchaToken: str(body.captchaToken),
    captchaAnswer: str(body.captchaAnswer),
  };
  const fieldErrors = validateEmployerSignupInput(input);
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

    const employer = await new EmployerRepository(db).createEmployer({
      company: input.company,
      username: input.username,
      passwordHash: await hashPassword(input.password),
    });
    const response = NextResponse.json({ ok: true, redirectTo: "/employer/dashboard" }, { status: 201 });
    response.cookies.set(EMPLOYER_COOKIE, await createEmployerSession(employer), sessionCookieOptions);
    return response;
  } catch (err) {
    if (err instanceof RepositoryError) {
      return NextResponse.json({ ok: false, error: err.message, fieldErrors: err.fieldErrors, refreshCaptcha: true }, { status: err.status });
    }
    console.error("Employer sign-up failed:", err);
    return NextResponse.json({ ok: false, error: "We couldn't reach the database. Try again in a moment." }, { status: 503 });
  }
}
