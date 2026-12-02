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
  const emptyRow = () => Array(cols).fill(0);
  const board = Array.from({ length: rows }, emptyRow);
  board[rows - 2] = [9, 0, 0, 0, 0, 0, 0, 9];
  board[rows - 1] = [9, 9, 0, 0, 0, 0, 9, 9];
  const state = {
    kind: 'blocks', title: 'Stack Relay', goal: 'Complete two rows before the relay closes.',
    instructions: 'Left / Right move · Up rotates · Down lowers · OK drops',
    phase: 'playing', won: false, points: 0, lines: 0, locked: 0, ticks: 0, board,
    shape: PIECES[0], x: 2, y: 0,
    get status() { return this.lines + ' / 2 rows · ' + Math.ceil((budget - this.ticks) * tickMs / 1000) + 's'; }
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
    if (fits(state.shape, state.x, state.y + 1)) state.y++;
    else lock();
  }

  function input(key) {
    if (state.phase !== 'playing') return;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const x = state.x + (key === 'ArrowLeft' ? -1 : 1);
      if (fits(state.shape, x, state.y)) state.x = x;
    } else if (key === 'ArrowUp') {
      const rotated = state.shape[0].map((_, i) => state.shape.map(row => row[i]).reverse());
      for (const kick of [0, -1, 1, -2, 2]) {
        if (!fits(rotated, state.x + kick, state.y)) continue;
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
    if (state.ticks === budget) finish(state, false);
    else if (state.ticks % 5 === 0) lower();
  }

  function draw(canvas) {
    const preview = canvas.clientWidth > canvas.clientHeight * 1.1;
    const ctx = beginCabinet(canvas, preview ? 13 : cols, rows, '#101923');
    if (!ctx) return;
    ctx.fillStyle = '#121d29';
    ctx.fillRect(0, 0, cols, rows);
    ctx.strokeStyle = '#273342';
    ctx.lineWidth = .027;
    ctx.strokeRect(0, 0, cols, rows);
    ctx.beginPath();
    for (let x = 1; x < cols; x++) { ctx.moveTo(x, 0); ctx.lineTo(x, rows); }
    for (let y = 1; y < rows; y++) { ctx.moveTo(0, y); ctx.lineTo(cols, y); }
    ctx.stroke();
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (board[y][x]) block(ctx, x, y, board[y][x]);
    }
    if (state.phase === 'playing') {
      const dock = landingY();
      ctx.strokeStyle = '#659091';
      ctx.lineWidth = .065;
      shapeCells(state.shape, (x, y) => ctx.strokeRect(state.x + x + .13, dock + y + .13, .74, .74));
      shapeCells(state.shape, (x, y, color) => block(ctx, state.x + x, state.y + y, color));
    }
    if (preview) {
      const next = PIECES[(state.locked + 1) % PIECES.length];
      ctx.fillStyle = '#1e3039';
      ctx.fillRect(8.7, 0, 4.3, 3.3);
      ctx.fillStyle = '#66d6c9';
      ctx.fillRect(8.7, 0, .11, 3.3);
      ctx.fillStyle = '#d6e6df';
      ctx.font = 'bold .46px sans-serif';
      ctx.fillText('NEXT', 9.13, .78);
      shapeCells(next, (x, y, color) => block(ctx, 8.85 + (4 - next[0].length) / 2 + x, 1.06 + y, color));
    }
    ctx.restore();
  }
  return { state, tickMs, input, step, draw };
}

function adjacent(cell, direction) {
  const [dx, dy] = DIRECTIONS[direction];
  const x = (cell.x + dx + MAZE[0].length) % MAZE[0].length;
  const y = (cell.y + dy + MAZE.length) % MAZE.length;
  return MAZE[y][x] === '#' ? null : { x, y };
}

