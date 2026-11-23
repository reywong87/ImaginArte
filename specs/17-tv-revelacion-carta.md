# SPEC 17 — Revelación automática de la carta del narrador en TV

> **Estado:** Implemented  
> **Depende de:** SPEC 07 — Recorrido dinámico del tablero en TV; SPEC 09 — Catálogo local de cartas; SPEC 15 — Votación de cartas en TV  
> **Fecha:** 2026-11-23  
> **Objetivo:** Revelar automáticamente en la TV React la carta del narrador tras el último voto válido, con una cuenta regresiva y una transición a la cuadrícula, sin mostrar votos ni marcador.

## Alcance

**Incluye:**

- Tras el último voto válido, mostrar «La carta de [nombre] es…» sobre el recorrido. El cartel aparece solo durante 1 segundo. Después aparecen debajo `3`, `2` y `1`, un segundo cada uno.
- Al recibir la confirmación del servidor, mostrar la carta correcta en grande durante 2 segundos. Reducirla y desplazarla durante 600 ms hasta su casilla. Cuando llegue, mostrar juntas las demás cartas con un fundido breve.
- Reutilizar la cuadrícula centrada de SPEC 15 con el mismo orden y numeración. Mantener la pista, el recorrido con las fichas quietas y el indicador de conexión. Destacar la carta correcta con un contorno y el texto «La carta de [nombre] es la [número]». Mantener la vista mientras el servidor siga en `Reveal`.
- Usar `docs/assets/visual-references/mockups/06-revelacion-puntuacion-recorrido-tv.png` como referencia para el cartel y la carta destacada, sin copiar la sección de puntuación ni las etiquetas de votos.
- Al entrar tarde, recargar o reconectar, recuperar el snapshot público y mostrar el punto vigente de la cuenta o la cuadrícula final si la carta ya fue revelada. Con movimiento reducido, conservar el cartel y la cuenta y pasar directamente a la cuadrícula.

**Fuera de alcance:**

- Marcador, puntos de ronda, conteos por carta, identidades de votantes y propietarios de las demás cartas.
- Movimiento de fichas, controles de avance, puntuación automática y comienzo de la ronda siguiente.
- Cambios de interfaz en móvil o Blazor.

## Modelo de datos

- Distinguir las salas automáticas creadas desde React de las salas legadas. Las salas legadas conservan su flujo manual y su contrato público actual.
- Al entrar en `VoteReveal` en una sala automática, guardar un plazo de revelación fijado por el servidor a cuatro segundos del cierre de la votación. El plazo pertenece a la ronda actual y sobrevive a reinicios. El servidor pasa a `Reveal` al vencer el plazo, aunque no haya una TV conectada. El comando manual no puede adelantar la transición.
- Durante la cuenta, el snapshot público contiene `currentStoryteller` y el plazo de revelación, sin la identidad de la carta correcta. Después de la transición, la respuesta identifica la carta correcta por `votingCardId`, que permite localizarla en `votingCards` y recuperar su `displayNumber` y `cardId`.
- Durante la cuenta y la revelación del flujo automático, la TV no recibe votos individuales ni propietarios de cartas, ni por HTTP ni por SignalR. No se añade persistencia en el navegador. La animación es estado de presentación, no de partida.

## Plan de implementación

1. Distinguir los dos flujos al crear una sala. En `src/ImaginArte.Domain/Room.cs`, asociar el plazo al cierre de la votación automática y proteger la transición a `Reveal` frente a intentos anticipados o duplicados. Actualizar la persistencia para recuperar el plazo sin cambiar el comportamiento de salas legadas.
2. Integrar en el servidor la ejecución de revelaciones pendientes y la publicación del estado actualizado. Verificar que una sala sin TV conectada se revela y que un reinicio no pierde ni repite la transición. No invocar la operación de puntuación.
3. Actualizar `src/ImaginArte.Contracts/Rooms/RoomHttpContracts.cs` y `src/ImaginArte.Server/RoomHttpMappings.cs` para entregar solo los datos permitidos en cada fase automática. Cubrir el contrato HTTP y las actualizaciones públicas de SignalR.
4. Actualizar `src/ImaginArte.Client.React/src/models/roomState.ts` y `src/ImaginArte.Client.React/src/screens/tv/TvLobbyScreen.tsx`. Añadir `TvCardRevealScreen.tsx` y `TvCardRevealScreen.css` junto a la pantalla de votación. Reutilizar la cuadrícula de `TvVotingScreen.tsx`, el catálogo de `cardAssets.ts` y la conexión pública existente. Si una imagen falla, conservar el espacio y el número, mostrar «Imagen no disponible» y mantener la identificación textual de la carta correcta sin exponer el ID técnico.
5. Actualizar la sección 5 de `docs/08-screen-specifications.md` para distinguir la revelación automática de React del flujo manual legado y documentar qué datos quedan fuera de esta pantalla.

