# SPEC 01 — Cuatro fantasmas con comportamientos diferenciados

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-12-20
> **Objetivo:** Agregar 4 fantasmas al juego, cada uno con una personalidad de movimiento distinta, incluyendo uno que persigue agresivamente a Pac-Man.

## Alcance

**Entra:**

- Definir 4 fantasmas en `src/js/maze.js` (reemplazando los 2 actuales) con posición inicial, `kind` y orden estable.
- Implementar 4 comportamientos de decisión de dirección en `src/js/game.js` (uno por `kind`), manteniendo las reglas existentes de movimiento (alineación a grilla, túnel, no giro de 180° salvo callejón, puerta del corral bloqueada para Pac-Man pero no para fantasmas).
- Ajustar `src/js/render.js` para que el color de cada fantasma corresponda a su identidad (`kind`/orden definido) con los 4 colores ya existentes.
- Mantener el flujo actual del juego: inicio, movimiento, comer dots/puntaje, colisión/vidas, ganar/perder, reinicio.

**Fuera (para futuras specs):**

- Modos scatter/frightened (olas de dispersión/huida global).
- Power pellets y posibilidad de comer fantasmas.
- Velocidades distintas por fantasma o cambios de velocidad por nivel.
- Sonidos, animaciones extra, puntuación por comer fantasmas.
- Niveles adicionales o cambios de laberinto.

## Modelo de datos

```js
// src/js/maze.js
const GHOST_STARTS = [
  { x: 12, y: 14, kind: "blinky" }, // agresivo (rojo)
  { x: 13, y: 14, kind: "pinky" }, // emboscador (rosa)
  { x: 14, y: 14, kind: "inky" }, // aleatorio (cian)
  { x: 15, y: 14, kind: "clyde" }, // tímido (naranja)
];
```

```js
// src/js/render.js (orden alineado 1:1 con GHOST_STARTS)
// índice 0 blinky, 1 pinky, 2 inky, 3 clyde
const GHOST_COLORS = ["#ff0000", "#ffb8ff", "#00ffff", "#ffb852"];
```

```js
// src/js/game.js — actor fantasma (sin cambios de forma; se reutiliza)
{
  x, y,        // posición en tiles (fraccional)
  dir,         // 'left' | 'right' | 'up' | 'down'
  speed,       // GHOST_SPEED (0.1) — igual para los 4
  kind,        // 'blinky' | 'pinky' | 'inky' | 'clyde'
}
```

Convenciones:

- Coordenadas: origen arriba-izquierda, `(x, y)` en tiles.
- El objetivo de persecución se calcula con posiciones redondeadas de Pac-Man (`Math.round`) y dirección actual de Pac-Man (`game.pacman.dir`).
- Distancia usada para decidir: Manhattan `|dx| + |dy|`.
- Umbral de “cerca” para `clyde`: `8` celdas Manhattan.

## Comportamientos (reglas)

Se evalúan en `decideGhost(game, g)` solo cuando el fantasma está alineado a celda (comportamiento actual). Las opciones válidas excluyen el giro de 180° (`OPPOSITE`) salvo que no haya otra salida (callejón), igual que hoy.

- **`blinky` (agresivo, rojo):** objetivo = celda actual de Pac-Man `(round(p.x), round(p.y))`. Elige la dirección válida que **minimiza** la distancia Manhattan al objetivo. Sin aleatoriedad. (Es la persecución directa/agresiva.)
- **`pinky` (emboscador, rosa):** objetivo = celda actual de Pac-Man + `DIRS[p.dir] * 4` (4 tiles por delante según la dirección actual de Pac-Man). Si `p.dir` no es válida, usa la celda actual de Pac-Man. Elige la dirección válida que **minimiza** la distancia Manhattan al objetivo.
- **`inky` (aleatorio, cian):** elige una dirección válida al azar entre las opciones (comportamiento `random` actual).
- **`clyde` (tímido, naranja):** calcula `dist` = Manhattan entre la celda del fantasma y la celda actual de Pac-Man. Si `dist > 8`, persigue como `blinky` (minimiza distancia al Pac-Man). Si `dist <= 8`, huye: elige la dirección válida que **maximiza** la distancia Manhattan a Pac-Man.

En empates de distancia, se mantiene la primera opción encontrada en el orden de evaluación (determinista dado el orden de `DIRS`).

## Plan de implementación

1. **Actualizar datos de fantasmas en `src/js/maze.js`.** Reemplazar `GHOST_STARTS` por los 4 entries definidos (`blinky`, `pinky`, `inky`, `clyde`) en posiciones `(12,14)(13,14)(14,14)(15,14)`. Prueba manual: recargar el juego y confirmar que `createGame()` crea 4 fantasmas (inspección en consola) y que no hay errores.
2. **Alinear colores en `src/js/render.js`.** Reordenar `GHOST_COLORS` a `['#ff0000', '#ffb8ff', '#00ffff', '#ffb852']` para que el índice coincida con `GHOST_STARTS`. Prueba manual: recargar y ver 4 fantasmas con colores rojo, rosa, cian y naranja en el corral.
3. **Extraer helpers de objetivo/elección en `src/js/game.js`.** Agregar una función pequeña para calcular distancia Manhattan y/o elegir dirección min/max hacia un objetivo, reutilizable por los `kind` (sin cambiar aún el comportamiento visible más allá de preparar el código). Prueba manual: el juego corre igual que antes (los 2 comportamientos existentes equivalen).
4. **Implementar los 4 `kind` en `decideGhost` (`src/js/game.js`).** Reemplazar la rama `hunter/random` por `blinky/pinky/inky/clyde` según las reglas de la sección “Comportamientos”. Mantener: filtro anti-180°, fallback de callejón, uso de `canMove` con actor `ghost`. Prueba manual: recargar y observar que cada fantasma se mueve con patrón distinto; `blinky` persigue directamente a Pac-Man de forma consistente.
5. **Verificación manual completa.** Ejecutar el juego en navegador (abrir `src/index.html` o servir `src/`) y recorrer los criterios de aceptación. Confirmar que no se rompió movimiento de Pac-Man, túnel, comer dots, puntaje/vidas, overlays ganar/perder ni reinicio.

