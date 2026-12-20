// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: "right", right: "left", up: "down", down: "up" };

const PACMAN_SPEED = 1 / 12; // 1/12 celda/frame -> alinea cada 12 frames
const GHOST_SPEED = 1 / 14; // 1/14 celda/frame -> alinea cada 14 frames
const GHOST_EXIT_DELAY_FRAMES = 120; // ~2 s a 60 fps (bucle requestAnimationFrame)
const GHOST_EXIT_TARGET = { x: 13, y: 11 }; // celda transitable sobre la puerta del pen
const FRIGHTENED_DURATION_FRAMES = 600; // ~10 s a 60 fps
const FRIGHTENED_GHOST_SCORE = 200;

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map((row) => row.slice());
  // La celda de inicio de Pacman arranca sin dot.
  grid[PACMAN_START.y][PACMAN_START.x] = 0;

  let dots = 0;
  for (const row of grid) for (const v of row) if (v === 2 || v === 4) dots++;

  return {
    state: "start",
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    frightenedTimer: 0,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: "left",
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map((g, i) => ({
      x: g.x,
      y: g.y,
      dir: i % 2 === 0 ? "left" : "right",
      speed: GHOST_SPEED,
      kind: g.kind,
      exiting: false,
      exitDelay: GHOST_EXIT_DELAY_FRAMES * (i + 1),
    })),
  };
}

