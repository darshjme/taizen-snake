import test from 'node:test';
import assert from 'node:assert/strict';
import { createBonus } from '../src/bonus.js';

test('Stack Relay clears seeded rows with normal controls and pays one completion reward', () => {
  const round = createBonus('blocks');
  round.input('Enter');
  assert.equal(round.state.lines, 1);
  assert.equal(round.state.points, 110);
  assert.equal(round.state.phase, 'playing');
  for (const key of ['ArrowLeft', 'ArrowLeft', 'Enter', 'ArrowRight', 'Enter']) round.input(key);
  assert.equal(round.state.lines, 2);
  assert.equal(round.state.won, true);
  assert.equal(round.state.phase, 'done');
  assert.equal(round.state.points, 430);
  round.input('Enter');
  round.step();
  assert.equal(round.state.points, 430);
});

test('Stack Relay rotates, respects bounds, falls under gravity and ends an unattended round', () => {
  const round = createBonus('blocks');
  round.input('ArrowUp');
  assert.equal(round.state.shape.length, 4);
  for (let i = 0; i < 12; i++) round.input('ArrowLeft');
  assert.equal(round.state.x, 0);
  round.input('ArrowDown');
  assert.equal(round.state.y, 1);
  for (let i = 0; i < 5; i++) round.step();
  assert.equal(round.state.y, 2);
  for (let i = 0; i < 481; i++) round.step();
  assert.equal(round.state.phase, 'done');
  assert.equal(round.state.won, false);
  assert.ok(round.state.points > 0);
});

function travel(round, direction, count) {
  round.input('Arrow' + direction);
  for (let i = 0; i < count; i++) round.step();
}

test('Beacon Run permits a live eight-beacon route past the drone and opens its center gate', () => {
  const round = createBonus('maze');
  const route = [['Up', 3], ['Right', 12], ['Down', 2], ['Left', 1], ['Right', 1],
    ['Down', 4], ['Left', 12], ['Up', 2], ['Right', 1]];
  for (const [direction, count] of route) travel(round, direction, count);
  assert.equal(round.state.beacons.size, 0);
  assert.match(round.state.status, /Gate open/);
  assert.equal(round.state.points, 280);
  assert.equal(round.state.phase, 'playing');
  for (const [direction, count] of [['Left', 1], ['Up', 2], ['Right', 4], ['Down', 1], ['Right', 2]]) {
    travel(round, direction, count);
  }
  assert.ok(round.state.won);
  assert.equal(round.state.phase, 'done');
  assert.equal(round.state.points, 480);
  travel(round, 'Down', 20);
  assert.equal(round.state.points, 480);
});

test('Beacon Run edge tunnels wrap, the drone can catch the player and earned points carry to the result', () => {
  const round = createBonus('maze');
  travel(round, 'Left', 2);
  assert.deepEqual(round.state.player, { x: 14, y: 4 });
  travel(round, 'Left', 1);
  travel(round, 'Up', 3);
  assert.equal(round.state.points, 35);
  for (let i = 0; i < 261 && round.state.phase === 'playing'; i++) round.step();
  assert.equal(round.state.phase, 'done');
  assert.ok(round.state.ticks < 260, 'collided with the drone');
  assert.equal(round.state.points, 35);
  assert.equal(round.state.won, false);
});

test('The maze clock closes the round on the last tick without awarding victory', () => {
  const round = createBonus('maze');
  round.state.ticks = 259;
  round.step();
  assert.equal(round.state.phase, 'done');
  assert.equal(round.state.won, false);
  assert.equal(round.state.points, 0);
});
