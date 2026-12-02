import { LEVELS } from './game.js';

const byId = id => document.getElementById(id);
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

export function showHud(state, phase, bonus, practice, best) {
  const level = LEVELS[state.levelIndex];
  const world = Math.floor(state.levelIndex / 3);
  document.body.dataset.phase = phase;
  document.body.dataset.world = world;
  document.body.dataset.level = state.levelIndex + 1;
  byId('bonus-board').hidden = !bonus;
  byId('board').hidden = Boolean(bonus);
  label('lives', state.lives);
  label('credits', state.credits);
  label('score-label', practice && bonus ? 'Practice' : 'Score');
  label('score', padded(practice && bonus ? bonus.state.points : state.score));
  label('best', padded(best));
  label('world-number', String(world + 1).padStart(2, '0'));
  label('world', bonus ? bonus.state.title : level.world);
  label('world-description', bonus ? bonus.state.goal : worldDescriptions[world]);
  byId('world-index').hidden = Boolean(bonus);
  label('level-label', bonus ? 'Mode' : 'Level');
  label('level', bonus ? (practice ? 'Practice' : 'Bonus') : state.levelIndex + 1);
  label('level-name', bonus ? (bonus.state.kind === 'blocks' ? 'Falling blocks' : 'Maze chase') : level.name);
  label('progress-label', bonus ? 'Round pts' : 'Cores');
  label('progress', bonus ? bonus.state.points : state.foodsEaten + ' / ' + level.goal);
  byId('progress-fill').style.width = bonus ? '0%' : (100 * state.foodsEaten / level.goal) + '%';
  const equipment = [state.shield && 'Shield armed', state.multiplierCores && '2× for ' + state.multiplierCores + ' cores'].filter(Boolean).join(' · ');
  const status = phase === 'bonusPlaying' ? bonus.state.status : equipment;
  label('equipment', status);
  byId('equipment').hidden = !status;
  const snake = phase === 'playing', arcade = phase === 'bonusPlaying';
  label('dir-hint', snake || arcade ? 'Move' : 'Choose');
  label('ok-hint', snake ? 'Pause / store' : arcade && bonus.state.kind === 'blocks' ? 'Drop' : arcade ? 'Pause' : 'Select');
  label('back-hint', snake || arcade ? 'Pause' : 'Back');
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
      buttons = options.map(([id, caption, disabled], index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.action = id;
        if (index === 0) button.id = 'overlay-action';
        button.textContent = caption;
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
