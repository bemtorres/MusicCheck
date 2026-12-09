# MusicCheck

Aplicación de escritorio para validar y gestionar el catálogo musical de un estudio.
Pensada para escuchar temas, marcar su estado de producción, puntuarlos, guardar la letra,
tomar notas y mantener una ficha de cada artista, todo en local y sin subir audio a internet.

- **Stack:** Electron 45 · TypeScript · Vite 8 · React 19 · Tailwind CSS 4 · SQLite (`better-sqlite3`).
- **Formatos:** `.mp3`, `.wav`, `.flac`, `.m4a`, `.ogg`.
- **Carátulas:** extrae la portada embebida de cada archivo y la cachea en local.
- **Bandeja:** al minimizar queda junto al reloj con el tema actual y controles de reproducción.
- **Interfaz:** tres paneles con reproductor integrado, cinco temas, efectos neón e **internacionalización (ES/EN/PT)**.
- **Almacenamiento:** SQLite en el perfil del usuario; audio y carátulas nunca salen del disco.

---

## Puesta en marcha

Requisitos: **Node.js 22.12 o superior** y npm.

```bash
npm install
npm run dev        # Vite + Electron en modo desarrollo
```

Para probar el build de producción sin empaquetar:

```bash
npm run build
npm start
```

Para generar instaladores:

```bash
npm run dist:win   # NSIS (.exe)
npm run dist:mac   # DMG
npm run dist:linux # AppImage + deb
```

> La primera vez, Electron descarga su binario desde npm. Si la red del estudio bloquea
> esa descarga, ejecuta `node node_modules/electron/install.js` con acceso a internet.

---

## Estructura

```
dj/
├─ electron/                  # Main Process (Node + Electron)
│  ├─ main.ts                 # ventana, ciclo de vida, seguridad, protocolo media://
│  ├─ preload.ts              # contextBridge: única API expuesta al renderer
│  ├─ ipc.ts                  # handlers IPC validados
│  ├─ db.ts                   # SQLite, migración, artistas, canciones, stats
│  ├─ scanner.ts              # recorrido recursivo, metadatos, sincronización
│  ├─ media.ts                # streaming de audio local con Range y carátulas
│  ├─ tray.ts                 # bandeja del sistema: estado y controles
│  └─ app-info.ts             # versión, plataforma y ruta de la base de datos
├─ shared/                    # Contratos usados por Main, Preload y Renderer
│  ├─ types.ts                # modelo de dominio
│  ├─ ipc.ts                  # nombres de canales
│  └─ api.ts                  # interfaz MusicCheckApi
├─ src/                       # Renderer (React)
│  ├─ components/
│  │  ├─ inspector/           # Evaluación, Letra, Artista
│  │  ├─ Sidebar.tsx          # carpeta activa, filtros, artistas
│  │  ├─ SongBrowser.tsx      # buscador + tabla de temas
│  │  ├─ Player.tsx           # transporte y progreso
│  │  ├─ Inspector.tsx        # pestañas del tema seleccionado
│  │  ├─ ArtistDialog.tsx     # ficha completa del artista
│  │  ├─ PlaylistDialog.tsx   # crear, renombrar y eliminar listas
│  │  ├─ CoverArt.tsx         # carátula con marcador si no existe
│  │  ├─ SongContextMenu.tsx  # acciones de fila y añadir a listas
│  │  ├─ SettingsMenu.tsx     # ajustes del proyecto: tema, efectos, idioma
│  │  └─ …                    # Stars, StatusBadge, Toasts, SaveIndicator
│  ├─ hooks/                  # autoguardado con debounce, debounce de búsqueda
│  ├─ i18n/                   # internacionalización (ES/EN/PT)
│  ├─ lib/                    # formato, estados/checklist, URLs media://, temas
│  ├─ state/LibraryContext.tsx# estado global y acciones
│  ├─ types/global.d.ts       # tipado de window.musiccheck
│  ├─ App.tsx
│  ├─ main.tsx
│  └─ index.css               # Tailwind 4 + tema
├─ scripts/
│  ├─ smoke.ts                # prueba del núcleo (SQLite + escáner)
│  ├─ smoke.vite.config.mjs
│  └─ e2e.mjs                 # prueba real de la app vía CDP
├─ index.html                 # CSP y entrada de Vite
├─ vite.config.mts
├─ tsconfig.json
└─ package.json
```

