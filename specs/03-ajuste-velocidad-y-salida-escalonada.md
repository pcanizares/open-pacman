# SPEC 03 — Ajuste de velocidad y salida escalonada de fantasmas

> **Estado:** Implementado
> **Depende de:** SPEC 02
> **Fecha:** 2026-12-20
> **Objetivo:** Reducir la velocidad de Pac-Man y de los fantasmas y hacer que los fantasmas salgan del corral uno por uno con una espera visible.

## Alcance

**Entra:**

- Reducir la velocidad de Pac-Man en `src/js/game.js` de `0.125` (`1/8`) a `1/12` celda/frame.
- Reducir la velocidad de los fantasmas en `src/js/game.js` de `0.1` (`1/10`) a `1/14` celda/frame.
- Agregar un contador de espera por fantasma (`exitDelay`, en frames) para escalonar la salida del corral en `src/js/game.js`.
- Hacer que los fantasmas esperen su turno moviéndose dentro del corral (rebote horizontal izquierda-derecha) sin poder cruzar la puerta (`tile 3`) mientras esperan.
- Liberar a cada fantasma cuando su `exitDelay` llega a `0`, iniciando desde su posición actual la salida guiada existente hacia `GHOST_EXIT_TARGET`.
- Aplicar la misma lógica de velocidades y espera escalonada tanto en `createGame()` como en `resetPositions()`.

**Fuera de alcance (para futuras specs):**

- Liberación por reglas del Pac-Man original (conteo de dots, temporizador global por nivel).
- Power pellets, modos scatter/frightened, comer fantasmas.
- Cambios de velocidad por nivel, por fantasma o por estado (frightened/eyes).
- Cambios al laberinto, animaciones, sonidos o HUD.
- Delta-time en milisegundos (el juego mantiene el ritmo por frames del bucle).

## Modelo de datos

```js
// src/js/game.js
const PACMAN_SPEED = 1 / 12; // celda/frame (alineación cada 12 frames)
const GHOST_SPEED = 1 / 14;  // celda/frame (alineación cada 14 frames)
const GHOST_EXIT_DELAY_FRAMES = 120; // ~2 s a 60 fps (bucle requestAnimationFrame)

// actor fantasma (se agrega contador de espera)
{
  x, y,        // posición en tiles (fraccional)
  dir,         // 'left' | 'right' | 'up' | 'down'
  speed,       // GHOST_SPEED (1/14)
  kind,        // 'blinky' | 'pinky' | 'inky' | 'clyde'
  exiting,     // boolean: true solo mientras está saliendo del corral (puede cruzar tile 3)
  exitDelay,   // frames restantes de espera dentro del corral
}
```

Convenciones:

- El orden de los fantasmas es el de `GHOST_STARTS` en `src/js/maze.js`: índice 0 `blinky`, 1 `pinky`, 2 `inky`, 3 `clyde`.
- `exitDelay` inicial = `GHOST_EXIT_DELAY_FRAMES * (index + 1)` (`blinky`=120, `pinky`=240, `inky`=360, `clyde`=480).
- Dirección inicial de espera (alternada por índice): índice par (`blinky`, `inky`) = `'left'`; índice impar (`pinky`, `clyde`) = `'right'`.
- Estado de espera: `exitDelay > 0` y `exiting === false`.
- Estado de salida guiada: `exiting === true` (comportamiento ya definido por SPEC 02, objetivo `GHOST_EXIT_TARGET = { x: 13, y: 11 }`).
- El contador se mide en frames del bucle (`update`/`moveGhost`), no en milisegundos.

## Comportamiento esperado

### Velocidades

- Pac-Man se mueve a `1/12` de celda por frame y mantiene alineación de grilla (valores `1/n`).
- Los fantasmas se mueven a `1/14` de celda por frame y mantienen alineación de grilla.
- Los fantasmas quedan ligeramente más lentos que Pac-Man.

### Espera en el corral

