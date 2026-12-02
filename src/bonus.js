// Both cabinets use the campaign clock. Pausing that clock freezes the bonus as well.
const PIECES = [
  [[1, 1, 1, 1]], [[2, 2], [2, 2]], [[3, 3, 3, 3]], [[0, 4, 0], [4, 4, 4]],
  [[5, 0, 0], [5, 5, 5]], [[0, 6, 6], [6, 6, 0]], [[0, 0, 7], [7, 7, 7]],
  [[8, 8, 0], [0, 8, 8]]
];
const BLOCK_COLORS = ['#536783', '#59e7db', '#ffc66f', '#a6ec73', '#ae9af9', '#ff8c65', '#65d1fe', '#f689cb', '#c2da69'];
const MAZE = [
  '#######.#######',
  '#.............#',
  '#.###.#.#.###.#',
  '#.....#.#.....#',
  '...#.......#...',
  '#.....#.#.....#',
  '#.###.#.#.###.#',
  '#.............#',
  '#######.#######'
];
const DIRECTIONS = {
  ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1]
};
const DIRECTION_KEYS = Object.keys(DIRECTIONS);
const mazeCells = MAZE.map((row, y) => Array.from(row, (tile, x) => tile === '#' ? null : { x, y }));
const sameCell = (a, b) => a.x === b.x && a.y === b.y;
const id = ({ x, y }) => y * MAZE[0].length + x;

function finish(state, won) {
  if (state.phase !== 'playing') return;
  state.phase = 'done';
  state.won = won;
  if (won) state.points += 200;
}

function shapeCells(shape, visit) {
  for (let y = 0; y < shape.length; y++) {
    for (let x = 0; x < shape[y].length; x++) {
      if (shape[y][x]) visit(x, y, shape[y][x]);
    }
  }
}

