# SPEC 05 — Modo frightened al comer power pellets

> **Estado:** Implementado
> **Depende de:** SPEC 04
> **Fecha:** 2026-12-20
> **Objetivo:** Al comer un power pellet, Pac-Man entra en modo frightened temporal: los fantasmas se vuelven azules, huyen y pueden ser devorados por puntos hasta que el efecto termina.

## Por qué existe esta spec

SPEC 04 agregó los power pellets (`tile 4`), su dibujo y su puntaje, pero dejó explícitamente fuera el efecto sobre los fantasmas. Esta spec completa ese comportamiento sin tocar la geometría del laberinto ni introducir mecánicas de niveles.

## Alcance

**Entra:**

- Agregar un temporizador global de frightened en el estado del juego (`frightenedTimer`, en frames) en `src/js/game.js`.
- Activar el modo frightened al comer un power pellet (`tile 4`) en `movePacman()`: asignar `frightenedTimer = FRIGHTENED_DURATION_FRAMES` (600 frames, ~10 s a 60 fps) además del puntaje ya existente (+50).
- Si Pac-Man come otro power pellet mientras `frightenedTimer > 0`, reiniciar `frightenedTimer` a 600 (no acumula).
- Mientras frightened está activo, los fantasmas usan comportamiento de huida: en cada intersección eligen una dirección válida aleatoria, evitando el giro de 180° cuando haya opciones.
- Mientras frightened está activo, los fantasmas se dibujan de color azul en `src/js/render.js`.
- Si Pac-Man colisiona con un fantasma mientras frightened está activo, Pac-Man se lo come: suma `200` puntos, el fantasma vuelve de inmediato a su celda inicial de `GHOST_STARTS`, queda en espera dentro del corral (`exiting = false`, `exitDelay = GHOST_EXIT_DELAY_FRAMES`) y retoma la salida con el mecanismo existente de SPEC 03.
- Si Pac-Man colisiona con un fantasma cuando frightened NO está activo, se mantiene el comportamiento actual (pierde vida / `resetPositions()` / derrota).
- Decrementar `frightenedTimer` en 1 por frame de juego mientras sea mayor que 0; al llegar a 0 el modo frightened termina.
- Limpiar el estado frightened en `createGame()` y en `resetPositions()`.

**Fuera de alcance (para futuras specs):**

- Modo “ojos” que navega de regreso al corral (el fantasma comido reaparece en el corral de inmediato).
- Parpadeo de aviso antes de que termine el frightened.
- Puntaje progresivo por fantasma comido dentro del mismo pellet (`200/400/800/1600`).
- Cambio de velocidad de fantasmas durante frightened (mantienen `GHOST_SPEED = 1/14`).
- Sonidos, animaciones extra, HUD de temporizador o combo.
- Modos scatter/chase por oleada, frutas, niveles o cambios de laberinto.

## Modelo de datos

```js
// src/js/game.js
const FRIGHTENED_DURATION_FRAMES = 600; // ~10 s a 60 fps
const FRIGHTENED_GHOST_SCORE = 200;

// game (createGame)
{
  // ...campos existentes...
  frightenedTimer: 0, // frames restantes; 0 = inactivo
}

// ghost (sin campos nuevos obligatorios)
// Se reutilizan: x, y, dir, speed, kind, exiting, exitDelay.
// El estado "asustado" es global (game.frightenedTimer > 0).
```

Convenciones:

- El temporizador se mide en frames del bucle (`update`), no en milisegundos.
- `frightenedTimer` es global al juego, no por fantasma.
- Un fantasma es “comestible” cuando `game.frightenedTimer > 0`.
- Los fantasmas mantienen `speed = GHOST_SPEED` (1/14) durante frightened.
- El color frightened se decide en render: si `game.frightenedTimer > 0`, dibujar fantasma azul (`#2121ff`); si no, usar `GHOST_COLORS` por índice.
- Comer un fantasma no cambia `frightenedTimer` ni `dotsRemaining`.

## Comportamiento esperado

### Activación

- Al comer un power pellet (`tile 4`), se aplica el efecto actual (+50 puntos, tile a 0, `dotsRemaining - 1`) y además `game.frightenedTimer` pasa a `600`.
- Comer un dot normal (`tile 2`) no activa frightened.
- Comer un power pellet mientras frightened ya está activo reinicia `frightenedTimer` a `600`.

### Movimiento de fantasmas durante frightened

