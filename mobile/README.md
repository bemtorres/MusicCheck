# MusicCheck Mobile · Conectar banda

[MusicCheck Desktop](../README.md) · [Análisis de funciones compartidas](FUNCIONES-COMPARTIDAS.md) · [Flujo de ensayo](#flujo-de-ensayo) · [Integración](#integración-con-musiccheck-desktop) · [Pruebas](#comprobaciones)

**Conectar banda** es un prototipo funcional de seguimiento visual de ensayos. El director usa MusicCheck Desktop y cada integrante abre la aplicación React Native para ver el tema actual, la letra, el avance y el tema siguiente. El director puede activar Audio por participante para que el móvil reproduzca archivos locales por LAN, o delegar el reproductor a un integrante conectado. YouTube queda fuera de la transmisión de audio.

> **Pruebas en red privada.** El servicio usa WebSocket sin cifrado. Utiliza una red aislada de confianza y material no confidencial. Aunque la admisión es individual, la red puede exponer los datos de sesión. Hay que validar el cifrado y la identidad del equipo antes de usar repertorio privado.

## Cómo ejecutar el prototipo

Usa Node.js 22.13 o posterior de la serie 22, o Node.js 24.3 o posterior de la serie 24, y npm. Instala las dependencias en la raíz y en `mobile/` la primera vez. Para el desarrollo utiliza dos terminales.

**Terminal 1 · Desktop** desde la raíz del repositorio

```sh
npm ci
npm run dev
```

**Terminal 2 · Móvil** desde la raíz del repositorio

```sh
cd mobile
npm ci
npm start
```

El proyecto usa **Expo SDK 58**, React Native 0.88.2 y React 19.3. Abre el proyecto con Expo Go compatible con SDK 58. Si ya tenías Metro abierto con otra versión, detén ese servidor con Ctrl+C, ejecuta `npm start -- --go --clear` en `mobile/` y escanea el nuevo QR en lugar de abrir el proyecto desde el historial.

Para generar una compilación nativa de desarrollo con un entorno Android configurado ejecuta `npx expo run:android` desde `mobile/`. En macOS con Xcode usa `npx expo run:ios`. Los cambios de permisos y configuración nativa requieren recompilar la aplicación.

**Hay dos QR distintos durante el desarrollo.** El de Metro abre el proyecto Expo. Una vez dentro de MusicCheck Mobile, pulsa «Escanear código QR» y apunta al de «Conectar banda» en el computador. El QR del navegador LAN corresponde a otra función.

Si solo quieres explorar la interfaz, pulsa **Continuar → Explorar demostración sin conexión**. La demo contiene cuatro temas ficticios y controles de simulación locales. Estos controles no aparecen en un ensayo conectado.

## Modo banda y perfiles

Al abrir la app, cada integrante escribe su nombre, elige un perfil y adapta sus módulos antes de escanear el QR. El teléfono recuerda la última selección. Pulsa **Cambiar perfil o módulos** para editarla antes de conectar. En la demo se usan las mismas preferencias.

| Perfil | Vista inicial | Otros módulos sugeridos |
| --- | --- | --- |
| Cantante | Letra | Ahora y Repertorio |
| Guitarrista u Otro | Ahora | Letra y Repertorio |
| Bajista, Baterista o Sonido | Ahora | Repertorio |
| Tecladista o Director | Repertorio | Ahora y Letra |
| Invitado | Ahora | Ninguno |

Cada dispositivo conserva al menos una vista. El perfil Director en el teléfono es una preferencia visual. Solo el computador administra la sesión y concede permisos.

En **Conectar banda**, el director puede cambiar los módulos de cada integrante antes de admitirlo o durante el ensayo. Los cambios son individuales, se aplican en vivo y se conservan al reconectar en ese ensayo. Para habilitar Letra hay que marcar **Compartir también las letras** al iniciar y tener al menos un tema con letra. Audio entrega un enlace LAN temporal y solo funciona mientras el participante siga autorizado. Si se solicita solo Letra y no está disponible, se muestra Ahora.

Con Repertorio desactivado, el servidor envía únicamente la ficha actual. Con Letra desactivada, las nuevas fichas omiten el texto. Retirar un módulo no puede borrar copias que el destinatario haya guardado antes.

### Delegar el reproductor de la banda

1. Abre **Conectar banda** en Desktop y admite al músico. Activa **Repertorio** para ese integrante.
2. En la tabla de participantes, busca el nombre y cargo del músico. En **Control móvil** elige **Cambiar temas** para delegar solo la selección de canciones o **Reproductor** para incluir pausa y desplazamiento. Solo un móvil puede tener control a la vez. Si Reproductor está deshabilitado, actualiza el cliente móvil.
3. El panel inferior del móvil permanece visible al consultar letras o cambiar de pestaña. Puedes iniciar la lista, cambiar de tema, pausar, reanudar y saltar diez segundos en ambos sentidos. Arrastra la barra para ver el tiempo y suéltala para aplicar el salto. Una canción pausada permanece en pausa.
4. En **Repertorio**, toca **Reproducir** junto a un tema para escucharlo en el computador. Tocar el título conserva la vista previa de la letra si está disponible.
5. El director puede seleccionar **Solo lectura** para retirar el control o asignarlo a otro músico desde su fila. Si el móvil se desconecta o deja de tener Repertorio, pierde el permiso y debe recibir autorización de nuevo.

Solo se pueden controlar los temas locales del ensayo. El perfil elegido en el teléfono no concede permisos. El volumen, la edición del repertorio y la admisión quedan en Desktop. La sesión web comparte el reproductor y tiene controles propios. Para reservar el control al director y al móvil autorizado, usa la web en Solicitudes o mantenla apagada.

## Dos usos de la red local

| | Compartir por LAN | Conectar banda |
| --- | --- | --- |
| Estado | Disponible | Prototipo funcional |
| Público | Invitados de una sesión de escucha | Músicos, director y equipo de ensayo |
| Acceso | Cliente web desde el navegador | Aplicación React Native instalada |
| Invitación | QR que abre el cliente web | QR propio que se escanea dentro de la app |
| Actividad principal | Escuchar audio local, solicitar temas y votar | Seguir el repertorio y los cambios que indica el director |
| Control | Modos En vivo y Solicitudes | El director dirige desde Desktop. Los móviles empiezan en modo de lectura |
| Cierre | Finaliza la sesión web | Desconecta únicamente a la banda y revoca sus accesos |

**La web se mantiene aparte.** El proyecto móvil vive en `mobile/`. Su interfaz es nativa y no carga la página web dentro de un WebView. Los cambios de banda se desarrollan sin modificar el cliente `src/client/`, la página pública `_www/` ni la experiencia actual de los invitados.

## Flujo de ensayo

1. **Preparar.** En Desktop, el director crea o selecciona una lista con el repertorio y revisa las letras. Pulsa **Conectar banda** en la barra superior, junto al acceso LAN existente.
2. **Invitar.** Revisa el nombre, la red y el número de temas de la cola actual. Activa las letras solo si quieres compartirlas y pulsa **Iniciar ensayo**. Desktop muestra un QR temporal y la dirección local para conexión manual.
3. **Identificarse.** Cada integrante conecta su móvil a la misma red local, escribe su nombre, elige perfil y módulos y escanea el QR. Si no puede usar la cámara, introduce la dirección, el puerto y el código temporal.
4. **Admitir.** El director identifica los dispositivos pendientes y acepta o rechaza cada solicitud. Los admitidos reciben el estado actual del ensayo.
5. **Ensayar.** Cuando el director reproduce, pausa, salta a otra posición o cambia de tema, la vista de todos los integrantes se actualiza. Cada músico ajusta el tamaño del texto y desplaza la letra en su propio teléfono.
6. **Terminar.** El director pulsa **Finalizar ensayo**. Los móviles dejan de mostrar el repertorio y la invitación caduca. La biblioteca y las evaluaciones permanecen en Desktop.

### Ejemplo de uso

Una banda prepara ocho temas. El director decide empezar por el tercero y luego repetir el puente desde 01:12. La vocalista ve la letra, el baterista consulta el tiempo de reproducción y el guitarrista comprueba cuál es el próximo tema. Si un teléfono pierde el wifi, muestra **Sin conexión**. Al volver, solicita el estado vigente y se incorpora al punto actual del ensayo.

### Qué significa monitoreo en la primera versión

El primer objetivo es el **seguimiento visual del ensayo**. El sonido sale del equipo del estudio. Los móviles muestran el avance estimado de la pista y la letra completa cuando está disponible. El desplazamiento de la letra es manual porque el catálogo actual no aporta tiempos por línea.

La escucha individual de archivos autorizados, los medidores de nivel y las indicaciones de sección se evaluarían por separado. El producto inicial no ofrece mezcla independiente por músico, transmisión de instrumentos en directo ni sincronización de precisión para usar los teléfonos como metrónomos o monitores de escenario.

## Pantallas disponibles

| Pantalla | Contenido y acciones |
| --- | --- |
| Conectar banda en Desktop | Compartir la cola seleccionada, generar invitación, admitir participantes, retirar acceso y finalizar la sesión. |
| Conexión en el móvil | Escanear QR o escribir los datos manualmente. Ver el nombre del ensayo y esperar la admisión. |
| Ahora en ensayo | Título, artista, posición, duración, estado de reproducción y próximo tema. Mostrar un aviso si se pierde la conexión. |
| Letra | Texto grande, modo oscuro y desplazamiento manual. Mostrar «Letra no disponible» cuando falte. |
| Repertorio | Orden de temas y selección actual. Consultar otra ficha localmente sin alterar lo que ven los demás. |

## Integración con MusicCheck Desktop

```text
MusicCheck Desktop
  Catálogo SQLite y reproductor
              |
              +-- Compartir por LAN --> Servidor actual --> Cliente web
              |
              +-- Conectar banda ----> Servicio de banda --> App React Native
                                           |                     |
                                     Sesión y permisos     Vista de ensayo
```

Ambos servicios observan el mismo reproductor. La sesión de banda tiene un puerto propio y un contrato independiente. Usa la cola de Desktop al iniciar y conserva su orden aunque cambies filtros después. Para publicar un repertorio distinto, finaliza el ensayo y abre otro. Si la pista activa no pertenece al repertorio, aparece «En espera».

### Componentes

| Archivo | Responsabilidad |
| --- | --- |
| [Panel del director](../src/components/BandSession.tsx) | Elegir interfaz de red, compartir letras opcionalmente, mostrar el QR y gestionar participantes. |
| [Reproductor](../src/components/Player.tsx) | Enviar cambios de pista, pausa, posición e informes periódicos mientras la banda esté conectada. |
| [Proceso principal](../electron/main.ts) | Validar al director y obtener exclusivamente las fichas locales seleccionadas. |
| [Servidor de banda](../electron/band-server.ts) | Abrir el servicio, limitar invitaciones, admitir, retirar y reconectar dispositivos. |
| [Contrato TypeScript](../shared/band-protocol.ts) | Definir los tipos de sesión, los estados y las órdenes del director. |
| [App móvil](App.tsx) | Cámara, formulario, espera, ensayo, repertorio y ajuste de letra. |
| [Cliente móvil](src/connection.ts) | Validar QR y dirección privada, gestionar mensajes, detectar desconexión y recuperar el estado. |
| [Demostración](src/demo.ts) | Datos de ejemplo para probar la interfaz sin Desktop. |

### Protocolo de banda versión 1

El QR utiliza `musiccheck://band/IP:PUERTO/CODIGO`. El cliente valida una IPv4 privada, un puerto entre 1 y 65535 y un código temporal de ocho dígitos. Abre `ws://IP:PUERTO/band`. La invitación dura cinco minutos y se puede renovar sin interrumpir a los admitidos. Las solicitudes sin respuesta vencen a los dos minutos. La sesión admite hasta 24 participantes entre solicitudes y dispositivos activos o en reconexión. El repertorio puede incluir hasta 300 temas locales y 2 MB de datos serializados.

| Mensaje | Dirección | Función |
| --- | --- | --- |
| `band.join` | Móvil → Desktop | Identificar al músico con código y nombre o recuperar una sesión autorizada con su credencial. |
| `band.pending` | Desktop → Móvil | Confirmar que el director debe aprobar el acceso. |
| `band.snapshot` | Desktop → Móvil | Entregar el repertorio permitido, la credencial y el estado de reproducción tras la admisión o reconexión. |
| `band.state` | Desktop → Móvil | Actualizar pista, posición, reproducción y siguiente tema. |
| `band.ping` y `band.pong` | Ambos | Comprobar si la conexión sigue activa. |
| `band.resync` | Móvil → Desktop | Recuperar el estado al regresar del segundo plano. |
| `band.control` | Móvil → Desktop | Reproducir, pausar, buscar una posición o saltar ±10 s en el tema actual. El servidor verifica el permiso y el identificador de pista. |
| `band.select` | Móvil → Desktop | El único móvil autorizado elige una pista del repertorio por identificador. Desktop inicia la reproducción y publica el estado real. |
| `band.leave` | Móvil → Desktop | Cancelar la solicitud o salir del ensayo. |
| `band.revoked` y `band.ended` | Desktop → Móvil | Retirar a un participante o finalizar el ensayo. |

Ejemplo ilustrativo de un cambio de posición durante el ensayo. Los tiempos de reproducción y duración se expresan en segundos.

```json
{
  "type": "band.state",
  "sessionId": "ensayo-demo",
  "sequence": 42,
  "songId": 17,
  "playing": true,
  "positionSec": 72,
  "durationSec": 218,
  "nextSongId": 24
}
```

El cliente utiliza `songId` para identificar la pista aunque cambie su posición en la lista. Ignora mensajes antiguos de la misma sesión según `sequence`. Mientras hay reproducción, calcula el progreso visual entre actualizaciones y lo corrige al recibir el siguiente estado. Al perder conexión, oculta el repertorio y avisa al músico. Reintenta durante unos 75 segundos. El servidor conserva la autorización de un dispositivo desconectado durante 90 segundos. Al reconectar, obtiene una nueva instantánea antes de volver a mostrar el progreso.

### Límites de la sesión y privacidad

- El director comparte una lista concreta de audio local. Las entradas WEB de YouTube quedan fuera. Si se selecciona una pista ajena al repertorio, el móvil muestra «En espera» y no recibe datos de esa pista.
- El contrato comparte identificador, título, artista, duración, letra autorizada y estado de reproducción. Cuando el director activa Audio, añade una URL LAN temporal con token; nunca expone rutas locales ni sirve entradas WEB de YouTube.
- El rol de director pertenece al escritorio. El servidor solo permite seleccionar y controlar canciones del ensayo al dispositivo autorizado. Los móviles no pueden asignar permisos.
- Usar invitaciones de corta duración, aprobación manual y credenciales revocables por dispositivo. No publicar secretos en anuncios de red, registros ni consultas de información general.
- Para el prototipo, usar una red de prueba aislada y datos ficticios. Antes de ensayar con repertorio privado, validar el canal cifrado, la identidad del equipo anfitrión, los permisos de red local y la revocación en Android e iOS.
- Guardar en el móvil preferencias visuales. Al cerrar la sesión, retirar las letras, el repertorio y las credenciales temporales. La reconexión automática solo aplica mientras siga vigente la autorización.

## Comprobaciones

Desde la raíz del repositorio, con las dependencias instaladas en ambas carpetas, ejecuta las pruebas por separado.

```sh
npm run build
npm --prefix mobile run typecheck
npm --prefix mobile run bundle
npm --prefix mobile run test:band
node scripts/e2e.mjs --band
```

- **Exportación móvil.** Genera los paquetes JavaScript de Android e iOS en `mobile/dist/`. No genera instaladores APK o IPA.
- **Prueba de protocolo.** Ejecuta el servidor y la lógica del móvil con varios clientes de prueba en la misma máquina. Verifica invitaciones inválidas, admisión, pausa, pista externa, reconexión, revocación y cierre.
- **Prueba de escritorio.** Arranca Electron en un perfil temporal. Requiere una interfaz IPv4 privada. Comprueba el panel, la generación de la invitación, la admisión, la selección de una pista y el cierre con la sesión web apagada.

### Prueba pendiente en sala

1. Conectar dos teléfonos a la misma red que Desktop. Comprobar que la red permite comunicación entre dispositivos y que el firewall permite el puerto indicado en una red privada.
2. Admitir uno por QR y otro por dirección manual. Rechazar una tercera solicitud y comprobar que no recibe títulos.
3. Cambiar de tema, pausar en 01:12 y verificar el tiempo en ambos. Consultar otra letra desde un móvil sin cambiar la reproducción.
4. Desactivar el wifi de un teléfono durante 20 segundos, cambiar la pista y reconectar. Bloquear la pantalla y regresar a la app.
5. Retirar un músico, finalizar el ensayo y comprobar que los teléfonos ya no muestran letras. Repetir con la sesión LAN web activa.

Antes de publicar quedan pendientes las pruebas físicas en Android e iOS, el cifrado del transporte y la verificación del anfitrión. Las marcas de secciones, indicaciones del director y anotaciones individuales quedan como propuestas posteriores.
