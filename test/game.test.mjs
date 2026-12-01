import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, LEVELS } from '../src/game.js';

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
      const cell = { x: p.x + dx, y: p.y + dy };
      if (cell.x < 0 || cell.x >= state.cols || cell.y < 0 || cell.y >= state.rows) continue;
      const id = key(cell);
      if (blocked.has(id) || paths.has(id)) continue;
      paths.set(id, { previous: key(p), move: [dx, dy] });
      queue.push(cell);
    }
  }
  return paths;
}

function routeToFood(state) {
  const paths = explore(state, state.obstacles.concat(state.body.slice(1)));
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

test('a vacating tail admits the head; another body segment ends the run', () => {
  const game = createGame();
  game.start();
  game.state.body = [[6, 7], [6, 6], [7, 6], [7, 7]].map(([x, y]) => ({ x, y }));
  game.step();
  assert.equal(game.state.phase, 'playing');
  assert.deepEqual(head(game), { x: 7, y: 7 });
  game.state.body = [[6, 7], [6, 6], [7, 6], [7, 7], [7, 8]].map(([x, y]) => ({ x, y }));
  game.step();
  assert.equal(game.state.phase, 'gameOver');
});

test('solid walls and board edges kill on contact; restart starts fresh', () => {
  const game = createGame();
  game.start();
  game.turn(0, -1);
  for (let i = 0; i < 4; i++) game.step();
  assert.equal(game.state.phase, 'gameOver');
  assert.deepEqual(head(game), { x: 6, y: 4 });
  game.start();
  for (let i = 0; i < 18; i++) game.step();
  assert.equal(game.state.phase, 'gameOver');
  assert.deepEqual(head(game), { x: 23, y: 7 });
  game.start();
  assert.equal(game.state.phase, 'playing');
  assert.equal(game.state.score, 0);
  assert.equal(game.state.foodsEaten, 0);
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
        game.turn(dx, dy);
        game.step();
      }
      assert.equal(state.foodsEaten, food + 1);
    }
    campaignScore += level.goal * (100 + 25 * i);
    assert.equal(state.score, campaignScore);
    assert.equal(state.food, null);
    assert.equal(state.phase, i === 8 ? 'won' : 'levelClear');
    game.step();
    assert.equal(state.foodsEaten, level.goal);
    game.advance();
  }
  assert.equal(maps.size, 9);
  assert.equal(state.phase, 'won');
  game.start();
  assert.equal(state.phase, 'playing');
  assert.equal(state.levelIndex, 0);
  assert.equal(state.score, 0);
});
