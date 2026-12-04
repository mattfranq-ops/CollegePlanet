/**
 * @jest-environment node
 */
import "@/tests/helpers/firestoreEmulator";
import { PUT } from "@/app/api/employer/jobs/[jobId]/skills/route";
import { createEmployerSession, EMPLOYER_COOKIE } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";
import { JobRepository } from "@/lib/repositories/jobRepository";
import { SEED_EMPLOYERS } from "@/lib/seed/employers";

const [owner, other] = SEED_EMPLOYERS;
let jobId = "";

async function put(skills: unknown, employer = owner) {
  const cookie = `${EMPLOYER_COOKIE}=${await createEmployerSession(employer)}`;
  const request = new Request("http://localhost/api", { method: "PUT", headers: { cookie }, body: JSON.stringify({ skills }) });
  return PUT(request, { params: Promise.resolve({ jobId }) });
}

beforeAll(async () => {
  const job = await new JobRepository(getDb()).createJob(owner, {
    title: "Data Intern",
    location: "Charlotte, NC",
    workMode: "Remote",
    employmentType: "Internship",
    description: "Help the team clean and chart survey data.",
    duties: ["Build charts"],
    requirements: ["Curiosity"],
    applyMethod: "link",
    applyTo: "https://example.com/apply",
  });
  jobId = job.id;
});

describe("Issue #9: edit skill requirements", () => {
  it("saves the owner's skills", async () => {
    const res = await put([{ name: "SQL", level: "Intermediate" }]);
    expect(res.status).toBe(200);
    expect((await new JobRepository(getDb()).getJob(jobId))!.skills).toEqual([{ name: "SQL", level: "Intermediate" }]);
  });

  it("rejects an invalid skill with 400", async () => {
    expect((await put([{ name: "SQL", level: "Wizard" }])).status).toBe(400);
  });

  it("does not let another employer change them", async () => {
    expect((await put([], other)).status).toBe(404);
  });
});
