# Gym Tracker

[![Backend CI](https://github.com/danialco9/gym-tracker/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/danialco9/gym-tracker/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/danialco9/gym-tracker/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/danialco9/gym-tracker/actions/workflows/frontend-ci.yml)
[![End-to-end](https://github.com/danialco9/gym-tracker/actions/workflows/e2e.yml/badge.svg)](https://github.com/danialco9/gym-tracker/actions/workflows/e2e.yml)
[![CodeQL](https://github.com/danialco9/gym-tracker/actions/workflows/codeql.yml/badge.svg)](https://github.com/danialco9/gym-tracker/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/danialco9/gym-tracker)](https://github.com/danialco9/gym-tracker/releases)

Web app to log gym workouts, track body measurements and use data analysis to decide when to
change routines, exercises or intensity.

**[Live demo](https://gym-tracker-two-beta.vercel.app)** — press *Probar la demo* to sign in to an
account with 12 weeks of simulated training. No sign-up needed.

<p align="center">
  <img src="docs/screenshots/home.png" width="250" alt="Home: training streak and the strength ranking painted on the body">
  <img src="docs/screenshots/plan.png" width="250" alt="Today's plan: what to do with each exercise of the routine and why">
  <img src="docs/screenshots/workout.png" width="250" alt="Live workout: big buttons for weight and reps, and whether the set beats last time">
</p>
<p align="center">
  <img src="docs/screenshots/ranking.png" width="250" alt="Strength ranking: the body coloured by tier per zone, from Bronze to Master, without showing any weights">
  <img src="docs/screenshots/progress.png" width="250" alt="Progress: activity and the recommendation for the next session">
  <img src="docs/screenshots/picker.png" width="250" alt="Exercise picker with drawings, search, filters and recent exercises">
</p>
<p align="center">
  <img src="docs/screenshots/week.png" width="250" alt="Week plan on the home screen: the routine of each training day, the days already done and today's workout">
  <img src="docs/screenshots/milestones.png" width="250" alt="Strength milestones on the Progress tab: the round weights each lift reached for the first time">
  <img src="docs/screenshots/share.png" width="250" alt="Image card of a workout to share: duration, working sets, volume and the best sets">
</p>

> Personal project and portfolio piece. The interface is in Spanish; the code, commits and docs are
> in English. Open to anyone: each account sees only its own data, and the ranking
> compares you with gym-goers at large, never with other users.

## Install it on your phone

It is a web app (PWA): there is nothing to download from a store. Once added to the home screen it
opens full screen with its own icon, like any other app, and works without coverage.

**iPhone (Safari)**

1. Open https://gym-tracker-two-beta.vercel.app in **Safari**. On iOS, only an app added from
   Safari gets notifications.
2. Tap the **Share** button (*Compartir*, the square with an arrow). On iOS 26 it is behind the
   **•••** button next to the address bar.
3. Scroll down and tap **Add to Home Screen** (*Añadir a pantalla de inicio*). If *Open as Web App*
   (*Abrir como app web*) shows, leave it on.
4. Tap **Add** (*Añadir*), then open **Gym Tracker** from the home screen and sign in.
5. To be told when a rest ends with the phone locked, tap **Avisarme** on the rest bar during a
   workout and allow notifications. It needs iOS 16.4 or later and the app opened from the home
   screen, not from Safari.

**Android (Chrome)**

1. Open https://gym-tracker-two-beta.vercel.app in **Chrome**.
2. Tap **Install** (*Instalar*) if Chrome offers it below the address bar, or open the **⋮** menu
   and choose **Install app** (*Instalar aplicación*). On some phones it reads **Add to Home
   screen** (*Añadir a pantalla de inicio*).
3. Confirm, then open **Gym Tracker** from the home screen or the app drawer and sign in.
4. For the end-of-rest notice, tap **Avisarme** on the rest bar and allow notifications.

**Updates** install themselves: the app checks for a new version each time it opens. To uninstall,
remove it like any other app (long press on the icon).

## What it does

- **Live workout logging.** Mobile-first screen built for the gym floor: one exercise per card,
  swiped sideways (CSS scroll snap) and moving on by itself when its sets are done, big
  `±2.5 kg` / `±1 rep` buttons, a ring with the sets done, the previous performance of each
  exercise in view, and a hint when a set would beat your record. Each set is compared with the
  same set last time ("Superas la última vez"), with a one-tap target to beat it, and *Completar
  todas* ticks the rest of an exercise at once, with an undo. A rest bar above the bottom
  navigation follows each set, as long as your goal asks for, leaving the workout usable while it
  counts down, and it announces the next set of the exercise in hand. The draft is kept in
  `localStorage`, so a lost connection or a locked phone never loses a set.
- **Visual exercise picker.** A catalog of 229 exercises with line drawings, search, muscle and
  equipment filters and your recent exercises first; an info sheet animates the movement, and
  anything missing can be added as your own exercise. When a machine is taken mid-workout,
  *Cambiar* offers the closest exercises for the same muscle and swaps it in place, with the weight
  you lifted on it last time; sets already done stay with the original.
- **Training goal and today's plan.** Pick lose fat, build muscle, build strength or recomposition, and the app
  sets the rep ranges, effort (RIR, reps in reserve), rest and weekly volume to aim for. Opening a
  routine shows today's plan first: what to do with each exercise and why, and how the week's volume of its
  muscles compares with the goal. One tap starts the workout with the suggested weights.
- **Week plan.** The home screen opens on the week from Monday to Sunday: what each day holds and
  which were already trained. A short setup asks which days you train and lays a ready-made split
  on them (full body for 1–3 days, upper/lower for 4, push/pull/legs for 6), previewed day by day
  before anything is saved. A missed day can be moved or swapped for that date alone, without
  touching the usual week.
- **Training streak.** Days in a row with workouts, where one rest day does not break it.
- **Weekly overload summary.** The home screen says how many exercises trained this week beat the
  session before ("4 de 6 ejercicios superan la última vez"), judged set by set as during the
  workout, and lists which ones beat it, matched it or need a push.
- **Strength ranking.** For every exercise, the share of gym-goers you out-lift ("stronger than
  64 %"), from your best estimated 1RM against people of your own body weight, so light and heavy
  lifters compete on equal terms. The percentile gives a tier from Bronze to Master, per exercise and per
  body zone (chest, back, shoulders, arms, legs, core), painted on a body figure in the tier's
  colour. Each tier has a medal of its own, told apart by shape as well as colour: round, starred,
  scalloped and seal medals, then gem cuts and a crown for Máster. There is no list of people:
  everyone sees only their own standing.
- **Strength milestones.** Instead of points or badges, the round numbers a lift reaches for the
  first time: every 20 kg from 40 kg on bars, machines and cables, every 10 kg from 10 kg on
  dumbbells, and every 10 kg gained over the first session (5 kg on dumbbells). They are rare on
  purpose; saving a workout that earns one says so, and the Progress tab lists them all.
- **Share a workout.** Any recent workout turns into an image for WhatsApp or Instagram, drawn on a
  canvas in the phone: date, duration, working sets, volume, the heaviest exercises and the
  records and milestones of the day. It opens the phone's share sheet, or downloads where there is
  none.
- **Routines with per-set targets.** Each exercise carries ordered set rows (reps, weight, optional
  RIR), so pyramids and ramps are described exactly and prefill the next workout. Drag to reorder,
  with keyboard support.
- **Warm-ups worked out for you.** Starting a routine, the first multi-joint lift of each muscle
  comes with its warm-up ahead of the working sets: 40 % × 10, 60 % × 5 and 80 % × 3 of the first
  working weight, rounded to 2.5 kg and never under the empty bar. They rest a short minute, go by
  "C" instead of a number, and never count as volume or records.
- **Plate calculator.** On a barbell lift the open set says what to load on each side, *Por lado:
  25 + 5*, with the fewest plates, using the bar and plates of your own gym (set in your account).
  A weight the plates cannot make offers the closest ones that can.
- **Supersets and circuits.** In a routine, join two exercises (or more, for a circuit) with the
  button between them. In the workout their sets alternate: logging one moves straight on to the
  next exercise of the round, and the rest comes only once the round is done.
- **Logging a workout in plain language.** Type (or dictate with the phone keyboard) `prensa 4x10
  120, press banca 12,10,8 a 60 rir 2` and the server reads it into sets, matched against your
  exercise catalog. Numbers can be spoken as words too, which is what dictation produces: `tres
  series de diez en press banca con sesenta kilos`; and each set can carry its own weight:
  `sentadilla 100x5, 105x5, 110x3` or `60 por 10, 70 por 8 y 80 por 6`. It never saves on its own: the reading prefills the workout screen for you to
  review. Where the text genuinely fits more than one exercise - `press banca` is both the barbell
  and the dumbbell entry - it offers the candidates instead of guessing, since the wrong one
  quietly spoils the history.
- **Installable on the phone.** A PWA: added to the home screen it opens standalone, and the app
  shell is precached by a service worker, so it starts with no connection at all. Once you have
  signed in on that device it opens straight into the app offline, on the last session the server
  confirmed, instead of a login page it cannot submit. The API itself is never cached — a stale
  workout is worse than an honest error — so the screens say when they are offline. A workout
  finished with no coverage waits in a queue on the phone and is sent on its own when the
  connection returns; it carries a client id, so a retry after a lost answer is never saved twice.
  A locked phone freezes the page, so the end of a rest can also arrive as a Web Push sent by the
  API ("Avisarme" on the rest bar). An iPhone only allows that once the app is on its home screen,
  so there a card on the home screen and a line on the rest bar open a three-step install guide.
- **Body measurements and progress photos.** Quick weight entry plus an optional full set of
  measurements, with history and a weight trend chart. Progress photos sit next to it, with the
  first one beside the latest and the weight change between them. They never leave the phone:
  shrunk and stripped of their location data, they are kept in the browser (IndexedDB), not on
  the server.
- **Progress dashboard.** Estimated 1RM per exercise, weekly hard sets by muscle group, personal
  records and body weight trend. The volume tab opens on a body figure that fills each muscle as
  the week's hard sets reach the goal's range: grey below, green inside, orange above. Each
  exercise chart carries its trend a month ahead and says whether the lift is rising, flat or
  falling. A month calendar shades each day by its working sets, and tapping one opens that
  workout to edit or delete it.
- **Your data, in and out.** Workouts and measurements download as CSV laid out for a spreadsheet
  in Spanish (semicolons, decimal commas). Workouts from Strong, Hevy or this app's own CSV can be
  imported: a preview first, the exercises it cannot match picked by hand, and nothing imported
  twice.
- **Training recommendations.** The analytics engine compares the sets you actually did against the
  ones the routine planned: everything hit with 2 or more reps in reserve adds load to every
  planned set (keeping the pyramid shape), missed reps suggest holding, and a detected plateau suggests a deload. The load
  step depends on the equipment (2 kg dumbbells, 2.5 kg barbell, doubled for heavy leg lifts), and
  when it would be more than 10% of the weight, reps go up first, never past 12. With a training
  goal picked, the reps move too (double progression): one more rep per set until every set
  reaches 12, then a heavier weight worked out from the estimated max that brings the reps back
  to the bottom of the range, 6 on multi-joint lifts and 8 on single-joint ones (3 × 12 with
  60 kg becomes 3 × 6 with 70 kg). When even the next dumbbell is worth fewer reps than that, it
  is taken anyway, from as many reps as it allows and never fewer than 6, and they climb back one
  at a time. No suggestion asks for more than 12 reps: past that a set mostly adds fatigue. Every suggestion says why, and
  only exercises trained in the last four weeks get one. It also flags main muscles trained below
  10 or above 20 hard sets a week, counting a set as half for its secondary muscles.
- **Training blocks.** Optionally, train in 4–6 week blocks whose last week is a deload: the home
  screen shows the week of the block, and in the deload week today's plan halves the sets at the
  same weights with 3–4 reps in reserve, without touching the routine. Deload sessions are left
  out of the next recommendations, so a light week never reads as missed reps or a plateau. A new
  block starts on its own after the deload. The weekly target of sets per muscle climbs through the
  block, from the minimum of the goal's range in the first week to its maximum before the deload.
  When last week fell short of it, today's plan adds a set to the first exercise of that muscle.

## Architecture

```mermaid
flowchart LR
    U["📱 Browser<br/>React SPA"]
    subgraph edge["Static hosting"]
        V["Vercel / nginx<br/>serves the SPA<br/>rewrites /api"]
    end
    subgraph api["FastAPI service"]
        R["REST API<br/>cookie JWT auth<br/>rate limiting"]
        A["Analytics engine<br/>pandas + NumPy<br/>e1RM · volume · plateaus · forecasts"]
    end
    DB[("PostgreSQL<br/>SQLAlchemy + Alembic")]

    U -->|HTTPS| V
    V -->|"/api/*"| R
    R --> A
    A --> DB
    R --> DB
```

The SPA and the API are served from the same origin on purpose: the session JWT travels in an
`HttpOnly`, `Secure`, `SameSite=Lax` cookie, which a cross-site frontend could not send. In
production the web project on Vercel rewrites `/api` to a second Vercel project that runs the
FastAPI app as a function (no cold start of a sleeping container); in Docker Compose nginx does the
same.

## Stack

| Area | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, React Router, Recharts, vite-plugin-pwa |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0 (typed), Alembic, Pydantic |
| Data analysis | pandas, NumPy |
| Database | PostgreSQL 18 |
| Tooling | uv, Ruff, mypy, pytest · pnpm, oxlint, Prettier, Vitest |
| CI/CD | GitHub Actions (tests, end-to-end, production migrations, nightly demo reset) · Vercel (web and API) · Neon (database) |

## Repository layout

```
backend/    FastAPI service, analytics engine and production Dockerfile
frontend/   React single-page app, nginx image and Vercel config
e2e/        Playwright flows against the full stack
data/       Interim CSV training log
docs/       Deployment guide, image credits and README screenshots
docker-compose.yml   Full local stack (PostgreSQL, API, web)
```

## Getting started

### Run everything with Docker

Requirements: [Docker](https://docs.docker.com/get-docker/) with Compose.

```bash
docker compose up --build
```

Open http://localhost:8080 and press **Probar la demo**: the demo account comes with 12 weeks of
simulated training. The API docs are at http://localhost:8000/docs.

Compose starts PostgreSQL, the API (it applies the migrations and seeds the exercise catalog and the
demo account on start) and nginx serving the web app and proxying `/api`. It works without a `.env`
file; the defaults are for local use only (see `.env.example` to change passwords or ports).

### Develop with hot reload

Requirements: Docker, [uv](https://docs.astral.sh/uv/), Node.js 24 and pnpm.

```bash
cp .env.example .env          # then set POSTGRES_PASSWORD, GYM_DATABASE_URL and GYM_JWT_SECRET
docker compose up -d --wait db   # start only PostgreSQL

cd backend
uv sync
uv run alembic upgrade head   # create the database schema
uv run gym-admin create-user --email you@example.com
uv run uvicorn gym_tracker.main:create_app --factory --reload   # http://localhost:8000/docs
uv run gym-report             # training report from data/

cd ../frontend
pnpm install
pnpm dev                      # http://localhost:5173
```

### Checks

```bash
cd backend  && uv run ruff check . && uv run mypy . && uv run pytest
cd frontend && pnpm lint && pnpm test && pnpm build
```

Backend tests run against a real PostgreSQL started with testcontainers, so migrations and queries
are exercised the same way they run in production.

The end-to-end flows need the stack running, and drive a phone-sized browser through nginx, the API
and PostgreSQL with nothing mocked ([how a run is set up](e2e/README.md)):

```bash
GYM_RATE_LIMIT_ENABLED=false docker compose up -d --wait --build
cd e2e && pnpm install && pnpm exec playwright install chromium && pnpm test
```

### Contributing

Work happens on `develop` and reaches production through releases (Git Flow). Branch names, the
release steps and the commit style are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Engineering notes

A few decisions worth calling out:

- **Auth.** Passwords hashed with Argon2; the session JWT is stored in an `HttpOnly` cookie instead
  of `localStorage`, so a XSS bug cannot read it. Login and registration are rate limited
  (moving window, `429` with `Retry-After`). "Mantener la sesión iniciada" gives a week-long
  cookie that is reissued once a day while in use, so it only ends after a week of inactivity;
  without it the cookie is session-only and the token lasts 12 hours at most.
- **Schema migrations.** Alembic runs on container start, so a fresh database and a deployed one
  follow exactly the same path.
- **Analytics.** Estimated 1RM (Epley), weekly hard sets per muscle group and plateau detection live
  in a pure module fed either from the CSV log or from PostgreSQL, which keeps it testable without a
  web request.
- **Derived, never stored.** The streak, the ranking and the milestones are recomputed from the
  workout history on every request, so editing or deleting a workout can never leave them out of
  step with the log.
- **Forecasts that admit doubt.** A lift's trend is a Huber regression over its last eight weeks,
  written in NumPy: it fits like least squares near the line but gives a far-off session only a
  linear pull, so one bad day does not bend it. With fewer than four sessions, under two weeks of
  them or a month without the exercise there is no forecast, rather than a guess dressed up as a
  number.
- **Fair strength percentiles.** A lift is never ranked against the app's own users, who are too
  few to mean anything, but against gym-goers at large: the
  [Strength Level](https://strengthlevel.com/strength-standards) standards of 49 lifts, per
  sex and body weight (both sexes mixed while the sex is not given). Those come from lifters who
  log their lifts, so each level counts one step up: the typical gym-goer is their novice, with six
  months of training. That shift is this project's own estimate. Every other exercise borrows the
  standards of its closest lift (a cable fly the pec deck's, a lunge the Bulgarian split squat's),
  through a hand-set scale per exercise, because 1.5× body weight is little on a leg press but out
  of reach on a curl. Push-ups, pull-ups, dips, sit-ups and the like are ranked by the reps of a
  set without added weight, against Strength Level's rep standards; with added weight, by kilos.
  A zone's tier is the mean percentile of its exercises. Loaded sets above 12 reps count as 12,
  since Epley overrates long sets.
  Nobody sees anyone else's tier, weights, body weight or sex.
- **Typing and linting everywhere.** `mypy` on the backend and TypeScript `strict` on the frontend,
  both enforced in CI alongside the tests.

## Roadmap

- [x] Interim CSV training log and analytics engine (e1RM, PRs, weekly volume, weight trend, plateaus, progression)
- [x] App foundation: frontend shell, PostgreSQL in Docker, CI
- [x] Backend API foundation: models, migrations, cookie-based JWT auth, health check
- [x] Backend API: CRUD for exercises, routines, workouts and measurements; exercise catalog seed
- [x] Frontend: login and live workout logging (mobile first, last performance, rest timer, offline draft)
- [x] Account registration
- [x] Frontend: routines screen (create, edit, drag to reorder, per-set targets for pyramids and ramps)
- [x] Frontend: body measurements screen (quick weight entry, weight chart, history)
- [x] Progress analytics API (overview and per-exercise history) and demo account
- [x] Frontend: progress dashboard (recommendations, per-exercise charts, weekly volume, body weight)
- [x] Rate limiting on login and registration
- [x] Deployment setup: Vercel + Neon, public demo with nightly reset ([guide](docs/deployment.md)); the API moved from Render to Vercel to drop the cold start
- [x] One-command local stack with Docker Compose
- [x] End-to-end tests (Playwright) on the full stack, in CI
- [x] Screenshots in this README
- [x] Workout logging in plain language (rule-based reader, with the seam a language model plugs into)
- [ ] Language-model reading for the sentences the rules cannot reach
- [x] Installable PWA: standalone on the home screen, app shell precached, opens offline on the remembered session
- [x] Offline workout saving: a queue on the phone that syncs when the connection returns, deduplicated by a client id
- [x] Smarter recommendations: per-equipment load steps, reasons, weekly volume advice
- [x] Visual exercise picker: 229 exercises with drawings, filters, info sheet and custom exercises
- [x] "Remember me" session that ends after a week of inactivity
- [x] Training goal (lose fat, build muscle, build strength, recomposition) and today's plan per routine
- [x] Focus mode and swipeable exercise cards for the live workout
- [x] Daily training streak
- [x] Strength ranking by percentile, per exercise and per body zone, against gym-goers at large
- [x] API moved to Vercel: no more minute-long wake-up, migrations run from GitHub Actions
- [x] Animated exercise drawings in the live workout, and set and record animations
- [x] Rest bar that leaves the workout usable, and an end-of-rest Web Push for a locked phone
- [x] Ranking painted on a body figure, one colour per tier
- [x] Progressive overload in the workout: each set against the same set last time
- [x] Weekly volume on the body: each muscle fills up towards the goal's range of hard sets
- [x] *Completar todas*: tick the rest of an exercise at once, with an undo
- [x] Weekly overload summary on the home screen: how many exercises beat last time, and which
- [x] Effort as reps in reserve (RIR) instead of RPE, while logging, in goals, routines, recommendations and dictation
- [x] Training blocks (mesocycles) of 4–6 weeks that end in a deload week with half the sets
- [x] Volume that climbs through the block: a rising weekly target, and a set more where it falls short
- [x] Swap an exercise when the machine is taken, for the closest ones of the same muscle
- [x] Double progression in the rep range of the goal: more weight and fewer reps at the top of the range
- [x] Warm-up sets worked out from the first working set (40 %, 60 % and 80 %) on the multi-joint lifts
- [x] Plate calculator: what to load on each side of the bar, with the bar and plates of your gym
- [x] Supersets and circuits: exercises that alternate, with the rest only after the round
- [x] Install guide on the iPhone, which is also what unlocks the end-of-rest notification there
- [x] JavaScript split by route: no chunk over 500 kB, the main one about 130 kB gzipped
- [x] Week plan: the usual week, single-day changes and ready-made splits, set up in a few steps
- [x] Calendar of workouts with a heat map, and editing a saved workout from it
- [x] Export workouts and measurements to CSV, laid out for a spreadsheet in Spanish
- [x] Import workouts from a CSV of Strong, Hevy or this app, without duplicates
- [x] Progress photos kept only on the phone, the first next to the latest
- [x] Forecasts with a robust (Huber) trend in NumPy: where each lift will be in a month
- [x] Strength milestones instead of points or badges, celebrated when a workout is saved
- [x] Share a workout as an image, with its records and milestones
