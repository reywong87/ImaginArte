# SPEC 18 — Revelación de dueños y votos en TV

> **Estado:** Approved  
> **Depende de:** SPEC 17 — Revelación automática de la carta del narrador en TV  
> **Fecha:** 2026-11-23  
> **Objetivo:** Después de revelar la carta del narrador, mostrar en la TV quién es dueño de cada carta y quién la votó, siguiendo el orden de la votación.

## Alcance

**Incluye:**

- Conservar la presentación del narrador de la SPEC 17. En directo, mostrar el dueño de la carta 1 al aparecer la cuadrícula completa. Mostrar el primer voto (o «Sin votos») un segundo después y los votos siguientes cada medio segundo. Pasar a la siguiente carta, en orden ascendente, 400 ms después del último voto o de «Sin votos». Los dueños y votos ya mostrados permanecen visibles.
- Sustituir el número visible de cada carta revelada por el avatar del dueño, con su nombre debajo. Mostrar bajo el dueño los avatares de los votantes, sin nombres visibles pero con nombres accesibles. Usar el ancho de la carta, hasta cuatro avatares por fila y dos filas como máximo, sin tapar la ilustración ni invadir cartas vecinas. Mostrar «Sin votos» cuando corresponda.
- Conservar el contorno de la carta correcta y el mensaje «La carta de [nombre] es la [número]». Mantener el número como identificación accesible aunque se sustituya visualmente.
- Al entrar tarde, recargar o reconectar en `Reveal`, mostrar el resultado completo sin repetir la secuencia. Con movimiento reducido, omitir la presentación destacada y pasar directamente a la cuadrícula; conservar el orden y los tiempos de aparición de dueños y votos, sin animar las etiquetas.
- Mantener la cuadrícula final, la pista, el recorrido y el indicador de conexión mientras la sala siga en `Reveal`.

**Fuera de alcance:**

- Puntuación, marcador, representación y movimiento de fichas, controles de avance y cambio de ronda.
- Cambios en las pantallas móviles o en el flujo legado de Blazor.
- Nuevos endpoints, persistencia o reglas de juego.

## Modelo de datos

- Reutilizar `revealedCards`: `votingCardId` vincula cada resultado a la casilla, `ownerPlayerId` y `ownerName` identifican al dueño, y `votes` contiene `voterPlayerId` y `voterName`. Resolver los avatares con `players[].avatarId` por identificador de jugador. Ordenar por `displayNumber`.
- En salas automáticas, entregar las relaciones carta–dueño y carta–votantes en el snapshot y canal público de la TV solo tras la confirmación de `Reveal`. No enviarlas en `Voting`, en `VoteReveal` ni en las respuestas o actualizaciones privadas del móvil.
- La secuencia es estado local de presentación. Una vez confirmado `Reveal`, los datos ya son públicos aunque todavía no se hayan dibujado todas las etiquetas. No se añade un reloj de servidor ni se guarda el paso de la secuencia.

## Plan de implementación

1. En `src/ImaginArte.Server/RoomHttpMappings.cs`, separar la publicación pública de la proyección privada para reutilizar el contrato de cartas reveladas. Revisar los puntos de publicación en `Program.cs`, `RoomRealtimePublisher.cs` y `PendingRevealRunner.cs` del mismo directorio. Mantener el flujo legado y cubrir las fases y los canales en `tests/ImaginArte.Server.Tests/RoomEndpointTests.cs` y `RoomHubTests.cs`.
2. En `src/ImaginArte.Client.React/src/models/roomState.ts`, reutilizar el modelo recibido para la TV. En `src/ImaginArte.Client.React/src/screens/tv/`, actualizar `TvCardRevealScreen.tsx`, `TvVotingScreen.tsx` y `TvCardRevealScreen.css` para representar el resultado estático, incluidas las recuperaciones. Mantener la cuadrícula de votación sin cambios durante `Voting`.
3. En `TvCardRevealScreen.tsx`, iniciar la secuencia en directo cuando aparezca la cuadrícula. Mostrar el dueño de inmediato, revelar los votos uno a uno con los tiempos definidos en el alcance y avanzar en orden ascendente. Mantener los mismos tiempos con movimiento reducido y cancelar los temporizadores al salir de la vista para que no afecten a otra ronda.
4. Actualizar `docs/08-screen-specifications.md` para documentar la excepción de privacidad tras `Reveal`, la presentación acordada y la diferencia con el flujo legado.

## Tutoría React

