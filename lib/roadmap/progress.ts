import { isRoadmapItem, roadmapFor } from "@/lib/roadmap/roadmapItems";
import type { CheckItemInput, ProgressSummary } from "@/types/progress";

/**
 * Shared by the browser and the server: counts progress and checks a checkbox request.
 */

/** Progress-bar numbers for one role. Ids that aren't on the role's roadmap are ignored. */
export function summarizeProgress(roleId: string, checkedItems: readonly string[]): ProgressSummary {
  const roadmap = roadmapFor(roleId);
  if (!roadmap) return { done: 0, total: 0, percent: 0, optionalCommitted: 0, optionalTotal: 0 };
  const checked = new Set(checkedItems);
  const done = roadmap.required.filter((i) => checked.has(i.id)).length;
  const total = roadmap.required.length;
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.floor((done / total) * 100),
    optionalCommitted: roadmap.optional.filter((i) => checked.has(i.id)).length,
    optionalTotal: roadmap.optional.length,
  };
}

/** Returns the checked list after ticking or unticking one item. Keeps the order items were checked. */
export function applyCheck(checkedItems: readonly string[], itemId: string, checked: boolean): string[] {
  const without = checkedItems.filter((id) => id !== itemId);
  return checked ? [...without, itemId] : without;
}

export type CheckValidation = { ok: true; value: CheckItemInput } | { ok: false; error: string };

/** Validates { itemId, checked } for a role. */
export function validateCheckInput(roleId: string, input: unknown): CheckValidation {
  if (!roadmapFor(roleId)) return { ok: false, error: "That career role doesn't have a roadmap." };
  if (typeof input !== "object" || input === null) return { ok: false, error: "Send { itemId, checked }." };
  const { itemId, checked } = input as Record<string, unknown>;
  if (typeof checked !== "boolean") return { ok: false, error: "checked must be true or false." };
  if (!isRoadmapItem(roleId, itemId)) return { ok: false, error: "That item isn't on this roadmap." };
  return { ok: true, value: { itemId, checked } };
}
