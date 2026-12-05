import { NextResponse } from "next/server";
import { authenticate, authDeps, type AuthDeps } from "@/lib/auth";
import { createSession, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

const str = (value: unknown) => (typeof value === "string" ? value : "");

/** Builds the POST /api/auth/login handler (app/api/auth/login/route.ts). Tests pass their own dependencies (for example, a fake clock). */
export function makeLoginHandler(deps: () => AuthDeps = authDeps) {
  return async function POST(request: Request) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ ok: false, error: "Send username and password as JSON." }, { status: 400 });
    }

    const { username, password, captchaToken, captchaAnswer } = (body ?? {}) as Record<string, unknown>;
    let result;
    try {
      result = await authenticate(
        { username: str(username), password: str(password), captchaToken: str(captchaToken), captchaAnswer: str(captchaAnswer) },
        deps(),
      );
    } catch (err) {
      console.error("Login check failed:", err);
      return NextResponse.json({ ok: false, error: "We couldn't reach the database. Try again in a moment." }, { status: 503 });
    }

    if (!result.ok) {
      const { ok: _ok, status, ...rest } = result;
      const headers = result.retryAfterSeconds ? { "Retry-After": String(result.retryAfterSeconds) } : undefined;
      return NextResponse.json({ ok: false, ...rest }, { status, headers });
    }

    const response = NextResponse.json({ ok: true, redirectTo: "/dashboard", student: result.student });
    response.cookies.set(SESSION_COOKIE, await createSession(result.student), sessionCookieOptions);
    return response;
  };
}

