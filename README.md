# MusicCheck

Desktop app for reviewing and managing a music production catalog locally.  
Scan a folder, listen to tracks, rate them, track production status, keep lyrics/notes, and organize songs into playlists — without uploading audio anywhere.

---

## English

### Overview

MusicCheck is an Electron desktop application for music studios and producers. It indexes local audio files into a SQLite catalog, preserves your evaluation work across rescans, and gives you a fast three-panel workflow for listening and decision-making.

### Features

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
  - Each selected library folder can keep a `MusicCheck.mcheck` project sidecar loaded automatically when the folder is opened.

### Tech Stack

- **Desktop:** Electron
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React
- **Data/Media:** `better-sqlite3`, `music-metadata`
- **LAN/server utilities:** Express, WebSocket (`ws`), Bonjour/mDNS, QR code

### Requirements

- **Node.js 22.12+** (recommended: Node 22)
- npm

### Getting Started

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

#### Windows PowerShell note

If PowerShell blocks `npm.ps1`, use `npm.cmd` (or run from `cmd`). If you use a portable Node install, prepend it to `PATH` in the same shell session:

```powershell
$env:Path = "C:\path\to\node;" + $env:Path
& npm.cmd run dev
```

### Project Structure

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

### How It Works

#### Scanning & sync

1. The user picks a root folder from the desktop dialog (main process).
2. The scanner walks subfolders iteratively and indexes supported audio files.
3. For each file, MusicCheck reads metadata and computes a lightweight fingerprint (size + first/last chunks).
4. Sync rules:
   - **Same path:** refresh technical metadata, keep review data (status, score, checklist, lyrics, notes).
   - **Same fingerprint/name and old path disappeared:** treat as moved (update path, keep review data).
   - **New file:** insert as `pending`.
   - **Missing file:** mark as `missing` (never delete the record).

Scan progress is reported to the UI, scans can be cancelled, and missing-file consolidation is skipped on cancellation.

#### Data model (SQLite)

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

#### Secure media playback

Audio is served through a custom Electron protocol (`media://`):

- Registered before `app.whenReady()`.
- Only serves supported audio files inside registered roots.
- Supports byte ranges (`Range`) for seeking.
- Blocks path traversal / outside-root access.
- Cached cover images are served from the app's `userData/covers` directory via `media://cover/...`.

This avoids loading local files directly via `file://` in the renderer.

#### Covers

- During scan, MusicCheck reads embedded artwork (when present).
- Covers are cached in `userData/covers`.
- The UI shows covers in the player/inspector/browser with a fallback icon when no image exists.

#### Playlists

- Playlists are global (not tied to a single root).
- A song can belong to multiple playlists.
- Reordering updates persisted positions immediately.
- Removing a playlist does not delete songs or review data.

#### Appearance, language, and settings

- Theme and neon effect selections are applied instantly and saved locally.
- Language can be switched from the settings menu (ES/EN/PT).
- Equalizer settings are available from the settings UI and persisted locally.

#### Backup and restore

From **Project settings → Backup and data**, you can export a portable JSON backup, import one after explicit confirmation, or create a local copy immediately. Backups include the catalog data and cached artwork when available; audio files are never copied. MusicCheck also creates a startup backup under `userData/backups` and retains the latest 10. When a library folder is selected, MusicCheck automatically loads `MusicCheck.mcheck` from that folder if it exists, and keeps it updated after scans and catalog changes.

#### Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Space` | Play / pause |
| `Ctrl + ← / →` | Previous / next track |
| `Enter` | Play selected row |
| `Double click` | Play row |

### Security

- Renderer isolation: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- The renderer only accesses a typed preload API (`window.musiccheck`).
- IPC handlers validate input.
- Navigation/window opening is restricted; external `http(s)` links open in the system browser.
- CSP is defined in `index.html`.
- Media protocol blocks unsupported files and paths outside registered roots.

### Data Location

The SQLite database is stored in Electron `userData`:

- **Windows:** `%APPDATA%\MusicCheck\musiccheck.db`
- **macOS:** `~/Library/Application Support/MusicCheck/musiccheck.db`
- **Linux:** `~/.config/MusicCheck/musiccheck.db`

Cached covers are stored under the same app data directory (`covers/`).

You can override the user data directory with `MUSICCHECK_USER_DATA` (useful for tests/dev isolation).

### Scripts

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

### Notes / Known Limitations

