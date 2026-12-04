import { NextResponse } from "next/server";
import { errorResponse, readJson, studentFromRequest, unauthorized } from "@/lib/apiHelpers";
import { repositories } from "@/lib/repositories";

type Params = { params: Promise<{ roleId: string }> };

/** GET /api/progress/:roleId: checked items for one saved role. */
export async function GET(request: Request, { params }: Params) {
  const student = await studentFromRequest(request);
  if (!student) return unauthorized();
  try {
    const { roleId } = await params;
    const progress = await repositories().progress.getProgress(student.id, roleId);
    return NextResponse.json({ ok: true, progress });
  } catch (err) {
    return errorResponse(err);
  }
}

/** PUT /api/progress/:roleId  { itemId, checked }: tick or untick one roadmap item. */
export async function PUT(request: Request, { params }: Params) {
  const student = await studentFromRequest(request);
  if (!student) return unauthorized();
  try {
    const { roleId } = await params;
    const progress = await repositories().progress.setItemChecked(student.id, roleId, await readJson(request));
    return NextResponse.json({ ok: true, progress });
  } catch (err) {
    return errorResponse(err);
  }
}
