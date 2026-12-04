/**
 * @jest-environment node
 */
import { uniqueUserId } from "@/tests/helpers/firestoreEmulator";
import { getDb } from "@/lib/firebase/admin";
import { seedDatabase } from "@/lib/seed/seed";
import { createSession, SESSION_COOKIE } from "@/lib/session";
import { POST as saveRole } from "@/app/api/saved-roles/route";
import { GET as listProgress } from "@/app/api/progress/route";
import { PUT } from "@/app/api/progress/[roleId]/route";

// The progress tracker API, end to end against the emulator.
const nextYear = new Date().getFullYear() + 1;
let cookie = "";

function request(method: string, body?: unknown, withCookie = true) {
  return new Request("http://localhost/api/progress", {
    method,
    headers: { "Content-Type": "application/json", ...(withCookie ? { cookie } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const params = (roleId: string) => ({ params: Promise.resolve({ roleId }) });

beforeAll(async () => {
  await seedDatabase(getDb());
  const token = await createSession({ id: uniqueUserId("progress-api"), username: "jalvarez", name: "Jordan Alvarez", email: "j@x.edu", major: "IS" });
  cookie = `${SESSION_COOKIE}=${token}`;
  await saveRole(request("POST", { roleId: "cybersecurity-analyst", targetTerm: `Spring ${nextYear}` }));
});

describe("/api/progress", () => {
  it("PUT checks an item and GET returns it", async () => {
    const res = await PUT(request("PUT", { itemId: "cert:secplus", checked: true }), params("cybersecurity-analyst"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, progress: { roleId: "cybersecurity-analyst", checkedItems: ["cert:secplus"] } });

    const list = await (await listProgress(request("GET"))).json();
    expect(list.progress["cybersecurity-analyst"].checkedItems).toEqual(["cert:secplus"]);
  });

  it("PUT with checked false unchecks it", async () => {
    await PUT(request("PUT", { itemId: "course:sec-300", checked: true }), params("cybersecurity-analyst"));
    const res = await PUT(request("PUT", { itemId: "course:sec-300", checked: false }), params("cybersecurity-analyst"));
    expect((await res.json()).progress.checkedItems).not.toContain("course:sec-300");
  });

  it("returns 400 for an item from another roadmap and 404 for a role that isn't saved", async () => {
    const bad = await PUT(request("PUT", { itemId: "cert:nclex", checked: true }), params("cybersecurity-analyst"));
    expect(bad.status).toBe(400);
    const notSaved = await PUT(request("PUT", { itemId: "cert:nclex", checked: true }), params("registered-nurse"));
    expect(notSaved.status).toBe(404);
  });

  it("returns 401 without a session cookie", async () => {
    const res = await PUT(request("PUT", { itemId: "cert:secplus", checked: true }, false), params("cybersecurity-analyst"));
    expect(res.status).toBe(401);
    expect((await listProgress(request("GET", undefined, false))).status).toBe(401);
  });
});
