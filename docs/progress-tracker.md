# Roadmap progress tracker

Students check off the steps on each saved career roadmap and see their progress in a drop-down box at the top of the dashboard. Every checkmark is saved per student in Firestore, so it is still there after logging out and back in.

## What the student sees

- **A checkbox on every roadmap item.** Each saved role on the dashboard has a **Roadmap** section with its courses, certifications and milestones, plus an **Optional** group (recommended certifications and clubs). Checked items are crossed out.
- **A permanent tab** at the top center of the screen: `Progress 37% ⌄`. It is always visible.
- **Hovering the tab drops down a box.** The box holds:
  - the role name (a picker when the student saved more than one role),
  - the progress bar with the percent and "3 of 8 required steps done",
  - a section labeled **Optional** listing every optional item with a checkbox. When the student commits to one (checks it), it is shown crossed out, and the heading counts "2 of 5 committed".
- **The box goes back up** when the mouse leaves the tab and box (after a 0.25 s grace period so moving from the tab into the box doesn't close it).
- **The pin** in the top right of the box keeps it open. Click it again to unpin. The pin turns solid green when on, and is remembered in this browser.
- **Momentary feedback.** Whenever any checkbox changes, on the dashboard or in the box, the box drops down on its own for 2.5 seconds and the bar flashes:
  - **green** with "▲ progress" when a box is checked,
  - **red** with "▼ step undone" when a box is unchecked.
  The bar returns to its normal gold after 1.6 seconds.
- On touch screens (no hover), tapping the tab opens and closes the box. Keyboard users can Tab to it; the box opens while focus is inside it.

## How progress is counted

- **Required items** count toward the bar: the role's courses, its required certifications and its milestones. Percent = required items checked ÷ required items, rounded down, so 100% means everything is done.
- **Optional items** (recommended certifications and clubs) don't change the percent, so skipping them never makes a student look behind. They are counted separately under Optional.
- The items come from the Career Roadmap Planner prototype and live in `lib/roadmap/roadmapItems.ts`. Item ids such as `course:stat-200` and `cert:pl300` are what Firestore stores, so don't rename an id once students use it.

## Data

| Path | Fields |
| --- | --- |
| `users/{uid}/roadmapProgress/{roleId}` | `roleId`, `checkedItems` (ids, in the order checked), `updatedAt` |

- `ProgressRepository` (`lib/repositories/progressRepository.ts`) reads and writes it. A check runs in a transaction that also confirms the student saved the role.
- Removing a saved role deletes its progress document in the same batch.
- `firestore.rules`: only the owner may read or write, only those three fields, the id must match, and at most 40 items.

## API

| Request | Result |
| --- | --- |
| `GET /api/progress` | `{ ok, progress: { [roleId]: { roleId, checkedItems, updatedAt } } }` |
| `GET /api/progress/{roleId}` | `{ ok, progress }` for one role |
| `PUT /api/progress/{roleId}` with `{ "itemId": "cert:pl300", "checked": true }` | `200 { ok, progress }`; `400` item not on that roadmap or bad body; `404` role not saved; `401` not signed in |

The dashboard updates the checkbox immediately and sends the PUT in the background. If saving fails, the checkmark is undone and the error is shown.

## Diagrams

- Sequence: [`docs/uml/sequence-check-roadmap-item.puml`](uml/sequence-check-roadmap-item.puml)
- Classes: [`docs/uml/class-progress-tracker.puml`](uml/class-progress-tracker.puml)

## Test it by hand

1. `npm run emulators` (terminal 1), `npm run dev` (terminal 2), log in as `jalvarez` / `Roadmap-Ready-42!`.
2. Save **Data Analyst** if it isn't saved. A **Roadmap** checklist appears under it, and the **Progress 0%** tab sits at the top of the screen.
3. Check **STAT 200**. The box drops down, the bar fills to 12% and flashes green, then the box goes back up.
4. Uncheck it. The bar flashes red and drops to 0%.
5. Hover the tab. The box opens; move the mouse away and it closes.
6. Hover again and click the pin. Move away: the box stays. Check **Join Women in Data** under Optional: it is crossed out and "1 of 5 committed" shows.
7. Reload the page. Your checkmarks and the pin are still there. In the emulator UI (http://localhost:4000/firestore) open `users/s1/roadmapProgress/data-analyst`.
8. Click the pin again to unpin.

## Tests

- `tests/progress/roadmapProgress.test.ts`: roadmap items, percent math, input validation
- `tests/firestore/progressRepository.test.ts`: saving, unchecking, persistence across connections, per-student isolation, refusals, cleanup on role removal
- `tests/firestore/progressApi.test.ts`: `/api/progress` 200, 400, 404, 401
- `tests/progressTracker.test.tsx`: the tab, hover open/close, pin, green and red flash, auto drop-down, crossed-out optional items, undo on failure
- `tests/firestore/firestoreRules.test.ts`: the new `roadmapProgress` rule
