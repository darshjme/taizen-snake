import { createGame, LEVELS, SHOP_ITEMS, CONTINUE_COST } from './game.js';
import { createRenderer } from './renderer.js';
import { createBonus } from './bonus.js';
import { createMenu, showHud, showRoundProgress } from './hud.js';
import { enableAudio, playCue } from './sound.js';

const game = createGame(), { state } = game;
const renderer = createRenderer(document.getElementById('board'));
const bonusBoard = document.getElementById('bonus-board');
const menu = createMenu(act);
document.body.dataset.renderer = renderer.mode;
const bestKey = 'taizen-snake.best.v1';
let best = 0;
try { best = Number(localStorage.getItem(bestKey)) || 0; } catch { /* Storage is optional. */ }
const bonusAfter = { 2: 'blocks', 5: 'maze' };
const bonusNames = { blocks: 'Stack Relay', maze: 'Beacon Run' };
const purchaseMessages = { life: 'Extra life added.', shield: 'Shield armed.', multiplier: 'Your next three cores score double.' };
const storeOption = ['store', 'Coin store'];
const itemDetails = { shield: 'Absorbs one hit', multiplier: 'Double points on the next 3 cores', life: 'Adds one life' };
function storeItem(item) {
  const owned = item.id === 'shield' && state.shield ? 'Already armed'
    : item.id === 'multiplier' && state.multiplierCores ? 'Already active'
    : item.id === 'life' && state.lives >= 5 ? 'Lives full' : '';
  const missing = item.price - state.coins;
  const detail = owned || (missing > 0 ? itemDetails[item.id] + ' · Need ' + missing + ' more' : itemDetails[item.id]);
  return ['buy-' + item.id, item.name, !game.canBuy(item.id), detail, item.price + ' coins'];
}
let screen = '', receipt = '', bonus, practice = false;
let carry = 0, previousTime, lastDraw = -Infinity, animation, elapsed = 0;
const phase = () => screen || state.phase;

function sync() {
  if (state.score > best) {
    best = state.score;
    try { localStorage.setItem(bestKey, String(best)); } catch { /* Continue in memory. */ }
  }
  const view = phase(), upcoming = bonusAfter[state.levelIndex];
  const returningToSnake = !bonus && !bonusBoard.hidden;
  showHud(state, view, bonus, practice, best);
  if (returningToSnake) renderer.resize();
  switch (view) {
    case 'title':
      return menu.show('Ready to run?', 'Collect cores and dodge patrols. Cross any edge to wrap around.', [['start', 'Start run'], ['arcade', 'Bonus arcade']]);
    case 'paused':
      return menu.show('Paused', 'Earn one coin per point. Spending coins keeps your score intact.', [['resume', 'Resume run'], storeOption, ['title', 'End run']]);
    case 'lifeLost':
      return menu.show('Life lost', state.lives + (state.lives === 1 ? ' life' : ' lives') + ' left. Your cores and coins carry over.', [['respawn', 'Respawn'], storeOption]);
    case 'levelClear':
      return menu.show('Stage clear', '+' + state.clearReward + ' points and coins. Up next · ' + (bonusNames[upcoming] || LEVELS[state.levelIndex + 1].name), [['next', upcoming ? 'Enter bonus' : 'Next level'], storeOption]);
    case 'gameOver': {
      const affordable = state.coins >= CONTINUE_COST;
      const detail = affordable
        ? 'Redeem gameplay coins for one life. Keep your score and resume this stage.'
        : 'You have ' + state.coins + ' coins. To continue, you need ' + (CONTINUE_COST - state.coins) + ' more.';
      return menu.show('Out of lives', detail, [['continue', 'Redeem ' + CONTINUE_COST + ' coins', !affordable], ['start', 'New run']]);
    }
    case 'won':
      return menu.show('Circuit complete!', 'All nine stages cleared. Final reward +' + state.clearReward + ' · Score ' + state.score + '.', [['start', 'Play again'], ['arcade', 'Bonus arcade']]);
    case 'shop': {
      return menu.show('Coin store', receipt || 'Balance · ' + state.coins + ' coins for this run.',
        [...SHOP_ITEMS.map(storeItem), ['closeStore', 'Return to run menu']]);
    }
    case 'arcade':
      return menu.show('Bonus arcade', 'Practice either round. Play them for coins after campaign stages 3 and 6.', [['blocks', bonusNames.blocks], ['maze', bonusNames.maze], ['leaveArcade', 'Return']]);
    case 'bonusIntro':
      return menu.show(bonus.state.title, bonus.state.instructions, [['playBonus', 'Start round']]);
    case 'bonusPaused':
      return menu.show('Round paused', bonus.state.instructions, [['playBonus', 'Resume round'], ['finishBonus', 'Finish round']]);
    case 'bonusResult':
      return menu.show(bonus.state.won ? 'Bonus cleared!' : 'Round complete', practice ? 'Practice score · ' + bonus.state.points : '+' + bonus.state.points + ' score and coins earned.', [['nextBonus', practice ? 'Back to arcade' : 'Next level']]);
    default: menu.show(null);
  }
}

