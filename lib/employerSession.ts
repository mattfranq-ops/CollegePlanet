import { SignJWT, jwtVerify } from "jose";
import type { Employer } from "@/types/job";
import { SESSION_MAX_AGE } from "@/lib/session";

export const EMPLOYER_COOKIE = "cp_employer_session";

function secretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET ?? "dev-only-secret-change-me-collegeplanet";
  // A different key from student sessions, so neither kind of token is accepted as the other.
  return new TextEncoder().encode(`${secret}:employer`);
}

export async function createEmployerSession(employer: Employer): Promise<string> {
  return new SignJWT({ username: employer.username, company: employer.company })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(employer.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secretKey());
}

/** Returns the signed-in employer, or null if the token is missing, tampered with or expired. */
export async function verifyEmployerSession(token: string | undefined): Promise<Employer | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return { id: String(payload.sub), username: String(payload.username), company: String(payload.company) };
  } catch {
    return null;
  }
}

export async function employerFromRequest(request: Request): Promise<Employer | null> {
  const token = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${EMPLOYER_COOKIE}=`))
    ?.slice(EMPLOYER_COOKIE.length + 1);
  return verifyEmployerSession(token);
}
