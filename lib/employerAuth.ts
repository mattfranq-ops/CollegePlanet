import bcrypt from "bcryptjs";
import type { Firestore } from "firebase-admin/firestore";
import { getDb } from "@/lib/firebase/admin";
import { LoginLimiter } from "@/lib/security/loginLimiter";
import { USERNAME_PATTERN } from "@/lib/validation";
import { JOB_COLLECTIONS, type Employer, type EmployerDoc } from "@/types/job";

// Compared against for unknown usernames, so both kinds of failure take about as long.
const DUMMY_HASH = "$2a$10$z9lZ65a7u2T8JLmsi0m31.F0ZaT3Pdy/JPCXUkrkPMay/pxeY.y1O";

export type EmployerLoginResult = { ok: true; employer: Employer } | { ok: false; status: 400 | 401 | 429; error: string };

/** Checks an employer login. Repeated failures lock the username (same limiter as student login). */
export async function authenticateEmployer(username: unknown, password: unknown, db: Firestore = getDb()): Promise<EmployerLoginResult> {
  const name = typeof username === "string" ? username.trim().toLowerCase() : "";
  if (!USERNAME_PATTERN.test(name) || typeof password !== "string" || !password) {
    return { ok: false, status: 400, error: "Enter your employer username and password." };
  }

  const limiter = new LoginLimiter(db);
  // ":" can't appear in a student username, so employer and student counters never mix.
  const key = `employer:${name}`;
  const locked = { ok: false, status: 429, error: "Too many failed attempts. Try again later." } as const;
  if ((await limiter.check(key)).locked) return locked;

  const snap = await db.collection(JOB_COLLECTIONS.employers).doc(name).get();
  const doc = snap.exists ? (snap.data() as EmployerDoc) : null;
  const matches = await bcrypt.compare(password, doc?.passwordHash ?? DUMMY_HASH);
  if (!doc || !matches) {
    return (await limiter.recordFailure(key)).locked ? locked : { ok: false, status: 401, error: "Incorrect username or password." };
  }

  await limiter.recordSuccess(key);
  return { ok: true, employer: { id: doc.id, username: doc.username, company: doc.company } };
}
