/**
 * @jest-environment node
 */
import { openTestDb, uniqueUserId } from "@/tests/helpers/firestoreEmulator";
import { ProgressRepository } from "@/lib/repositories/progressRepository";
import { SavedRoleRepository } from "@/lib/repositories/savedRoleRepository";
import { RepositoryError } from "@/lib/repositories/errors";
import { seedDatabase } from "@/lib/seed/seed";

// Integration tests for the roadmap progress tracker against the Firestore emulator (no mocks).
const conn = openTestDb();
const progress = new ProgressRepository(conn.db);
const savedRoles = new SavedRoleRepository(conn.db);
const nextYear = new Date().getFullYear() + 1;

const student = (id: string) => ({ id, username: "jalvarez", name: "Jordan Alvarez", major: "Information Systems", email: "j@charlotte.edu" });

async function studentWithRole(label: string, roleId = "data-analyst") {
  const userId = uniqueUserId(label);
  await savedRoles.saveRole(student(userId), { roleId, targetTerm: `Fall ${nextYear}` });
  return userId;
}

beforeAll(async () => {
  await seedDatabase(conn.db);
});

afterAll(async () => {
  await conn.close();
});

describe("Progress tracker: saving checkboxes in Firestore", () => {
  it("stores a checked item at users/{uid}/roadmapProgress/{roleId}", async () => {
    const userId = await studentWithRole("check");
    const result = await progress.setItemChecked(userId, "data-analyst", { itemId: "course:stat-200", checked: true });
    expect(result.checkedItems).toEqual(["course:stat-200"]);
    expect(result.updatedAt).not.toBeNull();

    const raw = await conn.db.doc(`users/${userId}/roadmapProgress/data-analyst`).get();
    expect(raw.data()).toMatchObject({ roleId: "data-analyst", checkedItems: ["course:stat-200"] });
  });

  it("keeps progress after a fresh connection (like logging in again)", async () => {
    const userId = await studentWithRole("persist");
    await progress.setItemChecked(userId, "data-analyst", { itemId: "cert:pl300", checked: true });
    await progress.setItemChecked(userId, "data-analyst", { itemId: "club:women-in-data", checked: true });

    const other = openTestDb();
    try {
      const reloaded = await new ProgressRepository(other.db).listProgress(userId);
      expect(reloaded["data-analyst"].checkedItems).toEqual(["cert:pl300", "club:women-in-data"]);
    } finally {
      await other.close();
    }
  });

  it("unchecking removes the item, and checking twice stores it once", async () => {
    const userId = await studentWithRole("uncheck");
    await progress.setItemChecked(userId, "data-analyst", { itemId: "cert:pl300", checked: true });
    await progress.setItemChecked(userId, "data-analyst", { itemId: "cert:pl300", checked: true });
    expect((await progress.getProgress(userId, "data-analyst")).checkedItems).toEqual(["cert:pl300"]);
    await progress.setItemChecked(userId, "data-analyst", { itemId: "cert:pl300", checked: false });
    expect((await progress.getProgress(userId, "data-analyst")).checkedItems).toEqual([]);
  });

  it("returns an empty list for a role with nothing checked", async () => {
    const userId = await studentWithRole("empty");
    expect(await progress.getProgress(userId, "data-analyst")).toEqual({ roleId: "data-analyst", checkedItems: [], updatedAt: null });
    expect(await progress.listProgress(userId)).toEqual({});
  });

  it("keeps each student's progress separate", async () => {
    const a = await studentWithRole("a");
    const b = await studentWithRole("b");
    await progress.setItemChecked(a, "data-analyst", { itemId: "course:is-330", checked: true });
    expect((await progress.getProgress(b, "data-analyst")).checkedItems).toEqual([]);
  });

  it("refuses roles the student hasn't saved and items that aren't on the roadmap", async () => {
    const userId = await studentWithRole("refuse");
    await expect(progress.setItemChecked(userId, "ux-designer", { itemId: "course:des-210", checked: true })).rejects.toMatchObject({ code: "not-found" });
    await expect(progress.setItemChecked(userId, "data-analyst", { itemId: "cert:secplus", checked: true })).rejects.toBeInstanceOf(RepositoryError);
    await expect(progress.setItemChecked(userId, "data-analyst", { itemId: "cert:pl300" })).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("deletes the progress when the student removes the saved role", async () => {
    const userId = await studentWithRole("remove");
    await progress.setItemChecked(userId, "data-analyst", { itemId: "cert:pl300", checked: true });
    await savedRoles.removeSavedRole(userId, "data-analyst");
    expect((await conn.db.doc(`users/${userId}/roadmapProgress/data-analyst`).get()).exists).toBe(false);
  });
});
