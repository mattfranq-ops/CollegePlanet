import { FieldValue, Timestamp, type DocumentReference, type Firestore } from "firebase-admin/firestore";
import { applyCheck, validateCheckInput } from "@/lib/roadmap/progress";
import { isRoadmapItem } from "@/lib/roadmap/roadmapItems";
import { RepositoryError } from "@/lib/repositories/errors";
import { COLLECTIONS } from "@/types/roadmap";
import { PROGRESS_COLLECTION, type RoadmapProgress, type RoadmapProgressDoc } from "@/types/progress";

export function toRoadmapProgress(doc: RoadmapProgressDoc): RoadmapProgress {
  return {
    roleId: doc.roleId,
    // Drop ids that are no longer on the roadmap, so an old item never counts.
    checkedItems: (doc.checkedItems ?? []).filter((id) => isRoadmapItem(doc.roleId, id)),
    updatedAt: doc.updatedAt instanceof Timestamp ? doc.updatedAt.toDate().toISOString() : null,
  };
}

const empty = (roleId: string): RoadmapProgress => ({ roleId, checkedItems: [], updatedAt: null });

/**
 * Data access for the roadmap progress tracker.
 * Stored at users/{userId}/roadmapProgress/{roleId}, next to the saved role it belongs to.
 *
 * Like SavedRoleRepository, every method takes the student id from the signed session,
 * never from the request body, so a student only reaches their own progress.
 */
export class ProgressRepository {
  constructor(private readonly db: Firestore) {}

  private userRef(userId: string): DocumentReference {
    if (!userId) throw new RepositoryError("invalid-input", "You need to be signed in.");
    return this.db.collection(COLLECTIONS.users).doc(userId);
  }

  private progressRef(userId: string, roleId: string): DocumentReference {
    return this.userRef(userId).collection(PROGRESS_COLLECTION).doc(roleId);
  }

  /** Progress for every role the student has checked something on, keyed by role id. */
  async listProgress(userId: string): Promise<Record<string, RoadmapProgress>> {
    const snap = await this.userRef(userId).collection(PROGRESS_COLLECTION).get();
    return Object.fromEntries(snap.docs.map((d) => [d.id, toRoadmapProgress({ ...(d.data() as RoadmapProgressDoc), roleId: d.id })]));
  }

  /** Progress for one role. A role with nothing checked yet returns an empty list. */
  async getProgress(userId: string, roleId: string): Promise<RoadmapProgress> {
    const snap = await this.progressRef(userId, roleId).get();
    return snap.exists ? toRoadmapProgress({ ...(snap.data() as RoadmapProgressDoc), roleId }) : empty(roleId);
  }

  /**
   * Ticks or unticks one roadmap item. Fails with not-found if the student hasn't saved the role,
   * and invalid-input for an item that isn't on the role's roadmap.
   */
  async setItemChecked(userId: string, roleId: string, input: unknown): Promise<RoadmapProgress> {
    const checked = validateCheckInput(roleId, input);
    if (!checked.ok) throw new RepositoryError("invalid-input", checked.error);
    const { itemId, checked: isChecked } = checked.value;

    const savedRef = this.userRef(userId).collection(COLLECTIONS.savedRoles).doc(roleId);
    const ref = this.progressRef(userId, roleId);

    await this.db.runTransaction(async (tx) => {
      const [savedSnap, progressSnap] = await Promise.all([tx.get(savedRef), tx.get(ref)]);
      if (!savedSnap.exists) throw new RepositoryError("not-found", "Save this role before tracking progress on it.");
      const current = progressSnap.exists ? toRoadmapProgress({ ...(progressSnap.data() as RoadmapProgressDoc), roleId }).checkedItems : [];
      tx.set(ref, { roleId, checkedItems: applyCheck(current, itemId, isChecked), updatedAt: FieldValue.serverTimestamp() });
    });

    return this.getProgress(userId, roleId);
  }

  /** Clears a role's progress. Called when the student removes the saved role. */
  async deleteProgress(userId: string, roleId: string): Promise<void> {
    await this.progressRef(userId, roleId).delete();
  }
}
