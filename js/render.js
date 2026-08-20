'use strict';
(function () {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');

    let W = 0, H = 0, dpr = 1, cell = 0, ox = 0, oy = 0, cols = 40, rows = 23;
    let hudY = 28;
    let shakeMag = 0;
    let particles = [];

    const FOOD_SRC = [
        'assets/apple.png',
        'assets/cherry.png',
        'assets/strawberry.png',
        'assets/banana.png',
        'assets/grape.png',
        'assets/watermelon.png'
    ];
    let foodImgs = [];

    function loadFoodAssets() {
        if (typeof Image === 'undefined') return;
        foodImgs = FOOD_SRC.map(function (src) {
            const img = new Image();
            img.src = src;
            return img;
        });
    }

    function now() { return performance.now() / 1000; }

    function resize(c, r) {
        cols = c; rows = r;
        dpr = window.devicePixelRatio || 1;
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // safe margins for TV overscan + top bar reserved for the HUD
        const margin = Math.round(Math.min(W, H) * 0.04);
        const hudH = Math.round(Math.max(72, H * 0.07));
        hudY = margin + hudH / 2;
        const availW = W - margin * 2;
        const availH = H - margin * 2 - hudH;
        cell = Math.floor(Math.min(availW / cols, availH / rows));
        ox = margin + Math.floor((availW - cell * cols) / 2);
        oy = margin + hudH + Math.floor((availH - cell * rows) / 2);
    }

    function beginFrame() {
        ctx.save();
        if (shakeMag > 0.1) {
            ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
            shakeMag *= 0.88;
        } else {
            shakeMag = 0;
        }
    }
    function endFrame() { ctx.restore(); }
    function shake(m) { shakeMag = Math.max(shakeMag, m); }

    function text(str, x, y, size, color, align, weight) {
        ctx.fillStyle = color || '#e6edf3';
        ctx.font = (weight ? weight + ' ' : '') + Math.round(size) + 'px sans-serif';
        ctx.textAlign = align || 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(str, x, y);
    }

    function panel(x, y, w, h, r, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.fill();
    }

    function dimOverlay(alpha) {
        ctx.fillStyle = 'rgba(13,17,23,' + alpha + ')';
        ctx.fillRect(0, 0, W, H);
    }

    function drawBackground() {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0d1117');
        g.addColorStop(1, '#010409');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        panel(ox - 6, oy - 6, cols * cell + 12, rows * cell + 12, 8, 'rgba(22,27,34,0.9)');

        ctx.strokeStyle = 'rgba(255,255,255,0.035)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= cols; x++) {
            ctx.beginPath();
            ctx.moveTo(ox + x * cell, oy);
            ctx.lineTo(ox + x * cell, oy + rows * cell);
            ctx.stroke();
        }
        for (let y = 0; y <= rows; y++) {
            ctx.beginPath();
            ctx.moveTo(ox, oy + y * cell);
            ctx.lineTo(ox + cols * cell, oy + y * cell);
            ctx.stroke();
        }
    }

    function drawVignette() {
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.4, W / 2, H / 2, Math.max(W, H) * 0.78);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
    }

    function drawFood(fx, fy, color, bonus) {
        const cx = ox + fx * cell + cell / 2;
        const cy = oy + fy * cell + cell / 2;
        const scale = bonus ? 1.5 : 1;
        const pulse = 1 + Math.sin(now() * 5) * 0.12;
        const r = cell * 0.34 * pulse * scale;

        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.6);
        glow.addColorStop(0, bonus ? 'rgba(255,210,60,0.65)' : 'rgba(255,140,60,0.5)');
        glow.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2); ctx.fill();

        if (bonus) {
            ctx.strokeStyle = 'rgba(255,210,60,0.9)';
            ctx.lineWidth = Math.max(2, cell * 0.08);
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.4 + Math.sin(now() * 6) * cell * 0.08, 0, Math.PI * 2);
            ctx.stroke();
        }

        const img = foodImgs.length
            ? foodImgs[((fx * 31 + fy * 17) % foodImgs.length + foodImgs.length) % foodImgs.length]
            : null;
        if (img && img.complete && img.naturalWidth > 0) {
            const s = cell * 0.78 * scale;
            ctx.drawImage(img, cx - s / 2, cy - s / 2, s, s);
        } else {
            ctx.fillStyle = color || '#f85149';
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
        }
    }

    function drawObstacles(list) {
        for (const o of list) {
            const x = ox + o.x * cell, y = oy + o.y * cell;
            ctx.fillStyle = 'rgba(48,54,61,0.9)';
            ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
        }
    }

    function drawWall(theme) {
        const x = ox - 8, y = oy - 8, w = cols * cell + 16, h = rows * cell + 16;
        const pulse = 0.5 + Math.sin(now() * 2.5) * 0.15;
        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.18 + pulse * 0.18;
        ctx.lineWidth = Math.max(7, cell * 0.24);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();

        ctx.strokeStyle = 'rgba(230,237,243,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    }

    function lerp(a, b, t) { return a + (b - a) * t; }
    function rgbStr(rgb, f) {
        return 'rgb(' + Math.round(rgb[0] * f) + ',' + Math.round(rgb[1] * f) + ',' + Math.round(rgb[2] * f) + ')';
    }

    function strokePath(pts, width, color) {
        if (pts.length === 1) {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(pts[0].x, pts[0].y, width / 2, 0, Math.PI * 2);
            ctx.fill();
            return;
        }
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    }

    function splitWrapPaths(pts) {
        const paths = [];
        let path = [];
        for (let i = 0; i < pts.length; i++) {
            if (i > 0) {
                const distance = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                if (distance > cell * 1.5) {
                    if (path.length) paths.push(path);
                    path = [];
                }
            }
            path.push(pts[i]);
        }
        if (path.length) paths.push(path);
        return paths;
    }

    function drawHead(hx, hy, dir, theme) {
        const dx = dir.x, dy = dir.y;
        const flick = (Math.sin(now() * 8) + 1) / 2;
        if (flick > 0.55) {
            const len = cell * (0.3 + 0.3 * flick);
            ctx.strokeStyle = '#ff5c5c';
            ctx.lineWidth = Math.max(2, cell * 0.09);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(hx + dx * cell * 0.3, hy + dy * cell * 0.3);
            ctx.lineTo(hx + dx * (cell * 0.3 + len), hy + dy * (cell * 0.3 + len));
            ctx.stroke();
        }

        ctx.fillStyle = theme.head;
        ctx.beginPath(); ctx.arc(hx, hy, cell * 0.42, 0, Math.PI * 2); ctx.fill();

        const px = -dy, py = dx;
        const off = cell * 0.18, fwd = cell * 0.12, er = cell * 0.11, pr = cell * 0.05;
        for (const s of [1, -1]) {
            const ex = hx + px * off * s + dx * fwd;
            const ey = hy + py * off * s + dy * fwd;
            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0d1117';
            ctx.beginPath(); ctx.arc(ex + dx * pr, ey + dy * pr, pr, 0, Math.PI * 2); ctx.fill();
        }
    }

    function drawSnake(snake, prev, dir, t, theme) {
        const n = snake.length;
        if (!n) return;
        const pts = [];
        for (let i = 0; i < n; i++) {
            const cx = snake[i].x, cy = snake[i].y;
            let px = i < prev.length ? prev[i].x : cx;
            let py = i < prev.length ? prev[i].y : cy;
            if (cx - px > cols / 2) px += cols;
            else if (px - cx > cols / 2) px -= cols;
            if (cy - py > rows / 2) py += rows;
            else if (py - cy > rows / 2) py -= rows;
            pts.push({
                x: ox + lerp(px, cx, t) * cell + cell / 2,
                y: oy + lerp(py, cy, t) * cell + cell / 2
            });
        }

        // lateral undulation for a slithering look
        const tm = now();
        for (let i = 0; i < n; i++) {
            let dx, dy;
            if (i < n - 1) { dx = pts[i + 1].x - pts[i].x; dy = pts[i + 1].y - pts[i].y; }
            else if (i > 0) { dx = pts[i].x - pts[i - 1].x; dy = pts[i].y - pts[i - 1].y; }
            else { continue; }
            const len = Math.hypot(dx, dy) || 1;
            const qx = -dy / len, qy = dx / len;
            const headFade = Math.min(1, i / 5);
            const tailFade = Math.min(1, (n - 1 - i) / 3);
            const env = Math.min(headFade, tailFade);
            const w = Math.sin(i * 0.55 - tm * 7) * cell * 0.26 * env;
            pts[i].x += qx * w;
            pts[i].y += qy * w;
        }

        const paths = splitWrapPaths(pts);
        const bw = cols * cell, bh = rows * cell;
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, bw, bh);
        ctx.clip();

        for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
                const dx = kx * bw, dy = ky * bh;
                for (const path of paths) {
                    const shifted = path.map(p => ({ x: p.x + dx, y: p.y + dy }));
                    strokePath(shifted, cell * 0.86, rgbStr(theme.body, 0.5));
                    strokePath(shifted, cell * 0.66, rgbStr(theme.body, 1));
                    const hi = shifted.map(q => ({ x: q.x - cell * 0.08, y: q.y - cell * 0.1 }));
                    strokePath(hi, cell * 0.16, 'rgba(255,255,255,0.14)');
                }
                drawHead(pts[0].x + dx, pts[0].y + dy, dir, theme);
            }
        }
        ctx.restore();
    }

    function drawHUD(score, high, diffLabel, theme) {
        text('ĐIỂM  ' + score, ox, hudY, Math.max(26, cell * 0.9), theme.accent, 'left', 'bold');
        text(diffLabel, W / 2, hudY, Math.max(20, cell * 0.65), '#8b949e', 'center', 'bold');
        text('KỶ LỤC  ' + high, ox + cols * cell, hudY, Math.max(26, cell * 0.9), '#e6edf3', 'right', 'bold');
    }

    function spawnBurst(gx, gy, color) {
        const cx = ox + gx * cell + cell / 2;
        const cy = oy + gy * cell + cell / 2;
        for (let i = 0; i < 14; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 40 + Math.random() * 120;
            particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                life: 1, color: color || '#ff7b72',
                size: 2 + Math.random() * 4
            });
        }
    }

    function updateParticles(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 300 * dt;
            p.life -= dt * 1.8;
            if (p.life <= 0) particles.splice(i, 1);
        }
    }

    function drawParticles() {
        for (const p of particles) {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function resetParticles() { particles = []; }

    loadFoodAssets();

    window.Render = {
        resize: resize,
        beginFrame: beginFrame,
        endFrame: endFrame,
        shake: shake,
        text: text,
        panel: panel,
        dimOverlay: dimOverlay,
        drawBackground: drawBackground,
        drawVignette: drawVignette,
        drawFood: drawFood,
        drawObstacles: drawObstacles,
        drawWall: drawWall,
        drawSnake: drawSnake,
        drawHUD: drawHUD,
        spawnBurst: spawnBurst,
        updateParticles: updateParticles,
        drawParticles: drawParticles,
        resetParticles: resetParticles,
        dim: function () { return { W: W, H: H, cell: cell, ox: ox, oy: oy }; }
    };
})();
