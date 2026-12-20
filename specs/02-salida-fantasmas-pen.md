# SPEC 02 — Salida de fantasmas del corral

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-20
> **Objetivo:** Hacer que los 4 fantasmas salgan del corral (pen) al iniciar/reiniciar y no queden atrapados dentro.

## Alcance

**Entra:**

- Definir un objetivo de salida del corral y una lógica de “salida guiada” para fantasmas en `src/js/game.js`.
- Marcar cada fantasma como “saliendo” al crear la partida y al reposicionar tras perder una vida (`createGame` / `resetPositions`).
- Permitir que un fantasma cruce la puerta del corral (`tile 3`) solo mientras está saliendo; una vez fuera, la puerta queda bloqueada para fantasmas (y sigue bloqueada para Pac-Man).
- Mantener intactos los comportamientos por personalidad (`blinky`, `pinky`, `inky`, `clyde`) una vez que el fantasma salió al mapa.

**Fuera (para futuras specs):**

- Liberación escalonada por temporizador (salir uno por uno con delay).
- Modos scatter/frightened, power pellets, comer fantasmas.
- Cambios de velocidad, animaciones, sonidos o niveles.
- Cambios al laberinto/diseño del corral.

## Modelo de datos

```js
// src/js/game.js
const GHOST_EXIT_TARGET = { x: 13, y: 11 }; // celda transitable sobre la puerta del pen

// actor fantasma (se agrega un flag de estado de salida)
{
  x, y,        // posición en tiles (fraccional)
  dir,         // 'left' | 'right' | 'up' | 'down'
  speed,       // GHOST_SPEED (0.1)
  kind,        // 'blinky' | 'pinky' | 'inky' | 'clyde'
  exiting,     // boolean: true mientras está saliendo del corral
}
```

Convenciones:

- `exiting` inicia en `true` en `createGame()` y se restablece a `true` en `resetPositions()`.
- La salida se considera completada cuando el fantasma, alineado a celda, alcanza `y <= GHOST_EXIT_TARGET.y` (fila 11, fuera del corral); en ese momento `exiting` pasa a `false`.
- La puerta del corral es el `tile 3` (fila 12, cols 13-14 en `src/js/maze.js`).

## Plan de implementación

1. **Agregar constante de salida en `src/js/game.js`.** Definir `GHOST_EXIT_TARGET = { x: 13, y: 11 }` cerca de las constantes de movimiento. Prueba manual: el juego carga sin errores.
2. **Marcar estado `exiting` en el ciclo de vida del fantasma.** En `createGame()` agregar `exiting: true` a cada ghost; en `resetPositions()` restaurar `exiting: true` y `dir: 'up'`. Prueba manual: inspección en consola muestra `exiting: true` al iniciar.
3. **Hacer la puerta de un solo sentido.** Ajustar `isWall()`/`canMove()` para que el `tile 3` sea transitable solo para un fantasma en modo salida (p. ej. actor efectivo `ghostExiting` cuando `g.exiting === true`); para `ghost` normal y para `pacman` el `tile 3` sigue bloqueado. Prueba manual: Pac-Man no puede cruzar la puerta.
4. **Guiar la salida en `moveGhost()`/`decideGhost()`.** Al estar alineado, si `exiting` es `true` elegir dirección minimizando distancia Manhattan a `GHOST_EXIT_TARGET` (reutilizando `chooseDirToTarget`), y al llegar a `y <= GHOST_EXIT_TARGET.y` poner `exiting = false`; si `exiting` es `false`, usar la personalidad actual sin cambios. Prueba manual: los 4 fantasmas salen del corral y luego se comportan según su `kind`.
5. **Verificación manual completa.** Abrir `src/index.html` (o servir `src/`) y recorrer los criterios de aceptación, incluyendo perder una vida y reiniciar.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola al abrir `src/index.html`.
- [ ] Al iniciar la partida, los 4 fantasmas salen del corral y se mueven por el mapa (ninguno queda atrapado dentro del pen).
- [ ] Tras una colisión que resta una vida (y reposición), los 4 fantasmas vuelven a salir del corral.
- [ ] Una vez fuera, ningún fantasma reingresa al corral durante el juego normal.
- [ ] Pac-Man no puede atravesar la puerta del corral (`tile 3`).
- [ ] Los comportamientos por personalidad se mantienen después de salir: `blinky` persigue, `pinky` embosca, `inky` aleatorio, `clyde` huye cerca / persigue lejos.
- [ ] El movimiento alineado a grilla, el túnel (fila 14), comer dots/puntaje, vidas, estados ganar/perder y reinicio funcionan como antes.

## Decisiones

- **Sí:** salida guiada por objetivo (`GHOST_EXIT_TARGET = {13,11}`) reutilizando `chooseDirToTarget`. Resuelve el bloqueo con el mínimo de código y es determinista.
- **Sí:** puerta de un solo sentido (tile `3` transitable solo en `exiting`). Evita que los fantasmas reingresen al corral tras salir.
- **Sí:** marcar `exiting: true` tanto en `createGame()` como en `resetPositions()`. Cubre inicio y resets por colisión.
- **Sí:** condición de salida `y <= GHOST_EXIT_TARGET.y`. Simple y robusta para este laberinto.
- **No:** spawnear fantasmas ya fuera del pen. Más simple, pero no reproduce la salida del corral y complica el reset a una posición coherente.
- **No:** liberar fantasmas por temporizador escalonado. Cambio mayor y fuera del bug reportado; puede ir en una spec propia.

## Riesgos

| Riesgo                                                       | Mitigación                                                                                                         |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| El target de salida queda desalineado si cambia el laberinto | Definir `GHOST_EXIT_TARGET` como constante explícita junto a la lógica del pen y verificar visualmente la salida.  |
| Un fantasma normal vuelve a entrar al pen por la puerta      | Bloquear `tile 3` para ghosts cuando `exiting` es `false` (puerta de un solo sentido).                             |
| La condición de salida no se dispara por no estar alineado   | Evaluar la transición solo en el punto de alineación ya existente (`aligned()`), igual que el resto de decisiones. |

## Qué **no** incluye esta spec

- Liberación escalonada por temporizador.
- Power pellets, scatter/frightened, comer fantasmas.
- Velocidades diferenciadas, sonidos, animaciones nuevas o niveles.
- Cambios al laberinto.

Si alguna de estas capacidades se quiere, va en una spec propia.