- Al iniciar la partida y al reiniciar posiciones tras perder una vida, los 4 fantasmas vuelven a su celda inicial de `GHOST_STARTS`, con `exitDelay` reiniciado según su índice y `exiting = false`.
- Mientras `exitDelay > 0`, el fantasma se mueve dentro del corral rebotando horizontalmente: avanza en su `dir` actual (`left`/`right`) y, al no poder avanzar por pared, invierte la dirección.
- Mientras espera, el fantasma no puede cruzar la puerta del corral (`tile 3` se comporta como bloqueada para él).
- En cada tick de juego, `exitDelay` decrementa en 1 para los fantasmas que aún esperan.
- Cuando `exitDelay` llega a `0`, el fantasma pasa a `exiting = true` y comienza la salida guiada desde su posición actual (sin teletransporte).

### Salida guiada y comportamiento normal

- La salida guiada reutiliza la lógica existente de SPEC 02 (`GHOST_EXIT_TARGET`, `chooseDirToTarget`, permiso de cruzar `tile 3` solo con `exiting === true`).
- Al completar la salida (`y <= GHOST_EXIT_TARGET.y`, según SPEC 02), `exiting` pasa a `false` y el fantasma retoma su personalidad (`blinky/pinky/inky/clyde`) sin cambios.

## Plan de implementación

1. **Ajustar constantes de velocidad en `src/js/game.js`.** Cambiar `PACMAN_SPEED` a `1/12` y `GHOST_SPEED` a `1/14`. Agregar `GHOST_EXIT_DELAY_FRAMES = 120`. Prueba manual: el juego carga y se nota movimiento más lento; Pac-Man y fantasmas siguen alineando a la grilla (sin trabarse en esquinas).
2. **Agregar estado de espera en `createGame()` (`src/js/game.js`).** Inicializar cada fantasma con `exitDelay = GHOST_EXIT_DELAY_FRAMES * (index + 1)`, `exiting = false` y `dir` alternada por índice (`left` para índice par, `right` para impar). Prueba manual: inspección en consola muestra `exitDelay` 120/240/360/480 y `exiting` en `false` al iniciar.
3. **Aplicar el mismo reset en `resetPositions()` (`src/js/game.js`).** Al reposicionar tras perder vida, restaurar posición, `exitDelay`, `exiting = false` y dirección alternada por índice. Prueba manual: tras perder una vida, los fantasmas vuelven al corral y repiten la espera escalonada.
4. **Implementar espera/rebote en `moveGhost()` (`src/js/game.js`).** Si `exitDelay > 0`: decrementar `exitDelay`; mover con rebote horizontal (si no puede seguir en `dir`, invertir `left`/`right`); no usar personalidad ni salida guiada; no permitir cruce de puerta. Cuando `exitDelay` llega a `0`, marcar `exiting = true`. Prueba manual: los fantasmas se mueven dentro del corral y salen de a uno cada ~2 segundos.
5. **Conservar salida guiada y bloqueo de puerta (`src/js/game.js`).** Verificar que `isWall`/`canMove`/`ghostActor` sigan permitiendo `tile 3` solo cuando `exiting === true`, y que al salir (`y <= GHOST_EXIT_TARGET.y`) se desactive `exiting` y se retome la personalidad. Prueba manual: ningún fantasma cruza la puerta antes de su turno; tras salir no reingresa.
6. **Verificación manual completa.** Abrir `src/index.html` (o servir `src/`) y recorrer todos los criterios de aceptación, incluyendo inicio, pérdida de vida, túnel, comer dots, ganar/perder y reinicio.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola al abrir `src/index.html`.
- [ ] Pac-Man se mueve más lento que antes y mantiene movimiento alineado a la grilla (puede girar y recorrer pasillos sin trabarse).
- [ ] Los fantasmas se mueven más lento que antes y mantienen movimiento alineado a la grilla.
- [ ] Los fantasmas son más lentos que Pac-Man (`1/14` < `1/12`).
- [ ] Al iniciar la partida, los 4 fantasmas permanecen dentro del corral esperando su turno (ninguno sale inmediatamente).
- [ ] Mientras esperan, los fantasmas se mueven dentro del corral con rebote horizontal izquierda-derecha y no cruzan la puerta (`tile 3`).
- [ ] Los fantasmas salen escalonados en orden `blinky`, `pinky`, `inky`, `clyde`, con ~120 frames (~2 s a 60 fps) de diferencia entre cada uno.
- [ ] Cada fantasma inicia su salida desde la posición en la que se encuentra al terminar su espera (sin teletransporte a su celda inicial).
- [ ] Tras salir, cada fantasma retoma su personalidad normal (`blinky` persigue, `pinky` embosca, `inky` aleatorio, `clyde` tímido/huye cerca).
- [ ] Tras perder una vida y reposicionar, la espera escalonada se repite con los mismos tiempos y el mismo orden.
- [ ] Pac-Man no puede atravesar la puerta del corral (`tile 3`).
- [ ] Ningún fantasma reingresa al corral durante el juego normal después de salir.
- [ ] El túnel (fila 14), comer dots/puntaje, vidas, colisión Pac-Man/fantasma, estados ganar/perder y reinicio funcionan como antes.

