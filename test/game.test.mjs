import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, LEVELS, CONTINUE_COST, SHOP_ITEMS } from '../src/game.js';

const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const key = ({ x, y }) => x + ',' + y;
const head = game => game.state.body[0];

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function explore(state, solids) {
  const start = state.body[0];
  const blocked = new Set(solids.map(key));
  const paths = new Map([[key(start), null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const [dx, dy] of directions) {
      const cell = {
        x: (p.x + dx + state.cols) % state.cols,
        y: (p.y + dy + state.rows) % state.rows,
      };
      const id = key(cell);
      if (blocked.has(id) || paths.has(id)) continue;
      paths.set(id, { previous: key(p), move: [dx, dy] });
      queue.push(cell);
    }
  }
  return paths;
}

function routeToFood(state) {
  const patrolLanes = state.enemies.flatMap(p => Array.from(
    { length: p.right - p.left + 1 }, (_, i) => ({ x: p.left + i, y: p.y })
  ));
  const paths = explore(state, [...state.obstacles, ...state.body.slice(1), ...patrolLanes]);
  const path = [];
  let waypoint = key(state.food);
  assert.ok(paths.has(waypoint), 'Food is accessible from current head');
  while (paths.get(waypoint)) {
    const { previous, move } = paths.get(waypoint);
    path.push(move);
    waypoint = previous;
  }
  return path.reverse();
}

test('the attract board, new campaign and reset use a stable state object', () => {
  const game = createGame();
  const state = game.state;
  assert.equal(state.phase, 'title');
  assert.ok(state.body.length > 4);
  game.step();
  assert.equal(game.turn(0, 1), false);
  game.start();
  assert.equal(state.phase, 'playing');
  assert.equal(state.score, 0);
  const initial = state.body;
  game.step();
  assert.equal(state.previousBody, initial);
  assert.deepEqual(head(game), { x: 7, y: 7 });
  game.reset();
  assert.equal(state, game.state);
  assert.equal(state.phase, 'title');
});

test('two buffered corners apply on successive ticks and reversals and repeats are ignored', () => {
  const game = createGame();
  game.start();
  assert.equal(game.turn(1, 0), false);
  assert.equal(game.turn(-1, 0), false);
  assert.equal(game.turn(1, 1), false);
  assert.equal(game.turn(0, -1), true);
  assert.equal(game.turn(0, 1), false);
  assert.equal(game.turn(-1, 0), true);
  assert.equal(game.turn(0, 1), false);
  game.step();
  assert.deepEqual(head(game), { x: 6, y: 6 });
  game.step();
  assert.deepEqual(head(game), { x: 5, y: 6 });
});

test('pause freezes movement and drops queued turns, and only the correct phases can advance', () => {
  const game = createGame();
  game.advance();
  assert.equal(game.state.phase, 'title');
  game.start();
  game.turn(0, -1);
  game.pause();
  const initial = game.state.body;
  game.start();
  game.advance();
  game.step();
  assert.equal(game.state.body, initial);
  assert.equal(game.turn(0, 1), false);
  game.resume();
  game.step();
  assert.deepEqual(head(game), { x: 7, y: 7 });
  assert.equal(game.state.levelIndex, 0);
});

test('growth, scoring, and random free-cell selection are deterministic', () => {
  for (const [random, expected] of [[0, { x: 0, y: 0 }], [0.999999, { x: 23, y: 14 }]]) {
    const game = createGame(() => random);
    game.start();
    for (let i = 0; i < 5; i++) game.step();
    assert.equal(game.state.body.length, 5);
    assert.equal(game.state.previousBody.length, 4);
    assert.equal(game.state.foodsEaten, 1);
    assert.equal(game.state.score, 100);
    assert.deepEqual(game.state.food, expected);
  }
});

test('every pickup rank selects its row-major free tile, skipping patrol routes and equipment', () => {
  let rank = 0;
  const game = createGame(() => rank);
  game.start();
  for (let i = 0; i < 5; i++) game.step();
  const { state } = game;
  const reserved = new Set([...state.obstacles, ...state.body, state.powerup].map(key));
  for (const patrol of state.enemies) {
    for (let x = patrol.left; x <= patrol.right; x++) reserved.add(key({ x, y: patrol.y }));
  }
  const available = [];
  for (let y = 0; y < state.rows; y++) {
    for (let x = 0; x < state.cols; x++) {
      if (!reserved.has(key({ x, y }))) available.push({ x, y });
    }
  }
  for (const [index, cell] of available.entries()) {
    rank = (index + 0.5) / available.length;
    game.reset();
    game.start();
    for (let i = 0; i < 5; i++) game.step();
    assert.deepEqual(state.food, cell);
  }
});

test('a vacating tail admits the head; another body segment costs a life', () => {
  const game = createGame();
  game.start();
  game.state.body = [[6, 7], [6, 6], [7, 6], [7, 7]].map(([x, y]) => ({ x, y }));
  game.step();
  assert.equal(game.state.phase, 'playing');
  assert.deepEqual(head(game), { x: 7, y: 7 });
  game.state.body = [[6, 7], [6, 6], [7, 6], [7, 7], [7, 8]].map(([x, y]) => ({ x, y }));
  game.step();
  assert.equal(game.state.phase, 'lifeLost');
  assert.equal(game.state.lives, 2);
});

test('internal obstacles cost a life and exhaust a run after three collisions', () => {
  const game = createGame();
  game.start();
  game.turn(0, -1);
  for (let i = 0; i < 4; i++) game.step();
  assert.equal(game.state.phase, 'lifeLost');
  assert.deepEqual(head(game), { x: 6, y: 4 });
  for (const expectedLives of [1, 0]) {
    assert.ok(game.respawn());
    assert.equal(game.respawn(), false);
    game.turn(0, -1);
    for (let i = 0; i < 4; i++) game.step();
    assert.equal(game.state.lives, expectedLives);
  }
  assert.equal(game.state.phase, 'gameOver');
  assert.equal(game.continueRun(), false);

  game.start();
  assert.equal(game.state.phase, 'playing');
  assert.equal(game.state.score, 0);
  assert.equal(game.state.foodsEaten, 0);
});

test('each edge leads to the opposite edge and a pickup there grows the snake', () => {
  const crossings = [
    [[23, 7], [1, 0], [0, 7]],
    [[0, 7], [-1, 0], [23, 7]],
    [[10, 14], [0, 1], [10, 0]],
    [[10, 0], [0, -1], [10, 14]],
  ];
  for (const [[x, y], [dx, dy], [toX, toY]] of crossings) {
    const game = createGame(() => 0);
    game.start();
    const { state } = game;
    state.body = [{ x, y }, { x: x - dx, y: y - dy }];
    state.direction = { x: dx, y: dy };
    state.food = { x: toX, y: toY };
    const before = state.body;
    game.step();
    assert.deepEqual(head(game), { x: toX, y: toY });
    assert.deepEqual(state.previousBody, before);
    assert.deepEqual(state.body.slice(1), before);
    assert.equal(state.phase, 'playing');
    assert.equal(state.foodsEaten, 1);
    assert.equal(state.score, 100);
    game.step();
    assert.deepEqual(head(game), { x: toX + dx, y: toY + dy });
  }
});

test('wrapped moves detect body collisions and allow entry into a departing tail', () => {
  for (const collision of [false, true]) {
    const game = createGame();
    game.start();
    const body = [[23, 7], [23, 6], [0, 6], [0, 7]];
    if (collision) body.push([0, 8]);
    game.state.body = body.map(([x, y]) => ({ x, y }));
    game.step();
    assert.equal(game.state.phase, collision ? 'lifeLost' : 'playing');
    assert.deepEqual(head(game), { x: collision ? 23 : 0, y: 7 });
  }
});

test('real steering completes all nine connected maps and unlocks replay', () => {
  const game = createGame(seededRandom(410));
  const { state } = game;
  const maps = new Set();
  game.start();
  let campaignScore = 0;
  for (const [i, level] of LEVELS.entries()) {
    assert.equal(state.levelIndex, i);
    assert.equal(level.world, ['Neon District', 'Jungle Front', 'Night Dojo'][Math.floor(i / 3)]);
    assert.equal(state.foodsEaten, 0);
    if (i) assert.ok(level.stepMs < LEVELS[i - 1].stepMs);
    maps.add(state.obstacles.map(key).sort().join('/'));
    assert.equal(explore(state, state.obstacles).size, state.cols * state.rows - state.obstacles.length);
    for (let food = 0; food < level.goal; food++) {
      assert.equal(state.phase, 'playing');
      assert.ok(!state.body.concat(state.obstacles).some(p => key(p) === key(state.food)));
      for (const [dx, dy] of routeToFood(state)) {
        const wasBoosted = state.multiplierCores > 0;
        game.turn(dx, dy);
        game.step();
        if (state.steps % 24 === 0) campaignScore += 25;
        if (state.foodsEaten > food) campaignScore += (100 + 25 * i) * (wasBoosted ? 2 : 1);
      }
      assert.equal(state.foodsEaten, food + 1);
    }
    assert.equal(state.clearReward, 200 + 50 * i);
    campaignScore += state.clearReward;
    assert.equal(state.score, campaignScore);
    assert.equal(state.food, null);
    assert.equal(state.phase, i === 8 ? 'won' : 'levelClear');
    game.step();
    assert.equal(state.foodsEaten, level.goal);
    if (i === 2 || i === 5) {
      assert.equal(game.grantBonus(-1), false);
      assert.equal(game.grantBonus(42), true);
      assert.equal(game.grantBonus(42), false);
      campaignScore += 42;
    } else {
      assert.equal(game.grantBonus(42), false);
    }
    assert.equal(state.score, campaignScore);
    assert.equal(state.coins, campaignScore);
    game.advance();
  }
  assert.equal(maps.size, 9);
  assert.equal(state.phase, 'won');
  game.start();
  assert.equal(state.phase, 'playing');
  assert.equal(state.levelIndex, 0);
  assert.equal(state.score, 0);
});

test('patrols move one cell every third tick, bounce and deal contact damage', () => {
  const game = createGame(() => 0);
  game.start();
  const p = game.state.enemies[0];
  const initial = p.x;
  game.step();
  game.step();
  assert.equal(p.x, initial);
  game.step();
  assert.equal(p.previousX, initial);
  assert.equal(p.x, initial + 1);
  for (let i = 0; i < (p.right - initial) * 3; i++) game.step();
  assert.equal(p.x, p.right - 1);
  assert.equal(p.dx, -1);
  game.state.body = [{ x: p.x - 1, y: p.y }];
  game.step();
  assert.equal(game.state.phase, 'lifeLost');
});

test('a head-on swap with a moving drone costs one life', () => {
  const game = createGame();
  game.start();
  game.step();
  game.step();
  const p = game.state.enemies[0];
  game.state.body = [{ x: p.x + 1, y: p.y }];
  game.state.direction = { x: -1, y: 0 };
  game.step();
  assert.equal(game.state.lives, 2);
  assert.equal(game.state.phase, 'lifeLost');
});

test('shield and multiplier are collectible, and a shield absorbs exactly one crash', () => {
  const game = createGame(() => 0.5);
  game.start();
  const s = game.state;
  for (let i = 0; i < 6; i++) game.step();
  game.turn(0, -1);
  game.step();
  assert.equal(s.shield, true);
  assert.equal(s.powerup, null);
  const score = s.score;
  const firstCore = s.foodsEaten;
  s.body = [{ x: 6, y: 4 }];
  game.step();
  assert.equal(s.phase, 'playing');
  assert.equal(s.shield, false);
  assert.equal(s.lives, 3);
  assert.equal(s.score, score);
  assert.equal(s.foodsEaten, firstCore);
  assert.deepEqual(head(game), { x: 6, y: 7 });
  s.food = { x: 7, y: 7 };
  game.step();
  assert.equal(s.powerup.type, 'multiplier');
  s.powerup = { ...s.powerup, x: 8, y: 7 };
  game.step();
  assert.equal(s.multiplierCores, 3);
  s.food = { x: 9, y: 7 };
  game.step();
  assert.equal(s.score, score + 100 + 200 + s.clearReward);
  assert.equal(s.multiplierCores, 2);
  game.advance();
  assert.equal(s.multiplierCores, 2);
});

test('survival awards accrue once per 24 successful moves and freeze during pause or loss', () => {
  const game = createGame(() => 0);
  game.start();
  for (let i = 0; i < 23; i++) game.step();
  game.pause();
  for (let i = 0; i < 48; i++) game.step();
  assert.equal(game.state.steps, 23);
  assert.equal(game.state.score, 100);
  game.resume();
  game.step();
  assert.equal(game.state.score, 125);
  assert.equal(game.state.coins, 125);
  game.state.body = [{ x: 6, y: 4 }];
  game.turn(0, -1);
  game.step();
  assert.equal(game.state.steps, 24);
  assert.equal(game.state.phase, 'lifeLost');
  game.step();
  assert.equal(game.state.coins, 125);
  game.respawn();
  assert.equal(game.state.foodsEaten, 1);
  assert.equal(game.state.steps, 24);
  game.step();
  assert.equal(game.state.score, 125);
});

test('earned coins buy supplies and a continue, leaving lifetime run score intact', () => {
  const game = createGame(() => 0);
  game.start();
  const s = game.state;
  s.coins = s.score = 3500;
  assert.equal(game.canBuy('shield'), false);
  game.pause();
  assert.equal(game.buy('missing'), false);
  for (const id of ['shield', 'multiplier', 'life', 'life']) assert.equal(game.buy(id), true);
  assert.equal(s.lives, 5);
  assert.equal(s.multiplierCores, 3);
  for (const item of SHOP_ITEMS) assert.equal(game.buy(item.id), false);
  assert.equal(s.coins, 2350);
  assert.equal(s.score, 3500);
  game.resume();
  s.shield = false;
  s.lives = 1;
  s.foodsEaten = 2;
  s.body = [{ x: 6, y: 4 }];
  game.turn(0, -1);
  game.step();
  assert.equal(s.phase, 'gameOver');
  assert.equal(game.buy('life'), false);
  assert.equal(game.continueRun(), true);
  assert.equal(game.continueRun(), false);
  assert.equal(s.phase, 'playing');
  assert.equal(s.lives, 1);
  assert.equal(s.foodsEaten, 2);
  assert.equal(s.score, 3500);
  assert.equal(s.coins, 2350 - CONTINUE_COST);
  s.body = [{ x: 6, y: 4 }];
  game.turn(0, -1);
  game.step();
  s.coins = CONTINUE_COST - 1;
  assert.equal(game.continueRun(), false);
  assert.equal(s.phase, 'gameOver');
  game.start();
  assert.equal(s.coins, 0);
  assert.equal(s.steps, 0);
  assert.equal(s.lives, 3);
});