- Mientras `frightenedTimer > 0`, en cada intersección un fantasma que ya está en juego normal (no esperando en corral y no en salida guiada) elige una dirección aleatoria válida, evitando reversa (`OPPOSITE[g.dir]`) cuando haya opciones; si no hay opciones, usa la reversa.
- Los fantasmas en espera dentro del corral (`exitDelay > 0`) mantienen su rebote horizontal actual.
- Los fantasmas en salida guiada (`exiting === true`) mantienen la salida guiada hacia `GHOST_EXIT_TARGET` (para no romper la lógica de SPEC 02/03), pero siguen siendo comestibles y se dibujan azules.
- La velocidad de los fantasmas no cambia durante frightened.

### Colisión Pac-Man / fantasma

- Si `frightenedTimer > 0` y Pac-Man colisiona con un fantasma: `score += 200`; el fantasma vuelve a `GHOST_STARTS[index]`; se reinicia su estado a `dir` inicial alternada por índice (`left` si índice par, `right` si impar), `exiting = false`, `exitDelay = GHOST_EXIT_DELAY_FRAMES`; no se pierden vidas ni se llama `resetPositions()`.
- Si `frightenedTimer === 0` y colisionan: comportamiento actual intacto (resta vida, `resetPositions()` o `lost`).
- La colisión se evalúa después de mover Pac-Man y los fantasmas, una vez por frame (como hoy).

### Fin del efecto y reinicios

- `frightenedTimer` decrementa en 1 por frame durante `update()` cuando es > 0.
- Al llegar a 0, los fantasmas vuelven a su color y personalidad normales en la siguiente decisión de movimiento.
- `createGame()` inicia con `frightenedTimer = 0`.
- `resetPositions()` (al perder una vida) pone `frightenedTimer = 0` y restablece fantasmas como ya lo hace; esto evita que el efecto quede activo tras respawn.

## Plan de implementación

1. **Agregar constantes y estado en `src/js/game.js`.** Definir `FRIGHTENED_DURATION_FRAMES = 600` y `FRIGHTENED_GHOST_SCORE = 200`. Agregar `frightenedTimer: 0` en `createGame()` y resetearlo en `resetPositions()`. Prueba manual: en consola `game.frightenedTimer` vale `0` al iniciar y tras perder una vida.
2. **Activar frightened al comer power pellet en `movePacman()` (`src/js/game.js`).** Cuando el tile comido sea `4`, además del score/dot existente, asignar `game.frightenedTimer = FRIGHTENED_DURATION_FRAMES`. Prueba manual: al comer un pellet, `frightenedTimer` pasa a 600; al comer otro pellet durante el efecto vuelve a 600.
3. **Decrementar el temporizador en `update()` (`src/js/game.js`).** Al inicio o final del tick (una sola vez por frame), si `game.frightenedTimer > 0` restar 1. Prueba manual: el contador baja hasta 0 y no queda negativo.
4. **Cambiar la decisión de movimiento en `decideGhost()` (`src/js/game.js`).** Si `game.frightenedTimer > 0` y el fantasma no está en salida guiada (`!g.exiting`), elegir dirección aleatoria válida evitando reversa (misma regla de opciones que ya existe). Mantener salida guiada cuando `g.exiting` es true. Prueba manual: con frightened activo los fantasmas cambian de rumbo de forma errática; al terminar vuelven a su personalidad.
5. **Cambiar la colisión en `update()` (`src/js/game.js`).** Si colisiona y `frightenedTimer > 0`: sumar `FRIGHTENED_GHOST_SCORE`, reposicionar ese fantasma a su `GHOST_STARTS[index]` con `dir` alternada, `exiting=false`, `exitDelay=GHOST_EXIT_DELAY_FRAMES`, y no restar vida ni resetear posiciones globales. Si no está frightened, conservar lógica actual. Prueba manual: comer fantasma azul suma 200 y lo envía al corral; colisión sin frightened sigue costando vida.
6. **Dibujar fantasmas azules en `src/js/render.js`.** Pasar o leer el estado frightened (por ejemplo usando `game.frightenedTimer > 0` en `draw()`) y dibujar el cuerpo del fantasma con color azul frightened cuando corresponda; mantener ojos. Prueba manual: al activar frightened todos los fantasmas se ven azules; al terminar vuelven a sus colores.
7. **Verificación manual completa.** Abrir `src/index.html` (o servir `src/`) y recorrer todos los criterios de aceptación: activar con pellet, huida, comer fantasma, reaparición en corral, reinicio de temporizador con otro pellet, fin del efecto, perder vida, ganar/perder y reinicio.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola al abrir `src/index.html`.
- [ ] Al comer un power pellet, el score sube 50 (comportamiento existente) y comienza el modo frightened.
- [ ] Durante frightened, los 4 fantasmas se dibujan azules (incluidos los que están esperando o saliendo del corral).
- [ ] Durante frightened, los fantasmas en juego normal huyen con movimiento aleatorio en intersecciones (no persiguen con su personalidad normal).
- [ ] La velocidad de los fantasmas durante frightened sigue siendo `1/14` (no cambian de velocidad).
- [ ] Si Pac-Man colisiona con un fantasma durante frightened, suma exactamente 200 puntos y no pierde vida.
- [ ] Un fantasma comido durante frightened vuelve de inmediato a su celda inicial del corral y luego sale de nuevo usando el mecanismo de `exitDelay`/`exiting` de SPEC 03.
- [ ] Comer un fantasma durante frightened no termina el efecto frightened antes de tiempo.
- [ ] Comer otro power pellet mientras frightened está activo reinicia el temporizador (~10 s / 600 frames desde ese momento).
- [ ] Al terminar el temporizador, los fantasmas vuelven a su color y comportamiento normal.
- [ ] Si Pac-Man colisiona con un fantasma sin frightened activo, pierde una vida como antes.
- [ ] Tras perder una vida, `frightenedTimer` queda en 0 y la partida continúa con comportamiento normal.
- [ ] Tras reiniciar la partida, no queda frightened activo y los pellets vuelven (comportamiento existente).
- [ ] Pac-Man no puede atravesar la puerta del corral (`tile 3`).
- [ ] Túnel (fila 14), comer dots/pellets, puntaje, salida escalonada, ganar/perder y reinicio siguen funcionando.

