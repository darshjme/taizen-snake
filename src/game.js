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

export const SHOP_ITEMS = [
  { id: 'shield', name: 'Shield', price: 150 },
  { id: 'multiplier', name: 'Double cores', price: 200 },
  { id: 'life', name: 'Extra life', price: 400 },
];
export const CONTINUE_COST = 300;

const PATROLS = [
  { x: 3, y: 1, left: 3, right: 10, dx: 1 },
  { x: 20, y: 13, left: 14, right: 20, dx: -1 },
];

export function createGame(random = Math.random) {
  const state = { cols: COLS, rows: ROWS };
  const turns = [];
  const spawnTiles = [];
  const occupied = new Uint8Array(COLS * ROWS);
  const eligible = new Uint16Array(COLS * ROWS);
  let blocked, nextPower, bonusClaimed, patrolTick;

  function positionSnake(title = false) {
    const body = title
      ? [[12, 7], [11, 7], [10, 7], [9, 7], [9, 8], [9, 9], [8, 9], [7, 9], [6, 9]]
      : [[6, 7], [5, 7], [4, 7], [3, 7]];
    state.body = body.map(([x, y]) => ({ x, y }));
    state.previousBody = state.body;
    state.direction = { x: 1, y: 0 };
    turns.length = 0;
  }

  function indexSpawnTiles() {
    occupied.fill(0);
    for (const id of blocked) occupied[id] = 1;
    for (const patrol of state.enemies) {
      const row = patrol.y * COLS;
      occupied.fill(1, row + patrol.left, row + patrol.right + 1);
    }
    spawnTiles.length = 0;
    for (let id = 0; id < occupied.length; id++) {
      if (!occupied[id]) spawnTiles.push(id);
    }
  }

  function freeCell(exclude) {
    // Keep row-major order so a seeded run selects exactly the same pickups.
    occupied.fill(0);
    for (const segment of state.body) occupied[tile(segment)] = 1;
    if (exclude) occupied[tile(exclude)] = 1;
    let count = 0;
    for (const id of spawnTiles) {
      if (!occupied[id]) eligible[count++] = id;
    }
    if (!count) return null;
    const id = eligible[Math.floor(random() * count)];
    return { x: id % COLS, y: Math.floor(id / COLS) };
  }

  function placePower(preferred) {
    const cell = preferred && !blocked.has(tile(preferred)) ? preferred : freeCell(state.food);
    if (!cell) return;
    state.powerup = { ...cell, type: nextPower };
    nextPower = nextPower === 'shield' ? 'multiplier' : 'shield';
  }

  function loadLevel(index, phase) {
    blocked = obstacleTiles(LEVELS[index].walls);
    positionSnake(phase === 'title');
    state.food = { x: phase === 'title' ? 16 : 11, y: 7 };
    state.obstacles = Array.from(blocked, id => ({ x: id % COLS, y: Math.floor(id / COLS) }));
    state.enemies = PATROLS.slice(0, index < 3 ? 1 : 2).map(p => ({
      ...p, previousX: p.x, previousY: p.y
    }));
    indexSpawnTiles();
    state.levelIndex = index;
    state.foodsEaten = 0;
    state.phase = phase;
    state.clearReward = 0;
    state.powerup = null;
    patrolTick = 0;
    nextPower = index % 2 === 0 ? 'shield' : 'multiplier';
    bonusClaimed = false;
    placePower({ x: 12, y: 6 });
  }

  function newRun(phase) {
    state.score = 0;
    state.coins = 0;
    state.steps = 0;
    state.lives = 3;
    state.shield = false;
    state.multiplierCores = 0;
    loadLevel(0, phase);
  }

  function reset() {
    newRun('title');
  }

  function start() {
    if (['title', 'gameOver', 'won'].includes(state.phase)) newRun('playing');
  }

  function turn(dx, dy) {
    if (state.phase !== 'playing' || turns.length === 2) return false;
    if (!(Math.abs(dx) === 1 && dy === 0 || Math.abs(dy) === 1 && dx === 0)) return false;
    const last = turns.length ? turns[turns.length - 1] : state.direction;
    if (last.x * dx + last.y * dy !== 0) return false;
    turns.push({ x: dx, y: dy });
    return true;
  }

  function award(points) {
    state.score += points;
    state.coins += points;
  }

  function resetPosition() {
    positionSnake();
    if (state.powerup && state.body.some(p => same(p, state.powerup))) {
      const cell = freeCell(state.food);
      state.powerup = cell && { ...cell, type: state.powerup.type };
    }
    if (state.food && state.body.some(p => same(p, state.food))) state.food = freeCell(state.powerup);
  }

  function hit() {
    turns.length = 0;
    if (state.shield) {
      state.shield = false;
      resetPosition();
      return;
    }
    state.lives--;
    state.phase = state.lives > 0 ? 'lifeLost' : 'gameOver';
  }

  function movePatrols() {
    patrolTick++;
    for (const p of state.enemies) {
      p.previousX = p.x;
      p.previousY = p.y;
      if (patrolTick % 3 !== 0) continue;
      if (p.x === p.right) p.dx = -1;
      if (p.x === p.left) p.dx = 1;
      p.x += p.dx;
    }
  }

  function activate(type) {
    if (type === 'life') state.lives++;
    if (type === 'shield') state.shield = true;
    if (type === 'multiplier') state.multiplierCores = 3;
  }

  function step() {
    if (state.phase !== 'playing') return;
    if (turns.length) state.direction = turns.shift();
    const old = state.body;
    const next = {
      x: (old[0].x + state.direction.x + COLS) % COLS,
      y: (old[0].y + state.direction.y + ROWS) % ROWS,
    };
    const growing = state.food && same(next, state.food);
    const solidLength = growing ? old.length : old.length - 1;
    state.previousBody = old;
    movePatrols();
    const enemyHit = state.enemies.some(p => same(p, next)
      || (p.previousX === next.x && p.previousY === next.y && same(p, old[0])));
    if (blocked.has(tile(next)) || enemyHit || old.some((p, i) => i < solidLength && same(p, next))) {
      hit();
      return;
    }
    const body = new Array(solidLength + 1);
    body[0] = next;
    for (let i = 0; i < solidLength; i++) body[i + 1] = old[i];
    state.body = body;
    state.steps++;
    if (state.steps % 24 === 0) award(25);
    if (state.powerup && same(next, state.powerup)) {
      activate(state.powerup.type);
      state.powerup = null;
    }
    if (!growing) return;

    state.foodsEaten++;
    const value = 100 + 25 * state.levelIndex;
    award(state.multiplierCores > 0 ? value * 2 : value);
    if (state.multiplierCores > 0) state.multiplierCores--;
    state.food = state.foodsEaten >= LEVELS[state.levelIndex].goal ? null : freeCell(state.powerup);
    if (state.food === null) {
      state.clearReward = 200 + 50 * state.levelIndex;
      award(state.clearReward);
      state.phase = state.levelIndex + 1 === LEVELS.length ? 'won' : 'levelClear';
      turns.length = 0;
    } else if (!state.powerup) {
      placePower();
    }
  }

  function respawn() {
    if (state.phase !== 'lifeLost') return false;
    resetPosition();
    state.phase = 'playing';
    return true;
  }

  function continueRun() {
    if (state.phase !== 'gameOver' || state.coins < CONTINUE_COST) return false;
    state.coins -= CONTINUE_COST;
    state.lives = 1;
    resetPosition();
    state.phase = 'playing';
    return true;
  }

  function canBuy(id) {
    if (!['paused', 'lifeLost', 'levelClear'].includes(state.phase)) return false;
    const item = SHOP_ITEMS.find(entry => entry.id === id);
    if (!item || state.coins < item.price) return false;
    if (id === 'life') return state.lives < 5;
    if (id === 'shield') return !state.shield;
    return state.multiplierCores === 0;
  }

  function buy(id) {
    if (!canBuy(id)) return false;
    state.coins -= SHOP_ITEMS.find(item => item.id === id).price;
    activate(id);
    return true;
  }

  function grantBonus(points) {
    if (state.phase !== 'levelClear' || ![2, 5].includes(state.levelIndex) || bonusClaimed
        || !Number.isSafeInteger(points) || points < 0) return false;
    bonusClaimed = true;
    award(points);
    return true;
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
  return { state, start, turn, step, pause, resume, advance, reset, respawn, continueRun, canBuy, buy, grantBonus };
}
