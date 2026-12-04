import { NextResponse } from "next/server";
import { errorResponse, readJson, unauthorized } from "@/lib/apiHelpers";
import { employerFromRequest } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";
import { JobRepository } from "@/lib/repositories/jobRepository";

type Params = { params: Promise<{ jobId: string }> };

/** PATCH /api/employer/jobs/:jobId: edit a listing you created. */
export async function PATCH(request: Request, { params }: Params) {
  const employer = await employerFromRequest(request);
  if (!employer) return unauthorized();
  try {
    const { jobId } = await params;
    const job = await new JobRepository(getDb()).updateJob(employer, jobId, await readJson(request));
    return NextResponse.json({ ok: true, job });
  } catch (err) {
    return errorResponse(err);
  }
}
