import { NextResponse } from "next/server";
import { errorResponse, readJson, unauthorized } from "@/lib/apiHelpers";
import { employerFromRequest } from "@/lib/employerSession";
import { getDb } from "@/lib/firebase/admin";
import { JobRepository } from "@/lib/repositories/jobRepository";

/** GET /api/employer/jobs: the signed-in employer's listings. */
export async function GET(request: Request) {
  const employer = await employerFromRequest(request);
  if (!employer) return unauthorized();
  try {
    return NextResponse.json({ ok: true, jobs: await new JobRepository(getDb()).listJobsByEmployer(employer.id) });
  } catch (err) {
    return errorResponse(err);
  }
}

/** POST /api/employer/jobs: post a new listing. */
export async function POST(request: Request) {
  const employer = await employerFromRequest(request);
  if (!employer) return unauthorized();
  try {
    const job = await new JobRepository(getDb()).createJob(employer, await readJson(request));
    return NextResponse.json({ ok: true, job }, { status: 201 });
  } catch (err) {
    return errorResponse(err);
  }
}
