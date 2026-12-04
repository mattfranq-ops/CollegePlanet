# CollegePlanet

CollegePlanet helps UNC Charlotte students organize and track their academic progress in one place: pick a target career, see the courses, certifications and experience it takes, and follow a semester-by-semester roadmap.

**Sprint 1 Feature:** Student login ([Issue #1](https://github.com/mattfranq-ops/CollegePlanet/issues/1)).

**Sprint 2 Feature:** Save target roles to a Firestore database ([SumiranJ/CollegePlanet#3 Form Career Roadmap](https://github.com/SumiranJ/CollegePlanet/issues/3)). Setup: [docs/database-setup.md](docs/database-setup.md).

**Sprint 3 Features:** Security features (Securing credentials, password policies, login brute-force prevent) and employer job posting and skill requirement editing ([Issue #6](https://github.com/SumiranJ/CollegePlanet/issues/6)). Login security design and test steps: [docs/security.md](docs/security.md).

**Sprint 3 feature:** Roadmap progress tracker: a checkbox on every roadmap item, saved per student in Firestore, and a tab at the top of the dashboard that drops down a progress bar (flashes green for progress, red for an undone step), a pin to keep it open, and the role's optional items. Details: [docs/progress-tracker.md](docs/progress-tracker.md).

## Tech stack

- [Next.js 15](https://nextjs.org/) (App Router) with React 19 and TypeScript
- `bcryptjs` for password hashing, `jose` for signed session cookies (JWT, HS256)
- Firebase Firestore (Admin SDK on the server, Emulator Suite for development and tests)
- Jest and React Testing Library for tests

## Prerequisites

- Node.js 20 or newer (`node -v`)
- npm 10 or newer (`npm -v`)
- Java 11 or newer for the Firestore emulator (`java -version`)

## Run the app

```bash
git clone https://github.com/mattfranq-ops/CollegePlanet.git
cd CollegePlanet
npm install
cp .env.example .env     # then set FIREBASE_PROJECT_ID (see docs/database-setup.md)
npm run emulators        # terminal 1: Firestore 8085, Auth 9099, UI 4000
npm run seed             # terminal 2: load the career roles and demo logins
npm run dev              # terminal 2
```

Open http://localhost:3000. You will see the student login page. After logging in, save a target role on the dashboard; it is still there after you log out, restart the app, or restart the emulators (stop them with Ctrl+C so the data is saved).

### Demo accounts

| Username | Password | Name | Major |
| --- | --- | --- | --- |
| `jalvarez` | `Roadmap-Ready-42!` | Jordan Alvarez | Information Systems |
| `athompson` | `Roadmap-Ready-42!` | Aisha Thompson | Kinesiology |

These sample accounts are written to Firestore by `npm run seed`, which also clears any lockout on them. Only bcrypt hashes are stored. To make your own account, click **Create an account** on the login page.

### Optional: session secret

Sessions are signed with `SESSION_SECRET`. A development default is built in, so this step is optional locally. For a shared or deployed copy, create `.env.local`:

```bash
SESSION_SECRET=replace-with-a-long-random-string
```

## Run the tests

```bash
npm test          # starts a temporary Firestore emulator and runs every suite
npm run lint
```

Expected result: `Test Suites: 15 passed` and `Tests: 121 passed`, then `No ESLint warnings or errors`. If `npm run emulators` is already running, use `npm run test:jest` instead.

| Test file | What it checks |
| --- | --- |
| `tests/login.test.tsx` | The login form renders, rejects empty fields without calling the server, shows the server's error on wrong credentials, and redirects to `/dashboard` on success |
| `tests/firestore/savedRoleRepository.test.ts` | Issue #3 against the emulator: saving writes the documents, data survives a new client, update and remove, invalid input, unknown role, duplicate, not found |
| `tests/firestore/savedRolesApi.test.ts` | The `/api/saved-roles` routes: 201, 400 with field errors, 409, 404, 401 |
| `tests/firestore/firestoreRules.test.ts` | Security rules: own data only, no signed-out access, field checks, read-only catalog |
| `tests/savedRoles.test.tsx` | The dashboard form: field errors without a request, success message, server error |
| `tests/roadmapValidation.test.ts` | Target term and note validation rules |
| `tests/security/passwordPolicy.test.ts` | Sprint 3 password rules and sign-up validation |
| `tests/firestore/loginSecurity.test.ts` | Sprint 3 lockout (fake clock), CAPTCHA right/wrong/replayed/expired/tampered, duplicate accounts |
| `tests/firestore/signupApi.test.ts` | `POST /api/auth/signup` (400, 201, 409) and `GET /api/captcha` |
| `tests/signupForm.test.tsx` | The sign-up form: password checklist, field errors, CAPTCHA, success |
| `tests/progress/roadmapProgress.test.ts` | Progress tracker: roadmap items, percent math, checkbox input validation |
| `tests/firestore/progressRepository.test.ts` | Progress tracker against the emulator: save, uncheck, persistence, per-student, refusals, cleanup when a role is removed |
| `tests/firestore/progressApi.test.ts` | `/api/progress` routes: 200, 400, 404, 401 |
| `tests/progressTracker.test.tsx` | The tab and drop-down box: hover, pin, green/red flash, auto drop-down, crossed-out optional items, undo on failure |
| `tests/auth.test.ts` | Input validation rules, correct and incorrect credentials, signed sessions (including a tampered token), and the `POST /api/auth/login` responses (200 with cookie, 401, 400) |

## Test it by hand

1. Click **Log in** with both fields empty. You see "Enter your username and password."
2. Enter `jalvarez` and `WrongPassword1`. You see "Incorrect username or password."
3. Enter `jalvarez` and `Roadmap-Ready-42!`. You land on the dashboard with "Welcome, Jordan Alvarez".
4. Click **Log out**. You return to the login page.
5. Visit http://localhost:3000/dashboard while logged out. You are sent back to the login page.
6. Sprint 3: sign up, get a math CAPTCHA after 3 wrong passwords, and a 15-minute pause after 5. Steps in [docs/security.md](docs/security.md#test-it-by-hand).
7. Progress tracker: check roadmap items, hover the **Progress** tab, pin the box. Steps in [docs/progress-tracker.md](docs/progress-tracker.md#test-it-by-hand).

## How login works

1. `components/loginForm.tsx` checks the fields in the browser with `lib/validation.ts`, then sends `POST /api/auth/login`.
2. `app/api/auth/login/route.ts` validates again on the server. `authenticate()` in `lib/auth.ts` refuses a locked-out username (429), asks for a CAPTCHA after 3 failures, then checks the bcrypt hash stored in Firestore `accounts/{username}` and counts failures (`lib/security/loginLimiter.ts`).
3. On success it sets an HTTP-only `cp_session` cookie (8 hours) from `lib/session.ts` and returns `redirectTo: "/dashboard"`. On failure it returns 400 or 401 with an error message.
4. `app/dashboard/page.tsx` verifies the cookie on the server and sends anyone without a valid session back to `/`.
5. **Sign in with UNCC account** calls `app/api/auth/uncc/route.ts`, which replies that university SSO is not connected yet. Issue #1 lists it as optional.

## Project structure

```
app/
  page.tsx                 Login page
  signup/page.tsx          Create account (Sprint 3)
  dashboard/page.tsx       Protected dashboard
  api/auth/login/route.ts  POST: check credentials, set session cookie
  api/auth/logout/route.ts POST: clear session cookie
  api/auth/uncc/route.ts   GET: UNCC SSO placeholder (501)
  api/auth/signup/route.ts POST: create account with a CollegePlanet-only password
  api/captcha/route.ts     GET: new math CAPTCHA image + signed token
  api/progress/            GET progress; PUT /api/progress/{roleId} checks or unchecks an item
components/
  loginForm.tsx            Client-side login form (CAPTCHA, lockout countdown)
  signupForm.tsx           Sign-up form; passwordChecklist.tsx, captchaField.tsx
  campusHero.tsx           Login page heading
  roadmapChecklist.tsx     Checkbox list for one saved role's roadmap
  progressTracker.tsx      Top tab + drop-down box: progress bar, pin, Optional list
  useRoadmapProgress.ts    Checkbox state, saving, green/red pulse
lib/
  auth.ts                  Credential check with lockout and CAPTCHA
  security/                Password policy, login limiter, math CAPTCHA
  loginHandler.ts          POST /api/auth/login handler
  validation.ts            Shared form validation rules
  session.ts               Create and verify signed session cookies
  firebase/admin.ts        Firestore Admin SDK client (server only)
  repositories/            Data access: SavedRoleRepository, RoleCatalogRepository, AccountRepository, ProgressRepository
  roadmapValidation.ts     Saved-role validation shared by form and server
  roadmap/                 Roadmap items per role and progress math
  seed/                    Seed data and seeding function
app/api/saved-roles/       GET/POST and PATCH/DELETE saved roles
components/savedRoles.tsx  Dashboard "Your target roles" card
types/auth.ts              Shared types
types/roadmap.ts           Firestore document models
types/progress.ts          Roadmap items and progress models
scripts/                   seed.ts, emulators.mjs
firestore.rules            Security rules
docs/                      Database setup, login security, AI design review, UML, release notes
tests/                     Jest tests
```

## Development tools

- **GitHub Copilot** in VS Code was used during development.
- **Figma MCP server** is configured in `.mcp.json` and `mcp.json` (`https://mcp.figma.com/mcp`) so Copilot can read the [Figma prototype](https://www.figma.com/proto/HyoVyU61fFMM1yVerqXVEF/College-Planet-Prototype).

## Employer job listings (Sprint 3, issues #6 and #9)

Employers sign in at http://localhost:3000/employer. Demo accounts (created by `npm run seed`): `bloomhealth` and `northstarlabs`, password `Roadmap-Ready-42!`.
Students see the listings at `/dashboard/jobs`.

## AI Use Disclaimer
* **Job listings (issues #6 and #9):** Claude (Anthropic) generated the initial code and tests for employer login, job posting and editing, and skill requirements.
* ***Solution inquiry, and password inquiry** ClaudeAI was used while searching for examples and methods to implement the password complexity logic. Specifically with hints on how to ensure that, when two users have the same password, that it wouldn't cause any errors or bugs as the user experience flowed.


## Sources for student road-maps
* ***For this assignment, we used UNCC's career page**, https://career.charlotte.edu/students/explore-majors, for the building of the student road-maps for the career tracker.##*
