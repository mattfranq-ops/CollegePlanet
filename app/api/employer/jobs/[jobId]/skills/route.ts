import { NextResponse } from "next/server";
import { errorResponse, readJson, unauthorized } from "@/lib/apiHelpers";
import { employerFromRequest } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";
import { JobRepository } from "@/lib/repositories/jobRepository";

type Params = { params: Promise<{ jobId: string }> };

/** PUT /api/employer/jobs/:jobId/skills  { skills: [{ name, level }] }: replace the skill requirements. */
export async function PUT(request: Request, { params }: Params) {
  const employer = await employerFromRequest(request);
  if (!employer) return unauthorized();
  try {
    const { jobId } = await params;
    const body = (await readJson(request)) as { skills?: unknown } | null;
    const job = await new JobRepository(getDb()).updateSkills(employer, jobId, body?.skills);
    return NextResponse.json({ ok: true, job });
  } catch (err) {
    return errorResponse(err);
  }
}
