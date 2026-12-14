@AGENTS.md

# Bus Management System

Electron + React 19 + SQLite (better-sqlite3, drizzle) desktop app that assigns school buses. UI uses Astryx components; follow the rules in `AGENTS.md`.

## Layout

- `src/main/{db,repositories,services,ipc}`: backend, TypeScript
- `src/preload`: typed `window.api` (`bus`, `route`, `stop`, `shift`, `data`, ...)
- `src/shared/types.ts`: types for both sides
- `src/renderer/src`: React UI, mostly JSX. New screens are TSX in `components/settings/`
- `assets/`: icon, images, fonts, voice clips, sample Excel files

## Commands

- `npm run dev`, `npm run typecheck`, `npm run build`
- `node scripts/check-sort.mjs`: sorter and Excel parser checks
- `npm run build && node scripts/test-routes-shifts.mjs`: drives the built app in a throwaway profile
- `npx eslint`: 2 errors in `AudioLibrary.jsx` are old; add no new ones
- `npx -p @astryxdesign/cli@0.7.17 astryx doctor --built .`: must not fail

## Data model

- Routes and stops are permanent geography and belong to no shift.
- Shifts hold timings, gender mode (`COMBINED`, `SEPARATED`, `AUTO`), default overload and `countsByGender`.
- `stop_configs` links a stop to a shift: active, boys, girls.
- `window.api.shift.routes(id)` builds the `{ name, stands, totalBoys, totalGirls? }` shape the assignment screens use.
- Shift key in the renderer is `String(shift.id)`; a merged pair is `"2+3"`.
- Never edit an existing migration; append a new one.

## Rules to keep

- Shifts come from the database. Do not hardcode shift names or ids. The only names are the editable seeds in `src/main/db/seed.ts`.
- Do not rewrite or re-case stand names: recorded voice clips match them.
- Do not change the bus assignment algorithm (`utils/busPacker.js`).
- Every multi-row write runs in one transaction.
- Commit or push only when asked, with no `Co-Authored-By` line.

## Excel import formats (first row is a header)

| Screen | Columns |
|---|---|
| Bus Management | bus number, capacity |
| Routes | stop, route |
| Shifts, shift records gender | stand, boys, girls, route |
| Shifts, total only | stand, students, route |
| Shifts, counts for existing stops | stop, boys, girls |

A stand/route import replaces that shift's counts only.

## Done so far (December 2026)

1. Rebuilt route and shift management, backend and UI, following the design in `github.com/raiyanruhan/schoolbusmanagement` (commit 85993b3, read-only reference, not the `runs`/`sessions` parts). Added Routes and Shifts tabs, connected Home, Manual, Automation, merged shifts, saved assignments and PDF export to database shifts, added `zod`. Pushed to `main` as `dac6bdd`..`99e11fd`. Local branch is `sqlite`, tracking `origin/main`; push with `git push origin HEAD:main`.
2. Removed the last hardcoded shift references (legacy preset key map, reset dialog text, README, Manual's starting overload).
3. Made upload files from the installed older app's database into `../excel-import/` (outside the repo, real school data, do not commit). Source: `%APPDATA%\school-bus-manager\data\schoolbus.db`. All five imported correctly into a fresh profile.

## Open items

- `GEMINI.md` shows as deleted in the working tree; the deletion was not made on purpose and was left uncommitted.
- The remote moved to `https://github.com/Jotirmoy69/BusSortingSystem.git`; `origin` still has the old URL.
- Shift settings are not in the Excel files and must be typed in. The old database has Morning Combined/30, Day Separated/40, College Combined/15. Day's school end time there is `03:20`, probably meant `15:20`.
- Still hardcoded: `AUTO` separates only above 5 boys and 5 girls; Manual's Merge starts with the last two shifts; school name in the PDF report.
- `AUTO` falls back to combined for the whole shift (not per route) when buses run short.
- Not tested: upgrading a database with old data (the migration drops old routes and stands), voice announcements, PDF export, display window, merged shifts, committing a manual assignment, loading saved assignments, "Delete all", the installer.
- The bus upload popup stays open after uploading (old behaviour).
