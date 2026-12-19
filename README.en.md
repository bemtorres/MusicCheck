# MusicCheck · English guide

[Guía en español](README.md) · [Community guide (Spanish)](comunidad/README.md) · [Roadmap (Spanish)](ROADMAP.md)

## Overview

MusicCheck is an Electron desktop application for music studios and producers. It indexes local audio files into a SQLite catalog, preserves your evaluation work across rescans, and gives you a fast three-panel workflow for listening and decision-making.

## Folders and web references

Select a registered folder in the sidebar. The Playlists, Filters and Artists sections collapse independently and remember their state. Enable YouTube in Settings to choose between a folder and a YouTube link under Add. A video or a full playlist appears as **one WEB entry** in the main catalog. The embedded player opens below the table and requires internet access. MusicCheck stores the link and review data. Web entries are excluded from LAN audio playback.

## Features

- **Local library scanning**
  - Recursive scan of a root folder.
  - Supported formats: `.mp3`, `.wav`, `.flac`, `.m4a`, `.ogg`.
  - Reads duration/bitrate/format metadata with `music-metadata`.
  - Extracts embedded cover art (when available) and caches it locally.
  - Detects moved files (fingerprint heuristic) and marks missing files without deleting your notes.

- **Track review workflow**
  - Status: `pending`, `approved`, `needs_work`, `rejected`.
  - 1–5 star score.
  - Production checklist (lyrics, vocals, beat, mix, master).
  - Producer notes and lyrics editor.
  - Artist profile fields (vocal range, genre, contact, notes).

- **Playlists**
  - Create, rename, and delete custom playlists.
  - Add/remove songs from the inspector or from the song context menu.
  - Manual ordering by drag & drop or move up/down controls.
  - Playlist order is persisted in SQLite and used by previous/next playback.

- **Playback**
  - Built-in player with seek, previous/next, and volume.
  - Secure local streaming through a custom `media://` protocol (supports HTTP Range).
  - Files outside registered library roots are blocked.

- **Desktop UX**
  - Three-panel layout (library/sidebar, song browser, inspector).
  - First-run studio introduction with four guided steps and a persistent “do not show again” option.
  - Brand banner summarizing the local catalog, review workflow, and LAN sessions.
  - Independent Electron settings window, separate from the LAN session controls.
  - Search and filters by status/artist.
  - Song context menu (right click): play, copy title/artist/path, reveal in file explorer, add to playlist.
  - Embedded cover art shown in the browser/inspector/player.
  - System tray controls (play/pause/next/previous/show).

- **Appearance & language**
  - Themes: Studio (dark), Light, Neon, Aurora, Sunset.
  - Neon border effects: Soft, Breath, Rainbow.
  - UI languages: Spanish, English, Portuguese.
  - Appearance/language preferences are saved locally.

- **LAN session (local network)**
  - Start a local session to share playback over your LAN.
  - Session info includes URL/QR/code (for local clients).

- **Local-first & safe**
  - Audio stays on disk.
  - SQLite database stored in Electron `userData`.
  - Strict Electron security defaults (`contextIsolation`, `sandbox`, no Node integration in renderer).

- **Backups and portability**
  - Export the catalog, reviews, artists, playlists, roots, and settings to a portable JSON backup.
  - Import a backup with confirmation and restore the local catalog without copying audio files.
  - Automatic startup backups are kept in `userData/backups` with the latest 10 copies retained.
  - Adding a previously unregistered folder can automatically import its `MusicCheck.mcheck` file and replace the current catalog. Export a backup first.

## Tech Stack

- **Desktop:** Electron
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React
- **Data/Media:** `better-sqlite3`, `music-metadata`
- **LAN/server utilities:** Express, WebSocket (`ws`), Bonjour/mDNS, QR code

## Requirements

- **Node.js 22.12+** (Node 22 or newer)
- npm

## Getting Started

Install dependencies:

```bash
npm install
```

