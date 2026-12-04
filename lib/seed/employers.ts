import type { Firestore } from "firebase-admin/firestore";
import { DEMO_PASSWORD_HASH } from "@/lib/seed/data";
import { SECURITY_COLLECTIONS } from "@/types/auth";
import { JOB_COLLECTIONS, type EmployerDoc } from "@/types/job";

/** Demo employer logins. Same demo password as the demo students. Two, to show ownership. */
export const SEED_EMPLOYERS: EmployerDoc[] = [
  { id: "e1", username: "bloomhealth", company: "Bloom Health", passwordHash: DEMO_PASSWORD_HASH },
  { id: "e2", username: "northstarlabs", company: "Northstar Labs", passwordHash: DEMO_PASSWORD_HASH },
];

/** Writes the demo employers and clears their lockouts. Job listings are left alone. */
export async function seedEmployers(db: Firestore): Promise<void> {
  const batch = db.batch();
  for (const employer of SEED_EMPLOYERS) {
    batch.set(db.collection(JOB_COLLECTIONS.employers).doc(employer.username), employer);
    batch.delete(db.collection(SECURITY_COLLECTIONS.loginAttempts).doc(`employer:${employer.username}`));
  }
  await batch.commit();
}