## Criterios de aceptación

- [ ] El juego carga sin errores en la consola al abrir `src/index.html`.
- [ ] Se muestran exactamente 4 fantasmas al iniciar la partida, ubicados en `(12,14)`, `(13,14)`, `(14,14)`, `(15,14)`.
- [ ] Cada fantasma tiene un color distinto y consistente con su identidad: `blinky` rojo, `pinky` rosa, `inky` cian, `clyde` naranja.
- [ ] `blinky` persigue agresivamente a Pac-Man: en intersecciones elige la dirección que reduce la distancia Manhattan a la posición actual de Pac-Man (comportamiento directo y consistente, sin giros aleatorios).
- [ ] `pinky` apunta 4 celdas por delante de Pac-Man (según la dirección actual de Pac-Man) en lugar de a su celda actual.
- [ ] `inky` elige direcciones válidas de forma aleatoria en intersecciones.
- [ ] `clyde` persigue a Pac-Man cuando está a más de 8 celdas Manhattan y se aleja (maximiza distancia) cuando está a 8 celdas o menos.
- [ ] Ningún fantasma realiza giros de 180° salvo cuando está en un callejón sin otra salida.
- [ ] Los fantasmas atraviesan la puerta del corral (`tile 3`) y usan el túnel de la fila 14 igual que antes.
- [ ] Pac-Man sigue sin poder atravesar paredes ni la puerta del corral, y el túnel funciona para Pac-Man.
- [ ] Comer dots, el puntaje, las vidas, la colisión Pac-Man/fantasma, los estados ganar/perder y el reinicio funcionan como antes.

## Decisiones

- **Sí:** 4 personalidades fijas (`blinky` agresivo, `pinky` emboscador, `inky` aleatorio, `clyde` tímido). Cubre el pedido y mantiene el código simple y legible.
- **Sí:** `blinky` usa persecución Manhattan directa a la posición actual de Pac-Man, sin aumento de velocidad. Cumple “perseguir agresivamente” con cambio mínimo y predecible sobre la base actual (`hunter`).
- **Sí:** `pinky` apunta a `posición de Pac-Man + dirección actual * 4` tiles. Regla simple y determinista; si la dirección no es válida, cae a la posición actual de Pac-Man.
- **Sí:** `clyde` huye maximizando distancia Manhattan a Pac-Man cuando `dist <= 8`, y persigue cuando `dist > 8`. Evita introducir esquinas fijas y reutiliza la misma métrica Manhattan.
- **Sí:** posiciones iniciales `(12,14)(13,14)(14,14)(15,14)`, centradas en la fila 14 del corral. Caben en el espacio existente (filas 13-15, cols 11-16) y son simétricas.
- **Sí:** nombres clásicos `blinky/pinky/inky/clyde` como `kind`. Comunican identidad/color/comportamiento de forma reconocible.
- **Sí:** reordenar `GHOST_COLORS` para alinear índice con `GHOST_STARTS`. Evita un mapeo implícito por nombre disperso y mantiene el render por índice.
- **No:** aumentar velocidad de `blinky`. Se descartó para no alterar el balance/movimiento alineado; la agresividad se expresa en la decisión de ruta.
- **No:** power pellets, modos scatter/frightened, comer fantasmas, sonidos, niveles. Fuera de alcance; cada uno amerita su propia spec.
- **No:** IA por pathfinding global (BFS/A\* completo). Innecesario para el laberinto actual; la heurística Manhattan local es suficiente y coherente con el código existente.

## Riesgos

| Riesgo                                                                   | Mitigación                                                                                                                                    |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| El orden de `GHOST_STARTS` y `GHOST_COLORS` queda desalineado            | Definir el orden explícito en ambos archivos (blinky, pinky, inky, clyde) y verificar visualmente los 4 colores en el arranque.               |
| El objetivo de `pinky` cae fuera del mapa/túnel o en zona no transitable | El objetivo solo se usa para puntuar direcciones válidas (`canMove`); elegir una dirección siempre se basa en celdas adyacentes transitables. |
| `clyde` oscila en el umbral de 8 celdas                                  | Aceptable para el alcance (comportamiento simple); se documenta el umbral fijo. Ajuste fino queda fuera de esta spec.                         |
| Un `kind` desconocido rompe el movimiento                                | Definir un fallback seguro en `decideGhost` (p. ej. tratar como `inky`/aleatorio) para no bloquear el bucle.                                  |

## Qué **no** incluye esta spec

- Power pellets ni modo frightened.
- Comer fantasmas ni puntuación asociada.
- Modos scatter/chase por temporizador global.
- Velocidades diferenciadas, sonidos, animaciones nuevas o niveles.
- Cambios al laberinto más allá de no ser necesarios (el laberinto se reutiliza tal cual).

Si alguna de estas capacidades se quiere, va en una spec propia.
