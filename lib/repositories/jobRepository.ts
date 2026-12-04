import type { Firestore } from "firebase-admin/firestore";
import { JOB_ID_PATTERN, validateJobInput } from "@/lib/jobValidation";
import { RepositoryError } from "@/lib/repositories/errors";
import { validateSkills } from "@/lib/skillValidation";
import { JOB_COLLECTIONS, type Employer, type Job, type JobDoc, type JobInput } from "@/types/job";

const MISSING = "That job listing wasn't found.";

function checked(input: unknown): JobInput {
  const result = validateJobInput(input);
  if (!result.ok) throw new RepositoryError("invalid-input", "Check the highlighted fields.", result.errors);
  return result.value;
}

/** Job listings (user story #6). The employer always comes from the session, never the request body. */
export class JobRepository {
  constructor(
    private readonly db: Firestore,
    private readonly now: () => number = Date.now,
  ) {}

  private collection() {
    return this.db.collection(JOB_COLLECTIONS.jobListings);
  }

  private ref(jobId: string) {
    if (!JOB_ID_PATTERN.test(jobId)) throw new RepositoryError("not-found", MISSING);
    return this.collection().doc(jobId);
  }

  /** Every listing, newest first. */
  async listJobs(): Promise<Job[]> {
    const snap = await this.collection().orderBy("createdAt", "desc").get();
    return snap.docs.map((d) => ({ ...(d.data() as JobDoc), id: d.id }));
  }

  async listJobsByEmployer(employerId: string): Promise<Job[]> {
    // Sorted here so Firestore doesn't need a composite index.
    const snap = await this.collection().where("employerId", "==", employerId).get();
    return snap.docs.map((d) => ({ ...(d.data() as JobDoc), id: d.id })).sort((a, b) => b.createdAt - a.createdAt);
  }

  async getJob(jobId: string): Promise<Job | null> {
    if (!JOB_ID_PATTERN.test(jobId)) return null;
    const snap = await this.collection().doc(jobId).get();
    return snap.exists ? { ...(snap.data() as JobDoc), id: snap.id } : null;
  }

  async createJob(employer: Employer, input: unknown): Promise<Job> {
    const now = this.now();
    const doc: JobDoc = { ...checked(input), employerId: employer.id, company: employer.company, createdAt: now, updatedAt: now };
    const ref = this.collection().doc();
    await ref.create(doc);
    return { ...doc, id: ref.id };
  }

  async updateJob(employer: Employer, jobId: string, input: unknown): Promise<Job> {
    return this.changeOwnJob(employer, jobId, checked(input));
  }

  /** Replaces the skill requirements on a listing this employer created (user story #9). */
  async updateSkills(employer: Employer, jobId: string, input: unknown): Promise<Job> {
    const result = validateSkills(input);
    if (!result.ok) throw new RepositoryError("invalid-input", result.error, { skills: result.error });
    return this.changeOwnJob(employer, jobId, { skills: result.value });
  }

  /**
   * Applies changes only if this employer created the listing. Someone else's listing gets the
   * same "not found" as a missing one.
   */
  private async changeOwnJob(employer: Employer, jobId: string, changes: Partial<JobDoc>): Promise<Job> {
    const ref = this.ref(jobId);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const current = snap.data() as JobDoc | undefined;
      if (!current || current.employerId !== employer.id) throw new RepositoryError("not-found", MISSING);
      const update = { ...changes, updatedAt: this.now() };
      tx.update(ref, update);
      return { ...current, ...update, id: jobId };
    });
  }
}
