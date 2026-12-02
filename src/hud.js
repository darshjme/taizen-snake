import { LEVELS } from './game.js';

const nodes = new Map();
function byId(id) {
  if (!nodes.has(id)) nodes.set(id, document.getElementById(id));
  return nodes.get(id);
}
const worldDescriptions = [
  'Race through neon alleys beneath the city skyline.',
  'Wind through jungle outposts and overgrown floodgates.',
  'Enter lantern-lit courtyards on the way to the final arena.'
];
const padded = value => String(value).padStart(4, '0');
function label(id, value) {
  const node = byId(id);
  const text = String(value);
  if (node.textContent !== text) node.textContent = text;
}

function goalProgress(labelText, current, goal) {
  label('progress-label', labelText);
  label('progress', current + ' / ' + goal);
  const fill = byId('progress-fill').style, width = 100 * current / goal + '%';
  if (fill.width !== width) fill.width = width;
}

export function showRoundProgress(round, practice) {
  const blocks = round.kind === 'blocks';
  goalProgress(blocks ? 'Rows' : 'Beacons', blocks ? round.lines : 8 - round.beacons.size, blocks ? 2 : 8);
  if (practice) label('score', padded(round.points));
  label('equipment', (practice ? '' : round.points + ' pts · ') + round.secondsLeft + 's left');
}

export function showHud(state, phase, bonus, practice, best) {
  const level = LEVELS[state.levelIndex];
  const world = Math.floor(state.levelIndex / 3);
  document.body.dataset.phase = phase;
  document.body.dataset.practice = Boolean(bonus && practice);
  document.body.dataset.world = world;
  document.body.dataset.level = state.levelIndex + 1;
  byId('bonus-board').hidden = !bonus;
  byId('board').hidden = Boolean(bonus);
  label('lives', state.lives);
  label('coins', state.coins);
  label('score-label', practice && bonus ? 'Practice score' : 'Score');
  label('score', padded(practice && bonus ? bonus.state.points : state.score));
  label('best', padded(best));
  label('world-number', String(world + 1).padStart(2, '0'));
  label('world', bonus ? bonus.state.title : level.world);
  label('world-description', bonus ? bonus.state.goal : worldDescriptions[world]);
  byId('world-index').hidden = Boolean(bonus);
  label('level-label', bonus ? 'Mode' : 'Level');
  label('level', bonus ? (practice ? 'Practice' : 'Bonus') : state.levelIndex + 1);
  label('level-name', bonus ? (bonus.state.kind === 'blocks' ? 'Falling blocks' : 'Maze chase') : level.name);
  if (bonus) showRoundProgress(bonus.state, practice);
  else {
    goalProgress('Cores', state.foodsEaten, level.goal);
    const equipment = [state.shield && 'Shield armed', state.multiplierCores && '2× for ' + state.multiplierCores + ' cores'].filter(Boolean).join(' · ');
    label('equipment', equipment);
  }
  const snake = phase === 'playing', arcade = phase === 'bonusPlaying';
  byId('equipment').hidden = bonus ? !arcade : !byId('equipment').textContent;
  const blocks = arcade && bonus.state.kind === 'blocks';
  label('dir-hint', blocks ? 'Move / rotate' : snake || arcade ? 'Steer' : 'Choose');
  label('ok-hint', blocks ? 'Drop' : snake || arcade ? 'Pause' : 'Select');
  const backHints = { title: 'Exit', playing: 'Pause', bonusPlaying: 'Pause', paused: 'Resume', bonusPaused: 'Resume', lifeLost: 'Respawn', levelClear: 'Advance', won: 'Title', gameOver: 'Title', bonusResult: practice ? 'Arcade' : 'Next stage' };
  label('back-hint', backHints[phase] || 'Back');
}

// Maintain one remote selection while allowing ordinary browser focus and pointer input.
export function createMenu(onAction) {
  const panel = byId('overlay'), actions = byId('menu-actions');
  let buttons = [], signature = '';
  function highlight(button) {
    for (const other of buttons) other.classList.toggle('selected', other === button);
  }
  function selected() { return buttons.find(button => button.classList.contains('selected')); }
  actions.addEventListener('focusin', event => { if (buttons.includes(event.target)) highlight(event.target); });
  actions.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (buttons.includes(button) && !button.disabled) onAction(button.dataset.action);
  });
  return {
    show(title, detail, options = [], preferred) {
      panel.hidden = !title;
      if (!title) { signature = ''; return; }
      label('overlay-title', title);
      label('overlay-subtitle', detail);
      const key = title + JSON.stringify(options);
      if (key === signature) return;
      signature = key;
      actions.textContent = '';
      buttons = options.map(([id, caption, disabled, detail, price], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.action = id;
        if (index === 0) button.id = 'overlay-action';
        if (price) {
          const copy = document.createElement('span'), name = document.createElement('strong');
          const description = document.createElement('small'), cost = document.createElement('span');
          copy.className = 'item-copy';
          cost.className = 'item-price';
          name.textContent = caption;
          description.textContent = detail;
          cost.textContent = price;
          copy.append(name, description);
          button.append(copy, cost);
        } else button.textContent = caption;
        button.disabled = Boolean(disabled);
        actions.appendChild(button);
        return button;
      });
      highlight(buttons.find(b => b.dataset.action === preferred && !b.disabled) || buttons.find(b => !b.disabled));
    },
    move(direction) {
      const available = buttons.filter(b => !b.disabled);
      if (!available.length) return;
      const index = available.indexOf(selected());
      const next = available[(index + direction + available.length) % available.length];
      highlight(next);
      next.focus();
    },
    select() { const current = selected(); if (current && !current.disabled) onAction(current.dataset.action); }
  };
}
