# Login security (Sprint 3)

Sprint 3 hardens the student login from Sprint 1 with three features:

1. **A password made just for CollegePlanet.** Students create an account on `/signup` with a new password that has to meet strength rules. They are told, and must confirm, that it is not their NinerNET/school password.
2. **Brute-force protection.** After 5 wrong passwords in 15 minutes the username is locked for 15 minutes (30, then 60 if it keeps happening).
3. **A simple CAPTCHA.** A math question drawn as an image, required on sign-up and on login after 3 failed attempts.

All three are enforced on the server. The browser checks are only there to give quick feedback.

## 1. CollegePlanet-only password

| Rule | Why |
| --- | --- |
| 12 to 128 characters | Length matters most for strength (NIST SP 800-63B recommends allowing long passphrases) |
| Uppercase, lowercase, number and symbol | Course requirement for "reasonable strength", and it blocks all-lowercase dictionary words |
| Can't contain the username, email name or the student's name | Those are the first things an attacker tries |
| Not on the common-password list, no "UNCC", "Niner", "NinerNET", "Charlotte", "CollegePlanet" or "password", no 4 repeated characters | Catches the most-guessed passwords and the school-themed ones students tend to reuse |
| Confirm password must match | Prevents typos locking the student out |
| Checkbox: "This is a new password I made for CollegePlanet. It is not my NinerNET or school password." | We can't see a student's school password, so we ask them to confirm, and the school-word rule catches the obvious reuse |

Code: `lib/security/passwordPolicy.ts` (rules, shared by the form and the server), `lib/security/commonPasswords.ts`, `validateSignupInput()` in `lib/validation.ts`, `app/api/auth/signup/route.ts`, `components/signupForm.tsx`, `components/passwordChecklist.tsx`.

Sign-up also requires a UNC Charlotte email (`@charlotte.edu` or `@uncc.edu`), and usernames and emails must be unique. The password is hashed with bcrypt (cost 12) and only the hash is stored, in `accounts/{username}`. The plain password is never stored or logged.

**Honest limit:** no website can prove a student didn't reuse a password from somewhere else. Real apps add a check against known breached passwords with the free [Have I Been Pwned Pwned Passwords API](https://haveibeenpwned.com/API/v3#PwnedPasswords) (it uses k-anonymity, so the password never leaves the server). That is listed as future work below.

## 2. Limited login attempts (lockout)

| Setting (`LOGIN_LIMITS` in `lib/security/loginLimiter.ts`) | Value |
| --- | --- |
| CAPTCHA required after | 3 failed attempts |
| Lockout after | 5 failed attempts within 15 minutes |
| First lockout | 15 minutes |
| Each later lockout before a successful login | Doubles, up to 60 minutes |
| Successful login | Clears the counter |

How it works:

- Failures are stored per username in Firestore at `loginAttempts/{username}` and updated in a transaction, so the limit holds across tabs, server restarts and several server instances (an in-memory counter would reset every time the dev server reloads).
- While locked, the server refuses **even the correct password** and returns HTTP 429 with a `Retry-After` header. The login button shows a countdown.
- When 2 or fewer attempts remain, the form warns the student ("2 attempts left before login is paused for 15 minutes").
- Unknown usernames are counted the same way and get the same "Incorrect username or password." message. An unknown username is also checked against a dummy bcrypt hash, so it takes as long as a real one. Neither the message nor the timing tells an attacker which usernames exist.

**Trade-off:** locking by username means someone could lock a classmate out on purpose by typing wrong passwords. The lock is short, the CAPTCHA slows this down, and the student isn't harmed beyond waiting. Big sites add per-IP limits and email unlock links; see future work.

## 3. CAPTCHA: options and what we picked

| Option | How it works | Needs | Good | Bad |
| --- | --- | --- | --- | --- |
| **Google reCAPTCHA v2** ("I'm not a robot" box) | Google's script shows the checkbox or image puzzles; our server verifies the result with Google's API | A Google reCAPTCHA admin account, a site key and a secret key in `.env`, internet access | Very strong, familiar | Outside account and keys for every teammate, sends visitor data to Google, can't run offline or in Jest tests without mocking |
| **Google reCAPTCHA v3** (invisible score) | Scores each request 0.0 to 1.0 in the background | Same as v2 | No puzzle for users | Harder to demo (nothing visible), you choose the score threshold |
| **Cloudflare Turnstile** / **hCaptcha** | Similar to reCAPTCHA, more privacy-friendly | A Cloudflare or hCaptcha account and keys | Free, privacy-friendly, has test keys | Still an outside account and network calls |
| **Self-built math CAPTCHA** (our choice) | Server picks a question like "7 + 4 = ?", draws it as an image, and checks the answer | Nothing extra | No accounts or keys, works offline with the emulator, easy to test and explain | Weaker than the big services against a determined bot |