function makeBlocks() {
  const cols = 8, rows = 10, tickMs = 125, budget = 480, pieceLimit = 14;
  let revision = 0;
  const emptyRow = () => Array(cols).fill(0);
  const board = Array.from({ length: rows }, emptyRow);
  board[rows - 2] = [9, 0, 0, 0, 0, 0, 0, 9];
  board[rows - 1] = [9, 9, 0, 0, 0, 0, 9, 9];
  const state = {
    kind: 'blocks', title: 'Stack Relay', goal: 'Complete two rows before the relay closes.',
    instructions: 'Left / Right move · Up rotates · Down lowers · OK drops',
    phase: 'playing', won: false, points: 0, lines: 0, locked: 0, ticks: 0, board,
    shape: PIECES[0], x: 2, y: 0,
    get secondsLeft() { return Math.ceil((budget - this.ticks) * tickMs / 1000); },
    get status() { return this.lines + ' / 2 rows · ' + this.secondsLeft + 's'; }
  };

  function fits(shape, left, top) {
    for (let y = 0; y < shape.length; y++) {
      for (let x = 0; x < shape[y].length; x++) {
        if (!shape[y][x]) continue;
        const bx = x + left, by = y + top;
        if (bx < 0 || bx >= cols || by < 0 || by >= rows || board[by][bx]) return false;
      }
    }
    return true;
  }

  function landingY() {
    let y = state.y;
    while (fits(state.shape, state.x, y + 1)) y++;
    return y;
  }

  function lock() {
    revision++;
    shapeCells(state.shape, (x, y, color) => { board[state.y + y][state.x + x] = color; });
    const remaining = board.filter(row => row.some(cell => !cell));
    const cleared = rows - remaining.length;
    board.splice(0, rows, ...Array.from({ length: cleared }, emptyRow), ...remaining);
    state.locked++;
    state.lines += cleared;
    state.points += 10 + cleared * 100;
    if (state.lines >= 2 || state.locked === pieceLimit) {
      finish(state, state.lines >= 2);
      return;
    }
    state.shape = PIECES[state.locked % PIECES.length];
    state.x = Math.floor((cols - state.shape[0].length) / 2);
    state.y = 0;
    if (!fits(state.shape, state.x, state.y)) finish(state, false);
  }

  function lower() {
    if (fits(state.shape, state.x, state.y + 1)) {
      state.y++;
      revision++;
    } else lock();
  }

  function input(key) {
    if (state.phase !== 'playing') return;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const x = state.x + (key === 'ArrowLeft' ? -1 : 1);
      if (fits(state.shape, x, state.y)) { state.x = x; revision++; }
    } else if (key === 'ArrowUp') {
      const rotated = state.shape[0].map((_, i) => state.shape.map(row => row[i]).reverse());
      for (const kick of [0, -1, 1, -2, 2]) {
        if (!fits(rotated, state.x + kick, state.y)) continue;
        revision++;
        state.shape = rotated;
        state.x += kick;
        break;
      }
    } else if (key === 'ArrowDown') lower();
    else if (key === 'Enter') { state.y = landingY(); lock(); }
  }

  function step() {
    if (state.phase !== 'playing') return;
    state.ticks++;
    if (state.ticks === budget) { finish(state, false); revision++; }
    else if (state.ticks % 5 === 0) lower();
  }

  function draw(canvas) {
    const surface = surfaceFor(canvas);
    if (!needsPaint(surface, draw, revision)) return;
    const wide = surface.width > surface.height * 1.1;
    const ctx = beginCabinet(surface, wide ? 13 : cols, wide ? rows : rows + 1.25, '#101923');
    const next = PIECES[(state.locked + 1) % PIECES.length];
    ctx.save();
    ctx.translate(wide ? 8.7 : 0, 0);
    ctx.fillStyle = '#20363c';
    ctx.fillRect(0, 0, wide ? 4.3 : cols, wide ? 3.3 : 1.04);
    ctx.fillStyle = '#66d6c9';
    ctx.fillRect(0, 0, .11, wide ? 3.3 : 1.04);
    ctx.fillStyle = '#d6e6df';
    ctx.font = 'bold .46px sans-serif';
    ctx.fillText('NEXT', .4, wide ? .78 : .69);
    if (wide) ctx.translate(.15 + (4 - next[0].length) / 2, 1.06);
    else { ctx.translate(2.4, .11); ctx.scale(.4, .4); }
    shapeCells(next, (x, y, color) => block(ctx, x, y, color));
    ctx.restore();
    if (!wide) ctx.translate(0, 1.25);
    ctx.fillStyle = '#121d29';
    ctx.fillRect(0, 0, cols, rows);
    ctx.strokeStyle = '#59777f';
    ctx.lineWidth = .065;
    ctx.strokeRect(0, 0, cols, rows);
    ctx.strokeStyle = '#293946';
    ctx.lineWidth = .027;
    ctx.beginPath();
    for (let x = 1; x < cols; x++) { ctx.moveTo(x, 0); ctx.lineTo(x, rows); }
    for (let y = 1; y < rows; y++) { ctx.moveTo(0, y); ctx.lineTo(cols, y); }
    ctx.stroke();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (board[y][x]) block(ctx, x, y, board[y][x]);
    }
    if (state.phase === 'playing') {
      const dock = landingY();
      ctx.strokeStyle = '#89b5b0';
      ctx.lineWidth = .065;
      shapeCells(state.shape, (x, y) => ctx.strokeRect(state.x + x + .13, dock + y + .13, .74, .74));
      shapeCells(state.shape, (x, y, color) => block(ctx, state.x + x, state.y + y, color));
    }
    ctx.restore();
  }
  return { state, tickMs, input, step, draw };
}

function adjacent(cell, direction) {
  const [dx, dy] = DIRECTIONS[direction];
  const x = (cell.x + dx + MAZE[0].length) % MAZE[0].length;
  const y = (cell.y + dy + MAZE.length) % MAZE.length;
  return mazeCells[y][x];
}

