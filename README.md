# School Bus Management System

A desktop application for managing school bus routes and assignments across any number of shifts. The app is built with Electron, React, Vite, and SQLite. It supports manual assignments, automatic allocation, a separate assignment display window, PDF export, and recorded or uploaded voice announcements.

## Capabilities

- **Shift management:** Add, rename, time and remove shifts in Settings. A fresh install starts with a few editable examples.
- **Manual assignments:** Select buses and stands, review assignments in a table, and edit or remove rows where the screen supports those actions.
- **Automatic assignments:** Generate assignments using the configured route, stand, bus, capacity, and shift data.
- **Preview window:** From Home, open a shift table in its own window for a second monitor or shared display. The table window receives the selected shift's assignments.
- **PDF export:** Export an assignment report as a PDF using the dedicated PDF action on Home.
- **Audio library:** Record from a microphone or upload audio; trim clips and adjust volume, speed, and pitch; assign clips to announcement words; search, preview, edit, and delete saved clips.
- **Spoken announcements:** Play a greeting, custom phrases, stand names, the word “Bus,” bus number digits, and gender phrases according to saved clips and assignment data.
- **Settings:** Configure buses, routes, stands, shift details, and audio clips.

## Requirements

- Windows desktop environment for the packaged application.
- Node.js and npm for development.
- Microphone access for recording audio.
- No database server is needed. Data is kept in a SQLite file (`data/bus.db`) in the app data folder.

## Development

Install dependencies:

```bash
npm install
```

Start Vite and Electron together:

```bash
npm run dev
```

Create a production web build:

```bash
npm run build
```

Launch the packaged build from the local production output:

```bash
npm start
```

Create a distributable installer:

```bash
npm run dist
```

## Main workflows

### Configure data

Open **Settings** to manage buses and shift-specific route or stand information. Confirm that each stand and bus is active and has correct capacity and gender details before assigning buses. Audio clips are stored in this device's browser IndexedDB and are separate from the SQLite route and bus data.

### Make assignments

Use **Manual** to choose a shift and assign buses directly. Use **Automatic** to run the allocation flow for the selected shift. Review the resulting table and correct any assignments that need manual changes.

### Show a shift on another screen

On Home, select the **eye/display** action, then choose a shift. The selected shift opens in a separate window. Closing that window returns the announcement play action to Home's selected shift. When a preview table is open, the Home play action should announce the assignments shown by that preview.

### Export a PDF

Use Home's dedicated **Export PDF** action, then select the shift to save. PDF export creates a file; it does not open the separate live assignment window.

### Configure and play audio

Open **Settings → Audio**. Record a clip or upload one, select its assignment type, trim the waveform, adjust volume/speed/pitch if needed, and save it. Saved clips can be searched by their label, previewed, edited, or deleted. Add at least a Greeting clip before playing announcements. Add the clips needed for the assignment words and numbers you expect the announcer to speak.

## Project layout

```text
src/main/db/             SQLite connection, schema and migrations
src/main/repositories/   Bus and route queries
src/main/services/       Windows, PDF report and auto-update
src/main/ipc/            Handlers the interface can call
src/preload/             The typed window.api bridge
src/shared/              Types shared by both sides
src/renderer/            React interface (pages, components, utilities)
assets/                  Icon, images, fonts, voice clips and sample Excel data
```

## Troubleshooting

- **The preview window shows no assignments:** close it and open it again from Home after selecting the intended shift; confirm that the shift has assignments.
- **The announcement has no sound:** confirm that a Greeting clip is saved, system volume is on, and the app has audio output permission. Check that each clip has a valid trim range and nonzero volume.
- **A word is skipped:** create a clip with the matching assignment label in Settings → Audio. Stand and bus number clips must match the displayed assignment values.
- **The microphone cannot record:** allow microphone access in Windows and restart the app if the permission was changed while it was open.
- **The PDF does not save:** choose a writable destination and check that the selected shift contains assignments.

## Tech stack

Electron, React 19, Vite, React Router, Tailwind CSS, Astryx UI, Framer Motion, TypeScript, SQLite (better-sqlite3, Drizzle), electron-vite, IndexedDB (`idb`), and WaveSurfer.js.
