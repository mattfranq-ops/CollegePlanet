import { NextResponse } from "next/server";
import { EMPLOYER_COOKIE } from "@/lib/employerSession";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/employer", request.url), { status: 303 });
  response.cookies.delete(EMPLOYER_COOKIE);
  return response;
}
