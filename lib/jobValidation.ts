import { APPLY_METHODS, EMPLOYMENT_TYPES, WORK_MODES, type JobInput } from "@/types/job";

// Shared by the employer form (browser) and the repository (server), so it must not import server-only code.

export const JOB_LIMITS = {
  title: 100,
  location: 100,
  description: 3000,
  listItems: 15,
  listItemLength: 200,
  applyTo: 300,
} as const;

export const JOB_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const EMAIL_PATTERN = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

export type JobErrors = Partial<Record<keyof JobInput, string>>;
export type CheckedJob = { ok: true; value: JobInput } | { ok: false; errors: JobErrors };

/** Only normal web addresses are allowed, which blocks "javascript:" and "data:" links. */
export function isWebLink(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.hostname.includes(".") && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value);
}

/** The link behind the student's Apply button, or null if the stored value isn't safe. */
export function applyHref(job: Pick<JobInput, "applyMethod" | "applyTo" | "title">): string | null {
  if (job.applyMethod === "link") return isWebLink(job.applyTo) ? job.applyTo : null;
  if (!isEmail(job.applyTo)) return null;
  return `mailto:${job.applyTo}?subject=${encodeURIComponent(`Application: ${job.title}`)}`;
}

function text(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

/** Trims each line and drops empty ones. */
function lines(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.map(text).filter(Boolean) : [];
}

function listError(items: string[], name: string): string | null {
  if (items.length === 0) return `Add at least one ${name}.`;
  if (items.length > JOB_LIMITS.listItems) return `Use ${JOB_LIMITS.listItems} lines or fewer.`;
  if (items.some((item) => item.length > JOB_LIMITS.listItemLength)) {
    return `Keep each line to ${JOB_LIMITS.listItemLength} characters or fewer.`;
  }
  return null;
}

/** Checks a job listing form. Returns trimmed values (known fields only), or an error per field. */
export function validateJobInput(input: unknown): CheckedJob {
  const raw = (input ?? {}) as Record<string, unknown>;
  const errors: JobErrors = {};

  const title = text(raw.title);
  const location = text(raw.location);
  const description = text(raw.description);
  const duties = lines(raw.duties);
  const requirements = lines(raw.requirements);
  const applyTo = text(raw.applyTo);
  const workMode = WORK_MODES.find((m) => m === raw.workMode);
  const employmentType = EMPLOYMENT_TYPES.find((t) => t === raw.employmentType);
  const applyMethod = APPLY_METHODS.find((m) => m === raw.applyMethod);

  if (title.length < 3 || title.length > JOB_LIMITS.title) errors.title = `Enter a job title (3 to ${JOB_LIMITS.title} characters).`;
  if (!location || location.length > JOB_LIMITS.location) errors.location = "Enter a location.";
  if (!workMode) errors.workMode = "Choose a work mode.";
  if (!employmentType) errors.employmentType = "Choose an employment type.";
  if (description.length < 20 || description.length > JOB_LIMITS.description) {
    errors.description = `Describe the job (20 to ${JOB_LIMITS.description} characters).`;
  }
  const dutiesError = listError(duties, "duty");
  if (dutiesError) errors.duties = dutiesError;
  const requirementsError = listError(requirements, "requirement");
  if (requirementsError) errors.requirements = requirementsError;
  if (!applyMethod) errors.applyMethod = "Choose how students apply.";
  if (!applyTo || applyTo.length > JOB_LIMITS.applyTo) errors.applyTo = "Enter where applications go.";
  else if (applyMethod === "link" && !isWebLink(applyTo)) errors.applyTo = "Enter a full web address starting with https://.";
  else if (applyMethod === "email" && !isEmail(applyTo)) errors.applyTo = "Enter a valid email address.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title,
      location,
      workMode: workMode!,
      employmentType: employmentType!,
      description,
      duties,
      requirements,
      applyMethod: applyMethod!,
      applyTo,
    },
  };
}
