'use strict';
(function () {
    const canvas = document.getElementById('game');
    const ctx = canvas.getContext('2d');

    let W = 0, H = 0, dpr = 1, cell = 0, ox = 0, oy = 0, cols = 40, rows = 23;
    let hudY = 28;
    let shakeMag = 0;
    let particles = [];
    let scorePopups = [];
    let stars = [];
    let foodTrails = [];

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

    // ---- Background Stars ----
    function initStars() {
        stars = [];
        for (let i = 0; i < 80; i++) {
            stars.push({
                x: Math.random() * 2000,
                y: Math.random() * 1200,
                r: 0.5 + Math.random() * 2,
                speed: 0.1 + Math.random() * 0.4,
                twinkle: Math.random() * Math.PI * 2,
                twinkleSpeed: 1 + Math.random() * 3
            });
        }
    }

    function drawStars() {
        const tm = now();
        for (const s of stars) {
            const alpha = 0.3 + Math.sin(tm * s.twinkleSpeed + s.twinkle) * 0.25;
            ctx.fillStyle = 'rgba(200,220,255,' + alpha + ')';
            ctx.beginPath();
            ctx.arc(s.x % W, (s.y + tm * s.speed * 30) % H, s.r, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // ---- Score Popups ----
    function spawnScorePopup(gx, gy, points, bonus) {
        const cx = ox + gx * cell + cell / 2;
        const cy = oy + gy * cell;
        scorePopups.push({
            x: cx, y: cy,
            text: '+' + points,
            life: 1,
            color: bonus ? '#ffd23c' : '#3fb950',
            size: bonus ? 1.4 : 1
        });
    }

    function updateScorePopups(dt) {
        for (let i = scorePopups.length - 1; i >= 0; i--) {
            const p = scorePopups[i];
            p.y -= 40 * dt;
            p.life -= dt * 1.2;
            if (p.life <= 0) scorePopups.splice(i, 1);
        }
    }

    function drawScorePopups() {
        for (const p of scorePopups) {
            ctx.globalAlpha = Math.max(0, p.life);
            const s = Math.max(18, cell * 0.7) * p.size * (0.8 + p.life * 0.2);
            ctx.font = 'bold ' + Math.round(s) + 'px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#000';
            ctx.fillText(p.text, p.x + 1, p.y + 1);
            ctx.fillStyle = p.color;
            ctx.fillText(p.text, p.x, p.y);
        }
        ctx.globalAlpha = 1;
    }

    // ---- Food Trails ----
    function spawnFoodTrail(fx, fy, color) {
        const cx = ox + fx * cell + cell / 2;
        const cy = oy + fy * cell + cell / 2;
        foodTrails.push({
            x: cx + (Math.random() - 0.5) * cell * 0.3,
            y: cy + (Math.random() - 0.5) * cell * 0.3,
            life: 1,
            color: color,
            size: 1 + Math.random() * 3
        });
    }

    function updateFoodTrails(dt) {
        for (let i = foodTrails.length - 1; i >= 0; i--) {
            const p = foodTrails[i];
            p.life -= dt * 2;
            if (p.life <= 0) foodTrails.splice(i, 1);
        }
    }

    function drawFoodTrails() {
        for (const p of foodTrails) {
            ctx.globalAlpha = Math.max(0, p.life * 0.5);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function resize(c, r) {
        cols = c; rows = r;
        dpr = window.devicePixelRatio || 1;
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const margin = Math.round(Math.min(W, H) * 0.04);
        const hudH = Math.round(Math.max(72, H * 0.07));
        hudY = margin + hudH / 2;
        const availW = W - margin * 2;
        const availH = H - margin * 2 - hudH;
        cell = Math.floor(Math.min(availW / cols, availH / rows));
        ox = margin + Math.floor((availW - cell * cols) / 2);
        oy = margin + hudH + Math.floor((availH - cell * rows) / 2);
        initStars();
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

    function textGlow(str, x, y, size, color, align, weight, glowColor, blur) {
        ctx.shadowColor = glowColor || color;
        ctx.shadowBlur = blur || 15;
        text(str, x, y, size, color, align, weight);
        ctx.shadowBlur = 0;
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
        const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
        g.addColorStop(0, '#0a0e14');
        g.addColorStop(0.5, '#0d1117');
        g.addColorStop(1, '#010409');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);

        drawStars();

        // play area panel with subtle inner glow
        panel(ox - 6, oy - 6, cols * cell + 12, rows * cell + 12, 8, 'rgba(22,27,34,0.92)');

        // inner glow on panel edges
        const pg = ctx.createLinearGradient(ox, oy, ox, oy + rows * cell);
        pg.addColorStop(0, 'rgba(100,160,255,0.03)');
        pg.addColorStop(0.5, 'rgba(0,0,0,0)');
        pg.addColorStop(1, 'rgba(100,160,255,0.02)');
        ctx.fillStyle = pg;
        ctx.fillRect(ox, oy, cols * cell, rows * cell);

        // animated grid with breathing effect
        const tm = now();
        const gridAlpha = 0.03 + Math.sin(tm * 0.8) * 0.012;
        ctx.strokeStyle = 'rgba(255,255,255,' + gridAlpha + ')';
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
        g.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
    }

    function drawPlayAreaCover() {
        ctx.fillStyle = '#0d1117';
        const pad = Math.ceil(cell * 1.5);
        // top
        ctx.fillRect(ox - pad, oy - pad, cols * cell + pad * 2, pad);
        // bottom
        ctx.fillRect(ox - pad, oy + rows * cell, cols * cell + pad * 2, pad);
        // left
        ctx.fillRect(ox - pad, oy, pad, rows * cell);
        // right
        ctx.fillRect(ox + cols * cell, oy, pad, rows * cell);
    }

    function drawFood(fx, fy, color, bonus) {
        const cx = ox + fx * cell + cell / 2;
        const cy = oy + fy * cell + cell / 2;
        const scale = bonus ? 1.5 : 1;
        const tm = now();
        const pulse = 1 + Math.sin(tm * 5) * 0.12;
        const r = cell * 0.34 * pulse * scale;

        // spawn trail particles
        if (Math.random() < 0.3) {
            spawnFoodTrail(fx, fy, bonus ? 'rgba(255,210,60,0.8)' : color);
        }

        drawFoodTrails();

        // outer glow ring
        const outerGlow = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 3.5);
        outerGlow.addColorStop(0, bonus ? 'rgba(255,210,60,0.35)' : 'rgba(255,140,60,0.2)');
        outerGlow.addColorStop(0.5, bonus ? 'rgba(255,180,60,0.12)' : 'rgba(255,100,60,0.08)');
        outerGlow.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = outerGlow;
        ctx.beginPath(); ctx.arc(cx, cy, r * 3.5, 0, Math.PI * 2); ctx.fill();

        // inner glow
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
        glow.addColorStop(0, bonus ? 'rgba(255,210,60,0.7)' : 'rgba(255,140,60,0.55)');
        glow.addColorStop(1, 'rgba(255,140,60,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2); ctx.fill();

        if (bonus) {
            // animated double ring for bonus
            ctx.strokeStyle = 'rgba(255,210,60,0.9)';
            ctx.lineWidth = Math.max(2, cell * 0.08);
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.4 + Math.sin(tm * 6) * cell * 0.08, 0, Math.PI * 2);
            ctx.stroke();

            // second orbiting ring
            ctx.strokeStyle = 'rgba(255,210,60,0.4)';
            ctx.lineWidth = Math.max(1.5, cell * 0.05);
            ctx.beginPath();
            ctx.arc(cx, cy, r * 1.8 + Math.cos(tm * 4) * cell * 0.1, 0, Math.PI * 2);
            ctx.stroke();

            // sparkle dots around bonus
            for (let i = 0; i < 6; i++) {
                const a = tm * 2 + i * Math.PI / 3;
                const sr = r * 2 + Math.sin(tm * 3 + i) * cell * 0.15;
                const sx = cx + Math.cos(a) * sr;
                const sy = cy + Math.sin(a) * sr;
                const sa = 0.4 + Math.sin(tm * 5 + i * 2) * 0.3;
                ctx.fillStyle = 'rgba(255,255,200,' + sa + ')';
                ctx.beginPath();
                ctx.arc(sx, sy, 1.5 + Math.sin(tm * 4 + i) * 0.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        const img = foodImgs.length
            ? foodImgs[((fx * 31 + fy * 17) % foodImgs.length + foodImgs.length) % foodImgs.length]
            : null;
        if (img && img.complete && img.naturalWidth > 0) {
            const s = cell * 0.78 * scale;
            // subtle shadow
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + s * 0.35, s * 0.35, s * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();
            // slight bob animation
            const bob = Math.sin(tm * 3) * cell * 0.03;
            ctx.drawImage(img, cx - s / 2, cy - s / 2 + bob, s, s);
        } else {
            ctx.fillStyle = color || '#f85149';
            ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
        }
    }

    function drawObstacles(list) {
        const tm = now();
        for (let i = 0; i < list.length; i++) {
            const o = list[i];
            const x = ox + o.x * cell, y = oy + o.y * cell;
            // subtle pulsing glow
            const pulse = 0.08 + Math.sin(tm * 1.5 + i * 0.7) * 0.04;
            ctx.fillStyle = 'rgba(100,40,40,' + pulse + ')';
            ctx.fillRect(x - 2, y - 2, cell + 4, cell + 4);

            ctx.fillStyle = 'rgba(48,54,61,0.9)';
            ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);

            // inner highlight
            ctx.fillStyle = 'rgba(255,255,255,0.04)';
            ctx.fillRect(x + 3, y + 3, cell - 6, cell * 0.4);

            ctx.strokeStyle = 'rgba(255,255,255,0.12)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
        }
    }

    function drawWall(theme) {
        const tm = now();
        const x = ox - 8, y = oy - 8, w = cols * cell + 16, h = rows * cell + 16;
        const pulse = 0.5 + Math.sin(tm * 2.5) * 0.15;

        // outer glow
        ctx.save();
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 12;
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.12 + pulse * 0.1;
        ctx.lineWidth = Math.max(7, cell * 0.24);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.18 + pulse * 0.18;
        ctx.lineWidth = Math.max(7, cell * 0.24);
        ctx.strokeRect(x, y, w, h);
        ctx.restore();

        ctx.strokeStyle = 'rgba(230,237,243,0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

        // corner accents
        const cornerLen = cell * 1.5;
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = 0.5 + Math.sin(tm * 3) * 0.2;
        ctx.lineWidth = 3;
        // top-left
        ctx.beginPath(); ctx.moveTo(x, y + cornerLen); ctx.lineTo(x, y); ctx.lineTo(x + cornerLen, y); ctx.stroke();
        // top-right
        ctx.beginPath(); ctx.moveTo(x + w - cornerLen, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + cornerLen); ctx.stroke();
        // bottom-left
        ctx.beginPath(); ctx.moveTo(x, y + h - cornerLen); ctx.lineTo(x, y + h); ctx.lineTo(x + cornerLen, y + h); ctx.stroke();
        // bottom-right
        ctx.beginPath(); ctx.moveTo(x + w - cornerLen, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - cornerLen); ctx.stroke();
        ctx.globalAlpha = 1;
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
        const tm = now();
        const dx = dir.x, dy = dir.y;
        const flick = (Math.sin(tm * 8) + 1) / 2;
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

        // head glow
        const headGlow = ctx.createRadialGradient(hx, hy, cell * 0.2, hx, hy, cell * 0.7);
        headGlow.addColorStop(0, theme.head);
        headGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = headGlow;
        ctx.globalAlpha = 0.3;
        ctx.beginPath(); ctx.arc(hx, hy, cell * 0.7, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;

        // head sphere with gradient
        const hg = ctx.createRadialGradient(hx - cell * 0.1, hy - cell * 0.1, cell * 0.05, hx, hy, cell * 0.42);
        hg.addColorStop(0, theme.headLight || theme.head);
        hg.addColorStop(1, theme.head);
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(hx, hy, cell * 0.42, 0, Math.PI * 2); ctx.fill();

        // head highlight
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath(); ctx.arc(hx - cell * 0.08, hy - cell * 0.1, cell * 0.2, 0, Math.PI * 2); ctx.fill();

        const px = -dy, py = dx;
        const off = cell * 0.18, fwd = cell * 0.12, er = cell * 0.11, pr = cell * 0.05;
        for (const s of [1, -1]) {
            const ex = hx + px * off * s + dx * fwd;
            const ey = hy + py * off * s + dy * fwd;

            // eye glow
            ctx.fillStyle = 'rgba(255,255,255,0.15)';
            ctx.beginPath(); ctx.arc(ex, ey, er * 1.6, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = '#fff';
            ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();

            // iris with color
            ctx.fillStyle = theme.head;
            ctx.beginPath(); ctx.arc(ex + dx * pr * 0.5, ey + dy * pr * 0.5, er * 0.6, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = '#0d1117';
            ctx.beginPath(); ctx.arc(ex + dx * pr, ey + dy * pr, pr, 0, Math.PI * 2); ctx.fill();

            // eye highlight
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.beginPath(); ctx.arc(ex - pr * 0.4, ey - pr * 0.6, pr * 0.4, 0, Math.PI * 2); ctx.fill();
        }
    }

    function drawSnake(snake, prev, dir, t, theme) {
        const n = snake.length;
        if (!n) return;
        const pts = [];
        const tm = now();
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

        // lateral undulation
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

        const bw = cols * cell, bh = rows * cell;
        const edgeL = ox, edgeR = ox + bw, edgeT = oy, edgeB = oy + bh;

        // Build continuous segments with edge extensions at wrap boundaries.
        // For each wrap, the segment before extends to the edge, and the
        // segment after starts from the opposite edge — all in one stroke.
        const segs = [];
        let cur = [pts[0]];
        for (let i = 1; i < pts.length; i++) {
            const dx = pts[i].x - pts[i - 1].x;
            const dy = pts[i].y - pts[i - 1].y;
            const dist = Math.hypot(dx, dy);
            if (dist > cell * 1.5) {
                // Wrap detected — extend current segment to the edge
                // and start a new segment from the opposite edge
                let endEdge, startEdge;
                if (Math.abs(dx) > Math.abs(dy)) {
                    if (dx < 0) {
                        // wrapped right→left
                        endEdge = { x: edgeR, y: pts[i - 1].y };
                        startEdge = { x: edgeL, y: pts[i].y };
                    } else {
                        // wrapped left→right
                        endEdge = { x: edgeL, y: pts[i - 1].y };
                        startEdge = { x: edgeR, y: pts[i].y };
                    }
                } else {
                    if (dy < 0) {
                        // wrapped bottom→top
                        endEdge = { x: pts[i - 1].x, y: edgeB };
                        startEdge = { x: pts[i].x, y: edgeT };
                    } else {
                        // wrapped top→bottom
                        endEdge = { x: pts[i - 1].x, y: edgeT };
                        startEdge = { x: pts[i].x, y: edgeB };
                    }
                }
                cur.push(endEdge);
                segs.push(cur);
                cur = [startEdge, pts[i]];
            } else {
                cur.push(pts[i]);
            }
        }
        segs.push(cur);

        // Drawing helper — renders a path with layered body strokes
        function drawBodyPath(path) {
            if (path.length < 2) {
                ctx.fillStyle = rgbStr(theme.body, 0.9);
                ctx.beginPath();
                ctx.arc(path[0].x, path[0].y, cell * 0.35, 0, Math.PI * 2);
                ctx.fill();
                return;
            }
            strokePath(path, cell * 0.96, 'rgba(0,0,0,0.2)');
            strokePath(path, cell * 0.86, rgbStr(theme.body, 0.4));
            strokePath(path, cell * 0.7, rgbStr(theme.body, 0.9));
            const hi = path.map(q => ({ x: q.x - cell * 0.06, y: q.y - cell * 0.08 }));
            strokePath(hi, cell * 0.25, 'rgba(255,255,255,0.1)');
        }

        ctx.save();
        ctx.beginPath();
        ctx.rect(ox - cell * 2, oy - cell * 2, bw + cell * 4, bh + cell * 4);
        ctx.clip();

        for (const seg of segs) {
            if (seg.length) drawBodyPath(seg);
        }

        // Scale pattern dots on original body points only
        if (n > 3) {
            for (let idx = 2; idx < pts.length - 1; idx += 3) {
                const dotAlpha = 0.06 + Math.sin(tm * 2 + idx * 0.8) * 0.03;
                ctx.fillStyle = 'rgba(255,255,255,' + dotAlpha + ')';
                ctx.beginPath();
                ctx.arc(pts[idx].x, pts[idx].y, cell * 0.08, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Draw head at original + opposite edge if near boundary
        drawHead(pts[0].x, pts[0].y, dir, theme);
        const hx = pts[0].x, hy = pts[0].y;
        if (hx < ox + cell) drawHead(hx + bw, hy, dir, theme);
        else if (hx > ox + bw - cell) drawHead(hx - bw, hy, dir, theme);
        if (hy < oy + cell) drawHead(hx, hy + bh, dir, theme);
        else if (hy > oy + bh - cell) drawHead(hx, hy - bh, dir, theme);

        ctx.restore();
    }

    function drawHUD(score, high, diffLabel, theme) {
        const tm = now();

        // score with subtle glow
        ctx.shadowColor = theme.accent;
        ctx.shadowBlur = 8;
        text('ĐIỂM  ' + score, ox, hudY, Math.max(26, cell * 0.9), theme.accent, 'left', 'bold');
        ctx.shadowBlur = 0;

        text(diffLabel, W / 2, hudY, Math.max(20, cell * 0.65), '#8b949e', 'center', 'bold');

        // high score with subtle animation
        const highPulse = score > 0 && score >= high * 0.8 ? 0.7 + Math.sin(tm * 4) * 0.3 : 1;
        ctx.globalAlpha = highPulse;
        text('KỶ LỤC  ' + high, ox + cols * cell, hudY, Math.max(26, cell * 0.9), '#e6edf3', 'right', 'bold');
        ctx.globalAlpha = 1;

        // decorative line under HUD
        const lineY = hudY + Math.max(20, cell * 0.5);
        const lineG = ctx.createLinearGradient(ox, 0, ox + cols * cell, 0);
        lineG.addColorStop(0, 'rgba(255,255,255,0)');
        lineG.addColorStop(0.3, 'rgba(255,255,255,0.06)');
        lineG.addColorStop(0.7, 'rgba(255,255,255,0.06)');
        lineG.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = lineG;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ox, lineY);
        ctx.lineTo(ox + cols * cell, lineY);
        ctx.stroke();
    }

    function spawnBurst(gx, gy, color) {
        const cx = ox + gx * cell + cell / 2;
        const cy = oy + gy * cell + cell / 2;
        for (let i = 0; i < 20; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 50 + Math.random() * 160;
            particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                life: 1, color: color || '#ff7b72',
                size: 2 + Math.random() * 5,
                shape: Math.random() < 0.3 ? 'star' : 'circle'
            });
        }
        // ring burst effect
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const sp = 80 + Math.random() * 40;
            particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                life: 0.8, color: 'rgba(255,255,255,0.8)',
                size: 1.5 + Math.random() * 2,
                shape: 'circle'
            });
        }
    }

    function spawnDeathBurst(snake) {
        if (!snake || !snake.length) return;
        for (let i = 0; i < snake.length; i++) {
            const s = snake[i];
            const cx = ox + s.x * cell + cell / 2;
            const cy = oy + s.y * cell + cell / 2;
            const count = i < 3 ? 8 : 4;
            for (let j = 0; j < count; j++) {
                const a = Math.random() * Math.PI * 2;
                const sp = 60 + Math.random() * 140;
                particles.push({
                    x: cx, y: cy,
                    vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
                    life: 1, color: i % 2 === 0 ? '#f85149' : '#ff7b72',
                    size: 2 + Math.random() * 5,
                    shape: Math.random() < 0.4 ? 'star' : 'circle'
                });
            }
        }
    }

    function updateParticles(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 300 * dt;
            p.vx *= 0.99;
            p.life -= dt * 1.6;
            if (p.life <= 0) particles.splice(i, 1);
        }
    }

    function drawParticles() {
        for (const p of particles) {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            if (p.shape === 'star') {
                drawStar(p.x, p.y, p.size * p.life, p.life);
            } else {
                ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2); ctx.fill();
                // glow
                ctx.globalAlpha = Math.max(0, p.life * 0.3);
                ctx.beginPath(); ctx.arc(p.x, p.y, p.size * p.life * 2, 0, Math.PI * 2); ctx.fill();
            }
        }
        ctx.globalAlpha = 1;
    }

    function drawStar(x, y, r, life) {
        const tm = now();
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tm * 3);
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2 / 5) - Math.PI / 2;
            const ax = Math.cos(a) * r;
            const ay = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(ax, ay);
            else ctx.lineTo(ax, ay);
            const b = a + Math.PI / 5;
            ctx.lineTo(Math.cos(b) * r * 0.4, Math.sin(b) * r * 0.4);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    function resetParticles() {
        particles = [];
        scorePopups = [];
        foodTrails = [];
    }

    loadFoodAssets();

    window.Render = {
        resize: resize,
        beginFrame: beginFrame,
        endFrame: endFrame,
        shake: shake,
        text: text,
        textGlow: textGlow,
        panel: panel,
        dimOverlay: dimOverlay,
        drawBackground: drawBackground,
        drawVignette: drawVignette,
        drawPlayAreaCover: drawPlayAreaCover,
        drawFood: drawFood,
        drawObstacles: drawObstacles,
        drawWall: drawWall,
        drawSnake: drawSnake,
        drawHUD: drawHUD,
        spawnBurst: spawnBurst,
        spawnDeathBurst: spawnDeathBurst,
        spawnScorePopup: spawnScorePopup,
        updateParticles: updateParticles,
        updateScorePopups: updateScorePopups,
        updateFoodTrails: updateFoodTrails,
        drawParticles: drawParticles,
        drawScorePopups: drawScorePopups,
        resetParticles: resetParticles,
        dim: function () { return { W: W, H: H, cell: cell, ox: ox, oy: oy }; }
    };
})();