- `better-sqlite3` runs in the main process (renderer has no SQL access).
- Search uses SQLite `LIKE` (accent-insensitive matching is limited).
- File-move detection uses a lightweight fingerprint heuristic (fast, but not cryptographic identity).
- Cancelled scans intentionally do not consolidate missing-file state.
- Some features may still be evolving (LAN session/client UX and packaging details).

### Troubleshooting

- **`npm run dev` / `npm run start` fails to build**: run `npm run typecheck` to see the exact error.
- **Electron binary download blocked**: run `node node_modules/electron/install.js` manually when you have network access.
- **Port 5173 in use**: Vite is configured with `strictPort: true`; stop the other process or change the port.
- **Windows PowerShell script policy**: use `npm.cmd` instead of `npm`.

---

## Español

### Resumen

MusicCheck es una aplicación de escritorio para revisar y gestionar un catálogo musical de forma local.  
Escanea una carpeta, reproduce temas, puntúalos, controla su estado de producción, guarda letras/notas y organiza canciones en listas, sin subir audio a internet.

### Funciones

- **Escaneo local de biblioteca**
  - Escaneo recursivo de una carpeta raíz.
  - Formatos soportados: `.mp3`, `.wav`, `.flac`, `.m4a`, `.ogg`.
  - Lee metadatos de duración/bitrate/formato con `music-metadata`.
  - Extrae carátulas embebidas (si existen) y las guarda en caché local.
  - Detecta archivos movidos (huella heurística) y marca ausentes sin borrar tus notas.

- **Flujo de validación de temas**
  - Estado: `pending`, `approved`, `needs_work`, `rejected`.
  - Puntaje de 1 a 5 estrellas.
  - Checklist de producción (letra, voces, beat, mezcla, máster).
  - Notas del productor y editor de letra.
  - Ficha de artista (rango vocal, género, contacto, notas).

- **Listas de reproducción propias**
  - Crear, renombrar y eliminar listas.
  - Añadir/quitar canciones desde el inspector o desde el menú contextual.
  - Orden manual con arrastrar y soltar o botones de subir/bajar.
  - El orden se guarda en SQLite y también lo usa el reproductor (anterior/siguiente).

- **Reproducción**
  - Reproductor integrado con progreso, anterior/siguiente y volumen.
  - Streaming local seguro mediante protocolo `media://` (soporta `Range` para seek).
  - Bloquea archivos fuera de las carpetas raíz registradas.

- **Experiencia de escritorio**
  - Interfaz de 3 paneles (lateral, listado, inspector).
  - Introducción inicial de cuatro pasos con opción persistente para no volver a mostrarla.
  - Banner de marca con el resumen del catálogo local, revisión y sesiones LAN.
  - Ventana independiente de ajustes de Electron, separada de los controles de red.
  - Búsqueda y filtros por estado/artista.
  - Menú contextual en canciones (clic derecho): reproducir, copiar título/artista/ruta, mostrar en carpeta, añadir a lista.
  - Carátulas visibles en listado/inspector/reproductor.
  - Controles en bandeja del sistema (reproducir/pausar/siguiente/anterior/mostrar).

- **Apariencia e idioma**
  - Temas: Estudio (oscuro), Claro, Neón, Aurora, Atardecer.
  - Efectos de borde neón: Suave, Respiración, Arcoíris.
  - Idiomas de interfaz: Español, Inglés, Portugués.
  - La apariencia y el idioma se guardan localmente.

- **Sesión en red (LAN)**
  - Inicia una sesión local para compartir reproducción en tu red.
  - Muestra información de sesión (URL/QR/código) para clientes locales.

- **Local y segura**
  - El audio permanece en tu disco.
  - Base de datos SQLite en `userData` de Electron.
  - Seguridad por defecto de Electron (`contextIsolation`, `sandbox`, sin integración Node en renderer).

- **Backup y portabilidad**
  - Exporta catálogo, evaluaciones, artistas, listas, carpetas y ajustes a un backup JSON portable.
  - Importa un backup con confirmación y restaura el catálogo local sin copiar los archivos de audio.
  - Crea copias automáticas al iniciar y conserva las últimas 10 en `userData/backups`.
  - Cada carpeta de biblioteca puede conservar un archivo `MusicCheck.mcheck` que se carga automáticamente al volver a abrirla.

### Stack técnico

- **Escritorio:** Electron
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, Lucide React
- **Datos/Media:** `better-sqlite3`, `music-metadata`
- **LAN/servidor:** Express, WebSocket (`ws`), Bonjour/mDNS, QR

### Requisitos

- **Node.js 22.12+** (recomendado: Node 22)
- npm

### Puesta en marcha

Instalar dependencias:

