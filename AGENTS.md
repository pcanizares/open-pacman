# AGENTS.md

## Project snapshot
- Small Pac-Man MVP (vanilla JS + HTML + CSS, no framework, no bundler, no package manager).
- No build, lint, test, or CI config is present in this repo (no `package.json` / workflows).
- Run locally by opening `src/index.html` in a browser, or serving `src/` with any static file server.

## Code structure (script-order matters)
- `src/index.html` loads scripts as plain globals in this order: `js/maze.js` -> `js/game.js` -> `js/render.js` -> `js/main.js`. Keep that order; there are no ES modules/imports.
- `src/js/maze.js`: source-of-truth level data. `MAZE_STR` (28x31 ASCII) is parsed into numeric `MAZE` (pristine, never mutate). Exposes `MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS` on `window`. Tile codes: `1` wall, `2` dot, `0` empty, `3` ghost-door.
- `src/js/game.js`: game state/rules. `createGame()` deep-copies `MAZE` into `game.grid` (mutable per run) and clears Pac-Man start cell. Owns movement, collision, scoring/lives, win/lose, tunnel wrap. Exposes `createGame`, `update`, `DIRS` on `window`.
- `src/js/render.js`: canvas drawing only; reads `game.grid` (not `MAZE`) so eaten dots disappear. Exposes `draw` on `window`.
- `src/js/main.js`: DOM wiring, keyboard (`Arrow*` -> `nextDir`), overlay/start-restart, `requestAnimationFrame` loop calling `update` then `draw`.
- `src/css/style.css`: layout/overlay styling; canvas is 560x620 (`28*20` x `31*20`, tile size 20).

## Domain/implementation quirks
- Coordinates are tile-based `(x,y)`; actors move in fractional tile units but logic assumes grid alignment (`aligned()` / speeds `0.125` pacman, `0.1` ghost). Preserve alignment behavior when changing movement.
- Tunnel is row `TUNNEL_ROW` (14); horizontal wrap is special-cased. Ghost door tile (`3`) blocks Pac-Man but not ghosts (`isWall`).
- Ghost AI: `hunter` minimizes Manhattan distance to Pac-Man; `random` picks random valid direction; both avoid 180° turns unless forced.
- Game states: `start` -> `playing` -> `won`/`lost`; restart recreates game via `createGame()`.

## Spec-driven workflow (repo convention)
- This repo is used for Spec Driven Development. Specs go in `specs/` as `NN-slug.md` (see `.agents/skills/spec/SKILL.md` and template at `.agents/skills/spec/template.md`).
- Use the `spec` skill to draft specs and `spec-impl` to implement an approved spec; follow those skill rules (no code during `/spec`; `/spec-impl` requires an Approved-state spec and follows the plan stepwise).
- `skills-lock.json` pins the installed `spec`/`spec-impl` skills (source: `Klerith/fernando-skills`).

## Working notes
- UI/text and code comments are mostly Spanish; keep consistent with existing tone when editing user-facing strings.
- There are no automated tests; manually verify by running the game in a browser (movement, wall collision, tunnel wrap, dot eating/score, ghost collision/lives, win/lose overlays, restart).