## Tutoría React

- **Analogía con Blazor:** `src/ImaginArte.Client.Blazor/Pages/TvLobby.razor` también elige qué mostrar según la fase. React vuelve a ejecutar el componente al actualizar su estado, sin una llamada manual a `StateHasChanged`. Ese renderizado decide qué se ve, no cuándo se revela la carta.
- **Flujo:** último voto por HTTP → cierre y plazo en el servidor → actualización pública → cuenta en TV → confirmación del servidor → animación o cuadrícula final. Al reconectar, un snapshot nuevo sustituye al estado anterior; la TV no reproduce eventos perdidos ni manda un comando para revelar.
- Explicar cómo la vista distingue la transición en directo de un snapshot recuperado y cómo cancela los temporizadores de presentación al salir de la fase. Cerrar comparando una revelación en directo con una recarga una vez revelada la carta.

## Criterios de aceptación

- [x] En una sala real, el último voto válido inicia el cartel. Un segundo después aparece el `3`, seguido de `2` y `1` a intervalos de un segundo. Un conteo de votos completo sin el cambio de fase del servidor no inicia la revelación.
  Evidencia: Playwright live `.playwright-mcp/page-yml/17-tv-revelacion-carta-live-sequence-AUTO28.yml:14-94` registra cartel en 0 ms, 3/2/1 en 1.029/2.030/3.016 s y carta grande tras la confirmación. `src/ImaginArte.Client.React/src/screens/tv/TvLobbyScreen.tsx:458-461` y `TvCardRevealScreen.tsx:27-30` solo montan la cuenta con la fase/plazo del servidor, no por el conteo.
- [x] Antes del vencimiento, la carta correcta no se identifica en pantalla ni en los datos públicos de la TV. Durante la cuenta y la revelación, las respuestas HTTP y las actualizaciones de SignalR no incluyen votos individuales ni propietarios en el flujo automático.
  Evidencia: `tests/ImaginArte.Server.Tests/RoomHubTests.cs:21-95` verifica HTTP y SignalR en ambas fases; `src/ImaginArte.Server/RoomHttpMappings.cs:39-45,63-88,112-118` filtra votos/propietarios y solo publica `storytellerVotingCardId` en `Reveal`. Playwright AUTO24 comprobó `storytellerVotingCardId` ausente y arrays de votos vacíos durante `VoteReveal`.
- [x] El servidor revela al vencer el plazo sin una TV conectada, recupera revelaciones pendientes tras reiniciar y rechaza el adelanto manual. Las salas legadas conservan su flujo manual.
  Evidencia: `tests/ImaginArte.Server.Tests/RoomCleanupRegistrationTests.cs:14-42` (sin TV, sin puntuación), `tests/ImaginArte.Infrastructure.Tests/SqliteRoomRepositoryTests.cs:174-205` (recuperación tras recrear el repositorio y transición única), `tests/ImaginArte.Domain.Tests/RoomTests.cs:1003-1023` (plazo y adelanto manual rechazado) y `tests/ImaginArte.Server.Tests/RoomEndpointTests.cs:572-610` (flujo legado manual). En Playwright AUTO24, el comando manual automático respondió HTTP 400.
- [x] En directo, la carta grande permanece 2 segundos y tarda 600 ms en llegar a su casilla. Solo entonces aparecen las demás. La cuadrícula respeta el orden de la votación y permanece visible sin votos, marcador ni controles de avance.
  Evidencia: timeline `.playwright-mcp/page-yml/17-tv-revelacion-carta-live-sequence-AUTO28.yml:51-94`; `src/ImaginArte.Client.React/src/screens/tv/TvCardRevealScreen.tsx:77-115` fija las etapas en 2.000/2.600 ms y el movimiento en 600 ms. `src/ImaginArte.Client.React/src/screens/tv/TvVotingScreen.tsx:69-89` ordena por número; screenshots `.playwright-mcp/17-tv-revelacion-carta/featured-AUTO24-1920x1080.png` y `.playwright-mcp/17-tv-revelacion-carta/grid-final-AUTO23-1920x1080.png` muestran carta grande y cuadrícula sin controles ni marcador.
