# SPEC 19 — Marcador de ronda en TV

> **Estado:** Implemented  
> **Depende de:** SPEC 18 — Revelación de dueños y votos en TV  
> **Fecha:** 2026-11-27  
> **Objetivo:** Mostrar en la TV un marcador centrado que presenta los puntos siguiendo la clasificación al abrir la tabla y actualiza la posición de las filas después de cada total.

## Alcance

**Incluye:**

- Tras mostrar el último voto o «Sin votos» de la última carta, mantener la cuadrícula completa durante 10 segundos. Después, cuando el servidor confirme la puntuación, ocultar las cartas y centrar la ventana **Marcador** en el espacio que ocupaba la cuadrícula.
- Usar `docs/assets/visual-references/mockups/06-revelacion-puntuacion-recorrido-tv.png` como referencia para el estilo del panel y las columnas **Jugador · Ronda · Total**. Mostrar el nombre y el avatar de cada jugador.
- Abrir con los totales de antes de la ronda y la columna **Ronda** aún sin valores. Ordenar por total descendente. Si dos o más jugadores tienen el mismo total, incluido cero, mostrar primero a quien entró antes a la sala.
- Procesar a cada jugador una sola vez, de arriba abajo según el orden inicial del marcador. Las recolocaciones no cambian el orden de los turnos. Mostrar `+N` en **Ronda** y actualizar **Total** 1 segundo después. Mantener ese total visible durante 500 ms antes de reordenar. Si cambia el orden, animar las filas durante 400 ms y después pasar al siguiente jugador. Si el orden no cambia, pasar al siguiente al acabar la pausa de 500 ms. Mostrar también `+0` sin cambiar el total.
- Con movimiento reducido, mantener el orden y los tiempos de presentación y aplicar la recolocación sin desplazamiento animado.
- Dejar visible el marcador final. Al entrar tarde, recargar o reconectar con la ronda ya puntuada, mostrar directamente los puntos, totales y clasificación finales, sin repetir la secuencia.

**Fuera de alcance:**

- Actualizar o animar las fichas del recorrido, avanzar de ronda o presentar una pantalla de cierre de partida.
- Cambiar las reglas de puntuación, la interfaz móvil o el flujo manual de Blazor.

## Modelo de datos

- Reutilizar `roundScores` para los puntos de ronda y `scoreboard` para los totales confirmados. El resultado público puntuado debe permitir obtener, por `playerId`, el total anterior y el orden original de entrada de cada jugador, también en `GameComplete`. Conservar esos datos al recuperar el estado de la sala. El cliente presenta los puntos del servidor sin aplicar reglas de puntuación.
- Persistir un plazo de puntuación automática asociado a la ronda. Fijarlo a partir del fin previsto de la secuencia de la SPEC 18 más los 10 segundos de lectura. El servidor resuelve la ronda una sola vez, aunque no haya TV conectada. En directo, si la confirmación llega antes de que termine la lectura en la TV, la vista espera a que se cumplan sus 10 segundos; si llega tarde, mantiene la cuadrícula hasta recibirla.
- El paso de la presentación es estado local de la TV. No se guarda ni se reconstruye a partir de eventos perdidos. Los datos del marcador no amplían la proyección privada del móvil con relaciones entre cartas, dueños y votantes.

## Plan de implementación

