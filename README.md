# QuizForge

Proctored online exams: **MCQ, written answers and programming contests**, with separate teacher and
student portals, live monitoring and anti-cheat built in.

```
quiz-app/
├── server/   Express + TypeScript + Prisma + MySQL   (the API, port 4000)
└── web/      Next.js 14 + React + Tailwind           (the website, port 3000)
```

The browser only talks to `web/` (port 3000). `web/next.config.js` forwards every `/api/*` request to
the Express server, so cookies just work and you never need CORS while developing.

---

## 1. First-time setup

### a) Install MySQL 8
- Windows: install **MySQL Community Server 8.x** (or XAMPP / Laragon, which include MySQL).
- Create an empty database:
  ```sql
  CREATE DATABASE quizforge CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  ```

### b) Backend
```bash
cd server
npm install
copy .env.example .env        # (macOS/Linux: cp .env.example .env)
```
Edit `server/.env`:
```
DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/quizforge"
JWT_SECRET="any long random string"
TEACHER_SIGNUP_CODE="choose-your-own-code"      # people need this to register as teachers
```
Create the tables and the demo data:
```bash
npm run db:push     # creates all tables from prisma/schema.prisma
npm run db:seed     # demo teacher, 2 students and a demo exam (code DEMO24)
npm run dev         # API on http://localhost:4000/api/health
```

### c) Frontend (second terminal)
```bash
cd web
npm install
npm run dev         # http://localhost:3000
```

### Demo accounts (after `db:seed`)
| Portal  | ID        | Password     |
|---------|-----------|--------------|
| Teacher | `teacher` | `teacher123` |
| Student | `2203001` | `student123` |
| Student | `2203002` | `student123` |

Demo exam access code: **DEMO24**. Tip: sign in as the teacher in one browser and as a student in a
private/incognito window to watch the live monitor while you take the exam.

---

## 2. Features

**Teacher portal** (`/teacher/login`)
- Exam builder: MCQ (single or multiple answers), written questions, and programming problems with
  sample and hidden test cases, starter code, time limits and allowed languages.
- Quiz or contest mode, access code, duration, open/close window, question and option shuffling,
  live leaderboard.
- **Live monitor**: who is online, progress, time left and violations, plus an activity feed. Per-student
  controls: **Allow to continue / +Time / Pause / Submit / Reset**.
- Grading: MCQ and code are graded automatically. Written answers get marks and feedback, and any
  automatic score can be overridden.
- **Typing replay**: watch how every written or code answer was typed. Pastes are marked in red.
- **Integrity**: plagiarism radar (compares code by structure, so renamed variables still match) and a
  risk ranking per student.
- Analytics (average, median, distribution, question difficulty), CSV export, publish or hide results.

**Student portal** (`/student/login`)
- Join with a code, read the rules, then take the exam in a focused exam room.
- Autosave every 4 s, question navigator, mark for review, countdown.
- Code editor (CodeMirror) with **Run** on samples or custom input, and **Submit** to be judged on all tests.
- Results with per-question feedback once the teacher publishes them, plus the leaderboard.

## 3. Anti-cheat: what is detected

| Detected | How | Counts as violation? |
|---|---|---|
| Switching tab / minimising | `visibilitychange` | yes |
| Switching to another window/app | `window.blur` | yes |
| Leaving fullscreen | `fullscreenchange` | yes, if "Require fullscreen" is on |
| Second monitor | `screen.isExtended` (Chrome/Edge) | yes, if enabled |
| Opening the exam in another window/device | one session token per attempt (server) | yes, and the old window is cut off |
| Copy / paste / right-click / drag-drop | blocked and logged | logged only |
| DevTools shortcuts, Ctrl+P/S, PrintScreen | blocked and logged | logged only |
| DevTools docked open, split screen, offline | heuristics | logged only |
| Large pastes in the editor | typing timeline | shown in replay |
| Copying between students | similarity check | Integrity tab |

The teacher chooses what happens after **N warnings**: *Log only*, *Lock & wait for teacher*, or
*Auto-submit*. A locked student's screen unlocks by itself when the teacher presses **Allow to continue**.

Everything that matters is enforced **on the server**: one attempt per student, deadlines, session
tokens, the violation policy, and correct answers and hidden tests never being sent to the browser.
Browser-side detection is a strong deterrent, but no website can fully control a computer (a phone
camera or a second device can't be detected). For high-stakes exams, combine it with a supervised lab.

## 4. Running student code safely

`CODE_RUNNER="local"` compiles and runs code **on the server machine** (needs `python`, `gcc`/`g++`,
`node`, and `javac` for Java). That is fine for development and trusted labs, but student code can do
anything a normal program can. For real exams, run [Judge0](https://github.com/judge0/judge0) (Docker)
and set:
```
CODE_RUNNER="judge0"
JUDGE0_URL="http://localhost:2358"
```

## 5. API map (server/src/routes)

| Area | Routes |
|---|---|
| Auth (`auth.ts`) | `POST /api/auth/:portal/register|login|logout`, `GET /api/auth/:portal/me`, `PATCH /api/auth/:portal/password` |
| Teacher (`teacher.ts`) | `/api/teacher/dashboard`, `/exams` CRUD, `/exams/:id/status|results|duplicate|monitor|analytics|integrity|export.csv`, `/attempts/:id` (+ `/timeline/:q`, `/questions/:q`, `/resume`, `/lock`, `/submit`) |
| Student (`student.ts`) | `/api/student/dashboard`, `/exams/lookup`, `/exams/start`, `/attempts/:id/state|autosave|events|run|judge|submit|result`, `/exams/:id/leaderboard` |

Business logic lives in `server/src/services/` (`proctor.ts` = violation policy, `attempts.ts` =
submit/timeout, `grading.ts`, `judge.ts`, `runner/`, `similarity.ts`).

## 6. Useful commands

| Command (in `server/`) | What it does |
|---|---|
| `npm run dev` | API with auto-reload |
| `npm run db:push` | apply `schema.prisma` changes to MySQL |
| `npm run db:migrate` | same, but creates migration files (use once you have real data) |
| `npm run db:studio` | browse and edit the database in your browser |
| `npm run build && npm start` | production build |