- [x] Recargar o reconectar durante la cuenta muestra el punto vigente. Si la carta ya está revelada, se muestra la cuadrícula sin repetir la presentación. Con movimiento reducido, la cuenta se conserva y la transición a la cuadrícula es directa.
  Evidencia: Playwright AUTO29 recargó con `2` y mostró `1` tras recargar, igual al plazo vigente (`.playwright-mcp/page-yml/17-tv-revelacion-carta-before-reload-AUTO29.yml`, `.playwright-mcp/page-yml/17-tv-revelacion-carta-after-reload-AUTO29.yml`); con Reveal ya confirmado, AUTO27 recuperó cuadrícula y cero presentación grande (`.playwright-mcp/page-yml/17-tv-revelacion-carta-recovered-grid-AUTO27.yml`, `.playwright-mcp/17-tv-revelacion-carta/recovered-grid-AUTO27-1920x1080.png`). `prefers-reduced-motion: reduce` mantuvo el conteo y mostró directamente las tres cartas (`.playwright-mcp/17-tv-revelacion-carta/reduced-count-AUTO27-1280x720.png`, `.playwright-mcp/17-tv-revelacion-carta/reduced-grid-AUTO27-1280x720.png`); código en `src/ImaginArte.Client.React/src/screens/tv/TvLobbyScreen.tsx:141-153` y `TvCardRevealScreen.tsx:68-86`.
- [x] A 1920 × 1080 y 1280 × 720, el cartel, la carta grande y la cuadrícula no se solapan con el recorrido ni con el indicador de conexión. La carta correcta se identifica por texto incluso si su imagen falla.
  Evidencia visual Playwright: carta grande `.playwright-mcp/17-tv-revelacion-carta/featured-AUTO24-1920x1080.png` y `.playwright-mcp/17-tv-revelacion-carta/featured-AUTO25-1280x720.png`; cuadrícula `.playwright-mcp/17-tv-revelacion-carta/grid-final-AUTO23-1920x1080.png` y `.playwright-mcp/17-tv-revelacion-carta/grid-final-AUTO23-1280x720.png`. Fallback con «Imagen no disponible» y texto identificativo en `.playwright-mcp/17-tv-revelacion-carta/image-fallback-AUTO24-1280x720.png`.
- [x] Pasan `dotnet test ImaginArte.sln --no-restore -m:1` y `npm run typecheck`, `npm run lint` y `npm run build` desde `src/ImaginArte.Client.React`. La revisión en navegador cubre la secuencia en directo, recuperación, movimiento reducido y privacidad.
  Evidencia: `dotnet test ImaginArte.sln --no-restore -m:1` (343 aprobadas, 0 fallidas); `npm run typecheck`, `npm run lint` y `npm run build` completados correctamente. La evidencia Playwright citada en los criterios anteriores cubre secuencia en directo, recuperación, reduced motion, HTTP/SignalR y privacidad.

## Decisiones

- **Sí:** el servidor controla el plazo y autoriza la revelación para que cerrar la TV no detenga la partida.
- **Sí:** reutilizar la cuadrícula de votación, conservando el número y la posición de cada carta.
- **No:** enviar datos privados y ocultarlos solo en la vista. Si la TV no los necesita, el contrato público automático no los entrega.
- **No:** reiniciar la presentación al recuperar la conexión ni avanzar automáticamente después de revelar.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Tras un reinicio o un reintento se pierde o se repite la transición. | Persistir el plazo de la ronda y resolver la transición una sola vez desde `VoteReveal`. |
| La cuenta local llega al final antes de confirmarse la revelación. | Mantener el cartel sin identificar la carta hasta recibir el estado autorizado. |
| El contrato legado envía información que la nueva pantalla no necesita. | Probar por separado la respuesta pública automática y la compatibilidad legada. |

## Qué **no** incluye esta spec

- Marcador, puntuación, distribución de votos, movimiento del recorrido o avance de ronda.
- Cambios en las pantallas móviles ni en el flujo manual de Blazor.
