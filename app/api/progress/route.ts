import { NextResponse } from "next/server";
import { errorResponse, studentFromRequest, unauthorized } from "@/lib/apiHelpers";
import { repositories } from "@/lib/repositories";

/** GET /api/progress: the signed-in student's checked roadmap items, keyed by role id. */
export async function GET(request: Request) {
  const student = await studentFromRequest(request);
  if (!student) return unauthorized();
  try {
    const progress = await repositories().progress.listProgress(student.id);
    return NextResponse.json({ ok: true, progress });
  } catch (err) {
    return errorResponse(err);
  }
}