## Decisiones

- **Sí:** velocidades en fracciones `1/n` (`Pac-Man 1/12`, fantasmas `1/14`). Mantienen la alineación de grilla que el código asume.
- **Sí:** medición por frames del bucle (`GHOST_EXIT_DELAY_FRAMES = 120`). Coherente con el bucle actual basado en `requestAnimationFrame` y sin delta-time.
- **Sí:** espera escalonada para los 4 (incluido `blinky`) con `exitDelay = 120 * (index + 1)`. Cumple el pedido de que no salgan todos juntos ni demasiado rápido.
- **Sí:** movimiento de espera con rebote horizontal izquierda-derecha, dirección inicial alternada por índice. Da movimiento visible dentro del corral con cambio mínimo.
- **Sí:** modelo `exitDelay` + `exiting`. `exitDelay` controla la espera; `exiting` mantiene el significado de SPEC 02 (salida guiada y permiso de cruzar puerta).
- **Sí:** salida desde la posición actual al terminar la espera. Evita saltos visuales y reutiliza la salida guiada existente.
- **Sí:** aplicar en `createGame()` y `resetPositions()`. Mantiene comportamiento consistente en inicio y tras perder vida.
- **No:** temporizador global único en `game`. Se descartó para mantener el estado de salida encapsulado por fantasma y simplificar el reset.
- **No:** quietos en la jaula. El usuario pidió movimiento dentro de la jaula.
- **No:** reglas originales de liberación por dots/tiempo global de nivel. Más complejo y fuera del pedido.

## Riesgos

| Riesgo                                                          | Mitigación                                                                                                                            |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Velocidades que no sean `1/n` rompen la alineación y los giros  | Usar constantes expresadas como `1/12` y `1/14` y verificar giros/pasillos en prueba manual.                                          |
| Un fantasma cruza la puerta antes de tiempo                     | Permitir `tile 3` solo cuando `exiting === true`; durante `exitDelay > 0` tratar al fantasma como actor `ghost` bloqueado por puerta. |
| El decremento de `exitDelay` se aplica más de una vez por frame | Decrementar `exitDelay` en un único punto por tick de `moveGhost` (una llamada por fantasma por frame).                               |
| El rebote horizontal se traba en un borde o dirección inválida  | Al estar alineado, si la dirección actual no es válida invertir entre `left`/`right`; mantener la lógica de alineación existente.     |
| El cambio desincroniza inicio y reset                           | Usar la misma inicialización de `exitDelay`, `exiting` y `dir` en `createGame()` y `resetPositions()`.                                |

## Qué **no** incluye esta spec

- Power pellets, comer fantasmas o modos frightened/scatter por temporizador global.
- Reglas de liberación del arcade original basadas en dots o nivel.
- Velocidades diferenciadas por fantasma o por nivel.
- Delta-time real, sonidos, animaciones nuevas o cambios de HUD/laberinto.

Si alguna de estas capacidades se quiere, va en una spec propia.