**We picked the self-built math CAPTCHA** because it fits a class project: nobody needs to sign up for anything, it works the same on every teammate's laptop and in the automated tests, and every line of it can be explained in a demo. `lib/security/captcha.ts` is small enough that swapping in Turnstile or reCAPTCHA later only means replacing `CaptchaService.verify()`.

How ours resists cheating:

- The question is drawn as **SVG line strokes with random wobble, tilt and noise lines**, not as `<text>`, so a script can't read "7 + 4" out of the page.
- The browser gets a **signed token** (HS256 JWT) holding a random challenge id, a 5-minute expiry and an **HMAC of the answer**, never the answer itself. Changing the token breaks the signature.
- Each challenge works **once**: `verify()` records the challenge id in `captchaUsed/{id}` with Firestore `create()`, which fails if it already exists. A right or wrong check both use it up, so the form loads a new question after every attempt.
- The CAPTCHA is skipped on the first 3 login attempts so students who type their password right don't see it.

**Accessibility limit:** an image-only CAPTCHA is hard for blind students. The image has alt text explaining what to do and there's a "New question" button. A production app should offer an audio or alternative challenge (reCAPTCHA and Turnstile have these built in).

Code: `lib/security/captcha.ts`, `app/api/captcha/route.ts`, `components/captchaField.tsx`.

## Data and rules

| Collection | Holds | Client access (`firestore.rules`) |
| --- | --- | --- |
| `accounts/{username}` | uid, username, school email, name, major, bcrypt `passwordHash`, timestamps | None |
| `loginAttempts/{username}` | `failures`, `windowStart`, `lockedUntil`, `lockouts` | None |
| `captchaUsed/{challengeId}` | `usedAt`, `expiresAt` | None |

Only the Next.js server (Admin SDK) reads and writes these. Optional clean-up in the real database: add a Firestore TTL policy on `captchaUsed.expiresAt` (Firebase console > Firestore > TTL) so used challenges delete themselves.

Diagrams: [`docs/uml/sequence-secure-login.png`](uml/sequence-secure-login.png) and [`docs/uml/class-login-security.png`](uml/class-login-security.png) (PlantUML sources next to them).

## Demo accounts

Both demo accounts now use the password **`Roadmap-Ready-42!`**, which meets the new rules. `npm run seed` writes them to `accounts/` and clears their lockouts, so re-run it if you lock yourself out while testing.

## Test it by hand

1. `npm run emulators` (terminal 1), `npm run seed` and `npm run dev` (terminal 2), open http://localhost:3000.
2. Click **Create an account**. Type the password `Niner2026kdoan`: the checklist shows what's missing and **Create account** lists the errors.
3. Use a strong password such as `Ledger-Lantern-58!`, tick the checkbox, answer the math question, click **Create account**. You land on the dashboard. Log out.
4. Log in with the new username and a wrong password three times. The math question appears with "2 attempts left".
5. Two more wrong passwords (answering the question each time). The form says login is paused and the button counts down from 15:00. The right password is refused until then.
6. The Emulator UI at http://localhost:4000/firestore shows `accounts`, `loginAttempts` and `captchaUsed`.

## Automated tests

| Test file | Covers |
| --- | --- |
| `tests/security/passwordPolicy.test.ts` | Every password rule, strength meter, sign-up field validation |
| `tests/firestore/loginSecurity.test.ts` | CAPTCHA after 3 failures, lockout after 5, correct password refused while locked, lock ends after 15 minutes, doubling lockout, window reset, unknown usernames, 429 + `Retry-After`; CAPTCHA right/wrong/replayed/expired/tampered, no answer in the image or token; duplicate username/email |
| `tests/firestore/signupApi.test.ts` | `POST /api/auth/signup`: 400 weak password, 400 wrong CAPTCHA, 201 with bcrypt hash and session, 409 taken username; `GET /api/captcha` |
| `tests/firestore/firestoreRules.test.ts` | No client can read or write the security collections |
| `tests/signupForm.test.tsx`, `tests/login.test.tsx` | The forms: live checklist, field errors, CAPTCHA shown and sent, lockout countdown, sign-up link |

The lockout tests use a fake clock, so they check the 15-minute rules instantly.

## Future work

- Check new passwords against Have I Been Pwned's Pwned Passwords range API.
- Per-IP rate limit on `/api/auth/login` and `/api/auth/signup` to stop one machine trying many usernames.
- "Forgot password" and "change password" with an emailed link, and an email to the student when their account gets locked.
- Audio CAPTCHA alternative, or switch to Cloudflare Turnstile for production.
- Real UNCC single sign-on (SAML/Shibboleth) as an option, which would remove the separate password entirely.
