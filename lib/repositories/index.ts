import { getDb } from "@/lib/firebase/admin";
import { RoleCatalogRepository } from "@/lib/repositories/roleCatalogRepository";
import { SavedRoleRepository } from "@/lib/repositories/savedRoleRepository";
import { ProgressRepository } from "@/lib/repositories/progressRepository";

export { RepositoryError } from "@/lib/repositories/errors";
export { AccountRepository } from "@/lib/repositories/accountRepository";
export { RoleCatalogRepository, SavedRoleRepository, ProgressRepository };

/** Repositories wired to the app's Firestore client. API routes use these. */
export function repositories() {
  const db = getDb();
  return {
    roles: new RoleCatalogRepository(db),
    savedRoles: new SavedRoleRepository(db),
    progress: new ProgressRepository(db),
  };
}
