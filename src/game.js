const COLS = 24;
const ROWS = 15;

// Each segment includes both ends. All nine maps leave a clear opening run.
export const LEVELS = [
  { name: 'Signal Alley', world: 'Neon District', goal: 3, stepMs: 235, walls: [
    [3, 3, 7, 3], [16, 3, 20, 3], [3, 11, 7, 11], [16, 11, 20, 11],
  ] },
  { name: 'Night Market', world: 'Neon District', goal: 4, stepMs: 216, walls: [
    [4, 2, 4, 4], [9, 3, 11, 3], [15, 2, 15, 4], [19, 6, 21, 6],
    [3, 10, 5, 10], [9, 10, 9, 12], [14, 11, 16, 11], [20, 10, 20, 12],
  ] },
  { name: 'Relay Station', world: 'Neon District', goal: 5, stepMs: 200, walls: [
    [3, 2, 8, 2], [8, 2, 8, 4], [12, 3, 12, 6], [17, 3, 20, 3],
    [17, 3, 17, 5], [3, 10, 3, 12], [3, 12, 7, 12], [11, 9, 11, 12],
    [16, 10, 20, 10], [20, 10, 20, 12],
  ] },
  { name: 'Moss Landing', world: 'Jungle Front', goal: 5, stepMs: 193, walls: [
    [2, 4, 6, 4], [6, 3, 6, 4], [10, 2, 13, 2], [16, 5, 20, 5],
    [16, 4, 16, 5], [3, 11, 7, 11], [10, 9, 14, 9], [14, 9, 14, 11],
    [18, 12, 21, 12],
  ] },
  { name: 'Floodgate Run', world: 'Jungle Front', goal: 6, stepMs: 182, walls: [
    [4, 2, 4, 5], [4, 2, 6, 2], [8, 9, 8, 12], [8, 12, 10, 12],
    [11, 3, 11, 5], [11, 3, 14, 3], [15, 8, 15, 11], [15, 11, 18, 11],
    [20, 3, 20, 7], [19, 3, 20, 3], [2, 10, 4, 10],
  ] },
  { name: 'Canopy Outpost', world: 'Jungle Front', goal: 6, stepMs: 171, walls: [
    [2, 3, 6, 3], [6, 3, 6, 5], [9, 2, 12, 2], [12, 2, 12, 5],
    [16, 4, 20, 4], [16, 4, 16, 7], [4, 9, 7, 9], [4, 9, 4, 12],
    [10, 11, 14, 11], [14, 9, 14, 11], [18, 9, 21, 9], [21, 9, 21, 12],
  ] },
  { name: 'Lantern Court', world: 'Night Dojo', goal: 6, stepMs: 161, walls: [
    [3, 3, 8, 3], [3, 3, 3, 5], [15, 3, 20, 3], [20, 3, 20, 5],
    [3, 9, 3, 11], [3, 11, 8, 11], [20, 9, 20, 11], [15, 11, 20, 11],
    [11, 5, 12, 5], [11, 9, 12, 9],
  ] },
  { name: 'Mirror Hall', world: 'Night Dojo', goal: 7, stepMs: 152, walls: [
    [3, 2, 3, 5], [6, 4, 8, 4], [8, 2, 8, 4], [11, 3, 12, 3],
    [15, 2, 15, 4], [15, 4, 17, 4], [20, 2, 20, 5], [4, 9, 4, 12],
    [7, 10, 9, 10], [9, 10, 9, 12], [11, 8, 12, 8],
    [14, 10, 16, 10], [14, 10, 14, 12], [19, 9, 19, 12],
  ] },
  { name: 'Crown Arena', world: 'Night Dojo', goal: 8, stepMs: 144, walls: [
    [2, 4, 5, 4], [5, 2, 5, 4], [8, 2, 8, 5], [8, 5, 10, 5],
    [13, 5, 15, 5], [15, 2, 15, 5], [18, 2, 18, 4], [18, 4, 21, 4],
    [2, 10, 5, 10], [5, 10, 5, 12], [8, 9, 10, 9], [8, 9, 8, 12],
    [13, 9, 15, 9], [15, 9, 15, 12], [18, 10, 21, 10], [18, 10, 18, 12],
    [20, 7, 21, 7],
  ] },
];