Run in development (Vite + Electron):

```bash
npm run dev
```

Build production bundles:

```bash
npm run build
```

Run the built app with Electron:

```bash
npm start
```

Create installers:

```bash
npm run dist:win
npm run dist:mac
npm run dist:linux
```

> On first install, Electron downloads its binary. If your network blocks it, run `node node_modules/electron/install.js` with internet access.

### Windows PowerShell note

If PowerShell blocks `npm.ps1`, use `npm.cmd` (or run from `cmd`). If you use a portable Node install, prepend it to `PATH` in the same shell session:

```powershell
$env:Path = "C:\path\to\node;" + $env:Path
& npm.cmd run dev
```

## Project Structure

```text
dj/
├─ electron/                  # Main process (Electron + Node)
│  ├─ main.ts                 # App lifecycle, window, security, IPC wiring
│  ├─ preload.ts              # contextBridge API (window.musiccheck)
│  ├─ ipc.ts                  # Validated IPC handlers
│  ├─ db.ts                   # SQLite schema/migrations/queries
│  ├─ scanner.ts              # Recursive scan, metadata, cover extraction, sync
│  ├─ media.ts                # Secure media:// streaming (Range) + cached covers
│  ├─ tray.ts                 # System tray menu/state
│  ├─ server.ts               # LAN session server
│  └─ app-info.ts             # App/version/db path info
├─ shared/                    # Shared contracts (main/preload/renderer)
│  ├─ api.ts                  # MusicCheckApi interface
│  ├─ ipc.ts                  # IPC channel names
│  ├─ types.ts                # Domain types
│  └─ lan-protocol.ts         # LAN message/protocol types
├─ src/                       # Renderer (React)
│  ├─ components/             # UI (sidebar, browser, player, inspector, menus...)
│  ├─ components/inspector/   # Evaluation/Lyrics/Artist tabs
│  ├─ hooks/                  # Debounce/autosave helpers
│  ├─ i18n/                   # Locale core + translations (es/en/pt)
│  ├─ lib/                    # Formatting, status, media URLs, theme/equalizer
│  ├─ state/LibraryContext.tsx# Global app state/actions
│  ├─ main.tsx / App.tsx / index.css
│  └─ types/global.d.ts       # window.musiccheck typing
├─ scripts/                   # smoke/e2e test scripts
├─ index.html
├─ vite.config.mts
└─ package.json
```

## How It Works

### Scanning & sync

1. The user picks a root folder from the desktop dialog (main process).
2. The scanner walks subfolders iteratively and indexes supported audio files.
3. For each file, MusicCheck reads metadata and computes a lightweight fingerprint (size + first/last chunks).
4. Sync rules:
   - **Same path:** refresh technical metadata, keep review data (status, score, checklist, lyrics, notes).
   - **Same fingerprint/name and old path disappeared:** treat as moved (update path, keep review data).
   - **New file:** insert as `pending`.
   - **Missing file:** mark as `missing` (never delete the record).

Scan progress is reported to the UI, scans can be cancelled, and missing-file consolidation is skipped on cancellation.

### Data model (SQLite)

SQLite is created/migrated automatically (`user_version` migrations).

- `artists`: artist profile and notes
- `songs`: file metadata + review fields + checklist + cover path + missing/fingerprint
- `roots`: registered library folders
- `playlists` / `playlist_items`: custom playlists and persisted order (`position`)
- `settings`: app settings (e.g. active root)

Main review fields:
- Status: `pending | approved | needs_work | rejected`
- Score: `1..5` or `null`
- Checklist: `lyrics_ok`, `vocals_ok`, `beat_ok`, `mix_ok`, `master_ok`

### Secure media playback

Audio is served through a custom Electron protocol (`media://`):

- Registered before `app.whenReady()`.
- Only serves supported audio files inside registered roots.
- Supports byte ranges (`Range`) for seeking.
- Blocks path traversal / outside-root access.
- Cached cover images are served from the app's `userData/covers` directory via `media://cover/...`.

