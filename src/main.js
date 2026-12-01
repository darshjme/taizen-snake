import { createGame, LEVELS } from './game.js';
import { createRenderer } from './renderer.js';
import { enableAudio, playCue } from './sound.js';

const game = createGame();
const { state } = game;
const element = id => document.getElementById(id);
const renderer = createRenderer(element('board'));
document.body.dataset.renderer = renderer.mode;
const bestKey = 'taizen-snake.best.v1';
let best = 0;
try { best = Number(localStorage.getItem(bestKey)) || 0; } catch { /* Storage is optional. */ }

const actionButton = element('overlay-action');
const worldDescriptions = {
  'Neon District': 'Race through neon alleys beneath the city skyline.',
  'Jungle Front': 'Wind through jungle outposts and overgrown floodgates.',
  'Night Dojo': 'Enter lantern-lit courtyards on the way to the final arena.'
};
const overlays = {
  title: ['Ready to run?', 'Collect cores. Cross any edge to wrap around. Avoid obstacles and your tail.', 'Start run'],
  paused: ['Paused', 'Press OK to keep playing or Back to return to the title.', 'Resume run'],
  levelClear: ['Level clear', '', 'Next level'],
  gameOver: ['Run over', '', 'Play again'],
  won: ['Circuit complete!', 'You cleared all nine stages.', 'Play again']
};
let lastHud = '';
const padded = number => String(number).padStart(4, '0');

function updateHud() {
  const { phase, levelIndex, score, foodsEaten } = state;
  const key = [phase, levelIndex, score, foodsEaten].join('/');
  if (key === lastHud) return;
  lastHud = key;
  const level = LEVELS[levelIndex];
  const world = Math.floor(levelIndex / 3);
  if (score > best) {
    best = score;
    try { localStorage.setItem(bestKey, String(best)); } catch { /* Continue in memory. */ }
  }
  document.body.dataset.phase = phase;
  document.body.dataset.world = world;
  document.body.dataset.level = levelIndex + 1;
  element('score').textContent = padded(score);
  element('best').textContent = padded(best);
  element('world').textContent = level.world;
  element('world-description').textContent = worldDescriptions[level.world];
  element('world-number').textContent = String(world + 1).padStart(2, '0');
  element('level').textContent = levelIndex + 1;
  element('level-name').textContent = level.name;
  element('progress').textContent = foodsEaten + ' / ' + level.goal;
  element('progress-fill').style.width = (100 * foodsEaten / level.goal) + '%';
  const panel = overlays[phase];
  element('overlay').hidden = !panel;
  if (panel) {
    element('overlay-title').textContent = panel[0];
    let detail = panel[1];
    if (phase === 'levelClear') detail = 'Up next · ' + LEVELS[levelIndex + 1].name;
    if (phase === 'gameOver') detail = level.name + ' · Final score ' + score;
    element('overlay-subtitle').textContent = detail;
    actionButton.textContent = panel[2];
  }
}

let carry = 0;
let previousTime;
let lastDraw = -Infinity;
let animation;
let elapsed = 0;
function resetClock() {
  carry = 0;
  previousTime = undefined;
  lastDraw = -Infinity;
}
function frame(time) {
  const delta = previousTime === undefined ? 0 : Math.min(100, time - previousTime);
  previousTime = time;
  elapsed += delta / 1000;
  const stepMs = LEVELS[state.levelIndex].stepMs;
  if (state.phase === 'playing') {
    carry += delta;
    while (carry >= stepMs && state.phase === 'playing') {
      carry -= stepMs;
      const oldCount = state.foodsEaten;
      game.step();
      if (state.phase === 'gameOver') playCue('crash');
      else if (state.phase === 'levelClear' || state.phase === 'won') playCue('clear');
      else if (oldCount !== state.foodsEaten) playCue('food', state.foodsEaten);
      updateHud();
    }
  }
  // Thirty interpolated draws per second leave headroom on projector GPUs.
  const frameMs = 1000 / 30;
  if (time - lastDraw >= frameMs - .5) {
    renderer.draw(state, state.phase === 'playing' ? carry / stepMs : 1, elapsed);
    lastDraw = time;
  }
  animation = requestAnimationFrame(frame);
}

function select() {
  enableAudio();
  switch (state.phase) {
    case 'title': case 'gameOver': case 'won': game.start(); playCue('start'); break;
    case 'levelClear': game.advance(); playCue('start'); break;
    case 'paused': game.resume(); break;
    case 'playing': game.pause(); break;
  }
  resetClock();
  updateHud();
}

function back() {
  if (state.phase === 'title') {
    try { window.tizen?.application.getCurrentApplication().exit(); } catch { /* Browser preview. */ }
  } else if (state.phase === 'playing') game.pause();
  else game.reset();
  resetClock();
  updateHud();
}

const arrows = {
  ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1]
};
const remote = { 13: 'Enter', 27: 'Escape', 32: ' ', 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 10009: 'Back' };
document.addEventListener('keydown', event => {
  const key = remote[event.keyCode] || event.key;
  if (arrows[key]) {
    event.preventDefault();
    if (!event.repeat) game.turn(...arrows[key]);
  } else if (key === 'Enter' || key === ' ') {
    event.preventDefault();
    if (!event.repeat) select();
  } else if (key === 'Escape' || key === 'Back' || key === 'BrowserBack' || key === 'GoBack') {
    event.preventDefault();
    if (!event.repeat) back();
  }
});
actionButton.addEventListener('click', select);
window.addEventListener('resize', renderer.resize);
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(animation);
  resetClock();
  if (document.hidden) { game.pause(); updateHud(); }
  else animation = requestAnimationFrame(frame);
});
updateHud();
animation = requestAnimationFrame(frame);