---

## Cómo funciona

### Escaneo y sincronización

1. El usuario elige una carpeta con `dialog.showOpenDialog` desde el Main.
2. El escáner recorre subcarpetas de forma iterativa, ignora carpetas ocultas,
   `node_modules`, papelera, etc., y acepta solo las extensiones soportadas.
3. Para cada archivo se calcula una **huella** SHA-1 barata (tamaño + primeros y
   últimos 128 KiB) y se leen metadatos con `music-metadata`.
4. La sincronización aplica estas reglas:

| Situación | Resultado |
| --- | --- |
| Misma ruta | Se refrescan duración, bitrate, formato y huella. **Se conservan estado, puntaje, checklist, letra y notas.** |
| Huella + nombre iguales y la ruta anterior ya no existe | Se considera **movido**: se actualiza `file_path` sin perder evaluaciones. |
| Archivo nuevo | Se inserta como `pending`, sin puntaje y con checklist vacío. |
| Archivo que ya no está | Se marca `missing = 1`. **Nunca se borra la ficha.** |

El escaneo emite progreso al renderer (`discovering` → `analyzing` → `finalizing` → `done`),
se puede cancelar y no permite dos ejecuciones simultáneas. Si se cancela, no se marcan
archivos como ausentes. Al volver a aparecer un archivo ausente, se reactiva la misma ficha.

### Modelo de datos

SQLite se inicializa automáticamente con migración por `user_version`.

- `artists`: `id`, `name` (único, sin distinguir mayúsculas), `vocal_range`, `genre`,
  `contact_info`, `notes`, `created_at`.
- `songs`: `id`, `artist_id`, `title`, `file_path` (único), `file_name`, `duration_sec`,
  `bitrate_kbps`, `format`, `status`, `score` (1–5), `lyrics`, `producer_notes`,
  `checklist_json`, `cover_path`, `missing`, `fingerprint`, `created_at`, `updated_at`.
- `roots`: carpetas registradas y fecha del último escaneo.
- `playlists`: listas propias con nombre único y fechas.
- `playlist_items`: relación ordenada entre listas y canciones (`position`), con
  `ON DELETE CASCADE`. El orden se compacta a `0..n-1` al quitar un tema.
- `settings`: preferencias, como la carpeta activa.

Estados: `pending`, `approved`, `needs_work`, `rejected`.
Checklist: `lyrics_ok`, `vocals_ok`, `beat_ok`, `mix_ok`, `master_ok`.

### Carátulas

Al escanear, MusicCheck lee la portada embebida en los metadatos del archivo y la guarda
en `userData/covers` con un nombre estable (hash SHA-1 de la imagen). Así un mismo álbum
comparte un solo archivo aunque tenga muchos temas, y los re-escaneos no duplican nada.

- La imagen se muestra en la tabla, en la cabecera del inspector y en el reproductor.
- Si el tema no tiene portada (o la imagen ya no existe), aparece un icono musical.
- `songs.cover_path` guarda la ruta del archivo cacheado; la base de datos no almacena
  binarios de imagen.
- Las carátulas se sirven con `media://cover/<hash>.<ext>` y solo se permite leer la
  carpeta de portadas del `userData`.

### Menú contextual

Con clic derecho sobre un tema (o `Mayús+F10` con el teclado) se abre un menú con:

- **Reproducir** y **Mostrar en el explorador** (deshabilitados si el archivo falta).
- **Copiar título**, **Copiar artista** y **Copiar ruta del archivo**.
- **Añadir a lista:** muestra todas las listas existentes y marca las que ya contienen
  el tema; al pulsar una se añade o se quita sin cerrar el menú.

Al abrir el menú, el tema también queda seleccionado en el inspector.

### Listas propias

Las listas permiten agrupar temas y definir **quién va primero**, independientemente del
catálogo:

- Se crean, renombran y eliminan desde la sección **Listas** de la barra lateral.
- Un tema se añade o quita desde la pestaña **Evaluación** del inspector, con un chip por lista.
  También se puede crear una lista nueva ahí mismo.
- Al abrir una lista, el panel central muestra solo sus temas en el orden guardado.
- El orden se cambia **arrastrando filas** o con los botones **subir/bajar** (accesibles por teclado).
  Cada cambio se persiste de inmediato en `playlist_items.position`.
