'use strict';
(function () {
    const DIFFICULTIES = {
        easy:   { label: 'Dễ', speed: 2.5, ramp: 0.08, maxSpeed: 4, obstacles: false },
        normal: { label: 'Trung bình',  speed: 7,  ramp: 0.5,  maxSpeed: 13, obstacles: false },
        hard:   { label: 'Khó',        speed: 10, ramp: 0.8,  maxSpeed: 18, obstacles: true }
    };

    const THEMES = {
        green: { label: 'Xanh', head: '#3fb950', headLight: '#7ee787', body: [63, 185, 80],  food: '#f85149', accent: '#3fb950' },
        cyan:  { label: 'Cyan', head: '#58a6ff', headLight: '#a5d6ff', body: [88, 166, 255], food: '#ff7b72', accent: '#58a6ff' },
        neon:  { label: 'Neon', head: '#d2a8ff', headLight: '#e6d4ff', body: [210, 168, 255], food: '#ff9bce', accent: '#d2a8ff' }
    };

    const DEFAULTS = {
        difficulty: 'normal',
        sound: true,
        theme: 'green',
        wrap: false
    };

    function load() {
        const s = Object.assign({}, DEFAULTS);
        try {
            const raw = localStorage.getItem('snake-settings');
            if (raw) Object.assign(s, JSON.parse(raw));
        } catch (e) {}
        return s;
    }

    function save(s) {
        try { localStorage.setItem('snake-settings', JSON.stringify(s)); } catch (e) {}
    }

    function highKey(diff) { return 'snake-high-' + diff; }

    function loadHigh(diff) {
        try { return parseInt(localStorage.getItem(highKey(diff)), 10) || 0; } catch (e) { return 0; }
    }

    function saveHigh(diff, v) {
        try { localStorage.setItem(highKey(diff), String(v)); } catch (e) {}
    }

    window.Settings = {
        DIFFICULTIES: DIFFICULTIES,
        THEMES: THEMES,
        DIFF_ORDER: ['easy', 'normal', 'hard'],
        THEME_ORDER: ['green', 'cyan', 'neon'],
        load: load,
        save: save,
        loadHigh: loadHigh,
        saveHigh: saveHigh
    };
})();
