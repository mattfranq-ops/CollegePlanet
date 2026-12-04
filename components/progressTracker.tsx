"use client";

import { useEffect, useId, useRef, useState } from "react";
import { summarizeProgress } from "@/lib/roadmap/progress";
import { roadmapFor } from "@/lib/roadmap/roadmapItems";
import type { SavedRole } from "@/types/roadmap";
import type { ProgressMap, ProgressPulse } from "@/components/useRoadmapProgress";

interface Props {
  savedRoles: SavedRole[];
  progress: ProgressMap;
  pulse: ProgressPulse | null;
  onChange: (roleId: string, itemId: string, checked: boolean) => void;
}

/** How long the box stays down on its own after a checkbox changes. */
export const PEEK_MS = 2500;
/** How long the progress bar stays green or red. */
export const FLASH_MS = 1600;
/** Small delay before closing, so moving the mouse from the tab into the box doesn't close it. */
const CLOSE_DELAY_MS = 250;
const PIN_KEY = "collegeplanet.progressPinned";

/**
 * The progress tracker: a tab that always sits at the top of the screen. Hovering it drops down a
 * box with the progress bar and the role's optional items. The box goes back up when the mouse
 * leaves, unless the pin is on. Whenever a checkbox changes anywhere on the page, the box drops down
 * for a moment and the bar flashes green (progress) or red (regress).
 */
export default function ProgressTracker({ savedRoles, progress, pulse, onChange }: Props) {
  const boxId = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [flash, setFlash] = useState<ProgressPulse | null>(null);
  const [pinned, setPinned] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Remember the pin between visits (this browser only).
  useEffect(() => {
    try {
      if (window.localStorage.getItem(PIN_KEY) === "1") setPinned(true);
    } catch {
      /* storage blocked: start unpinned */
    }
  }, []);

  function togglePin() {
    setPinned((was) => {
      try {
        window.localStorage.setItem(PIN_KEY, was ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !was;
    });
  }

  // A checkbox changed: show that role, drop the box for a moment and flash the bar.
  useEffect(() => {
    if (!pulse) return;
    setSelected(pulse.roleId);
    setFlash(pulse);
    setPeeking(true);
    const peek = setTimeout(() => setPeeking(false), PEEK_MS);
    const clear = setTimeout(() => setFlash(null), FLASH_MS);
    return () => {
      clearTimeout(peek);
      clearTimeout(clear);
    };
  }, [pulse]);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

  function enter() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setHovered(true);
  }
  function leave() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      setHovered(false);
      setTapped(false);
    }, CLOSE_DELAY_MS);
  }

  const open = pinned || hovered || focused || tapped || peeking;

  const role = savedRoles.find((r) => r.roleId === selected) ?? savedRoles[0];
  const checkedItems = role ? progress[role.roleId]?.checkedItems ?? [] : [];
  const summary = role ? summarizeProgress(role.roleId, checkedItems) : null;
  const optional = role ? roadmapFor(role.roleId)?.optional ?? [] : [];
  const checked = new Set(checkedItems);
  const flashing = flash && role && flash.roleId === role.roleId ? flash.direction : null;

  return (
    <div
      className={`tracker${open ? " open" : ""}${pinned ? " pinned" : ""}`}
      data-testid="progress-tracker"
      onMouseEnter={enter}
      onMouseLeave={leave}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="tracker-shade" id={boxId} aria-hidden={!open} inert={!open}>
        <div className="tracker-box" role="region" aria-label="Roadmap progress">
          <div className="tracker-head">
            <div>
              <p className="eyebrow">Your progress</p>
              {savedRoles.length > 1 ? (
                <select
                  aria-label="Show progress for"
                  value={role?.roleId}
                  onChange={(e) => setSelected(e.target.value)}
                  className="tracker-role"
                >
                  {savedRoles.map((r) => (
                    <option key={r.roleId} value={r.roleId}>
                      {r.roleTitle}
                    </option>
                  ))}
                </select>
              ) : (
                <strong className="tracker-role">{role ? role.roleTitle : "No target role yet"}</strong>
              )}
            </div>
            <button
              type="button"
              className={`pin${pinned ? " on" : ""}`}
              aria-pressed={pinned}
              aria-label={pinned ? "Unpin progress box" : "Pin progress box open"}
              title={pinned ? "Unpin" : "Pin open"}
              onClick={togglePin}
            >
              <PinIcon />
            </button>
          </div>

          {role && summary ? (
            <>
              <div
                className={`bar${flashing ? ` flash-${flashing}` : ""}`}
                role="progressbar"
                aria-label={`${role.roleTitle} progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={summary.percent}
                data-direction={flashing ?? undefined}
              >
                <span className="fill" style={{ width: `${summary.percent}%` }} />
                {flashing && <i className="glow" key={flash!.key} aria-hidden="true" />}
              </div>
              <p className="bar-caption">
                <strong>{summary.percent}%</strong> · {summary.done} of {summary.total} required steps done
                {flashing && (
                  <span className={`change ${flashing}`} aria-hidden="true">
                    {flashing === "progress" ? "▲ progress" : "▼ step undone"}
                  </span>
                )}
              </p>

              {optional.length > 0 && (
                <section className="tracker-optional" aria-labelledby={`${boxId}-optional`}>
                  <h3 id={`${boxId}-optional`}>
                    Optional <span>{summary.optionalCommitted} of {summary.optionalTotal} committed</span>
                  </h3>
                  <ul>
                    {optional.map((item) => {
                      const isChecked = checked.has(item.id);
                      return (
                        <li key={item.id} className={isChecked ? "committed" : undefined}>
                          <label>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => onChange(role.roleId, item.id, e.target.checked)}
                              aria-label={`Commit to ${item.label}`}
                            />
                            <span className="item-label">{isChecked ? <s>{item.label}</s> : item.label}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          ) : (
            <p className="muted">Save a target role below to start tracking your progress.</p>
          )}
        </div>
      </div>

      <button
        type="button"
        className="tracker-tab"
        aria-expanded={open}
        aria-controls={boxId}
        onClick={() => setTapped((t) => !t)}
      >
        <span>Progress</span>
        {summary && <span className="tab-percent">{summary.percent}%</span>}
        <svg className="chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      <p className="sr-only" aria-live="polite">
        {flashing && summary ? `${flashing === "progress" ? "Progress" : "Step undone"}: ${summary.percent}% done` : ""}
      </p>
    </div>
  );
}

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M14.5 3.5l6 6-2.2.8-3.6 3.6.4 4.6-1.6 1.6-4-4-5 5H3.5v-1l5-5-4-4 1.6-1.6 4.6.4 3.6-3.6z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}
