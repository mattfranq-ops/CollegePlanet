import { SKILL_LEVELS, type SkillRequirement } from "@/types/job";

// Shared by the skill editor (browser) and the repository (server).

export const MAX_SKILLS = 15;
export const SKILL_NAME_MAX = 40;
// Starts with a letter or number; allows names like "C++", "C#", "Node.js" and "UI/UX".
const SKILL_NAME_PATTERN = /^[\p{L}\p{N}.][\p{L}\p{N} .+#/&()-]*$/u;

export type CheckedSkills = { ok: true; value: SkillRequirement[] } | { ok: false; error: string };

export function validateSkills(input: unknown): CheckedSkills {
  if (!Array.isArray(input)) return { ok: false, error: "Send a list of skills." };
  if (input.length > MAX_SKILLS) return { ok: false, error: `List ${MAX_SKILLS} skills or fewer.` };

  const value: SkillRequirement[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    const raw = (item ?? {}) as Record<string, unknown>;
    const name = typeof raw.name === "string" ? raw.name.trim().replace(/\s+/g, " ") : "";
    const level = SKILL_LEVELS.find((l) => l === raw.level);
    if (!name) return { ok: false, error: "Every skill needs a name." };
    if (name.length > SKILL_NAME_MAX) return { ok: false, error: `Keep skill names to ${SKILL_NAME_MAX} characters or fewer.` };
    if (!SKILL_NAME_PATTERN.test(name)) return { ok: false, error: `"${name}" has characters that aren't allowed.` };
    if (!level) return { ok: false, error: `Choose a level for ${name}.` };
    if (seen.has(name.toLowerCase())) return { ok: false, error: `${name} is listed twice.` };
    seen.add(name.toLowerCase());
    value.push({ name, level });
  }
  return { ok: true, value };
}
