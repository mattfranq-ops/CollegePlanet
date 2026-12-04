import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { COLLECTIONS } from "@/types/roadmap";
import { SECURITY_COLLECTIONS } from "@/types/auth";
import { SEED_ACCOUNTS, SEED_PROFILES, SEED_ROLES } from "@/lib/seed/data";
import { seedEmployers } from "@/lib/seed/employers";

/**
 * Writes the role catalog, demo profiles and demo login accounts. Safe to run more than once:
 * catalog documents and demo accounts are overwritten (which resets the demo passwords and clears
 * their lockouts), profiles are merged, and students' saved roles and sign-ups are left alone.
 */
export async function seedDatabase(db: Firestore): Promise<{ roles: number; profiles: number; accounts: number }> {
  const batch = db.batch();
  for (const [id, role] of Object.entries(SEED_ROLES)) {
    batch.set(db.collection(COLLECTIONS.roles).doc(id), role);
  }
  for (const [id, profile] of Object.entries(SEED_PROFILES)) {
    batch.set(
      db.collection(COLLECTIONS.users).doc(id),
      { ...profile, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
  }
  const now = Date.now();
  for (const [username, account] of Object.entries(SEED_ACCOUNTS)) {
    batch.set(db.collection(SECURITY_COLLECTIONS.accounts).doc(username), { ...account, createdAt: now, passwordChangedAt: now });
    batch.delete(db.collection(SECURITY_COLLECTIONS.loginAttempts).doc(username));
  }
  await batch.commit();
  await seedEmployers(db);

  // createdAt is set only the first time a profile is seeded.
  for (const id of Object.keys(SEED_PROFILES)) {
    const ref = db.collection(COLLECTIONS.users).doc(id);
    const snap = await ref.get();
    if (!snap.get("createdAt")) await ref.update({ createdAt: FieldValue.serverTimestamp() });
  }
  return { roles: Object.keys(SEED_ROLES).length, profiles: Object.keys(SEED_PROFILES).length, accounts: Object.keys(SEED_ACCOUNTS).length };
}
