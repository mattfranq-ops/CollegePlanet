/**
 * @jest-environment node
 */
import "@/tests/helpers/firestoreEmulator";
import { POST as login } from "@/app/api/employer/login/route";
import { GET, POST } from "@/app/api/employer/jobs/route";
import { PATCH } from "@/app/api/employer/jobs/[jobId]/route";
import { createEmployerSession, EMPLOYER_COOKIE } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";
import { seedEmployers, SEED_EMPLOYERS } from "@/lib/seed/employers";
import { createSession, verifySession } from "@/lib/session";

const listing = {
  title: "User Researcher",
  location: "Charlotte, NC",
  workMode: "Hybrid",
  employmentType: "Internship",
  description: "Help the product team understand what patients need.",
  duties: ["Run interviews"],
  requirements: ["Clear writing"],
  applyMethod: "email",
  applyTo: "jobs@example.com",
};

function request(method: string, body?: unknown, cookie = "") {
  return new Request("http://localhost/api/employer", {
    method,
    headers: { "Content-Type": "application/json", cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const params = (jobId: string) => ({ params: Promise.resolve({ jobId }) });
let owner = "";
let other = "";

beforeAll(async () => {
  await seedEmployers(getDb());
  const [a, b] = SEED_EMPLOYERS;
  owner = `${EMPLOYER_COOKIE}=${await createEmployerSession(a)}`;
  other = `${EMPLOYER_COOKIE}=${await createEmployerSession(b)}`;
});

describe("Issue #6: employer job listings", () => {
  it("logs an employer in and rejects a wrong password", async () => {
    const good = await login(request("POST", { username: "bloomhealth", password: "Roadmap-Ready-42!" }));
    expect(good.status).toBe(200);
    expect(good.headers.get("set-cookie")).toContain(EMPLOYER_COOKIE);
    expect((await login(request("POST", { username: "bloomhealth", password: "wrong-password" }))).status).toBe(401);
  });

  it("creates a listing and lets only its owner edit it", async () => {
    const created = await POST(request("POST", listing, owner));
    expect(created.status).toBe(201);
    const { job } = await created.json();

    const edited = await PATCH(request("PATCH", { ...listing, title: "Senior Researcher" }, owner), params(job.id));
    expect(await edited.json()).toMatchObject({ ok: true, job: { title: "Senior Researcher", employerId: "e1" } });

    const stolen = await PATCH(request("PATCH", { ...listing, title: "Hacked" }, other), params(job.id));
    expect(stolen.status).toBe(404);
  });

  it("returns 401 without an employer session, even with a student token", async () => {
    expect((await GET(request("GET"))).status).toBe(401);
    const student = await createSession({ id: "s1", username: "jalvarez", name: "J", email: "j@charlotte.edu", major: "IS" });
    expect((await POST(request("POST", listing, `${EMPLOYER_COOKIE}=${student}`))).status).toBe(401);
  });

  it("does not accept an employer token as a student session", async () => {
    expect(await verifySession(await createEmployerSession(SEED_EMPLOYERS[0]))).toBeNull();
  });
});