1. En `src/ImaginArte.Domain/Room.cs` y `src/ImaginArte.Infrastructure/Persistence/RoomJsonSerializer.cs`, registrar y recuperar el plazo de la ronda automática. Integrar la ejecución en `src/ImaginArte.Server/`, siguiendo el patrón de `PendingRevealRunner.cs` y reutilizando `Room.ScoreRound()`. Verificar puntuación sin TV, recuperación tras reinicio y compatibilidad con el flujo manual de Blazor.
2. Ajustar `src/ImaginArte.Contracts/Rooms/RoomHttpContracts.cs`, `src/ImaginArte.Server/RoomHttpMappings.cs` y `src/ImaginArte.Client.React/src/models/roomState.ts` para entregar a la TV los datos del marcador por HTTP y SignalR. Verificar que el resultado también se puede recuperar en `GameComplete` y que se mantiene la separación entre las proyecciones pública y privada.
3. En `src/ImaginArte.Client.React/src/screens/tv/`, crear `TvRoundScoreboard.tsx` y `TvRoundScoreboard.css` y conectarlos desde `TvLobbyScreen.tsx`. Mostrar primero el marcador final estático con la clasificación por total y el desempate por entrada. Reutilizar la zona de la cuadrícula.
4. En `TvCardRevealScreen.tsx`, enlazar el fin de la revelación con la pausa de lectura. Incorporar en `TvRoundScoreboard.tsx` la secuencia de puntos, total y cambio de posición por jugador. Usar Motion para la recolocación y cancelar la secuencia cuando cambie la ronda o se recupere un estado nuevo.
5. Actualizar `docs/08-screen-specifications.md` con el marcador centrado, el orden de presentación, el desempate y el comportamiento al recuperar el estado.

## Tutoría React

- **Analogía con Blazor:** `src/ImaginArte.Client.Blazor/Pages/TvLobby.razor` también elige qué mostrar según la fase devuelta por el servidor. En React, actualizar el paso de presentación solicita un nuevo renderizado sin llamar a `StateHasChanged`. Ese paso decide qué total se ve en pantalla; el servidor ya ha calculado el resultado.
- **Flujo:** revelación confirmada → puntuación automática en el servidor → actualización pública → marcador secuencial en directo o marcador final al recuperar el estado. Identificar las filas por `playerId` para conservar su identidad al moverlas.
- **Comprobación de aprendizaje:** observar una ronda en directo y luego recargar. La presentación cambia, pero los puntos y la clasificación finales coinciden.

## Criterios de aceptación

- [x] En directo, las cartas siguen visibles al menos 10 segundos desde el último voto o «Sin votos», y permanecen hasta que el servidor confirme la puntuación. A 1920 × 1080 y 1280 × 720, el marcador se centra en el espacio de la cuadrícula sin tapar el recorrido ni el indicador de conexión.
- [x] La tabla inicial muestra los totales anteriores en orden descendente. Una ronda con totales iguales, incluidos ceros, confirma que el desempate usa el orden de entrada.
- [x] Los turnos recorren la tabla de arriba abajo según su orden inicial, sin repetir ni saltar jugadores al recolocar filas. Una ronda con cambios de posición y `+0` confirma la secuencia `+N` → 1 s → total → 500 ms → recolocación de 400 ms cuando corresponde. Los puntos de los jugadores ya procesados siguen visibles.
- [x] Con movimiento reducido se muestran los mismos valores en la misma secuencia, sin desplazar visualmente las filas.
- [x] La puntuación se aplica una sola vez aunque no haya TV conectada, haya reintentos o se reinicie el servidor. Recargar, entrar tarde o reconectar con la ronda puntuada muestra el marcador final sin repetir la secuencia, incluso si se alcanzó la meta.
- [x] Pasan las pruebas .NET y `npm run typecheck`, `npm run lint` y `npm run build` del cliente. La revisión en navegador cubre la secuencia en directo, la recuperación y el movimiento reducido.