- El reproductor respeta el orden de la lista: anterior/siguiente y reproducción continua
  siguen esa secuencia.
- Las listas son globales (no dependen de la carpeta activa) y sobreviven a los re-escaneos.
  Eliminar una lista no borra canciones ni evaluaciones.

### Apariencia: temas, efectos neón e idioma

El botón de **Ajustes** (engranaje) en la barra superior abre el menú de ajustes del proyecto,
que agrupa **Tema**, **Efectos neón** e **Idioma**. La elección se guarda en `localStorage` y
se aplica **antes del primer pintado** para evitar destellos. Se ha eliminado el indicador
"SQLite local" de la barra superior.

Temas incluidos:

| Tema | Carácter |
| --- | --- |
| Estudio | Oscuro clásico, cian y grafito (por defecto). |
| Claro | Luz de día para salas iluminadas. |
| Neón | Cian y magenta sobre negro. |
| Aurora | Verde jade y violeta frío. |
| Atardecer | Ámbar cálido y rosa intenso. |

Los temas no están cableados en los componentes: todos los colores salen de variables CSS
(`--mc-*`) expuestas a Tailwind como `--color-*`. Cambiar `data-theme` en `<html>` reescribe
la interfaz completa.

Efectos de borde:

- **Suave:** sin animación.
- **Respiración:** los paneles laten con un resplandor del color de acento.
- **Arcoíris:** borde de neón animado (cian → violeta → magenta → rosa → ámbar → verde) y
  título con brillo; el resplandor también respira.

El efecto se aplica a paneles, reproductor y diálogos mediante la clase `.neon-panel`.
Con `prefers-reduced-motion` las animaciones se desactivan automáticamente.

### Internacionalización (i18n)

La interfaz está disponible en **español, inglés y portugués**. El selector de idioma se
encuentra en el menú **Ajustes del proyecto** (icono de engranaje en la barra superior).

- El cambio de idioma es **instantáneo** y no requiere reiniciar la app.
- La preferencia se guarda en `localStorage` y se aplica **antes del primer render** para
  evitar parpadeos de texto.
- `document.documentElement.lang` se actualiza al código BCP 47 correspondiente
  (`es-ES`, `en-US`, `pt-BR`), lo que permite que `Intl.DateTimeFormat`,
  `Intl.NumberFormat` y `Intl.RelativeTimeFormat` usen el locale correcto
  automáticamente.
- Las traducciones se almacenan en `src/i18n/messages.ts` usando el texto en español
  como clave (fallback). No hay dependencias externas de i18n.

### Reproducción segura

El audio se sirve mediante el scheme propio `media://local/<ruta-codificada>`:

- El protocolo se registra como estándar/seguro **antes** de `app.whenReady()`.
- Solo se permiten archivos de audio **dentro de una raíz registrada**.
- Soporta `Range` (respuestas `206`) para hacer seek sin cargar el archivo completo.
- Se rechazan extensiones no soportadas y rutas fuera de la biblioteca (`403`).
- Chromium nunca recibe una URL `file://`, por lo que no aparece
  `Not allowed to load local resource`.

### Autoguardado

Los cambios del inspector se agrupan con debounce (~650 ms) y se envían en un solo
`UPDATE`. Al cambiar de pestaña, de tema o cerrar el inspector se intenta persistir lo
pendiente. Si falla, la UI muestra el error y ofrece reintentar.

### Bandeja del sistema

Al **minimizar**, MusicCheck se oculta de la barra de tareas y deja un icono junto al reloj.
La reproducción continúa y el menú del icono (clic derecho) muestra el tema actual y permite:

- **Reproducir / Pausar** el tema en curso.
- **Tema anterior** y **Tema siguiente** según el orden del catálogo o de la lista activa.
- **Mostrar MusicCheck** (también con clic izquierdo en el icono) para volver a la ventana.
- **Salir de MusicCheck** para cerrar la app por completo.

El renderer envía al Main el título, artista y estado de reproducción mediante
`updateTrayState`, y el Main devuelve las órdenes con `onTrayCommand`. Todos los datos
se validan en `ipc.ts`. Cerrar la ventana con la `X` sigue cerrando la aplicación.

### Atajos