function cue(camera, sound, count) {
  renderer.cue(camera);
  playCue(sound, count);
}
function enterBonus(kind, isPractice) {
  practice = isPractice;
  bonus = createBonus(kind);
  screen = 'bonusIntro';
}
function finishBonus() {
  if (!practice) game.grantBonus(bonus.state.points);
  screen = 'bonusResult';
  lastDraw = -Infinity;
  playCue(bonus.state.won ? 'clear' : 'food');
}
function startNextStage() {
  game.advance();
  screen = '';
  cue('start', 'start');
}
function act(action) {
  enableAudio();
  switch (action) {
    case 'start': game.start(); screen = ''; cue('start', 'start'); break;
    case 'resume': game.resume(); break;
    case 'store': receipt = ''; screen = 'shop'; break;
    case 'closeStore': screen = ''; break;
    case 'continue':
      if (game.continueRun()) cue('start', 'start');
      break;
    case 'respawn': game.respawn(); cue('start', 'start'); break;
    case 'title': game.reset(); screen = ''; break;
    case 'next':
      if (bonusAfter[state.levelIndex]) enterBonus(bonusAfter[state.levelIndex], false);
      else startNextStage();
      break;
    case 'arcade': screen = 'arcade'; break;
    case 'blocks': case 'maze': enterBonus(action, true); break;
    case 'leaveArcade': screen = ''; break;
    case 'playBonus': screen = 'bonusPlaying'; playCue('start'); break;
    case 'finishBonus': finishBonus(); break;
    case 'nextBonus':
      bonus = undefined;
      if (practice) screen = 'arcade';
      else startNextStage();
      practice = false;
      break;
    default: {
      const item = SHOP_ITEMS.find(entry => 'buy-' + entry.id === action);
      if (item && game.buy(item.id)) {
        receipt = purchaseMessages[item.id] + ' ' + state.coins + ' coins left.';
        playCue('power');
      }
    }
  }
  resetClock();
  sync();
}