This avoids loading local files directly via `file://` in the renderer.

### Covers

- During scan, MusicCheck reads embedded artwork (when present).
- Covers are cached in `userData/covers`.
- The UI shows covers in the player/inspector/browser with a fallback icon when no image exists.

### Playlists

- Playlists are global (not tied to a single root).
- A song can belong to multiple playlists.
- Reordering updates persisted positions immediately.
- Removing a playlist does not delete songs or review data.

### Appearance, language, and settings

- Theme and neon effect selections are applied instantly and saved locally.
- Language can be switched from the settings menu (ES/EN/PT).
- Equalizer settings are available from the settings UI and persisted locally.

### Backup and restore

From **Settings → Data and backup**, you can export a portable JSON backup, import one after explicit confirmation, or create a local copy immediately. Backups include the catalog data and cached artwork when available. Audio files are never copied. MusicCheck also creates a startup backup under `userData/backups` and retains the latest 10. Switching between registered folders changes the active folder. A new folder with an existing `MusicCheck.mcheck` may replace the database contents. Keep the exported JSON and its adjacent `.covers` directory together.

### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Play / pause |
| `Ctrl + ← / →` | Previous / next track |
| `Enter` | Play selected row |
| `Double click` | Play row |

## Security

- Renderer isolation: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- The renderer only accesses a typed preload API (`window.musiccheck`).
- IPC handlers validate input.
- Navigation/window opening is restricted; external `http(s)` links open in the system browser.
- CSP is defined in `index.html`.
- Media protocol blocks unsupported files and paths outside registered roots.

## Data Location

The SQLite database is stored in Electron `userData`:

- **Windows:** `%APPDATA%\MusicCheck\musiccheck.db`
- **macOS:** `~/Library/Application Support/MusicCheck/musiccheck.db`
- **Linux:** `~/.config/MusicCheck/musiccheck.db`

Cached covers are stored under the same app data directory (`covers/`).

You can override the user data directory with `MUSICCHECK_USER_DATA` (useful for tests/dev isolation).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development (Vite + Electron). |
| `npm run start` | Run the built app with Electron. |
| `npm run typecheck` | TypeScript checks (`tsc --noEmit`). |
| `npm run build` | Typecheck + build renderer/main/preload. |
| `npm run smoke` | Smoke test for core DB/scanner (and playlist core flows). |
| `npm run test:e2e` | End-to-end test via CDP (build + launch + UI checks). |
| `npm run dist` | Build and package for the current platform. |
| `npm run dist:win` | Build Windows installer (NSIS). |
| `npm run dist:mac` | Build macOS package. |
| `npm run dist:linux` | Build Linux packages. |

For E2E against a packaged executable:

```powershell
$env:MUSICCHECK_EXE="C:\path\to\MusicCheck.exe"
npm run test:e2e
```

After building, run `node scripts/e2e.mjs --sidebar` to test folder switching or `node scripts/e2e.mjs --youtube` for web catalog integration. The YouTube test blocks remote content. Exiting fullscreen can time out intermittently.

## Notes / Known Limitations

- `better-sqlite3` runs in the main process (renderer has no SQL access).
- Search uses SQLite `LIKE` (accent-insensitive matching is limited).
- File-move detection uses a lightweight fingerprint heuristic (fast, but not cryptographic identity).
- Cancelled scans intentionally do not consolidate missing-file state.
- Some features may still be evolving (LAN session/client UX and packaging details).

## Troubleshooting

- **`npm run dev` / `npm run start` fails to build**: run `npm run typecheck` to see the exact error.
- **Electron binary download blocked**: run `node node_modules/electron/install.js` manually when you have network access.
- **Port 5173 in use**: Vite is configured with `strictPort: true`; stop the other process or change the port.
- **Windows PowerShell script policy**: use `npm.cmd` instead of `npm`.