```bash
npm install
```

Modo desarrollo (Vite + Electron):

```bash
npm run dev
```

Compilar build de producción:

```bash
npm run build
```

Ejecutar la app compilada con Electron:

```bash
npm start
```

Generar instaladores:

```bash
npm run dist:win
npm run dist:mac
npm run dist:linux
```

> La primera vez, Electron descarga su binario. Si la red lo bloquea, ejecuta `node node_modules/electron/install.js` con acceso a internet.

#### Nota para Windows PowerShell

Si PowerShell bloquea `npm.ps1`, usa `npm.cmd` (o ejecuta desde `cmd`). Si usas un Node portátil, agrega su ruta al `PATH` en la misma sesión:

```powershell
$env:Path = "C:\ruta\a\node;" + $env:Path
& npm.cmd run dev
```

### Estructura del proyecto

```text
dj/
├─ electron/                  # Proceso principal (Electron + Node)
│  ├─ main.ts                 # Ciclo de vida, ventana, seguridad, IPC
│  ├─ preload.ts              # API expuesta por contextBridge (window.musiccheck)
│  ├─ ipc.ts                  # Handlers IPC con validación
│  ├─ db.ts                   # Esquema/migraciones/consultas SQLite
│  ├─ scanner.ts              # Escaneo recursivo, metadatos, carátulas, sincronización
│  ├─ media.ts                # Streaming seguro media:// (Range) + carátulas cacheadas
│  ├─ tray.ts                 # Bandeja del sistema
│  ├─ server.ts               # Servidor de sesión LAN
│  └─ app-info.ts             # Info de app/versión/ruta DB
├─ shared/                    # Contratos compartidos (main/preload/renderer)
│  ├─ api.ts                  # Interfaz MusicCheckApi
│  ├─ ipc.ts                  # Canales IPC
│  ├─ types.ts                # Tipos de dominio
│  └─ lan-protocol.ts         # Tipos/protocolo LAN
├─ src/                       # Renderer (React)
│  ├─ components/             # UI (sidebar, listado, reproductor, inspector, menús...)
│  ├─ components/inspector/   # Pestañas Evaluación/Letra/Artista
│  ├─ hooks/                  # Debounce/autoguardado
│  ├─ i18n/                   # Idiomas y traducciones (es/en/pt)
│  ├─ lib/                    # Formato, estados, URLs media, tema/ecualizador
│  ├─ state/LibraryContext.tsx# Estado global y acciones
│  ├─ main.tsx / App.tsx / index.css
│  └─ types/global.d.ts       # Tipado de window.musiccheck
├─ scripts/                   # smoke/e2e
├─ index.html
├─ vite.config.mts
└─ package.json
```

### Cómo funciona

#### Escaneo y sincronización

1. El usuario selecciona una carpeta raíz desde el diálogo del sistema.
2. El escáner recorre subcarpetas y detecta archivos de audio soportados.
3. Para cada archivo lee metadatos y calcula una huella liviana (tamaño + bloques inicial/final).
4. Reglas de sincronización:
   - **Misma ruta:** actualiza metadatos técnicos y conserva la evaluación.
   - **Misma huella/nombre y la ruta anterior desapareció:** se considera movido (conserva evaluación).
   - **Archivo nuevo:** se inserta como `pending`.
   - **Archivo ausente:** se marca como `missing` (no se borra el registro).

El progreso se muestra en la UI, el escaneo se puede cancelar y, si se cancela, no se consolidan ausentes.

#### Modelo de datos (SQLite)

La base se crea/migra automáticamente (`user_version`).

- `artists`: ficha del artista
- `songs`: metadatos + evaluación + checklist + carátula + missing/fingerprint
- `roots`: carpetas raíz registradas
- `playlists` / `playlist_items`: listas propias y orden persistido (`position`)
- `settings`: configuración (ej. carpeta activa)

Campos principales de evaluación:
- Estado: `pending | approved | needs_work | rejected`
- Puntaje: `1..5` o `null`
- Checklist: `lyrics_ok`, `vocals_ok`, `beat_ok`, `mix_ok`, `master_ok`

#### Reproducción segura

El audio se sirve por un protocolo propio de Electron (`media://`):

- Se registra antes de `app.whenReady()`.
- Solo sirve audio soportado dentro de raíces registradas.
- Soporta rangos de bytes (`Range`) para hacer seek.
- Bloquea rutas fuera de la biblioteca.
- Las carátulas cacheadas se sirven desde `userData/covers` con `media://cover/...`.