function tickSnake() {
  const { foodsEaten, shield, multiplierCores, score } = state;
  game.step();
  if (state.phase === 'lifeLost' || state.phase === 'gameOver' || (shield && !state.shield)) cue('impact', 'crash');
  else if (state.phase === 'levelClear' || state.phase === 'won') cue('clear', 'clear');
  else if ((!shield && state.shield) || state.multiplierCores > multiplierCores) cue('pickup', 'power');
  else if (state.foodsEaten > foodsEaten) cue('pickup', 'food', state.foodsEaten);
  if (state.phase !== 'playing' || state.score !== score || state.shield !== shield || state.multiplierCores !== multiplierCores) sync();
}
function requestFrame() {
  if (animation === undefined && !document.hidden) animation = requestAnimationFrame(frame);
}
function invalidate() {
  lastDraw = -Infinity;
  requestFrame();
}
function resetClock() {
  carry = 0;
  previousTime = undefined;
  invalidate();
}
function frame(time) {
  animation = undefined;
  const delta = previousTime === undefined ? 0 : Math.min(100, Math.max(0, time - previousTime));
  previousTime = time;
  elapsed += delta / 1000;
  const view = phase();
  if (view === 'playing' || view === 'bonusPlaying') {
    const stepMs = bonus ? bonus.tickMs : LEVELS[state.levelIndex].stepMs;
    carry += delta;
    while (carry >= stepMs && phase() === view) {
      carry -= stepMs;
      if (!bonus) tickSnake();
      else {
        bonus.step();
        if (bonus.state.phase === 'done') { finishBonus(); sync(); }
        else showRoundProgress(bonus.state, practice);
      }
    }
  }
  if (time - lastDraw >= 1000 / 30 - .5) {
    if (bonus) bonus.draw(bonusBoard, elapsed);
    else renderer.draw(state, state.phase === 'playing' ? carry / LEVELS[state.levelIndex].stepMs : 1, elapsed);
    lastDraw = time;
  }
  const current = phase();
  if (current === 'playing' || current === 'title' || current === 'bonusPlaying' || (!bonus && renderer.animating)) requestFrame();
}

const arrows = { ArrowLeft: [-1,0], ArrowUp: [0,-1], ArrowRight: [1,0], ArrowDown: [0,1] };
const remote = { 13:'Enter', 27:'Back', 32:'Enter', 37:'ArrowLeft', 38:'ArrowUp', 39:'ArrowRight', 40:'ArrowDown', 10009:'Back' };
function back() {
  switch (phase()) {
    case 'title':
      try { window.tizen?.application.getCurrentApplication().exit(); } catch { /* Browser preview. */ }
      return;
    case 'shop': case 'arcade': screen = ''; break;
    case 'bonusIntro':
      if (practice) { bonus = undefined; practice = false; screen = 'arcade'; }
      else { bonus = undefined; screen = ''; }
      break;
    case 'bonusPlaying': screen = 'bonusPaused'; break;
    case 'bonusPaused': screen = 'bonusPlaying'; break;
    case 'bonusResult': return act('nextBonus');
    case 'playing': game.pause(); break;
    case 'paused': game.resume(); break;
    case 'lifeLost': return act('respawn');
    case 'levelClear': return act('next');
    default: game.reset(); screen = '';
  }
  resetClock();
  sync();
}
document.addEventListener('keydown', event => {
  let key = remote[event.keyCode] || event.key;
  if (['Escape','BrowserBack','GoBack','Backspace'].includes(key)) key = 'Back';
  if (key === ' ') key = 'Enter';
  if (!arrows[key] && key !== 'Enter' && key !== 'Back') return;
  event.preventDefault();
  if (event.repeat) return;
  if (key === 'Back') return back();
  const view = phase();
  if (view === 'bonusPlaying') {
    if (key === 'Enter' && bonus.state.kind === 'maze') return back();
    bonus.input(key);
    if (bonus.state.phase === 'done') { finishBonus(); sync(); }
    else showRoundProgress(bonus.state, practice);
    invalidate();
  } else if (view === 'playing') {
    if (key === 'Enter') return back();
    game.turn(...arrows[key]);
  } else if (key === 'Enter') menu.select();
  else menu.move(key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1);
});
window.addEventListener('resize', () => { if (!bonus) renderer.resize(); invalidate(); });
document.addEventListener('visibilitychange', () => {
  cancelAnimationFrame(animation);
  animation = undefined;
  resetClock();
  if (document.hidden) {
    if (phase() === 'bonusPlaying') screen = 'bonusPaused';
    else if (phase() === 'playing') game.pause();
    sync();
  }
});
sync();
requestFrame();