function aligned(v) {
  return Math.abs(v - Math.round(v)) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman / ghost:      bloqueados por pared (1) y puerta (3)
//   ghostExiting:        bloqueado solo por pared (1)
function isWall(grid, x, y, actor) {
  if (y < 0 || y >= grid.length) return true;
  if (x < 0 || x >= grid[0].length) return true;
  const v = grid[y][x];
  if (v === 1) return true;
  if (v === 3 && actor !== "ghostExiting") return true;
  return false;
}

// Actor efectivo para consultar movimientos: solo un fantasma saliendo puede
// cruzar la puerta del pen.
function ghostActor(g) {
  return g.exiting ? "ghostExiting" : "ghost";
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove(grid, x, y, dir, actor) {
  const d = DIRS[dir];
  if (!d) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if (ty === TUNNEL_ROW && (tx < 0 || tx >= grid[0].length)) return true;
  return !isWall(grid, tx, ty, actor);
}

function wrapTunnel(a, width) {
  if (Math.round(a.y) === TUNNEL_ROW) {
    if (a.x < 0) a.x += width;
    else if (a.x >= width) a.x -= width;
  }
}

function movePacman(game) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[0].length;

  if (aligned(p.x) && aligned(p.y)) {
    p.x = Math.round(p.x);
    p.y = Math.round(p.y);

    // Aplicar giro pendiente si es posible.
    if (p.nextDir && canMove(grid, p.x, p.y, p.nextDir, "pacman")) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot (10 pts) o power pellet (50 pts).
    const tile = grid[p.y][p.x];
    if (tile === 2 || tile === 4) {
      grid[p.y][p.x] = 0;
      game.score += tile === 4 ? 50 : 10;
      game.dotsRemaining--;
      if (tile === 4) {
        game.frightenedTimer = FRIGHTENED_DURATION_FRAMES;
      }
    }
    // Si no puede seguir, se detiene en la celda.
    if (!canMove(grid, p.x, p.y, p.dir, "pacman")) return;
  }

  const d = DIRS[p.dir];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel(p, width);
}

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function chooseDirToTarget(choices, gx, gy, tx, ty, maximize) {
  let best = choices[0];
  let bestDist = maximize ? -Infinity : Infinity;
  for (const dir of choices) {
    const d = DIRS[dir];
    if (!d) continue;
    const nx = gx + d.x;
    const ny = gy + d.y;
    const dist = manhattan(nx, ny, tx, ty);
    if (maximize ? dist > bestDist : dist < bestDist) {
      bestDist = dist;
      best = dir;
    }
  }
  return best;
}

function decideGhost(game, g) {
  const grid = game.grid;
  const p = game.pacman;

  const actor = ghostActor(g);
  const options = Object.keys(DIRS).filter((dir) => dir !== OPPOSITE[g.dir] && canMove(grid, g.x, g.y, dir, actor));
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [OPPOSITE[g.dir]];

  const px = Math.round(p.x);
  const py = Math.round(p.y);
  const gx = g.x;
  const gy = g.y;

  // Salida guiada: mientras salga, ignora su personalidad y va al objetivo.
  if (g.exiting) {
    g.dir = chooseDirToTarget(choices, gx, gy, GHOST_EXIT_TARGET.x, GHOST_EXIT_TARGET.y, false);
    return;
  }

  // Frightened: huida aleatoria en intersecciones, evitando reversa cuando hay opciones.
  if (game.frightenedTimer > 0) {
    g.dir = choices[Math.floor(Math.random() * choices.length)];
    return;
  }

  if (g.kind === "blinky") {
    g.dir = chooseDirToTarget(choices, gx, gy, px, py, false);
    return;
  }

  if (g.kind === "pinky") {
    const pd = DIRS[p.dir] || { x: 0, y: 0 };
    const tx = px + pd.x * 4;
    const ty = py + pd.y * 4;
    g.dir = chooseDirToTarget(choices, gx, gy, tx, ty, false);
    return;
  }

  if (g.kind === "inky") {
    g.dir = choices[Math.floor(Math.random() * choices.length)];
    return;
  }

  if (g.kind === "clyde") {
    const dist = manhattan(gx, gy, px, py);
    if (dist > 8) {
      g.dir = chooseDirToTarget(choices, gx, gy, px, py, false);
    } else {
      g.dir = chooseDirToTarget(choices, gx, gy, px, py, true);
    }
    return;
  }

  // Fallback seguro: comportamiento aleatorio para kinds desconocidos.
  g.dir = choices[Math.floor(Math.random() * choices.length)];
}

function moveGhost(game, g) {
  const grid = game.grid;
  const width = grid[0].length;

  // Espera en el corral: rebote horizontal, sin personalidad y sin cruzar la puerta.
  if (g.exitDelay > 0) {
    g.exitDelay--;
    if (g.exitDelay > 0) {
      if (aligned(g.x) && aligned(g.y)) {
        g.x = Math.round(g.x);
        g.y = Math.round(g.y);
        // Como "ghost", el tile 3 (puerta) cuenta como pared.
        if (!canMove(grid, g.x, g.y, g.dir, "ghost")) g.dir = OPPOSITE[g.dir];
        // Si ambas direcciones estan bloqueadas, se queda en la celda.
        if (!canMove(grid, g.x, g.y, g.dir, "ghost")) return;
      }
      g.x += DIRS[g.dir].x * g.speed;
      return;
    }
    // Termino la espera: sale guiado desde donde esta, sin teletransporte.
    g.exiting = true;
  }

  if (aligned(g.x) && aligned(g.y)) {
    g.x = Math.round(g.x);
    g.y = Math.round(g.y);
    // Ya fuera del corral: vuelve a su comportamiento habitual.
    if (g.exiting && g.y <= GHOST_EXIT_TARGET.y) g.exiting = false;
    decideGhost(game, g);
    if (!canMove(grid, g.x, g.y, g.dir, ghostActor(g))) return;
  }

  const d = DIRS[g.dir];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel(g, width);
}

function resetPositions(game) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = "left";
  p.nextDir = null;
  game.frightenedTimer = 0;
  game.ghosts.forEach((g, i) => {
    g.x = GHOST_STARTS[i].x;
    g.y = GHOST_STARTS[i].y;
    g.dir = i % 2 === 0 ? "left" : "right";
    g.exiting = false;
    g.exitDelay = GHOST_EXIT_DELAY_FRAMES * (i + 1);
  });
}

function collides(a, b) {
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;
}

function update(game) {
  if (game.frightenedTimer > 0) game.frightenedTimer--;

  movePacman(game);
  game.ghosts.forEach((g) => moveGhost(game, g));

  for (let i = 0; i < game.ghosts.length; i++) {
    const g = game.ghosts[i];
    if (!collides(game.pacman, g)) continue;

    // Frightened: Pac-Man se come al fantasma y este vuelve al corral.
    if (game.frightenedTimer > 0) {
      game.score += FRIGHTENED_GHOST_SCORE;
      g.x = GHOST_STARTS[i].x;
      g.y = GHOST_STARTS[i].y;
      g.dir = i % 2 === 0 ? "left" : "right";
      g.exiting = false;
      g.exitDelay = GHOST_EXIT_DELAY_FRAMES;
      continue;
    }

    game.lives--;
    if (game.lives <= 0) {
      game.state = "lost";
      return;
    }
    resetPositions(game);
    break;
  }

  if (game.dotsRemaining <= 0) game.state = "won";
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
