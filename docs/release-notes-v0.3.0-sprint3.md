# v0.3.0-sprint3 (draft)

> Draft release notes. Create the GitHub release with tag `v0.3.0-sprint3` after every teammate's Sprint 3 commit is on `main`.

## Highlights

- **Create an account with a CollegePlanet-only password.** New `/signup` page with a live password checklist and strength bar. Passwords need 12+ characters, upper and lower case, a number and a symbol, and can't contain the student's name, username, email or school words like "UNCC" and "Niner". Students confirm it isn't their NinerNET password.
- **Brute-force protection.** 5 wrong passwords in 15 minutes pauses login for that username for 15 minutes (doubling on repeat). The server answers 429 with `Retry-After`, and the form counts down.
- **Math CAPTCHA.** Required on sign-up and on login after 3 failed attempts. Self-hosted: no Google or Cloudflare account needed.
- **Roadmap progress tracker.** Every item on a saved role's roadmap has a checkbox, saved per student in Firestore. A permanent **Progress** tab at the top of the dashboard drops down a box on hover with the progress bar and an **Optional** list; committed optional items are crossed out. The bar flashes green when a box is checked and red when one is unchecked, and the box drops down on its own for a moment after each change. A pin keeps the box open.

## What's new

- `accounts`, `loginAttempts` and `captchaUsed` Firestore collections, closed to all clients in `firestore.rules`
- `AccountRepository`, `LoginLimiter`, `CaptchaService` and the password policy (`lib/security/`, `lib/repositories/accountRepository.ts`)
- API: `POST /api/auth/signup`, `GET /api/captcha`; `POST /api/auth/login` now returns `captchaRequired`, `attemptsLeft` and 429 lockouts
- Demo accounts moved from code into Firestore (seeded by `npm run seed`) with the new demo password `Roadmap-Ready-42!`
- UML: `docs/uml/sequence-secure-login.png`, `docs/uml/class-login-security.png`
- `docs/security.md`: design, CAPTCHA options compared, limits and future work
- `users/{uid}/roadmapProgress/{roleId}` collection with its own rule, `ProgressRepository`, roadmap items per role (`lib/roadmap/`), `GET /api/progress` and `GET`/`PUT /api/progress/{roleId}`; removing a saved role also removes its progress
- `docs/progress-tracker.md` and UML `docs/uml/sequence-check-roadmap-item.puml`, `docs/uml/class-progress-tracker.puml`

## Fixes

- `npm run seed` points at `scripts/seed.ts` again and loads `.env`

## Testing

- `npm test` runs 121 Jest tests in 15 suites against the Firestore emulator, including lockout timing with a fake clock and CAPTCHA replay/tamper checks, and the progress tracker's hover, pin and green/red flash
- `npm run lint` passes with no warnings

## Contributors

<!-- One line per teammate with their commit, e.g. "@mattfranq-ops: login security core" -->
