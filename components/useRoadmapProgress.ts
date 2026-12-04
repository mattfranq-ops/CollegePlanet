"use client";

import { useCallback, useRef, useState } from "react";
import { applyCheck } from "@/lib/roadmap/progress";
import type { RoadmapProgress } from "@/types/progress";

/** The last checkbox change, so the tracker can flash green (progress) or red (regress). */
export interface ProgressPulse {
  roleId: string;
  itemId: string;
  direction: "progress" | "regress";
  /** Changes on every click, so two clicks in a row both flash. */
  key: number;
}

export type ProgressMap = Record<string, RoadmapProgress>;

type ApiResult = { ok: boolean; error?: string; progress?: RoadmapProgress };

/**
 * Checkbox state for every saved role. Updates the screen right away, saves to Firestore through
 * PUT /api/progress/:roleId, and undoes the change if saving fails.
 */
export function useRoadmapProgress(initial: ProgressMap = {}) {
  const [progress, setProgress] = useState<ProgressMap>(initial);
  const [pulse, setPulse] = useState<ProgressPulse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only the newest request per role may overwrite the screen, so fast clicks can't flicker back.
  const latest = useRef<Record<string, number>>({});
  const counter = useRef(0);

  const setChecked = useCallback((roleId: string, itemId: string, checked: boolean) => {
    const apply = (isChecked: boolean) =>
      setProgress((map) => {
        const current = map[roleId] ?? { roleId, checkedItems: [], updatedAt: null };
        return { ...map, [roleId]: { ...current, checkedItems: applyCheck(current.checkedItems, itemId, isChecked) } };
      });

    apply(checked);
    setError(null);
    counter.current += 1;
    const requestId = counter.current;
    latest.current[roleId] = requestId;
    setPulse({ roleId, itemId, direction: checked ? "progress" : "regress", key: requestId });

    void (async () => {
      let result: ApiResult;
      try {
        const res = await fetch(`/api/progress/${encodeURIComponent(roleId)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ itemId, checked }),
        });
        result = (await res.json()) as ApiResult;
        if (!res.ok) result = { ...result, ok: false };
      } catch {
        result = { ok: false, error: "Could not reach the server. Your checkmark wasn't saved." };
      }
      if (!result.ok || !result.progress) {
        apply(!checked);
        setError(result.error ?? "Your checkmark wasn't saved. Try again.");
        return;
      }
      if (latest.current[roleId] === requestId) {
        setProgress((map) => ({ ...map, [roleId]: result.progress! }));
      }
    })();
  }, []);

  /** Forget a role's progress after the student removes the saved role. */
  const forgetRole = useCallback((roleId: string) => {
    setProgress((map) => {
      const next = { ...map };
      delete next[roleId];
      return next;
    });
  }, []);

  return { progress, pulse, error, setChecked, forgetRole, clearError: () => setError(null) };
}
