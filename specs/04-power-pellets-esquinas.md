# SPEC 04 — Power pellets en las cuatro esquinas

> **Estado:** Implementado
> **Depende de:** SPEC 03
> **Fecha:** 2026-12-20
> **Objetivo:** Colocar cuatro power pellets en las esquinas transitables del laberinto con tile propio, dibujo grande, 50 puntos y conteo para ganar, sin cambiar aún el comportamiento de los fantasmas.

## Por qué existe esta spec

El pedido incluía el efecto clásico de los power pellets, pero ese cambio toca datos, reglas, IA y dibujo a la vez. Se separa en dos specs: esta entrega la colocación y el puntaje, y SPEC 05 entregará el modo _frightened_.

## Alcance

**Entra:**

- Reemplazar los dots de las celdas `(1,1)`, `(26,1)`, `(1,29)` y `(26,29)` por un carácter nuevo `o` en `MAZE_STR` (`src/js/maze.js`).
- Hacer que `parseTile()` convierta `o` en el tile numérico `4`, manteniendo `MAZE` pristino.
- Hacer que `createGame()` cuente el tile `4` dentro de `dotsRemaining`.
- Hacer que `movePacman()` comer el tile `4` lo reemplace por `0`, sume `50` puntos y descuente `1` de `dotsRemaining`.
- Dibujar el tile `4` en `drawDots()` (`src/js/render.js`) como un círculo grande, distinto del dot normal.
- Restaurar los cuatro pellets al crear una partida nueva; no restaurarlos al perder una vida.

**Fuera de alcance (para futuras specs):**

- Modo _frightened_, fantasmas azules, huida, comer fantasmas y ojos al corral (SPEC 05).
- Cambios de velocidad, IA, salida escalonada del corral, vidas, túnel ni HUD.
- Cambios en la geometría del laberinto o en las paredes de las esquinas.
- Parpadeo/animaciones, sonidos, persistencia entre partidas ni niveles adicionales.

## Modelo de datos

```js
// src/js/maze.js — MAZE_STR (28 columnas x 31 filas)
// fila 1:  '#o...........##...........o#'
// fila 29: '#o........................o#'
// parseTile: 'o' -> 4 · '.' -> 2 · ' ' -> 0 · '#' -> 1 · '-' -> 3

// src/js/game.js — createGame()
let dots = 0;
for (const row of grid) for (const v of row) if (v === 2 || v === 4) dots++;

// src/js/game.js — tile comido en movePacman()
// 2 -> +10 pts · 4 -> +50 pts · ambos escriben 0 en game.grid y bajan dotsRemaining
```

Convenciones:

- Coordenadas de tile `(x,y)`, origen arriba-izquierda, `x` en `[0,27]`, `y` en `[0,30]`.
- Las esquinas literales `(0,0)`, `(27,0)`, `(0,30)` y `(27,30)` siguen siendo muro (`1`).
- El tile `4` es transitable: `isWall()` sigue bloqueando solo `1` y `3`, sin cambios.
- `dotsRemaining` sigue siendo el único contador de objetivo; incluye dots (`2`) y power pellets (`4`).
- `MAZE` no se muta nunca; el tile comido se escribe solo en `game.grid`.

## Comportamiento esperado

### Colocación y dibujo

- Al abrir el juego se ven cuatro círculos grandes en `(1,1)`, `(26,1)`, `(1,29)` y `(26,29)`.
- Los círculos son visualmente distintos de los dots normales por su tamaño, sin animación de parpadeo.
- Pac-Man puede entrar y salir de esas celdas sin trabarse.

### Comer y puntaje

- Comer un power pellet suma exactamente `50` puntos.
- El tile se convierte en `0` en `game.grid` y el círculo desaparece.
- `dotsRemaining` baja en `1` por pellet comido.
- Comer un dot normal sigue sumando `10` puntos.
- El estado `won` solo se alcanza cuando `dotsRemaining <= 0`, es decir, tras comer también los cuatro pellets.

### Reinicio

- `createGame()` vuelve a copiar `MAZE`, así que los cuatro pellets reaparecen al iniciar o reiniciar.
- `resetPositions()` no se modifica: perder una vida no devuelve los pellets ya comidos, igual que pasa con los dots.

## Plan de implementación

