# Roadmap de MusicCheck

[Volver al README](README.md) · [Proponer una mejora](comunidad/README.md#cómo-presentar-una-propuesta) · [Primera entrega](#primera-entrega) · [Innovaciones](#innovaciones-para-validar)

**Objetivo de producto.** Al terminar una sesión de escucha, el equipo debe poder responder qué versión escuchó, qué cambios pidió y cuáles siguen abiertos. La primera mejora visible que recomiendo es **hacer clic en una nota para escuchar el momento exacto al que se refiere**.

Este documento describe propuestas. Los plazos se cuentan desde el inicio del trabajo y suponen una persona desarrollando de forma continua. Conviene revisarlos después de la primera entrega. Cada fase puede publicarse por separado.

## Orden de trabajo

| Prioridad | Horizonte | Entrega | Depende de |
| --- | --- | --- | --- |
| P0 | Semanas 1–2 | Importaciones previsibles, filtros coherentes y pruebas estables | Catálogo de prueba con dos carpetas y entradas WEB |
| P1 | Semanas 3–6 | Marcadores de revisión en audio local | Copias restaurables y migración de SQLite probada |
| P2 | Meses 2–3 | Comparador A/B y listas inteligentes | Marcadores y filtros coherentes |
| P3 | Meses 4–6 | Comentarios de invitados en LAN | Marcadores y permisos de sesión |
| P4 | Meses 6–12 | Proyectos portátiles e historial de versiones | Identidad de versiones y copias compatibles |

**Cómo decidir si avanzar.** La integridad del catálogo tiene prioridad sobre una función nueva. Si una prueba pierde una nota, altera una playlist o mezcla evaluaciones de dos versiones, se corrige antes de publicar.

## Primera entrega

### P0 · Proteger las revisiones y hacer fiables los filtros

**Problema.** Al añadir una carpeta con un proyecto anterior, una persona podría sustituir trabajo más reciente. Además, la interfaz permite elegir filtros que el proceso principal todavía descarta. Por ejemplo, una búsqueda por puntuación mínima puede devolver resultados distintos en el catálogo y en una lista con los mismos temas.

| Orden | Trabajo propuesto | Prueba de aceptación |
| --- | --- | --- |
| 1 | Mostrar una vista previa antes de importar un proyecto existente. Ofrecer abrir solo la carpeta, restaurar el proyecto o cancelar. Crear una copia previa a la restauración. | Preparar dos carpetas y una evaluación reciente. Cancelar o abrir solo la carpeta conserva la evaluación. Restaurar permite volver al estado previo. |
| 2 | Comprobar que las altas y bajas de entradas WEB se reflejen en el archivo de proyecto y en el respaldo manual. | Guardar un video y una playlist, eliminar el video y restaurar en un perfil vacío. Solo reaparece la playlist, con sus notas y su orden. |
| 3 | Hacer que el catálogo y las listas apliquen los mismos criterios de género, duración, bitrate, estrellas, letra y archivos ausentes. Definir cómo tratar un dato desconocido en WEB. | Con los mismos temas, cada filtro individual y una combinación de tres filtros devuelven los mismos identificadores en ambas vistas. |
| 4 | Aislar el fallo intermitente al salir de pantalla completa. Registrar el estado de Electron y del documento durante la transición. | Completar diez ciclos de entrada y salida, volver al panel inferior y cambiar de pista sin perder los controles. Comprobar aparte un video insertable con conexión. |

Para implementar estos cambios, revisa el [registro de carpetas y filtros IPC](electron/ipc.ts), [restauración](electron/backup.ts), [consultas](electron/db.ts), [filtros de listas](src/state/LibraryContext.tsx) y [pruebas de escritorio](scripts/e2e.mjs).

## Marcadores de revisión

### P1 · Proyecto de corto plazo

**Escenario.** Al escuchar una mezcla, una productora detecta una voz poco clara en 01:12. Pulsa «Añadir marcador», escribe el comentario y elige la categoría Voces. Al día siguiente puede volver a ese punto, escuchar el cambio y cerrar la observación.

**Primera versión**

1. Guardar la posición del audio en milisegundos, el comentario, la categoría, el estado y la pista asociada.
2. Mostrar los marcadores ordenados por tiempo en el inspector. Al seleccionar uno, posicionar el reproductor y mantener el estado de pausa si estaba detenido.
3. Permitir editar, resolver y reabrir una observación. Mostrar el número de pendientes junto al tema.
4. Incluir los marcadores en las copias y aceptar proyectos anteriores que todavía carezcan de ellos.

**Límite inicial.** Trabajar con audio local. Las referencias WEB conservan sus notas generales. Los marcadores de YouTube requieren validar por separado cómo leer y controlar la posición del reproductor integrado.

**Criterio de entrega.** Crear tres marcadores, cerrar y abrir MusicCheck, mover el archivo y volver a escanearlo. Si se reconoce como el mismo tema, las tres notas deben conservarse. Al recuperar una copia en otro perfil, cada marcador debe abrir el punto correcto con un margen de medio segundo.

**Validación con usuarios.** Pedir a tres personas que encuentren cinco observaciones primero con notas de texto y luego con marcadores. Medir el tiempo y los saltos incorrectos. La meta propuesta es reducir a la mitad el tiempo mediano sin aumentar los errores.

## Comparar y organizar versiones

### P2 · Proyecto de mediano plazo

**Comparador A/B.** Agrupar manualmente dos versiones locales de un tema. Conservar sus archivos y puntuaciones independientes. Permitir alternar entre A y B en la misma posición y ajustar un desfase cuando una versión tenga una introducción más larga.

**Listas inteligentes.** Guardar reglas como «Por mejorar + voces pendientes» o «Aprobadas + cuatro estrellas o más». Reutilizar los filtros corregidos en P0. Mostrar qué regla incluyó cada pista para que el usuario pueda explicar el resultado.

**Criterios de entrega**

- Alternar diez veces entre dos mezclas sin superponer el audio. Si la segunda versión termina antes, mostrar el límite y conservar la posición válida.
- Aprobar una versión sin modificar la otra. Los marcadores siguen asociados a la versión en que se crearon.
- Cambiar el estado de un tema y comprobar que entra o sale de la lista inteligente sin alterar las listas manuales.

## Revisión en equipo

### P3 · Proyecto de largo plazo, primera etapa

Aprovechar el cliente LAN existente para que un invitado pueda comentar desde su teléfono. El anfitrión decide si concede permiso de escucha, comentario o control. Cada comentario registra el autor visible, la versión escuchada y la posición que veía el invitado al enviarlo.

**Flujo propuesto.** El anfitrión inicia una sesión por QR. Dos invitados comentan el mismo estribillo. El productor reúne ambas observaciones en una tarea y conserva los comentarios originales. Al finalizar, exporta un resumen de decisiones y pendientes, sin adjuntar audio.

**Criterio de entrega.** Con tres dispositivos, comprobar que un oyente sin permiso de control no cambie la reproducción. Al reconectar un teléfono, sus comentarios deben aparecer una sola vez. Cerrar la sesión debe invalidar el acceso anterior. La primera entrega se limita a la red local.

## Proyectos portátiles

### P4 · Proyecto de largo plazo, segunda etapa

**Objetivo.** Continuar en otro equipo una revisión iniciada en el estudio, aunque cambien la unidad y las rutas de las carpetas.

- Asignar identificadores estables a proyectos, temas y versiones. Conservar la relación entre una mezcla, sus marcadores y las decisiones tomadas.
- Preparar una exportación de datos con inventario de archivos, rutas relativas, historial y una opción para excluir información de contacto.
- Al importar, mostrar coincidencias, archivos ausentes y conflictos. Solicitar una elección ante dos coincidencias plausibles y permitir cancelar antes de escribir.
- Generar un informe de cambios entre versiones con observaciones abiertas, resueltas y reabiertas.

**Prueba final.** Trasladar un proyecto de prueba con dos versiones, dos listas, diez marcadores y una referencia WEB. Cambiar la ubicación del audio, dejar un archivo ausente y comprobar que ninguna ficha se borre. Volver a importar el mismo proyecto sin duplicar entradas.

## Innovaciones para validar

Estas ideas compiten por tiempo de desarrollo. Conviene probarlas con sesiones reales antes de sumarlas al calendario.

| Idea | Experimento pequeño | Señal para continuar |
| --- | --- | --- |
| Escucha a ciegas | Ocultar nombres y carátulas, alternar el orden A/B y revelar las versiones después de votar. | Los oyentes completan la comparación y pueden explicar su decisión con una observación concreta. |
| Mapa de comentarios | Agrupar observaciones cercanas sobre la línea de tiempo y permitir abrir cada nota original. | El productor encuentra antes los pasajes más comentados que leyendo la lista completa. |
| Informe de sesión | Crear un resumen Markdown con versión, decisión, responsable y pendientes a partir de datos ya registrados. | Se puede entregar el resumen sin volver a transcribir las notas ni exponer rutas privadas. |
| Revisión técnica local | Detectar silencios largos o posibles picos problemáticos en archivos de prueba y señalar dónde escucharlos. | Una comparación manual confirma los avisos útiles y permite ajustar los umbrales. La aprobación sigue siendo humana. |

## Seguimiento de cada entrega

Registrar en el repositorio la versión probada, el sistema operativo, los pasos, el resultado observado y los fallos abiertos. Usar perfiles y archivos de prueba para las restauraciones.

- [ ] Comprobar el flujo principal con teclado y ratón en una ventana pequeña y una maximizada.
- [ ] Probar con YouTube desactivado y activado. Verificar que el audio local funcione sin conexión.
- [ ] Ejecutar las [pruebas aplicables](README.md#scripts) y registrar fallos intermitentes por separado.
- [ ] Si cambia SQLite, abrir una copia de la versión anterior y verificar la exportación y restauración.
- [ ] Revisar las traducciones en español, inglés y portugués.
- [ ] Actualizar el README cuando la función esté disponible y registrar lo que quedó fuera de la entrega.