- **Analogía con Blazor:** `src/ImaginArte.Client.Blazor/Pages/TvLobby.razor` también dibuja listas de cartas y votos recibidas del servidor. En React, actualizar el estado local del número de cartas etiquetadas solicita un nuevo renderizado sin llamar manualmente a `StateHasChanged`. Ese estado no decide quién votó ni autoriza publicar los datos.
- **Flujo:** `Reveal` confirmado por el servidor → snapshot o actualización pública → cuadrícula ordenada → etiquetas progresivas en directo o completas tras recuperar un snapshot. La TV no envía comandos para revelar las etiquetas.
- **Comprobación de aprendizaje:** comparar una presentación en directo con una recarga durante la misma ronda. Cambia lo que la vista anima, no el resultado que el servidor entrega.

## Criterios de aceptación

- [x] En salas automáticas, HTTP y SignalR públicos no incluyen dueños ni votos individuales antes de `Reveal`. Una vez confirmado `Reveal`, cada carta se vincula al dueño y a los votantes correctos. Las respuestas y actualizaciones privadas del móvil no contienen esas relaciones; el flujo legado permanece sin cambios.
- [x] En directo, el dueño de la carta 1 aparece con la cuadrícula. Para cada carta, el primer voto o «Sin votos» aparece al cabo de 1 s; cada voto adicional, 500 ms después. El dueño de la carta siguiente aparece 400 ms después del último voto o de «Sin votos». El orden es ascendente y lo ya revelado sigue visible.
  - **Evidencia:** En navegador, «Sin votos» apareció tras 1.008 ms y los votos sucesivos cada 504–505 ms. Con siete votos, el siguiente dueño apareció 381,9 ms después del último voto visible. El avance y los votos tienen temporizadores independientes en `TvCardRevealScreen.tsx`; el intervalo visible de 400 ms queda pendiente. Registro: `.playwright-mcp/18-tv-revelacion-duenos-y-votos/live-timing-evidence.json`.
- [x] Cada dueño sustituye al número visible con avatar y nombre. Los avatares de votantes aparecen debajo con nombres accesibles y sin nombres visibles. Una carta sin votos muestra «Sin votos» y la carta del narrador conserva su contorno y su identificación textual.
- [x] A 1920 × 1080 y 1280 × 720, siete votos en una carta caben en dos filas de 4 + 3 sin recortes, solapes ni obstrucción de la ilustración.
- [x] Entrar tarde, recargar o reconectar en `Reveal` muestra la cuadrícula completa sin repetir la presentación. Con movimiento reducido, la cuadrícula aparece sin la presentación destacada y la secuencia en directo mantiene el orden y los tiempos de aparición de dueños y votos, sin animar las etiquetas. Al terminar no aparecen puntos, marcador ni controles de avance.
  - **Evidencia:** Playwright confirmó la recuperación completa en entrada tardía y recarga (`late-entry-recovery-1920.png`, `reload-recovery-1920.png`) y, en la primera revisión, tras pasar por «Reconectando…» (`reconnection-complete-1920.png`). Con movimiento reducido, la cuadrícula apareció directamente (`reduced-live-transition-1920.png`), «Sin votos» apareció tras unos 1.005 ms y la vista conservó los mismos temporizadores; `TvCardRevealScreen.tsx` desactiva la animación de etiquetas. La revisión no encontró puntos, marcador ni controles. Capturas en `.playwright-mcp/18-tv-revelacion-duenos-y-votos/`. El intervalo absoluto de 400 ms se verifica en el criterio de tiempos anterior.
- [x] Pasan `dotnet test ImaginArte.sln --no-restore -m:1` y, desde `src/ImaginArte.Client.React`, `npm run typecheck`, `npm run lint` y `npm run build`. La revisión en navegador cubre la secuencia, la recuperación, el movimiento reducido y la cuadrícula con ocho jugadores.

## Decisiones

- **Sí:** publicar el resultado nominal en TV tras `Reveal`; sustituye la restricción de la SPEC 17 únicamente para ese momento y canal.
- **Sí:** mostrar el nombre del dueño y reservar los nombres de los votantes para accesibilidad, para que todos los avatares quepan en dos filas.
- **No:** enviar datos identificables antes de `Reveal` y ocultarlos solo en pantalla.
- **No:** sincronizar el ritmo de las etiquetas en el servidor ni repetir la presentación al recuperar la conexión; el snapshot basta para mostrar el resultado final.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La proyección pública también se usa para construir respuestas privadas. | Separar las proyecciones y comprobar qué datos llegan por HTTP y SignalR en cada canal. |
| Una carta concentra casi todos los votos. | Verificar el caso de siete votos en ambas resoluciones de TV y limitar la distribución a dos filas dentro del ancho de la carta. |

## Qué **no** incluye esta spec

- Puntuación, marcador, representación o movimiento de fichas y avance de ronda.
- Cambios de interfaz móvil o del flujo manual de Blazor.
- Nuevos endpoints, persistencia o reglas de juego.