1. **Agregar el tile en `src/js/maze.js`.** Sustituir los cuatro `.` por `o` en las filas 1 y 29 y agregar `if ( ch === 'o' ) return 4;` en `parseTile()`. Prueba manual: el juego carga y `MAZE[1][1]`, `MAZE[1][26]`, `MAZE[29][1]`, `MAZE[29][26]` valen `4` en consola.
2. **Contar y comer el tile en `src/js/game.js`.** Incluir `v === 4` en el conteo inicial de `dots` y agregar la rama de `+50` puntos en `movePacman()`. Prueba manual: al comer un pellet el score sube 50 y `dotsRemaining` baja 1.
3. **Dibujar el pellet en `src/js/render.js`.** Agregar una rama en `drawDots()` para dibujar el tile `4` con radio mayor que el dot normal. Prueba manual: los cuatro círculos grandes se ven en las esquinas y desaparecen al comerlos.
4. **Verificar el ciclo de vida del tile (`src/js/game.js`).** Confirmar que `createGame()` restaura los pellets y que `resetPositions()` queda intacto. Prueba manual: tras perder una vida siguen comidos; tras reiniciar vuelven los cuatro.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola al abrir `src/index.html`.
- [ ] `MAZE` tiene exactamente cuatro celdas con valor `4`: `(1,1)`, `(26,1)`, `(1,29)`, `(26,29)`.
- [ ] Las esquinas literales `(0,0)`, `(27,0)`, `(0,30)` y `(27,30)` siguen siendo pared (`1`).
- [ ] Aparecen cuatro círculos grandes en las esquinas transitables, claramente distintos de los dots.
- [ ] Pac-Man entra y sale de esas celdas sin trabarse.
- [ ] Comer un power pellet suma exactamente `50` puntos y deja la celda vacía en `game.grid`.
- [ ] Comer un power pellet descuenta exactamente `1` de `dotsRemaining`.
- [ ] El `dotsRemaining` inicial incluye los cuatro pellets además de los dots normales.
- [ ] El estado `won` solo se alcanza tras comer los cuatro pellets y todos los dots.
- [ ] Comer un dot normal sigue sumando `10` puntos.
- [ ] Tras perder una vida, los pellets comidos no reaparecen.
- [ ] Tras reiniciar la partida, los cuatro pellets vuelven a estar presentes.
- [ ] Al comer un pellet los fantasmas no cambian de color ni de comportamiento.
- [ ] Túnel (fila 14), puerta del corral, salida escalonada, colisiones, vidas y estados ganar/perder siguen funcionando como antes.

## Decisiones

- **Sí:** esquinas transitables `(1,1)`, `(26,1)`, `(1,29)`, `(26,29)`. Las esquinas literales son muros y no pueden albergar pellets.
- **Sí:** carácter `o` → tile `4` en `MAZE_STR`/`parseTile()`. Mantiene `maze.js` como fuente de verdad y `MAZE` pristino.
- **Sí:** los pellets reemplazan a los dots que había en esas celdas. Una celda solo puede tener un contenido.
- **Sí:** `50` puntos y el mismo contador `dotsRemaining`. Evita un segundo contador y vuelve obligatorio comerlos para ganar.
- **Sí:** círculo grande sin parpadeo. Diferencia visual suficiente con el mínimo código.
- **Sí:** restaurar solo en `createGame()`. Coherente con los dots, que no vuelven al perder una vida.
- **No:** modo _frightened_ en esta spec. Se separó en SPEC 05 para no mezclar cuatro áreas del sistema.
- **No:** cambiar la geometría del laberinto.
- **No:** puntaje progresivo ni bonus por nivel. Fuera del pedido.

## Riesgos

| Riesgo                                                         | Mitigación                                                                      |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------- | --- | ----------------------------------------------------- |
| Confundir esquinas literales con transitables                  | Coordenadas explícitas en el modelo de datos y en los criterios de aceptación.  |
| `dotsRemaining` no cuente el tile `4` y el juego termine antes | Conteo `v === 2                                                                 |     | v === 4`en`createGame()`y criterio explícito de`won`. |
| El tile `4` se trate como pared                                | `isWall()` ya solo bloquea `1` y `3`; verificar movimiento en la prueba manual. |
| Los pellets se restauren al perder una vida                    | No tocar `resetPositions()`; `createGame()` es el único punto de restauración.  |

## Qué **no** incluye esta spec

- Modo _frightened_, fantasmas azules, huida, comer fantasmas ni ojos al corral (SPEC 05).
- Cambios de IA, velocidades ni salida del corral.
- Parpadeo, sonidos, HUD ni nuevos niveles.
- Cambios a la forma del laberinto.
