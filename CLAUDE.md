@AGENTS.md

# Bus Management System

Electron + React 19 + SQLite (better-sqlite3, drizzle) desktop app that assigns school buses. UI uses Astryx components; follow the rules in `AGENTS.md`.

## Layout

- `src/main/{db,repositories,services,ipc}`: backend, TypeScript
- `src/preload`: typed `window.api` (`bus`, `route`, `stop`, `shift`, `data`, ...)
- `src/shared/types.ts`: types for both sides
- Planner screens (`pages/Manual.jsx`, `pages/Automation.jsx`, `components/planner/PlannerFrame.jsx`) follow the three-panel layout of `schoolbusmanagement`. There is no overload control on them; overload comes from shift settings.
- `src/renderer/src`: React UI, mostly JSX. New screens are TSX in `components/settings/`
- `assets/`: icon, images, fonts, voice clips, sample Excel files

## Commands

- `npm run dev`, `npm run typecheck`, `npm run build`
- `node scripts/check-sort.mjs`: sorter and Excel parser checks
- `npm run build && node scripts/test-routes-shifts.mjs`: drives the built app in a throwaway profile
- `npx eslint`: no errors; add none
- `npx -p @astryxdesign/cli@0.7.17 astryx doctor --built .`: must not fail

## Data model

- Routes and stops are permanent geography and belong to no shift.
- Shifts hold timings, gender mode (`COMBINED`, `SEPARATED`, `AUTO`), default overload and `countsByGender`.
- `stop_configs` links a stop to a shift: active, boys, girls.
- `window.api.shift.routes(id)` builds the `{ name, stands, totalBoys, totalGirls? }` shape the assignment screens use.
- Shift key in the renderer is `String(shift.id)`; a merged pair is `"2+3"`.
- Never edit an existing migration; append a new one.

## Timetable mode

- Second mode beside Classic (`localStorage` "app.mode"); same data. Screen is `pages/Timetable.jsx`, board is `components/timetable/Board.jsx`.
- `utils/timetable.js` plans a day: one table per shift for both trips, a bus is booked for the route's round trip plus 5 minutes, second trips must be back by the shift's "back at school" time.
- A bus is identified by its number (`bus.id ?? bus.number`); buses from the database have no `id`.
- Dated plans are in `localStorage` "timetable.plans". Classic mode's `assignments` are the tables of one date of these plans (`context.planDate`), so both modes stay in step. Route round trip uses `inboundMinutes`/`outboundMinutes`, 40 when empty.
- Announcements and `components/RouteSheet.tsx` share rows from `shared/routeSheet.ts`, so both have the same order.

## Voice announcements

- Follows `raiyanruhan/schoolbusmanagement`: one greeting, one clip per route (each stop marked on its waveform), one per bus, one each for boys, girls and mixed.
- Clips are webm files in `userData/data/audio`, served as `audio-file://`; tables `audio_clips` and `route_stop_timestamps`.
- `main/engine/announcementBuilder.ts` turns assigned buses into playback steps; UI is in `components/audio/` (howler, wavesurfer.js).
- Saving a new route clip deletes that route's stop marks. Skipped stops are cut out of playback.
- Clips from the old per-word library are no longer read.

## Moving data

- Settings → Maintenance: "Export all data" / "Restore from backup", one `.busbackup` JSON file (database rows, audio, localStorage). Restore replaces everything. A new table must be added to `TABLES` in `main/services/backupService.ts`.
- Settings → Audio: "Export audio folder" / "Upload audio folder", same layout as `assets/audio`.

## Rules to keep

- Shifts come from the database. Do not hardcode shift names or ids. The only names are the editable seeds in `src/main/db/seed.ts`.
- Do not rewrite or re-case stand names: announcements match assigned stands to route stops by name.
- Assignment is `utils/routePlanner.js`: exact split of each route in stop order, seeded search for which bus serves it. Same data must give the same result. Change it only when asked, and run `node scripts/check-sort.mjs` after.
- A shift's overload is the extra allowed on the largest bus; smaller buses get the same share of seats (`busLimit`).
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

1. Rebuilt route and shift management, backend and UI, following the design in `github.com/raiyanruhan/schoolbusmanagement` (commit 85993b3, read-only reference, not the `runs`/`sessions` parts). Added Routes and Shifts tabs, connected Home, Manual, Automation, merged shifts, saved assignments and PDF export to database shifts, added `zod`. Pushed to `main` as `dac6bdd`..`99e11fd`. Local branch is `main`; plain `git push` works.
2. Removed the last hardcoded shift references (legacy preset key map, reset dialog text, README, Manual's starting overload).
3. `assets/data/` holds the school's real upload files and `assets/audio/` its recordings (35 clips and `manifest.json`), generated from `%APPDATA%\school-bus-manager\data\`. Stops are listed in the order the route recordings speak them.
4. Loading both into a fresh profile: import buses and routes, then the shift files, then Settings → Audio → "Upload audio folder" and pick `assets/audio`.

## Open items

- The mixed-gender clip was empty at the source and is missing; shifts that do not separate boys and girls cannot be announced until it is recorded.
- `GEMINI.md` shows as deleted in the working tree; the deletion was not made on purpose and was left uncommitted.
- Shift settings are not in the Excel files and must be typed in. The old database has Morning Combined/30, Day Separated/40, College Combined/15. Day's school end time there is `03:20`, probably meant `15:20`.
- Still hardcoded: `AUTO` separates only above 5 boys and 5 girls; Manual's Merge starts with the last two shifts; school name in the PDF report.
- `AUTO` falls back to combined for the whole shift (not per route) when buses run short.
- Not tested: upgrading a database with old data (the migration drops old routes and stands), announcements with real recordings or a real microphone, PDF export, display window, merged shifts, committing a manual assignment, loading saved assignments, "Delete all", the installer.
- The bus upload popup stays open after uploading (old behaviour).
