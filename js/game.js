'use strict';
(function () {
    const Settings = window.Settings;
    const Render = window.Render;
    const Audio = window.Audio;

    const COLS = 40;
    const ROWS = 23;

    const KEY = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'enter', 10009: 'back', 415: 'playpause', 10252: 'playpause' };

    const settings = Settings.load();
    const diffOrder = Settings.DIFF_ORDER;
    const themeOrder = Settings.THEME_ORDER;

    let state = 'menu';
    let menu = { title: '', subtitle: '', items: [], index: 0, isRoot: false };

    let snake, prevSnake, dir, nextDir, food, obstacles, score, combo, eats, high, speed, acc, t;

    function currentDiff() { return Settings.DIFFICULTIES[settings.difficulty]; }
    function currentTheme() { return Settings.THEMES[settings.theme]; }
    function loadHigh() { return Settings.loadHigh(settings.difficulty); }

    function startGame() {
        const d = currentDiff();
        const c = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
        snake = [c];
        prevSnake = snake.slice();
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        score = 0; combo = 0; eats = 0; acc = 0; t = 0;
        speed = d.speed;
        high = loadHigh();
        obstacles = [];
        if (d.obstacles) spawnObstacles();
        placeFood();
        Render.resetParticles();
        state = 'play';
        Audio.start();
    }

    function spawnObstacles() {
        obstacles = [];
        const count = 8;
        for (let i = 0; i < count; i++) {
            while (true) {
                const o = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
                if (Math.abs(o.x - snake[0].x) < 4 && Math.abs(o.y - snake[0].y) < 4) continue;
                if (!obstacles.some(b => b.x === o.x && b.y === o.y)) { obstacles.push(o); break; }
            }
        }
    }

    function mod(n, m) { return ((n % m) + m) % m; }

    function placeFood() {
        while (true) {
            const f = { x: Math.floor(Math.random() * COLS), y: Math.floor(Math.random() * ROWS) };
            if (snake.some(s => mod(s.x, COLS) === f.x && mod(s.y, ROWS) === f.y)) continue;
            if (obstacles.some(o => o.x === f.x && o.y === f.y)) continue;
            food = { x: f.x, y: f.y, bonus: (eats + 1) % 5 === 0 };
            return;
        }
    }

    function setDir(name) {
        const map = { left: [-1, 0], up: [0, -1], right: [1, 0], down: [0, 1] };
        const d = map[name];
        if (!d) return;
        if (d[0] === -dir.x && d[1] === -dir.y) return;
        if (nextDir.x === d[0] && nextDir.y === d[1]) return;
        nextDir = { x: d[0], y: d[1] };
    }

    function step() {
        dir = nextDir;
        prevSnake = snake.slice();
        const rawHead = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

        if (!settings.wrap && (rawHead.x < 0 || rawHead.x >= COLS || rawHead.y < 0 || rawHead.y >= ROWS)) return gameOver();

        const wx = mod(rawHead.x, COLS), wy = mod(rawHead.y, ROWS);
        if (snake.some(s => mod(s.x, COLS) === wx && mod(s.y, ROWS) === wy)) return gameOver();
        if (obstacles.some(o => o.x === wx && o.y === wy)) return gameOver();

        snake.unshift({ x: settings.wrap ? wx : rawHead.x, y: settings.wrap ? wy : rawHead.y });

        if (wx === food.x && wy === food.y) {
            const bonus = food.bonus;
            const points = bonus ? 50 : 10;
            score += points;
            combo++;
            eats++;
            const d = currentDiff();
            speed = Math.min(d.maxSpeed, d.speed + combo * d.ramp);
            Render.spawnBurst(food.x, food.y, bonus ? '#ffd23c' : currentTheme().food);
            Render.spawnScorePopup(food.x, food.y, points, bonus);
            if (bonus) Audio.bonus(); else Audio.eat(combo);
            placeFood();
        } else {
            snake.pop();
            combo = 0;
        }
    }

    function gameOver() {
        state = 'over';
        if (score > high) { high = score; Settings.saveHigh(settings.difficulty, high); }
        Audio.die();
        Render.shake(18);
        Render.spawnDeathBurst(snake);
    }

    // ---- menus ----
    function pushMenu(title, subtitle, items, isRoot) {
        menu = { title: title, subtitle: subtitle || '', items: items, index: 0, isRoot: !!isRoot };
    }

    function buildMainMenu() {
        pushMenu('RẮN SĂN MỒI', 'Độ khó: ' + currentDiff().label, [
            { label: 'Chơi', action: startGame },
            { label: 'Độ khó', value: function () { return currentDiff().label; }, action: buildDifficulty },
            { label: 'Cài đặt', action: buildSettings },
            { label: 'Điểm cao', action: buildHighScores }
        ], true);
        state = 'menu';
    }

    function buildDifficulty() {
        const items = diffOrder.map(function (key) {
            const d = Settings.DIFFICULTIES[key];
            return {
                label: d.label,
                value: function () { return settings.difficulty === key ? '•' : ''; },
                action: function () { settings.difficulty = key; Settings.save(settings); buildDifficulty(); }
            };
        });
        pushMenu('ĐỘ KHÓ', '', items, false);
        state = 'menu';
    }

    function cycle(arr, cur) { return arr[(arr.indexOf(cur) + 1) % arr.length]; }

    function buildSettings() {
        const items = [
            {
                label: 'Âm thanh',
                value: function () { return settings.sound ? 'Bật' : 'Tắt'; },
                action: function () { settings.sound = !settings.sound; Audio.setEnabled(settings.sound); Settings.save(settings); }
            },
            {
                label: 'Màu rắn',
                value: function () { return Settings.THEMES[settings.theme].label; },
                action: function () { settings.theme = cycle(themeOrder, settings.theme); Settings.save(settings); }
            },
            {
                label: 'Tường',
                value: function () { return settings.wrap ? 'Xuyên tường' : 'Chết khi đụng'; },
                action: function () { settings.wrap = !settings.wrap; Settings.save(settings); }
            }
        ];
        pushMenu('CÀI ĐẶT', '', items, false);
        state = 'menu';
    }

    function buildHighScores() {
        const items = diffOrder.map(function (key) {
            return {
                label: Settings.DIFFICULTIES[key].label,
                value: function () { return String(Settings.loadHigh(key)); }
            };
        });
        pushMenu('ĐIỂM CAO', '', items, false);
        state = 'menu';
    }

    function pause() {
        pushMenu('TẠM DỪNG', '', [
            { label: 'Tiếp tục', action: function () { state = 'play'; } },
            { label: 'Chơi lại', action: startGame },
            { label: 'Về menu', action: buildMainMenu }
        ], false);
        state = 'pause';
    }

    function handleBack() {
        if (state === 'play') { pause(); return; }
        if (state === 'pause') { state = 'play'; return; }
        if (state === 'over') { buildMainMenu(); return; }
        if (state === 'menu') {
            if (menu.isRoot) { try { tizen.application.getCurrentApplication().exit(); } catch (e) {} }
            else buildMainMenu();
        }
    }

    // ---- input ----
    function registerKeys() {
        if (window.tizen && tizen.tvinputdevice && tizen.tvinputdevice.registerKey) {
            try {
                ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Enter', 'Back', 'MediaPlayPause']
                    .forEach(function (k) { tizen.tvinputdevice.registerKey(k); });
            } catch (e) {}
        }
    }

    function onKey(k) {
        Audio.init();
        if (k === 'playpause') {
            Audio.ui();
            if (state === 'play') pause();
            else if (state === 'pause') state = 'play';
            return;
        }
        if (k === 'enter') {
            Audio.ui();
            if (state === 'menu' || state === 'pause') {
                const it = menu.items[menu.index];
                if (it && it.action) it.action();
            }
            else if (state === 'over') startGame();
            return;
        }
        if (k === 'back') { handleBack(); return; }
        if (state === 'play') { setDir(k); return; }
        if (state === 'menu' || state === 'pause') {
            if (k === 'up') { menu.index = (menu.index - 1 + menu.items.length) % menu.items.length; Audio.ui(); }
            else if (k === 'down') { menu.index = (menu.index + 1) % menu.items.length; Audio.ui(); }
        }
    }

    document.addEventListener('keydown', function (e) {
        const k = KEY[e.keyCode] || {
            ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down',
            Enter: 'enter', Accept: 'enter', Back: 'back', MediaPlayPause: 'playpause'
        }[e.key];
        if (!k) return;
        e.preventDefault();
        onKey(k);
    });

    // ---- rendering ----
    function drawMenu() {
        const d = Render.dim();
        const t = performance.now() / 1000;
        const pulse = 1 + Math.sin(t * 2) * 0.03;
        Render.dimOverlay(0.35);

        // animated decorative circles in background
        for (let i = 0; i < 3; i++) {
            const angle = t * 0.3 + i * Math.PI * 2 / 3;
            const r = d.H * 0.18;
            const cx = d.W / 2 + Math.cos(angle) * d.W * 0.25;
            const cy = d.H * 0.45 + Math.sin(angle) * d.H * 0.12;
            Render.panel(cx - r, cy - r, r * 2, r * 2, r, 'rgba(63,185,80,0.04)');
        }

        // title glow effect
        Render.textGlow(menu.title, d.W / 2, d.H * 0.2, d.H * 0.075 * pulse, currentTheme().accent, 'center', 'bold', currentTheme().accent, 20);

        if (menu.subtitle) Render.text(menu.subtitle, d.W / 2, d.H * 0.2 + d.H * 0.07, d.H * 0.025, '#8b949e', 'center');

        const startY = d.H * 0.4;
        const gap = d.H * 0.07;
        for (let i = 0; i < menu.items.length; i++) {
            const it = menu.items[i];
            const sel = i === menu.index;
            const val = it.value ? it.value() : '';
            const label = it.label + (val ? '    ' + val : '');
            const y = startY + i * gap;
            if (sel) {
                const selPulse = 0.12 + Math.sin(t * 3) * 0.04;
                Render.panel(d.W / 2 - d.W * 0.22, y - d.H * 0.026, d.W * 0.44, d.H * 0.052, 10, 'rgba(63,185,80,' + selPulse + ')');
                Render.textGlow('▶', d.W / 2 - d.W * 0.17, y, d.H * 0.026, currentTheme().accent, 'center', 'bold', currentTheme().accent, 6);
            }
            Render.text(label, d.W / 2, y, d.H * (sel ? 0.038 : 0.03), sel ? '#e6edf3' : '#8b949e', 'center', sel ? 'bold' : '');
        }

        Render.text('OK: chọn    Back: ' + (menu.isRoot ? 'thoát' : 'quay lại'), d.W / 2, d.H * 0.9, d.H * 0.02, '#57606a', 'center');
    }

    function drawOverScreen() {
        const d = Render.dim();
        const t = performance.now() / 1000;
        Render.dimOverlay(0.72);

        const isRecord = score >= high && score > 0;

        // red glow for game over
        Render.textGlow('GAME OVER', d.W / 2, d.H * 0.28, d.H * 0.08, '#f85149', 'center', 'bold', '#f85149', 30);

        // score with animation
        const scoreScale = 1 + Math.sin(t * 2) * 0.02;
        Render.text('Điểm: ' + score, d.W / 2, d.H * 0.44, d.H * 0.04 * scoreScale, '#e6edf3', 'center', 'bold');

        if (isRecord) {
            Render.textGlow('KỶ LỤC MỚI!', d.W / 2, d.H * 0.52, d.H * 0.035, currentTheme().accent, 'center', 'bold', currentTheme().accent, 15);
        } else {
            Render.text('Kỷ lục: ' + high, d.W / 2, d.H * 0.52, d.H * 0.03, '#8b949e', 'center');
        }

        Render.text('OK: chơi lại    Back: menu', d.W / 2, d.H * 0.7, d.H * 0.025, '#57606a', 'center');
    }

    function render() {
        Render.beginFrame();
        Render.drawBackground();
        if (state !== 'menu') {
            Render.drawObstacles(obstacles);
            if (food) Render.drawFood(food.x, food.y, currentTheme().food, food.bonus);
            if (snake) Render.drawSnake(snake, prevSnake, dir, t, currentTheme());
            Render.drawParticles();
            Render.drawScorePopups();
            Render.drawPlayAreaCover();
            if (!settings.wrap) Render.drawWall(currentTheme());
            Render.drawHUD(score || 0, high || 0, currentDiff().label, currentTheme());
        }
        Render.drawVignette();
        Render.endFrame();

        if (state === 'menu') drawMenu();
        else if (state === 'pause') drawMenu();
        else if (state === 'over') drawOverScreen();
    }

    // ---- loop ----
    let last = 0;
    function loop(ts) {
        const dt = Math.min(0.1, (ts - last) / 1000);
        last = ts;

        if (state === 'play') {
            acc += dt;
            const interval = 1 / speed;
            while (acc >= interval) {
                step();
                acc -= interval;
                if (state !== 'play') break;
            }
            t = Math.min(1, acc / interval);
        }
        Render.updateParticles(dt);
        Render.updateScorePopups(dt);
        Render.updateFoodTrails(dt);
        render();
        requestAnimationFrame(loop);
    }

    function boot() {
        Audio.setEnabled(settings.sound);
        buildMainMenu();
        registerKeys();
        requestAnimationFrame(loop);
    }

    window.Game = { COLS: COLS, ROWS: ROWS, boot: boot };
})();
