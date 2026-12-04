/**
 * Employer accounts and job listings (Sprint 3, user story #6).
 *
 *   employers/{username}   EmployerDoc  employer logins, separate from student accounts
 *   jobListings/{jobId}    JobDoc       one document per listing, so an edit shows everywhere
 */
export const JOB_COLLECTIONS = {
  employers: "employers",
  jobListings: "jobListings",
} as const;

export interface EmployerDoc {
  id: string;
  username: string;
  company: string;
  /** bcrypt hash only. */
  passwordHash: string;
}

export type Employer = Omit<EmployerDoc, "passwordHash">;

export const WORK_MODES = ["On-site", "Hybrid", "Remote"] as const;
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Internship"] as const;
export const APPLY_METHODS = ["link", "email"] as const;

export const SKILL_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

export interface SkillRequirement {
  name: string;
  level: (typeof SKILL_LEVELS)[number];
}

export type WorkMode = (typeof WORK_MODES)[number];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export type ApplyMethod = (typeof APPLY_METHODS)[number];

/** The fields an employer types in. */
export interface JobInput {
  title: string;
  location: string;
  workMode: WorkMode;
  employmentType: EmploymentType;
  description: string;
  duties: string[];
  requirements: string[];
  /** Where applications go: an outside web page or an email address. */
  applyMethod: ApplyMethod;
  applyTo: string;
}

export interface Job extends JobInput {
  id: string;
  /** The employer who created it. Only they can change it. */
  employerId: string;
  company: string;
  /** Edited separately from the other details (user story #9). */
  skills?: SkillRequirement[];
  /** Milliseconds since 1970 (UTC). */
  createdAt: number;
  updatedAt: number;
}

export type JobDoc = Omit<Job, "id">;
