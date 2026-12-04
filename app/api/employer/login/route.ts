import { NextResponse } from "next/server";
import { errorResponse, readJson } from "@/lib/apiHelpers";
import { authenticateEmployer } from "@/lib/employerAuth";
import { createEmployerSession, EMPLOYER_COOKIE } from "@/lib/employerSession";
import { sessionCookieOptions } from "@/lib/session";

/** POST /api/employer/login  { username, password } */
export async function POST(request: Request) {
  try {
    const { username, password } = ((await readJson(request)) ?? {}) as Record<string, unknown>;
    const result = await authenticateEmployer(username, password);
    if (!result.ok) return NextResponse.json({ ok: false, error: result.error }, { status: result.status });
    const response = NextResponse.json({ ok: true, redirectTo: "/employer/dashboard" });
    response.cookies.set(EMPLOYER_COOKIE, await createEmployerSession(result.employer), sessionCookieOptions);
    return response;
  } catch (err) {
    return errorResponse(err);
  }
}