const tile = ({ x, y }) => y * COLS + x;
const same = (a, b) => a.x === b.x && a.y === b.y;

function obstacleTiles(segments) {
  const tiles = new Set();
  for (const [x0, y0, x1, y1] of segments) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) tiles.add(y * COLS + x);
    }
  }
  return tiles;
}

export function createGame(random = Math.random) {
  const state = { cols: COLS, rows: ROWS };
  const turns = [];
  let blocked;

  function loadLevel(index, phase) {
    blocked = obstacleTiles(LEVELS[index].walls);
    const body = phase === 'title'
      ? [[12, 7], [11, 7], [10, 7], [9, 7], [9, 8], [9, 9], [8, 9], [7, 9], [6, 9]]
      : [[6, 7], [5, 7], [4, 7], [3, 7]];
    state.body = body.map(([x, y]) => ({ x, y }));
    state.previousBody = state.body;
    state.food = { x: phase === 'title' ? 16 : 11, y: 7 };
    state.direction = { x: 1, y: 0 };
    state.obstacles = Array.from(blocked, id => ({ x: id % COLS, y: Math.floor(id / COLS) }));
    state.levelIndex = index;
    state.foodsEaten = 0;
    state.phase = phase;
    turns.length = 0;
  }

  function reset() {
    state.score = 0;
    loadLevel(0, 'title');
  }

  function start() {
    if (!['title', 'gameOver', 'won'].includes(state.phase)) return;
    state.score = 0;
    loadLevel(0, 'playing');
  }

  function turn(dx, dy) {
    if (state.phase !== 'playing' || turns.length === 2) return false;
    if (!(Math.abs(dx) === 1 && dy === 0 || Math.abs(dy) === 1 && dx === 0)) return false;
    const last = turns.length ? turns[turns.length - 1] : state.direction;
    if (last.x * dx + last.y * dy !== 0) return false;
    turns.push({ x: dx, y: dy });
    return true;
  }

  function placeFood() {
    // Sampling the free cells directly guarantees termination even on a crowded board.
    const occupied = new Set(blocked);
    for (const segment of state.body) occupied.add(tile(segment));
    let remaining = Math.floor(random() * (COLS * ROWS - occupied.size));
    for (let id = 0; id < COLS * ROWS; id++) {
      if (!occupied.has(id) && remaining-- === 0) return { x: id % COLS, y: Math.floor(id / COLS) };
    }
    return null;
  }

  function step() {
    if (state.phase !== 'playing') return;
    if (turns.length) state.direction = turns.shift();
    const old = state.body;
    const next = { x: old[0].x + state.direction.x, y: old[0].y + state.direction.y };
    const growing = state.food && same(next, state.food);
    const solidLength = growing ? old.length : old.length - 1;
    const outside = next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS;
    state.previousBody = old;
    if (outside || blocked.has(tile(next)) || old.some((p, i) => i < solidLength && same(p, next))) {
      state.phase = 'gameOver';
      turns.length = 0;
      return;
    }
    state.body = [next, ...old.slice(0, solidLength)];
    if (!growing) return;

    state.foodsEaten++;
    state.score += 100 + 25 * state.levelIndex;
    state.food = state.foodsEaten >= LEVELS[state.levelIndex].goal ? null : placeFood();
    if (state.food === null) {
      state.phase = state.levelIndex + 1 === LEVELS.length ? 'won' : 'levelClear';
      turns.length = 0;
    }
  }

  function advance() {
    if (state.phase === 'levelClear') loadLevel(state.levelIndex + 1, 'playing');
  }

  function pause() {
    if (state.phase !== 'playing') return;
    state.phase = 'paused';
    state.previousBody = state.body;
    turns.length = 0;
  }

  function resume() {
    if (state.phase === 'paused') state.phase = 'playing';
  }

  reset();
  return { state, start, turn, step, pause, resume, advance, reset };
}