function makeMaze() {
  const tickMs = 225, budget = 260;
  const exit = { x: 7, y: 4 };
  const state = {
    kind: 'maze', title: 'Beacon Run', goal: 'Collect eight beacons, then reach the center gate.',
    instructions: 'D-pad steers · Use edge tunnels to evade the drone',
    phase: 'playing', won: false, points: 0, ticks: 0, player: mazeCells[4][1],
    enemy: mazeCells[4][10], exit, facing: 'ArrowRight',
    beacons: new Set([[1,1], [7,1], [13,1], [12,3], [13,7], [7,7], [1,7], [2,5]].map(([x, y]) => id({ x, y }))),
    get secondsLeft() { return Math.ceil((budget - this.ticks) * tickMs / 1000); },
    get status() { return (this.beacons.size ? (8 - this.beacons.size) + ' / 8 beacons' : 'Gate open') + ' · ' + this.secondsLeft + 's'; }
  };
  let direction, queued, previousEnemy;
  function input(key) {
    if (state.phase === 'playing' && Object.prototype.hasOwnProperty.call(DIRECTIONS, key)) queued = key;
  }

  function moveEnemy() {
    let closest, bestDistance = Infinity;
    for (const key of DIRECTION_KEYS) {
      const next = adjacent(state.enemy, key);
      if (!next || next === previousEnemy) continue;
      const dx = Math.abs(next.x - state.player.x), dy = Math.abs(next.y - state.player.y);
      const distance = Math.min(dx, MAZE[0].length - dx) + Math.min(dy, MAZE.length - dy);
      if (distance < bestDistance) { closest = next; bestDistance = distance; }
    }
    const next = closest || previousEnemy;
    previousEnemy = state.enemy;
    if (next) state.enemy = next;
  }

  function step() {
    if (state.phase !== 'playing') return;
    state.ticks++;
    if (queued && adjacent(state.player, queued)) { direction = queued; queued = undefined; }
    if (direction) {
      const next = adjacent(state.player, direction);
      if (next) { state.player = next; state.facing = direction; }
    }
    if (sameCell(state.player, state.enemy)) { finish(state, false); return; }
    if (state.beacons.delete(id(state.player))) state.points += 35;
    if (!state.beacons.size && sameCell(state.player, exit)) { finish(state, true); return; }
    if (state.ticks > 8 && state.ticks % 3 === 0) moveEnemy();
    if (sameCell(state.player, state.enemy) || state.ticks === budget) finish(state, false);
  }

  function draw(canvas) {
    const surface = surfaceFor(canvas);
    if (!needsPaint(surface, draw, state.ticks)) return;
    const ctx = beginCabinet(surface, MAZE[0].length, MAZE.length, '#101b23');
    ctx.fillStyle = '#10242c';
    ctx.fillRect(0, 0, MAZE[0].length, MAZE.length);
    const paths = mazePaths();
    ctx.fillStyle = '#294957'; ctx.fill(paths.walls);
    ctx.fillStyle = '#638f95'; ctx.fill(paths.edges);
    ctx.fillStyle = '#304a50'; ctx.fill(paths.floor);
    const gateOpen = !state.beacons.size;
    ctx.strokeStyle = gateOpen ? '#b3ffc1' : '#729497';
    ctx.lineWidth = gateOpen ? .10 : .07;
    ctx.strokeRect(exit.x+.13, exit.y+.13, .74, .74);
    if (gateOpen) {
      ctx.strokeStyle = '#7ce7a4';
      ctx.beginPath(); ctx.arc(exit.x+.5, exit.y+.5, .19, 0, 2 * Math.PI); ctx.stroke();
    } else {
      ctx.fillStyle = '#658488';
      ctx.fillRect(exit.x+.34, exit.y+.45, .32, .10);
    }
    ctx.fillStyle = '#a1f5d5';
    ctx.beginPath();
    const r = .22 + .018 * Math.sin(state.ticks * .65);
    for (const key of state.beacons) {
      const x = key % MAZE[0].length + .5, y = Math.floor(key / MAZE[0].length) + .5;
      ctx.moveTo(x, y-r); ctx.lineTo(x+r, y); ctx.lineTo(x, y+r); ctx.lineTo(x-r, y); ctx.closePath();
    }
    ctx.fill();
    ctx.save();
    ctx.translate(state.enemy.x+.5, state.enemy.y+.5);
    ctx.fillStyle = '#ff826f';
    ctx.beginPath(); ctx.moveTo(0,-.37); ctx.lineTo(.37,-.1); ctx.lineTo(.27,.29); ctx.lineTo(-.27,.29); ctx.lineTo(-.37,-.1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#381c2f'; ctx.fillRect(-.22,-.07,.44,.13);
    ctx.fillStyle = '#fff0c5'; ctx.fillRect(-.06,-.08,.12,.14);
    ctx.restore();
    ctx.translate(state.player.x+.5, state.player.y+.5);
    const [dx, dy] = DIRECTIONS[state.facing];
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ffd079';
    ctx.beginPath(); ctx.moveTo(.4,0); ctx.lineTo(-.31,-.31); ctx.lineTo(-.16,0); ctx.lineTo(-.31,.31); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff5ba'; ctx.fillRect(-.1,-.07,.2,.14);
    ctx.restore();
  }
  return { state, tickMs, input, step, draw };
}

// Geometry stays in tile coordinates so every maze frame and canvas size shares three paths.
let mazeGeometry;
function mazePaths() {
  if (mazeGeometry) return mazeGeometry;
  const walls = new Path2D(), edges = new Path2D(), floor = new Path2D();
  for (let y = 0; y < MAZE.length; y++) {
    for (let x = 0; x < MAZE[y].length; x++) {
      if (MAZE[y][x] !== '#') { floor.rect(x+.47, y+.47, .06, .06); continue; }
      walls.rect(x, y, 1, 1);
      if (!MAZE[y-1] || MAZE[y-1][x] !== '#') edges.rect(x, y, 1, .07);
      if (!MAZE[y+1] || MAZE[y+1][x] !== '#') edges.rect(x, y+.93, 1, .07);
      if (MAZE[y][x-1] !== '#') edges.rect(x, y, .07, 1);
      if (MAZE[y][x+1] !== '#') edges.rect(x+.93, y, .07, 1);
    }
  }
  mazeGeometry = { walls, edges, floor };
  return mazeGeometry;
}

const surfaces = new WeakMap();
let observer;

function sizeSurface(surface, cssWidth, cssHeight) {
  if (!cssWidth || !cssHeight) return false;
  const ratio = Math.min(1, 1280 / cssWidth, 720 / cssHeight);
  const width = Math.max(1, Math.round(cssWidth * ratio));
  const height = Math.max(1, Math.round(cssHeight * ratio));
  if (surface.width === width && surface.height === height) return false;
  surface.width = width;
  surface.height = height;
  surface.revision = NaN;
  return true;
}

function surfaceFor(canvas) {
  let surface = surfaces.get(canvas);
  if (!surface) {
    surface = { canvas, ctx: canvas.getContext('2d'), width: 0, height: 0 };
    surfaces.set(canvas, surface);
    sizeSurface(surface, canvas.clientWidth, canvas.clientHeight);
    if (typeof ResizeObserver !== 'undefined') {
      if (!observer) observer = new ResizeObserver(entries => {
        for (const { target, contentRect } of entries) {
          const view = surfaces.get(target);
          if (sizeSurface(view, contentRect.width, contentRect.height) && view.draw) view.draw(target);
        }
      });
      observer.observe(canvas);
    }
  } else if (!observer) sizeSurface(surface, canvas.clientWidth, canvas.clientHeight);
  return surface;
}

function needsPaint(surface, draw, revision) {
  if (surface.draw === draw && surface.revision === revision) return false;
  surface.draw = draw;
  if (!surface.ctx || !surface.width || !surface.height) return false;
  if (surface.canvas.width !== surface.width) surface.canvas.width = surface.width;
  if (surface.canvas.height !== surface.height) surface.canvas.height = surface.height;
  surface.revision = revision;
  return true;
}

function beginCabinet({ ctx, width, height }, cols, rows, background) {
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  const tile = Math.min(width / (cols+.8), height / (rows+.65));
  const left = (width - cols * tile) / 2, top = (height - rows * tile) / 2;
  ctx.strokeStyle = '#23313b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = left % tile; x < width; x += tile) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
  for (let y = top % tile; y < height; y += tile) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
  ctx.stroke();
  ctx.save();
  ctx.translate(left, top);
  ctx.scale(tile, tile);
  return ctx;
}

function block(ctx, x, y, value) {
  ctx.fillStyle = BLOCK_COLORS[value % BLOCK_COLORS.length];
  ctx.fillRect(x+.035, y+.035, .93, .93);
  ctx.fillStyle = 'rgba(255,255,255,.22)';
  ctx.fillRect(x+.085, y+.085, .83, .09);
  ctx.fillStyle = 'rgba(8,26,34,.36)';
  ctx.fillRect(x+.08, y+.78, .83, .12);
  ctx.fillRect(x+.76, y+.32, .10, .39);
}

export function createBonus(kind) {
  if (kind === 'blocks') return makeBlocks();
  if (kind === 'maze') return makeMaze();
  throw new RangeError('Unknown bonus round: ' + kind);
}
