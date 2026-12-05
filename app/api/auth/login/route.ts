import { makeLoginHandler } from "@/lib/loginHandler";

/** POST: check credentials (with lockout and CAPTCHA, Sprint 3) and set the session cookie. */
export const POST = makeLoginHandler();