| Atajo | Acción |
| --- | --- |
| `Espacio` | Reproducir / pausar |
| `Ctrl` + `←` / `→` | Tema anterior / siguiente |
| `Enter` en una fila | Reproducir |
| `Doble clic` en una fila | Reproducir |
| `Clic derecho` / `Mayús+F10` | Menú de acciones del tema |

---

## Seguridad

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`.
- El renderer solo ve `window.musiccheck`, implementado en `preload.ts` sobre `ipcRenderer`.
  No se exponen `require`, `process` ni APIs de Node.
- Todos los handlers IPC validan tipos y rutas; `scan` impide ejecuciones concurrentes.
- `will-navigate` bloquea navegar fuera del documento actual; las ventanas nuevas se deniegan
  y los enlaces `http(s)` se abren en el navegador del sistema.
- Permisos del navegador denegados por defecto, salvo escribir en el portapapeles.
- CSP en `index.html`: sin `object-src`, `base-uri` limitado, `media-src` restringido a
  `media:`/`blob:` y conexiones solo al propio origen y al servidor de desarrollo.
- Instancia única de la app.

## Rendimiento y `better-sqlite3`

`better-sqlite3@13` usa **Node-API**, por lo que sus binarios precompilados son compatibles
con Node y Electron sin recompilar. Por eso:

- `npmRebuild` está en `false` y no se ejecuta `electron-builder install-app-deps`.
- No hace falta Python ni Visual Studio Build Tools para instalar.
- El módulo nativo queda fuera del bundle de Vite (`external`) y se extrae del asar
  mediante `asarUnpack`.

Si en el futuro se actualiza a una versión sin prebuild para tu plataforma, sí necesitarás
las herramientas de compilación del sistema y podrás reactivar la reconstrucción.

## Dónde se guardan los datos

La base de datos vive en el `userData` de Electron:

- Windows: `%APPDATA%\MusicCheck\musiccheck.db`
- macOS: `~/Library/Application Support/MusicCheck/musiccheck.db`
- Linux: `~/.config/MusicCheck/musiccheck.db`

Las carátulas cacheadas viven en la subcarpeta `covers` junto a la base de datos.

Se puede sobreescribir la carpeta con la variable de entorno `MUSICCHECK_USER_DATA`
(usada por las pruebas). Los archivos de audio no se copian ni se modifican.

---

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Desarrollo con HMR. |
| `npm start` | Ejecuta el build ya compilado con Electron. |
| `npm run typecheck` | TypeScript en modo estricto, sin emitir. |
| `npm run build` | Typecheck + build de renderer, main y preload. |
| `npm run smoke` | Genera WAVs, escanea, mueve y elimina archivos, y verifica que las evaluaciones sobreviven. También prueba listas: alta, orden manual, rechazo de órdenes inválidos, renombrado y borrado. |
| `npm run test:e2e` | Arranca la app real con un `userData` temporal, la controla por CDP y valida IPC, `media://`, autoguardado, búsqueda, re-escaneo, portapapeles, listas propias con reordenación, **cambio de idioma (ES/EN/PT) con persistencia**, temas/efectos neón y layout. Guarda `scripts/artifacts/e2e.png`, `e2e-playlist.png` y `e2e-theme.png`. |
| `npm run dist:win` | Instalador NSIS. |

Las pruebas de humo y e2e no tocan tu catálogo real: usan carpetas temporales.
Para ejecutar la prueba e2e contra una build empaquetada, define
`MUSICCHECK_EXE` con la ruta al ejecutable (por ejemplo `release/win-unpacked/MusicCheck.exe`)
antes de `npm run test:e2e`.

## Limitaciones conocidas

- `better-sqlite3` se carga en el Main; el renderer no tiene acceso a SQL.
- La búsqueda usa SQLite `LIKE`, por lo que la sensibilidad a mayúsculas es la de SQLite
  (no normaliza acentos).
- El fingerprint es una heurística de movimiento: tamaño + extremos. Un archivo distinto
  con el mismo tamaño y los mismos extremos podría confundirse; es un compromiso para que
  re-escanear catálogos grandes sea rápido.
- Las carátulas que dejan de usarse permanecen en `userData/covers` como caché por hash;
  no afectan a la reproducción ni al catálogo.
- Al cancelar un escaneo no se consolidan los archivos ausentes (decisión intencional).
