import type { Timestamp } from "firebase-admin/firestore";

/**
 * Roadmap progress tracker (Sprint 3 add-on).
 *
 * Collection:
 *   users/{userId}/roadmapProgress/{roleId}   RoadmapProgressDoc   (one per saved role)
 *
 * The document holds the ids of the roadmap items the student has checked off.
 * Removing a saved role removes its progress document too.
 */

export const PROGRESS_COLLECTION = "roadmapProgress" as const;

export type RoadmapItemKind = "course" | "certification" | "milestone" | "club";

/** One checkbox on a career roadmap. */
export interface RoadmapItem {
  /** Stable id stored in Firestore, e.g. "course:stat-200". */
  id: string;
  kind: RoadmapItemKind;
  label: string;
  /** Issuer, hours or what a club offers. */
  detail?: string;
  /** Optional items are listed under "Optional" and don't count toward the progress bar. */
  optional: boolean;
}

export interface RoleRoadmap {
  roleId: string;
  items: RoadmapItem[];
  required: RoadmapItem[];
  optional: RoadmapItem[];
}

/** What is stored in Firestore. */
export interface RoadmapProgressDoc {
  roleId: string;
  /** Ids of the items the student checked, in the order they were checked. */
  checkedItems: string[];
  updatedAt: Timestamp;
}

/** What the app and the browser use. */
export interface RoadmapProgress {
  roleId: string;
  checkedItems: string[];
  /** ISO time of the last change, or null before the first checkbox. */
  updatedAt: string | null;
}

/** What the browser sends to tick or untick one item. */
export interface CheckItemInput {
  itemId: string;
  checked: boolean;
}

/** Numbers the tracker shows for one role. */
export interface ProgressSummary {
  done: number;
  total: number;
  /** 0 to 100, rounded down so 100 means everything is done. */
  percent: number;
  optionalCommitted: number;
  optionalTotal: number;
}

/** A student can't check more items than any roadmap has. Used by the Firestore rules too. */
export const MAX_CHECKED_ITEMS = 40;
