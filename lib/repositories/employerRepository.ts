import type { Firestore } from "firebase-admin/firestore";
import { RepositoryError } from "@/lib/repositories/errors";
import { JOB_COLLECTIONS, type Employer, type EmployerDoc } from "@/types/job";

export interface NewEmployer {
  company: string;
  username: string;
  passwordHash: string;
}

/** Employer accounts are stored separately from student accounts and only accessed server-side. */
export class EmployerRepository {
  constructor(
    private readonly db: Firestore,
    private readonly now: () => number = Date.now,
  ) {}

  async createEmployer(input: NewEmployer): Promise<Employer> {
    const username = input.username.trim().toLowerCase();
    const ref = this.db.collection(JOB_COLLECTIONS.employers).doc(username);
    const doc: EmployerDoc = {
      id: this.db.collection(JOB_COLLECTIONS.employers).doc().id,
      username,
      company: input.company.trim(),
      passwordHash: input.passwordHash,
    };

    try {
      await ref.create({ ...doc, createdAt: this.now() });
    } catch (error) {
      const code = (error as { code?: number | string }).code;
      if (code === 6 || code === "already-exists") {
        throw new RepositoryError("already-exists", "That username is taken.", { username: "That username is taken. Pick another." });
      }
      throw error;
    }

    return { id: doc.id, username: doc.username, company: doc.company };
  }
}
