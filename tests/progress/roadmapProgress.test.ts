import { applyCheck, summarizeProgress, validateCheckInput } from "@/lib/roadmap/progress";
import { isRoadmapItem, roadmapFor, roadmapRoleIds } from "@/lib/roadmap/roadmapItems";
import { SEED_ROLES } from "@/lib/seed/data";
import { MAX_CHECKED_ITEMS } from "@/types/progress";

describe("Progress tracker: roadmap items", () => {
  it("has a roadmap for every seeded career role", () => {
    expect(roadmapRoleIds().sort()).toEqual(Object.keys(SEED_ROLES).sort());
  });

  it("gives every item a unique id and fits under the Firestore rules limit", () => {
    for (const roleId of roadmapRoleIds()) {
      const { items, required, optional } = roadmapFor(roleId)!;
      expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
      expect(items.length).toBeLessThanOrEqual(MAX_CHECKED_ITEMS);
      expect(required.length).toBeGreaterThan(0);
      expect(required.length + optional.length).toBe(items.length);
    }
  });

  it("puts required certs in the progress bar and recommended certs and clubs under Optional", () => {
    const { required, optional } = roadmapFor("data-analyst")!;
    expect(required.map((i) => i.id)).toEqual(expect.arrayContaining(["course:stat-200", "cert:pl300", "milestone:analytics-internship"]));
    expect(optional.map((i) => i.id)).toEqual(expect.arrayContaining(["cert:gda", "cert:tds", "club:data-science-club"]));
    expect(optional.every((i) => i.kind === "certification" || i.kind === "club")).toBe(true);
  });

  it("returns null for unknown roles and rejects ids from other roadmaps", () => {
    expect(roadmapFor("astronaut")).toBeNull();
    expect(roadmapFor("__proto__")).toBeNull();
    expect(isRoadmapItem("data-analyst", "cert:secplus")).toBe(false);
    expect(isRoadmapItem("data-analyst", 42)).toBe(false);
  });
});

describe("Progress tracker: counting progress", () => {
  it("counts only required items toward the percent", () => {
    const empty = summarizeProgress("data-analyst", []);
    expect(empty).toMatchObject({ done: 0, total: 8, percent: 0, optionalCommitted: 0, optionalTotal: 5 });

    const some = summarizeProgress("data-analyst", ["course:stat-200", "course:is-330", "club:women-in-data"]);
    expect(some).toMatchObject({ done: 2, percent: 25, optionalCommitted: 1 });
  });

  it("reaches 100% only when every required item is checked", () => {
    const required = roadmapFor("registered-nurse")!.required.map((i) => i.id);
    expect(summarizeProgress("registered-nurse", required.slice(1)).percent).toBeLessThan(100);
    expect(summarizeProgress("registered-nurse", required).percent).toBe(100);
  });

  it("ignores ids that aren't on the roadmap", () => {
    expect(summarizeProgress("data-analyst", ["cert:secplus", "made-up"]).done).toBe(0);
  });

  it("applyCheck adds once, removes, and keeps the order", () => {
    expect(applyCheck(["a"], "b", true)).toEqual(["a", "b"]);
    expect(applyCheck(["a", "b"], "a", true)).toEqual(["b", "a"]);
    expect(applyCheck(["a", "b"], "a", false)).toEqual(["b"]);
    expect(applyCheck([], "a", false)).toEqual([]);
  });
});

describe("Progress tracker: validating a checkbox request", () => {
  it("accepts a real item with a boolean", () => {
    expect(validateCheckInput("data-analyst", { itemId: "cert:pl300", checked: true })).toEqual({ ok: true, value: { itemId: "cert:pl300", checked: true } });
  });

  it.each([
    ["unknown role", "astronaut", { itemId: "cert:pl300", checked: true }],
    ["missing body", "data-analyst", null],
    ["checked not boolean", "data-analyst", { itemId: "cert:pl300", checked: "yes" }],
    ["item from another role", "data-analyst", { itemId: "cert:secplus", checked: true }],
  ])("rejects %s", (_label, roleId, body) => {
    expect(validateCheckInput(roleId, body).ok).toBe(false);
  });
});
