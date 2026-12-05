import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebase/admin";
import { CaptchaService } from "@/lib/security/captcha";

export const dynamic = "force-dynamic";

/** GET: a new math CAPTCHA image and its signed token (Sprint 3). */
export async function GET() {
  try {
    const challenge = await new CaptchaService(getDb()).createChallenge();
    return NextResponse.json({ ok: true, ...challenge }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("CAPTCHA could not be created:", err);
    return NextResponse.json({ ok: false, error: "We couldn't load the math question. Try again in a moment." }, { status: 503 });
  }
}