### Evidencia de verificación

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| 1. Lectura y disposición | Verificado | `TvCardRevealScreen.tsx` espera la pausa y `TvLobbyScreen.tsx` espera la confirmación. En directo, las cartas seguían visibles a los 9 505 ms y el marcador apareció a los 10 384 ms. Capturas locales: `.playwright-mcp/19-tv-marcador-de-ronda/08-scoreboard-live-1920x1080.png` y `.playwright-mcp/19-tv-marcador-de-ronda/05-scoreboard-final-1280x720.png`. |
| 2. Clasificación inicial | Verificado | `TvRoundScoreboard.tsx` ordena por total anterior y `joinOrder`. En navegador se comprobó el orden con totales 4, 3 y 0 y el desempate con todos los totales en cero. |
| 3. Secuencia de turnos | Verificado | La traza local `.playwright-mcp/page-yml/19-tv-marcador-live-animation.yml` registra Beto `+0`, Ana `+2` y Cora `+2`, una recolocación de aproximadamente 400 ms y puntos procesados que permanecen visibles. |
| 4. Movimiento reducido | Verificado | La traza local `.playwright-mcp/page-yml/19-tv-marcador-scoreboard-sequence.yml` muestra los valores en la misma secuencia sin desplazamiento de las filas (`transform: none`). |
| 5. Puntuación única y recuperación | Verificado | Pasaron `PendingRevealRunner_ScoresWithoutConnectedTvOnlyOnce` (`RoomCleanupRegistrationTests.cs:45-74`), `AutomaticReveal_RecoversAfterRestartAndTransitionsOnlyOnce` (`SqliteRoomRepositoryTests.cs:173-221`) y `ScoreRound_WhenCalledTwice_DoesNotDuplicateResults` (`RoomTests.cs:1322-1336`). La comprobación de UI usó la sala automática `GM19A2` sin TV conectada y la llevó a `GameComplete` (`phase=7`, meta 15, ganadora Dalia con 17) mediante `POST /score` después de `Reveal`; la entrada tardía y una recarga mostraron de inmediato la tabla final, sin repetir la secuencia. Capturas: `.playwright-mcp/19-tv-marcador-de-ronda/12-gamecomplete-late-entry-1920x1080.png` y `.playwright-mcp/19-tv-marcador-de-ronda/13-gamecomplete-after-reload-1920x1080.png`; snapshots: `.playwright-mcp/page-yml/19-tv-marcador-gamecomplete-late-entry-state.yml` y `.playwright-mcp/page-yml/19-tv-marcador-gamecomplete-reload-state.yml`. |
| 6. Pruebas y revisión | Verificado | `dotnet test ImaginArte.sln --no-restore -m:1` pasó en el segundo intento: 345 pruebas, 0 fallos; el primer intento tuvo un fallo aislado en `RoomHubTests.PostStart_WhenRoomIsAlreadyStarted_DoesNotPublishOrSaveAgain`, no reproducido en tres ejecuciones enfocadas. `npm run typecheck`, `npm run lint` y `npm run build` pasaron. Docker Desktop ya estaba disponible y ejecutándose (Docker Engine 29.8.2); no se instaló ni cambió configuración. Playwright cubrió directo, recuperación/recarga en `GameComplete` y movimiento reducido. |

## Decisiones

- **Sí:** reutilizar el espacio de la cuadrícula para el marcador. El mockup aporta el estilo de la tabla; la presentación acordada reemplaza las cartas.
- **Sí:** fijar el orden de los turnos al abrir el marcador. Los totales anteriores y el orden de entrada determinan los turnos; los totales visibles actualizan la clasificación a medida que se presentan los puntos.
- **Sí:** resolver los puntos en el servidor y recuperar el marcador final desde un estado actualizado de la sala. La secuencia de una TV no condiciona el resultado de la ronda.
- **No:** mover las fichas ni añadir controles para continuar desde el marcador final.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La TV recibe la puntuación antes de que termine el tiempo de lectura. | Esperar tanto la confirmación del servidor como los 10 segundos completos desde la última etiqueta visible. |
| Reordenar la clasificación hace que se repita o se salte un turno. | Conservar la lista inicial de `playerId` para la secuencia y usar el orden original de entrada para desempatar. |

## Qué **no** incluye esta spec

- Actualización o animación de fichas, avance de ronda ni pantalla de cierre de partida.
- Cambios en reglas de puntuación, interfaz móvil o flujo manual de Blazor.
