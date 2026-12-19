# Funciones compartidas para el modo Banda

[Guía móvil](README.md) · [Protocolo actual](../shared/band-protocol.ts) · [Prueba de aceptación](#prueba-de-aceptación)

**Recomendación.** Añadir una vista compartida llamada **Banda** y una indicación breve visible desde cualquier módulo. El director podría preguntar «¿Listos para repetir el puente?» y ver quién necesita más tiempo. Cada músico conservaría su pantalla y sus permisos.

Este documento analiza el prototipo actual y propone mejoras. Las funciones de las siguientes entregas todavía no están implementadas.

## Qué falta hoy

| Situación | Qué hace MusicCheck hoy | Qué falta para trabajar en grupo |
| --- | --- | --- |
| Entran cinco músicos | Desktop admite o retira cada dispositivo y muestra su estado. | Los teléfonos no reciben la lista de integrantes. El director sabe quién está en línea, pero no quién está listo. |
| El director cambia de tema | Los teléfonos reciben tema, posición y reproducción. | No se puede explicar a todos por qué se cambió ni desde qué parte retomar. |
| Una persona necesita detenerse | Puede salir de la sesión. | No puede pedir tiempo o solicitar una repetición desde el móvil. |
| Cambia el orden del ensayo | El repertorio se fija al iniciar. | Para publicar otro orden hay que finalizar y volver a conectar. |
| Termina la sesión | Desktop conserva el catálogo. | Falta registrar acuerdos de la banda y distinguirlos de las notas privadas del productor. |

La [app móvil](App.tsx) ya presenta Ahora, Letra y Repertorio. El [servidor](../electron/band-server.ts) conoce a los participantes y filtra el contenido por dispositivo. El [cliente de conexión](src/connection.ts) ya recupera el estado al reconectar. La mayor oportunidad es aprovechar esa base para que los músicos puedan responder.

## Primera entrega propuesta

### Una indicación visible desde cualquier pantalla

El director envía «Repetimos el puente desde 01:12». En Letra aparece una franja compacta que respeta el desplazamiento del texto. En Ahora y Repertorio se ve la misma indicación. Al tocarla se abre el detalle. La app no cambia de pestaña ni mueve la reproducción.

Ejemplo con cinco músicos admitidos, cuatro de ellos conectados.

```text
BANDA                                      4 en línea
Repetimos el puente desde 01:12
3 de 4 listos                            1 sin conexión

[ Estoy listo ]    [ Necesito tiempo ]

Ana      · Voz          Lista
Luis     · Bajo         Listo
Camila   · Teclado      Necesita tiempo
Diego    · Guitarra     Listo
Sofía    · Batería      Sin conexión
```

El director ve el detalle individual. En los teléfonos, mostrar por defecto solo el total, la respuesta propia y los alias que cada integrante permita compartir. Ofrecer el detalle de respuestas individuales únicamente al director. El ejemplo anterior corresponde a Desktop.

### Cómo se usaría

1. El director abre **Banda → Confirmar preparación**. Puede escribir una indicación o elegir «Desde el inicio», «Repetir sección» o «Pausa».
2. Cada músico recibe la indicación en su pantalla actual. Puede responder **Estoy listo** o **Necesito tiempo** y corregir su respuesta.
3. Desktop actualiza el total sin contar dos veces al mismo dispositivo. Una persona sin conexión aparece aparte. El director decide cuándo empezar, aunque falten respuestas.
4. Una nueva indicación o un cambio de tema cierra la ronda anterior. Pausar o cambiar de posición dentro del tema conserva las respuestas.
5. Si alguien vuelve a conectarse, recibe la ronda vigente. Una respuesta de una ronda anterior nunca cuenta para la nueva.

**Quién puede participar.** El aviso básico llega a todos los dispositivos admitidos, incluido el perfil Invitado. El director puede habilitar las respuestas para toda la banda o solo para determinados integrantes. Quien tenga solo lectura no aparece en el total de respuestas esperadas. Elegir el perfil Director en el teléfono no otorga privilegios.

## Qué compartir y con quién

| Función | Todos los admitidos | Solo el director en Desktop | Cada músico en su teléfono |
| --- | --- | --- | --- |
| Integrantes | Total conectado y alias visibles | Solicitudes, identidad de sesión y permisos | Preferencia para mostrar su alias |
| Indicaciones | Mensaje vigente y sección indicada | Publicar, sustituir o cerrar el aviso | Confirmar lectura, silenciar vibración |
| Preparación | Total de respuestas y músicos listos | Ver quién necesita tiempo | Cambiar su propia respuesta |
| Repertorio | Solo quienes tengan el módulo habilitado | Publicar orden y aprobar propuestas | Consultar una ficha sin cambiar el tema común |
| Notas | Acuerdos publicados explícitamente | Revisar propuestas antes de publicarlas | Borradores privados por defecto |

La vista común debe respetar los permisos existentes. Si alguien no tiene Repertorio, puede recibir «Cambio de orden» sin ver los títulos siguientes. Si no tiene Letra, el servidor no debe adjuntar fragmentos de texto automáticamente. Las credenciales y notas del productor nunca forman parte del estado compartido.

## Prioridades posteriores

| Orden | Función | Beneficio para la banda | Cómo comprobarlo |
| --- | --- | --- | --- |
| 1 | Indicaciones, presencia y respuestas | Coordinar el inicio sin interrumpir lo que lee cada músico. | Todos reciben el aviso y el director distingue quién está conectado de quién está listo. |
| 2 | Reordenar el repertorio en vivo | Cambiar el plan de ensayo sin volver a escanear el QR. | El director mueve el cuarto tema al segundo lugar. La pista actual continúa y el siguiente tema cambia solo para quienes pueden verlo. |
| 3 | Pedir repetir o hacer una pausa | Permitir que un músico pida ayuda sin tomar el control. | Dos solicitudes sobre el mismo punto se agrupan y el director decide si las acepta. |
| 4 | Secciones y ficha musical compartida | Seguir una misma referencia de sección, tonalidad, compás y BPM introducidos por el director. | El director marca «Puente» y todos ven el cambio. Si falta un dato, se muestra como desconocido. |
| 5 | Acuerdos del ensayo | Llegar a la próxima reunión sabiendo qué practicar. | Cada acuerdo tiene tema, responsable y estado. El resumen excluye borradores y datos de contacto. |

**Qué dejar para después.** Un chat libre puede distraer durante una interpretación. Primero probar mensajes breves y respuestas de un toque. El audio en directo, la mezcla por músico y el metrónomo sincronizado necesitan pruebas de latencia específicas. El contador visual actual no acredita esa precisión.

## Implementación sugerida

- **Desktop.** Ampliar el [panel del director](../src/components/BandSession.tsx) con el aviso vigente, el recuento y la lista de respuestas. Mantener la reproducción bajo control del computador.
- **Contrato.** Definir en [band-protocol.ts](../shared/band-protocol.ts) una revisión compatible. Los clientes actuales cierran la conexión ante mensajes desconocidos. Negociar la capacidad de participar antes de enviar eventos nuevos. Los clientes antiguos siguen en lectura y no cuentan en la ronda.
- **Servidor.** Mantener una sola ronda activa por sesión. Asociar cada respuesta al dispositivo admitido mediante su conexión. El servidor asigna el identificador del participante y valida sesión, ronda, permiso y valor. Repetir una respuesta reemplaza la anterior.
- **Móvil.** Mostrar el aviso fuera de las pestañas de contenido. Confirmar una respuesta únicamente al recibir el estado aceptado por Desktop. Si se pierde la red, indicar la desconexión y esperar la sincronización antes de habilitar controles.
- **Privacidad.** Mantener los datos de preparación en memoria y descartarlos al finalizar. Antes de usar información privada, incorporar cifrado y verificación del anfitrión. El prototipo actual funciona en una red local de prueba sin cifrado.
- **Separación de la web.** Conservar el servicio, QR y contrato de banda independientes. El chat, las solicitudes y los votos del navegador LAN pertenecen a otra sesión.

## Prueba de aceptación

Usar Desktop con tres móviles o clientes de prueba. A tiene solo Letra, B solo Ahora y C solo Repertorio. El director habilita respuestas para A y B. C conserva acceso de lectura.

| Acción | Resultado esperado |
| --- | --- |
| Publicar una indicación mientras A lee una letra. | Los tres ven el aviso. A conserva la posición de lectura. C no recibe la letra. |
| A pulsa dos veces «Estoy listo». B elige «Necesito tiempo». | El total indica 1 de 2 listos. Solo Desktop identifica a B como quien necesita tiempo. |
| C intenta responder sin permiso. | El servidor no acepta la respuesta y el recuento permanece igual. |
| B pierde la red y vuelve durante la misma ronda. | Al desconectarse figura aparte. Al volver recupera su respuesta una sola vez. |
| El director cambia de tema mientras un teléfono está desconectado. | El teléfono recupera el tema vigente al volver. El recuento anterior no se arrastra. |
| El director retira a A y cierra el ensayo. | A deja de recibir datos. El resto sale de la sesión. El cliente web permanece independiente. |

### Cómo decidir si la mejora merece ampliarse

Durante dos ensayos comparables, medir cuánto tarda el grupo desde la indicación hasta que el director confirma que puede comenzar. Anotar las instrucciones que hubo que repetir y los casos en que alguien perdió su lugar en la letra. Si la coordinación mejora sin interrumpir la lectura, avanzar al repertorio en vivo. Si el aviso distrae, ajustar su tamaño y comportamiento antes de añadir más módulos.