## Decisiones

- **Sí:** duración `FRIGHTENED_DURATION_FRAMES = 600` (~10 s a 60 fps). Es un valor redondo y coherente con el bucle por frames.
- **Sí:** puntaje fijo `200` por fantasma comido. Simple y fácil de verificar.
- **Sí:** fantasma comido reaparece de inmediato en su celda de `GHOST_STARTS` y reinicia salida con `exitDelay = GHOST_EXIT_DELAY_FRAMES` + `exiting = false`. Reutiliza el mecanismo de SPEC 03 sin agregar estado de “ojos”.
- **Sí:** comer otro power pellet reinicia el temporizador a 600. Comportamiento clásico y predecible.
- **Sí:** huida aleatoria en intersecciones evitando reversa cuando hay opciones. Reutiliza la regla de opciones existente y produce huida visible.
- **Sí:** velocidad frightened igual a la normal (`1/14`). Cambio mínimo y sin riesgo de romper alineación.
- **Sí:** todos los fantasmas se dibujan azules mientras el modo está activo; cualquier fantasma colisionado durante frightened es comestible (incluido si está saliendo). El corral sigue inaccesible para Pac-Man, por lo que no genera colisiones inválidas.
- **Sí:** `frightenedTimer` global en `game`. Evita duplicar estado por fantasma y simplifica el reinicio.
- **No:** modo “ojos” con navegación de regreso. Requiere estado/IA/render extra; se deja fuera.
- **No:** parpadeo de fin de frightened. Requiere más lógica de render/tiempo.
- **No:** puntaje progresivo 200/400/800/1600. Requiere contador por power pellet.
- **No:** cambio de velocidad por frightened o por nivel.

## Riesgos

| Riesgo                                                            | Mitigación                                                                                                                              |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| La colisión quite vida durante frightened por orden de evaluación | Evaluar primero si `frightenedTimer > 0` en la rama de colisión; solo aplicar pérdida de vida en la rama no frightened.                 |
| El temporizador se decrementa más de una vez por frame            | Decrementar `frightenedTimer` en un único punto de `update()` por tick.                                                                 |
| Un fantasma comido queda en estado inconsistente (exiting/timer)  | Al comerlo, resetear explícitamente `x/y` a `GHOST_STARTS[index]`, `dir` inicial, `exiting=false`, `exitDelay=GHOST_EXIT_DELAY_FRAMES`. |
| El efecto sobrevive a una muerte o reinicio                       | Forzar `frightenedTimer = 0` en `createGame()` y `resetPositions()`.                                                                    |
| La huida rompe alineación o elige direcciones inválidas           | Reusar `aligned()`, `canMove()` y el filtrado de opciones/reversa ya existente; no cambiar velocidades.                                 |
| Fantasma en salida guiada se comporta raro en frightened          | Mantener salida guiada cuando `exiting === true` para preservar SPEC 02/03; solo cambia color/comestibilidad.                           |

## Qué **no** incluye esta spec

- Modo “ojos” y retorno animado al corral.
- Parpadeo de advertencia, sonidos o HUD de frightened.
- Puntaje progresivo por cadena de fantasmas.
- Cambios de velocidad por estado frightened/nivel.
- Nuevos niveles, frutas, scatter/chase por oleada ni cambios de laberinto.

Si alguna de estas capacidades se quiere, va en una spec propia.