Así se evita cargar archivos locales con `file://` en el renderer.

#### Carátulas

- Durante el escaneo, MusicCheck extrae la imagen embebida (si existe).
- Las carátulas se guardan en caché en `userData/covers`.
- La UI muestra la carátula en reproductor/inspector/listado, con icono de respaldo si no hay imagen.

#### Listas propias

- Las listas son globales (no dependen de una sola carpeta).
- Una canción puede estar en varias listas.
- Al reordenar, la posición se guarda inmediatamente.
- Eliminar una lista no borra canciones ni evaluaciones.

#### Apariencia, idioma y ajustes

- Tema y efecto neón se aplican al instante y se guardan localmente.
- El idioma se cambia desde el menú de ajustes (ES/EN/PT).
- El ecualizador está disponible en ajustes y se persiste localmente.

#### Backup y restauración

Desde **Ajustes del proyecto → Backup y datos** puedes exportar un backup JSON portable, importar uno después de una confirmación explícita o crear una copia local inmediatamente. Los backups incluyen los datos del catálogo y las carátulas cacheadas cuando existen; los archivos de audio nunca se copian. MusicCheck también crea un backup al iniciar en `userData/backups` y conserva los 10 más recientes. Al seleccionar una carpeta de biblioteca, MusicCheck carga automáticamente `MusicCheck.mcheck` si existe y lo mantiene actualizado después de escaneos y cambios del catálogo.

#### Atajos de teclado

| Atajo | Acción |
| --- | --- |
| `Espacio` | Reproducir / pausar |
| `Ctrl + ← / →` | Tema anterior / siguiente |
| `Enter` | Reproducir fila seleccionada |
| `Doble clic` | Reproducir fila |

### Seguridad

- Aislamiento del renderer: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- El renderer solo usa una API tipada de preload (`window.musiccheck`).
- Los handlers IPC validan entradas.
- Se restringe navegación/apertura de ventanas; enlaces `http(s)` externos se abren en el navegador del sistema.
- CSP definida en `index.html`.
- El protocolo multimedia bloquea formatos no soportados y rutas fuera de raíces registradas.

### Ubicación de datos

La base SQLite se guarda en `userData` de Electron:

- **Windows:** `%APPDATA%\MusicCheck\musiccheck.db`
- **macOS:** `~/Library/Application Support/MusicCheck/musiccheck.db`
- **Linux:** `~/.config/MusicCheck/musiccheck.db`

Las carátulas cacheadas se guardan en la misma carpeta de datos de la app (`covers/`).

Puedes sobrescribir la carpeta de datos con `MUSICCHECK_USER_DATA` (útil para pruebas o aislar entornos).

### Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia desarrollo (Vite + Electron). |
| `npm run start` | Ejecuta la app compilada con Electron. |
| `npm run typecheck` | Verifica TypeScript (`tsc --noEmit`). |
| `npm run build` | Typecheck + build de renderer/main/preload. |
| `npm run smoke` | Prueba de humo del núcleo (DB/scanner y flujos de listas). |
| `npm run test:e2e` | Prueba end-to-end por CDP (build + ejecución + validaciones UI). |
| `npm run dist` | Empaqueta para la plataforma actual. |
| `npm run dist:win` | Genera instalador Windows (NSIS). |
| `npm run dist:mac` | Genera paquete macOS. |
| `npm run dist:linux` | Genera paquetes Linux. |

Para E2E contra un ejecutable empaquetado:

```powershell
$env:MUSICCHECK_EXE="C:\ruta\a\MusicCheck.exe"
npm run test:e2e
```

### Notas / limitaciones conocidas

- `better-sqlite3` corre en el proceso principal (el renderer no accede a SQL).
- La búsqueda usa `LIKE` de SQLite (la coincidencia sin acentos es limitada).
- La detección de archivos movidos usa una huella liviana (rápida, no criptográfica).
- Si se cancela un escaneo, no se consolidan archivos ausentes (comportamiento intencional).
- Algunas funciones pueden seguir evolucionando (sesión LAN / UX del cliente y detalles de empaquetado).

### Solución de problemas

- **`npm run dev` / `npm run start` falla al compilar**: ejecuta `npm run typecheck` para ver el error exacto.
- **Electron no descarga su binario**: ejecuta `node node_modules/electron/install.js` manualmente cuando tengas conexión.
- **Puerto 5173 ocupado**: Vite usa `strictPort: true`; cierra el otro proceso o cambia el puerto.
- **PowerShell bloquea scripts npm**: usa `npm.cmd` en lugar de `npm`.
