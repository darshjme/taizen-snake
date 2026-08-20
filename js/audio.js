'use strict';
(function () {
    let ctx = null;
    let enabled = true;

    function init() {
        if (!ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) ctx = new AC();
        }
        if (ctx && ctx.state === 'suspended') ctx.resume();
    }

    function tone(freq, dur, type, vol, glide, delay) {
        if (!enabled || !ctx) return;
        const t0 = ctx.currentTime + (delay || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'square';
        osc.frequency.setValueAtTime(freq, t0);
        if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(1, glide), t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.15, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
    }

    window.Audio = {
        init: init,
        setEnabled: function (v) { enabled = v; },
        isEnabled: function () { return enabled; },
        eat: function (combo) {
            tone(300 + Math.min(combo, 12) * 40, 0.12, 'square', 0.12);
        },
        bonus: function () {
            tone(523, 0.1, 'square', 0.14, null, 0);
            tone(659, 0.1, 'square', 0.14, null, 0.08);
            tone(784, 0.1, 'square', 0.14, null, 0.16);
            tone(1047, 0.18, 'square', 0.14, null, 0.24);
        },
        die: function () {
            tone(320, 0.4, 'sawtooth', 0.2, 70);
            tone(160, 0.5, 'square', 0.12, 50, 0.1);
        },
        start: function () {
            tone(440, 0.1, 'square', 0.12, null, 0);
            tone(660, 0.1, 'square', 0.12, null, 0.09);
            tone(880, 0.16, 'square', 0.12, null, 0.18);
        },
        ui: function () {
            tone(600, 0.05, 'square', 0.07);
        }
    };
})();
