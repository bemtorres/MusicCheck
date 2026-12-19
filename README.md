# MusicCheck

MusicCheck es una aplicación de escritorio para **escuchar, evaluar y organizar música en producción**. Reúne los archivos de tu equipo y las referencias de YouTube en un catálogo donde puedes registrar qué aprobaste, qué falta corregir y por qué.

[Inicio rápido](#inicio-rápido) · [Funciones actuales](#funciones-actuales) · [Comunidad y propuestas](comunidad/README.md) · [Roadmap](ROADMAP.md) · [Desarrollo](#desarrollo) · [English guide](README.en.md)

## Inicio rápido

1. **Añade tu música.** Pulsa **Añadir carpeta** y selecciona una carpeta con archivos MP3, WAV, FLAC, M4A u OGG. Si ya activaste YouTube, usa **Añadir → Carpeta**. El escáner también recorre las subcarpetas.
2. **Escucha un tema.** Haz doble clic en su fila. En el inspector puedes asignar de una a cinco estrellas, elegir el estado y anotar cambios.
3. **Prepara la próxima escucha.** Crea una lista con el botón de **Listas**. Añade temas con clic derecho y arrástralos para cambiar su orden.
4. **Vuelve al trabajo pendiente.** En **Filtros** elige **Por mejorar** y selecciona un artista. Puedes plegar Listas, Filtros y Artistas por separado. La aplicación recuerda esa preferencia.

> **Antes de añadir una carpeta que ya contiene `MusicCheck.mcheck`**, exporta una copia desde **Ajustes → Datos y backup**. Al registrar una carpeta nueva, MusicCheck puede importar automáticamente ese proyecto y reemplazar el catálogo actual. Cambiar entre carpetas ya registradas conserva el catálogo.

## Funciones actuales

| Tarea | Qué puedes hacer |
| --- | --- |
| Administrar carpetas | Ver las carpetas registradas, su cantidad de temas y la selección activa. Volver a escanear para detectar cambios y archivos ausentes. |
| Revisar producción | Clasificar cada tema como pendiente, aprobado, por mejorar o descartado. Revisar letra, voces, beat, mezcla y máster. |
| Documentar decisiones | Guardar notas, letras, datos del artista y metadatos. Consultar el historial y deshacer cambios registrados. |
| Organizar la escucha | Buscar temas, filtrar por estado, artista o formato y crear listas que combinen entradas de distintas carpetas. |
| Reproducir audio local | Usar el ecualizador, el visualizador, los controles de bandeja y el minirreproductor. |
| Compartir una sesión | Invitar a otros dispositivos de la red local mediante QR o URL. En **En vivo** los invitados controlan la reproducción. En **Solicitudes** el anfitrión decide qué peticiones aceptar. |
| Personalizar el estudio | Elegir español, inglés o portugués. Editar, importar y exportar temas visuales desde **Ajustes → Skins & Studio**. Hay [ejemplos de skins](./_example_skins/README.md) incluidos. |

### YouTube en el catálogo

YouTube está **desactivado por defecto**. Para usarlo, abre **Ajustes → YouTube → Activar YouTube**. Luego selecciona **Añadir → YouTube**, pega el enlace, escribe un nombre opcional y pulsa **Guardar y abrir**.

| | Archivo local | Entrada WEB |
| --- | --- | --- |
| Origen | Archivo de una carpeta registrada | Enlace de video o playlist de YouTube |
| Identificación | Carátula o nota musical | Icono rojo de YouTube y formato WEB |
| Reproducción | Audio local, disponible sin internet | Reproductor integrado debajo del catálogo, con zoom y pantalla completa |
| Evaluación | Por archivo | Por enlace. Una playlist completa ocupa una sola fila |
| Sesión LAN | Audio local compartido con la sesión | Excluida de la cola de audio LAN |

Las entradas WEB se ven desde cualquier carpeta con YouTube activado. Puedes incorporarlas a tus listas de MusicCheck. Para evaluar por separado dos videos de una playlist, añade el enlace de cada video. El reproductor requiere conexión y que YouTube permita la inserción. No necesitas una clave de Google ni se descarga el video.

**Quitar de una lista** conserva la ficha. **Eliminar del catálogo** en el menú de una entrada WEB elimina también sus evaluaciones y notas tras pedir confirmación.

### Ejemplo de una sesión de revisión

Crea una lista llamada *EP · segunda escucha*. Añade las mezclas locales y una referencia WEB. Si la voz pierde claridad en el estribillo, escribe «01:12 — revisar la voz al entrar el estribillo» en las notas, deja pendiente la casilla de voces y marca **Por mejorar**. Para la siguiente sesión, filtra por ese estado. Hoy el tiempo se escribe manualmente. El [proyecto de marcadores](ROADMAP.md#marcadores-de-revisión) propone convertirlo en un acceso directo al audio.

## Datos y copias de seguridad

- **Catálogo local.** SQLite conserva las fichas, listas, evaluaciones e historial. La edición de ciertos metadatos y carátulas también puede modificar los archivos de audio. Conserva una copia de los originales.
- **Copia manual.** Exporta el JSON desde **Ajustes → Datos y backup**. Si se genera una carpeta adjunta `.covers`, guárdala junto al JSON. Copia por separado los audios. La importación sustituye el catálogo.
- **Copias automáticas.** Al iniciar, MusicCheck crea una copia en `userData/backups` y conserva las diez más recientes. Para protegerte ante un fallo del disco, guarda otra copia en una ubicación independiente.
- **Proyecto de carpeta.** El archivo `MusicCheck.mcheck` puede incluir datos de todo el catálogo, como rutas, notas y contactos. Revísalo antes de compartir la carpeta. Para trasladar los cambios recientes, exporta una copia manual.

## Proyecto móvil Conectar banda

[Conectar banda](mobile/README.md) es un prototipo de ensayo con React Native. El director inicia una sesión en Desktop y admite a cada músico por QR o código. Los teléfonos siguen el repertorio y el avance y pueden consultar las letras si se comparten. Funciona con el cliente web apagado. Usa una red privada de prueba y material no confidencial porque el transporte todavía no está cifrado.

## Qué mejorar primero

| Horizonte propuesto | Proyecto | Resultado esperado |
| --- | --- | --- |
| 1–2 semanas | Proteger el catálogo y corregir filtros | Revisar el efecto de una importación antes de aceptarla y obtener resultados coherentes entre catálogo y listas. |
| 3–6 semanas | Marcadores de revisión | Abrir el segundo exacto de una observación y marcarla como resuelta. |
| 2–3 meses | Comparación A/B y listas inteligentes | Contrastar dos mezclas locales y encontrar automáticamente los temas con tareas pendientes. |
| 4–6 meses | Revisión colaborativa en LAN | Reunir comentarios de varios oyentes y decidir qué cambios pasan a producción. |
| 6–12 meses | Proyectos portátiles y versiones | Trasladar un proyecto entre equipos, volver a vincular archivos y conservar el historial de decisiones. |

Son propuestas de planificación. El [roadmap detallado](ROADMAP.md) incluye alcance, dependencias, experimentos y pruebas de aceptación.

## Desarrollo

Requiere **Node.js 22.12 o posterior** y npm. Desde la raíz del repositorio ejecuta lo siguiente para instalar las dependencias del archivo de bloqueo e iniciar Electron con Vite.

```sh
npm ci
npm run dev
```

Para ejecutar la compilación de producción local, usa `npm run build` y después `npm start`. En PowerShell puedes usar `npm.cmd` si la ejecución de `npm.ps1` está bloqueada.

### Arquitectura

| Área | Implementación |
| --- | --- |
| Escritorio | [Electron](electron/main.ts), [preload](electron/preload.ts) y [contrato IPC](shared/api.ts) |
| Catálogo | [SQLite](electron/db.ts), [escáner de audio](electron/scanner.ts) y [copias](electron/backup.ts) |
| Interfaz | React 19, TypeScript, Tailwind CSS 4 y [estado de la biblioteca](src/state/LibraryContext.tsx) |
| Reproducción | [Audio local](src/components/Player.tsx), [protocolo multimedia](electron/media.ts) y [YouTube](src/components/YouTubePlayer.tsx) |
| Red local | [Servidor Express y WebSocket](electron/server.ts), [protocolo LAN](shared/lan-protocol.ts) y [cliente web](src/client/App.tsx) |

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

La base se crea y se actualiza automáticamente mediante `user_version`.

- `artists`: ficha del artista
- `songs`: metadatos + evaluación + checklist + carátula + missing/fingerprint
- `roots`: carpetas raíz registradas
- `playlists` / `playlist_items`: listas propias y orden persistido (`position`)
- `settings` guarda la configuración del catálogo, incluida la carpeta activa.
- `song_history` conserva las revisiones de las fichas.

Campos principales de evaluación:
- Estado: `pending | approved | needs_work | rejected`
- Puntaje: `1..5` o `null`
- Checklist: `lyrics_ok`, `vocals_ok`, `beat_ok`, `mix_ok`, `master_ok`

#### Reproducción local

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

#### Atajos de teclado para audio local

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

La ruta habitual de SQLite depende del sistema operativo.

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
| `node scripts/e2e.mjs --sidebar` | Tras compilar, prueba el menú Añadir, las carpetas y el plegado de secciones. |
| `node scripts/e2e.mjs --youtube` | Tras compilar, prueba el catálogo WEB y los controles con la conexión al reproductor bloqueada. |
| `npm run test:e2e` | Prueba end-to-end por CDP (build + ejecución + validaciones UI). |
| `npm run dist` | Empaqueta para la plataforma actual. |
| `npm run dist:win` | Genera instalador Windows (NSIS). |
| `npm run dist:mac` | Genera paquete macOS. |
| `npm run dist:linux` | Genera paquetes Linux. |

Para probar un ejecutable empaquetado, indica su ubicación antes de iniciar la prueba.

```powershell
$env:MUSICCHECK_EXE="C:\ruta\a\MusicCheck.exe"
npm run test:e2e
```

### Notas / limitaciones conocidas

- `better-sqlite3` corre en el proceso principal (el renderer no accede a SQL).
- La búsqueda usa `LIKE` de SQLite (la coincidencia sin acentos es limitada).
- La detección de archivos movidos usa una huella liviana (rápida, no criptográfica).
- Si se cancela un escaneo, no se consolidan archivos ausentes (comportamiento intencional).
- La prueba de salida de pantalla completa puede agotar el tiempo de espera en Electron. La reproducción de un video real requiere una comprobación con conexión.
- Algunos filtros avanzados no llegan a la consulta del catálogo. Consulta el [plan de correcciones](ROADMAP.md#primera-entrega).

### Solución de problemas

- **`npm run dev` / `npm run start` falla al compilar**: ejecuta `npm run typecheck` para ver el error exacto.
- **Electron no descarga su binario**: ejecuta `node node_modules/electron/install.js` manualmente cuando tengas conexión.
- **Puerto 5173 ocupado**: Vite usa `strictPort: true`; cierra el otro proceso o cambia el puerto.
- **PowerShell bloquea scripts npm**: usa `npm.cmd` en lugar de `npm`.
