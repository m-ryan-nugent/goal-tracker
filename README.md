# Goal Tracker

A simple, mobile-friendly goal tracking app built with Node.js, Express, SQLite, and vanilla HTML/CSS/JS. Log daily progress, upload weekly photos, and stay motivated with streaks.

## Features

- **Goals**: create, edit, delete goals with flexible target frequency (e.g., "Daily", "3x per week")
- **Entries**: log completed activity for a goal with optional duration and notes
- **Photos**: upload weekly progress photos with optional weight and notes
- **Streaks**: automatic streak tracking per goal (daily and weekly targets) with a grace period
- **Progress**: weekly summary of counts and total duration
- **History**: filterable view of all entries by goal
- **Clean UI**: tabs for Log, Progress, Streaks, Photos, History, and Goals

## Tech Stack

- **Backend**: Express (CommonJS), SQLite (via `sqlite3`)
- **Frontend**: vanilla HTML, CSS, and JS in `public/`
- **Uploads**: Multer (5MB limit) to `public/uploads/`
- **Dev tooling**: Nodemon

## Project Structure
```
├── Dockerfile
├── package.json
├── seed.js
├── server.js
├── database/                   # SQLite DB file (goals.db)
├── public/                     # Static frontend
│ ├── index.html
│ ├── css/styles.css
│ └── js/app.js
├── src/
│ ├── config/database.js        # DB initialization (tables + indexes)
│ ├── middleware/upload.js      # Multer config
│ ├── models/
│ │ ├── Entry.js
│ │ ├── Goal.js
│ │ ├── Photo.js
│ │ └── Streak.js
│ └── routes/
│ │ ├── entries.js
│ │ ├── goals.js
│ │ ├── photos.js
│ │ └── streaks.js
└── ...
```

## Getting Started

### Prerequisites
- Node.js 18+

### Install & Run
```Shell
npm install

#Start (production)
npm start

# or Start in dev (auto-reload)
npm run dev
```

The app runs on `http://localhost:3000` by default.

## Database

- SQLite file created at `database/goals.db`
- Tables are auto-created at startup from `src/config/database.js`
- Uploads are saved under `public/uploads/` (ensure this folder is writable)

### Tables

- `goals`: id, name, target_frequency, created_at
- `entries`: id, goal_id, date, completed, duration_mins, notes, created_at (unique on goal_id+date)
- `progress_photos`: id, week_start_date, file_path, notes, weight_lbs, created_at
- `streaks`: goal_id (unique), current_streak, longest_streak, last_completed_date, streak_start_date, grace_period_active, grace_period_date, updated_at

Indexes are created for frequently queried columns.

## API Reference

Base path: `/api/`

### Goals

- `GET /goals` — list goals
- `GET /goals/:id` — get a goal
- `POST /goals` — create `{ name, target_frequency }`
- `PUT /goals/:id` — update `{ name, target_frequency }`
- `DELETE /goals/:id` — delete

### Entries

- `GET /entries` — list all (optional `?limit=ALL|N`)
- `GET /entries/week` — entries for current week (Sun–Sat)
- `GET /entries/summary/week` — weekly counts per goal and total duration
- `POST /entries` — create `{ goal_id, date, completed, duration_mins?, notes? }`
- `DELETE /entries/:id` — delete

On create/delete, streaks are recalculated for the affected goal.

### Photos

- `GET /photos` — list all photos
- `GET /photos/weight-history` — list weight history
- `POST /photos` — multipart form-data:
- `photo` (file, required)
- `week_start_date` (YYYY-MM-DD, required)
- `weight_lbs` (number, optional)
- `notes` (string, optional)
- `PUT /photos/:id` — update `{ week_start_date, weight_lbs?, notes? }`
- `DELETE /photos/:id` — delete photo and file

### Streaks

- `GET /streaks` — all streaks with goal info
- `GET /streaks/summary` — streaks with motivational messages
- `GET /streaks/goal/:goalId` — get streak for goal
- `POST /streaks/recalculate/:goalId` — recalc for goal
- `POST /streaks/recalculate` — recalc for all
- `GET /streaks/calendar/:goalId?months=3` — calendar data for recent months

## Streaks Logic

Streaks are calculated per goal using entries (completed only, ignoring future-dated entries):

- **Daily goals**: consecutive days with at least one completed entry.
- Grace period: missing today does not immediately break the streak if yesterday is completed. Shows a warning; streak ends if both today and yesterday are missed.
- **Weekly goals (e.g., 3x/week, 5x/week)**: consecutive weeks meeting the target count.
- Weeks run Sun–Sat. If the current week hasnt met the target but last week did, grace period is active.
- Tracks both `current_streak` and `longest_streak`. Longest updates only when surpassed.
- Recalculated on entry add/delete, and available via API.

## Frontend Usage

- **Log Entry**: select a goal, set date, optional duration and notes, then log.
- **Progress**: view weekly summary and entries.
- **Streaks**: see current streaks, personal records, and a calendar of activity. Grace period shows a ⚠️ warning.
- **Photos**: upload a weekly photo with optional weight and notes.
- **History**: filter and browse all entries.
- **Goals**: create new goals and manage existing ones (edit/delete).

## Docker

Build and run with volume mounts for persistence:

```bash
docker build -t goal-tracker .

# Map ports and persist database/uploads
docker run --rm -p 3000:3000 \

-v "$PWD/database":/app/database \

-v "$PWD/public/uploads":/app/public/uploads \

goal-tracker
```

Healthcheck hits `/api/test`. Logs will show startup and port.

## Development

- `npm run dev` — start with auto-reload (nodemon)
- `npm run seed` — seed starter goals
- `npm run lint` — run eslint (if configured)

## Notes

- Upload size limited to 5MB (configured in `src/middleware/upload.js`)
- The database and uploads directories must be writable
- Port defaults to `3000`; override with `PORT` env variable