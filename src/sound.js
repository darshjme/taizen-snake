// Procedural arcade tones adapted from Phan Khánh's original Snake Game.
let context;
export function enableAudio() {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!context && Audio) context = new Audio();
    if (context && context.state === 'suspended') context.resume().catch(() => {});
  } catch { /* Play remains available without audio. */ }
}

function tone(frequency, duration, delay, endFrequency) {
  if (context?.state !== 'running') return;
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'triangle';
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(.10, start + .012);
  gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  oscillator.start(start);
  oscillator.stop(start + duration);
}

export function playCue(event, count = 0) {
  switch (event) {
    case 'food': tone(380 + count * 40, .11, 0, 830); break;
    case 'power': tone(470, .10, 0, 720); tone(940, .14, .09); break;
    case 'start': tone(440, .09, 0); tone(660, .14, .09); break;
    case 'clear': [523, 659, 784, 1047].forEach((f, i) => tone(f, .15, i * .085)); break;
    case 'crash': tone(330, .28, 0, 65); break;
  }
}