function makeMaze() {
  const tickMs = 225, budget = 260;
  const exit = { x: 7, y: 4 };
  const state = {
    kind: 'maze', title: 'Beacon Run', goal: 'Collect eight beacons, then reach the center gate.',
    instructions: 'D-pad steers · Use edge tunnels to evade the drone',
    phase: 'playing', won: false, points: 0, ticks: 0, player: { x: 1, y: 4 },
    enemy: { x: 10, y: 4 }, exit, facing: 'ArrowRight',
    beacons: new Set([[1,1], [7,1], [13,1], [12,3], [13,7], [7,7], [1,7], [2,5]].map(([x, y]) => id({ x, y }))),
    get status() { return (this.beacons.size ? (8 - this.beacons.size) + ' / 8 beacons' : 'Gate open') + ' · ' + Math.ceil((budget - this.ticks) * tickMs / 1000) + 's'; }
  };
  let direction, queued, previousEnemy;
  function input(key) {
    if (state.phase === 'playing' && Object.prototype.hasOwnProperty.call(DIRECTIONS, key)) queued = key;
  }

  function moveEnemy() {
    let choices = Object.keys(DIRECTIONS).map(key => adjacent(state.enemy, key)).filter(Boolean);
    if (choices.length > 1 && previousEnemy) choices = choices.filter(cell => !sameCell(cell, previousEnemy));
    if (!choices.length) return;
    const distance = cell => {
      const dx = Math.abs(cell.x - state.player.x), dy = Math.abs(cell.y - state.player.y);
      return Math.min(dx, MAZE[0].length - dx) + Math.min(dy, MAZE.length - dy);
    };
    previousEnemy = state.enemy;
    state.enemy = choices.reduce((best, cell) => distance(cell) < distance(best) ? cell : best);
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

  function draw(canvas, time = 0) {
    const ctx = beginCabinet(canvas, MAZE[0].length, MAZE.length, '#101b23');
    if (!ctx) return;
    ctx.fillStyle = '#10242c';
    ctx.fillRect(0, 0, MAZE[0].length, MAZE.length);
    for (let y = 0; y < MAZE.length; y++) {
      for (let x = 0; x < MAZE[y].length; x++) {
        if (MAZE[y][x] === '#') {
          ctx.fillStyle = '#294957';
          ctx.fillRect(x, y, 1, 1);
          ctx.fillStyle = '#5d8d92';
          if (!MAZE[y-1] || MAZE[y-1][x] !== '#') ctx.fillRect(x, y, 1, .07);
          if (!MAZE[y+1] || MAZE[y+1][x] !== '#') ctx.fillRect(x, y+.93, 1, .07);
          if (MAZE[y][x-1] !== '#') ctx.fillRect(x, y, .07, 1);
          if (MAZE[y][x+1] !== '#') ctx.fillRect(x+.93, y, .07, 1);
        } else {
          ctx.fillStyle = '#29454a';
          ctx.fillRect(x+.47, y+.47, .06, .06);
        }
      }
    }
    ctx.strokeStyle = state.beacons.size ? '#56767a' : '#b9ffab';
    ctx.lineWidth = .08;
    ctx.strokeRect(exit.x+.14, exit.y+.14, .72, .72);
    if (!state.beacons.size) {
      ctx.strokeStyle = '#7ce7a4';
      ctx.strokeRect(exit.x+.30, exit.y+.30, .40, .40);
    }
    ctx.fillStyle = '#9ff3d2';
    for (const key of state.beacons) {
      const x = key % MAZE[0].length + .5, y = Math.floor(key / MAZE[0].length) + .5;
      const r = .21 + .025 * Math.sin(time * 3);
      ctx.beginPath(); ctx.moveTo(x, y-r); ctx.lineTo(x+r, y); ctx.lineTo(x, y+r); ctx.lineTo(x-r, y); ctx.closePath(); ctx.fill();
    }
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

function beginCabinet(canvas, cols, rows, background) {
  const cssWidth = Math.max(1, canvas.clientWidth), cssHeight = Math.max(1, canvas.clientHeight);
  const ratio = Math.min(1, 1280 / cssWidth, 720 / cssHeight);
  const width = Math.max(1, Math.round(cssWidth * ratio));
  const height = Math.max(1, Math.round(cssHeight * ratio));
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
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
