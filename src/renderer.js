// Original arena, pickup and character artwork, drawn with flat-shaded facets.
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
} from 'three';

const palettes = [
  {
    outside: 0x050c16,
    floor: 0x0b1b2b,
    tile: 0x0e2334,
    grid: 0x1a3448,
    ink: 0x23465a,
    edge: 0x327487,
    accent: 0x36e5df,
    side: 0x11666f,
    skin: 0x2cbbb1,
    light: 0xa3fff0,
    food: 0xff549e,
    gem: 0xffbfde,
    wall: 0x386078,
    wallTop: 0x6c8da2,
  },
  {
    outside: 0x07120f,
    floor: 0x101f1c,
    tile: 0x152720,
    grid: 0x25382c,
    ink: 0x334737,
    edge: 0x66774b,
    accent: 0xa7ef63,
    side: 0x426c39,
    skin: 0x8bcf54,
    light: 0xe3ff98,
    food: 0xff8d48,
    gem: 0xffe8a3,
    wall: 0x54543d,
    wallTop: 0x98906c,
  },
  {
    outside: 0x120d1a,
    floor: 0x251927,
    tile: 0x2b1e2d,
    grid: 0x3b2b3b,
    ink: 0x503344,
    edge: 0x8c5860,
    accent: 0xffbd60,
    side: 0x945039,
    skin: 0xe99651,
    light: 0xffdfa1,
    food: 0xf56ab0,
    gem: 0xffd7f0,
    wall: 0x624657,
    wallTop: 0xa27783,
  },
];
const TAU = Math.PI * 2;
const cssColors = new Map();
function css(color) {
  if (!cssColors.has(color)) cssColors.set(color, '#' + color.toString(16).padStart(6, '0'));
  return cssColors.get(color);
}

// Polygon batches keep the scenery and the moving pieces in two GPU submissions.
function gpuBatch(scene, material, order, capacity) {
  const geometry = new BufferGeometry();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);
  let used = 0;
  let positions, colors;
  function allocate(count) {
    const nextPositions = new Float32Array(count * 2);
    const nextColors = new Uint8Array(count * 3);
    if (positions) {
      nextPositions.set(positions);
      nextColors.set(colors);
      // Release the old attributes and their VAO before replacing the arrays.
      geometry.dispose();
    }
    positions = nextPositions;
    colors = nextColors;
    geometry.setAttribute('position', new BufferAttribute(positions, 2).setUsage(DynamicDrawUsage));
    geometry.setAttribute('tint', new BufferAttribute(colors, 3, true).setUsage(DynamicDrawUsage));
  }
  allocate(capacity);
  return {
    begin() {
      used = 0;
    },
    poly(points, color) {
      const count = points.length / 2;
      const needed = used + (count - 2) * 3;
      if (needed > colors.length / 3) allocate(Math.max(needed, (colors.length / 3) * 2));
      const r = color >> 16,
        g = (color >> 8) & 255,
        b = color & 255;
      for (let i = 1; i < count - 1; i++) {
        for (let corner = 0; corner < 3; corner++) {
          const j = corner === 0 ? 0 : (i + corner - 1) * 2;
          const xy = used * 2;
          const rgb = used++ * 3;
          positions[xy] = points[j];
          positions[xy + 1] = points[j + 1];
          colors[rgb] = r;
          colors[rgb + 1] = g;
          colors[rgb + 2] = b;
        }
      }
    },
    end() {
      geometry.setDrawRange(0, used);
      for (const key of ['position', 'tint']) {
        const attr = geometry.getAttribute(key);
        attr.updateRange.offset = 0;
        attr.updateRange.count = used * attr.itemSize;
        attr.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
    },
  };
}

function canvasPen(ctx) {
  return {
    poly(points, color) {
      ctx.fillStyle = css(color);
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
      ctx.fill();
    },
  };
}

function rect(p, x, y, w, h, color) {
  p.poly([x, y, x + w, y, x + w, y + h, x, y + h], color);
}
function line(p, x, y, xx, yy, width, color) {
  const dx = xx - x,
    dy = yy - y,
    length = Math.hypot(dx, dy) || 1;
  const nx = ((-dy / length) * width) / 2,
    ny = ((dx / length) * width) / 2;
  p.poly([x + nx, y + ny, xx + nx, yy + ny, xx - nx, yy - ny, x - nx, y - ny], color);
}
function ring(p, x, y, radius, width, color, sides, rotation) {
  let prevX = x + Math.cos(rotation) * radius,
    prevY = y + Math.sin(rotation) * radius;
  for (let i = 1; i <= sides; i++) {
    const angle = rotation + (TAU * i) / sides;
    const xx = x + Math.cos(angle) * radius,
      yy = y + Math.sin(angle) * radius;
    line(p, prevX, prevY, xx, yy, width, color);
    prevX = xx;
    prevY = yy;
  }
}
function disc(p, x, y, radius, color, sides = 12) {
  const points = [];
  for (let i = 0; i < sides; i++) {
    const angle = (TAU * i) / sides;
    points.push(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  p.poly(points, color);
}
function bevel(p, x, y, w, h, cut, color) {
  p.poly(
    [
      x + cut,
      y,
      x + w - cut,
      y,
      x + w,
      y + cut,
      x + w,
      y + h - cut,
      x + w - cut,
      y + h,
      x + cut,
      y + h,
      x,
      y + h - cut,
      x,
      y + cut,
    ],
    color,
  );
}

function arenaEmblem(p, x, y, size, theme, color, base) {
  const point = (coords) => coords.map((v, i) => (i % 2 === 0 ? x : y) + v * size);
  const poly = (coords) => p.poly(point(coords), color);
  if (theme === 0) {
    // Lightning crest cut through a broken circuit ring.
    ring(p, x, y, size * 0.95, size * 0.035, color, 8, Math.PI / 8);
    poly([-0.02, -0.69, 0.47, -0.69, 0.09, -0.08, -0.3, -0.08]);
    poly([-0.1, -0.21, 0.34, -0.21, -0.35, 0.68, -0.15, 0.12, -0.36, 0.12]);
  } else if (theme === 1) {
    // Three chevrons of an expedition unit.
    for (let i = 0; i < 3; i++) {
      const d = i * 0.38 - 0.64;
      poly([-0.72, d + 0.36, 0, d, 0.72, d + 0.36, 0.72, d + 0.6, 0, d + 0.24, -0.72, d + 0.6]);
    }
  } else {
    // Sun and gate silhouette.
    disc(p, x, y, size * 0.79, color, 36);
    for (let i = 0; i < 3; i++) rect(p, x - size * 0.9, y + size * (0.03 + i * 0.19), size * 1.8, size * 0.065, base);
    const gate = (coords) => p.poly(point(coords), base);
    gate([-0.72, -0.37, 0, -0.25, 0.72, -0.37, 0.59, -0.16, -0.59, -0.16]);
    gate([-0.57, -0.04, 0.57, -0.04, 0.57, 0.05, -0.57, 0.05]);
    gate([-0.42, -0.18, -0.29, -0.18, -0.34, 0.61, -0.48, 0.61]);
    gate([0.29, -0.18, 0.42, -0.18, 0.48, 0.61, 0.34, 0.61]);
  }
}

// A title-screen city print: aurora, scanlined sun, aerials, windows and a
// perspective causeway. Gameplay keeps its square grid clear of this scene.
function cityPrint(p, c, r) {
  rect(p, 0, 0, c, r, 0x101e35);
  for (let i = 0; i < 6; i++) {
    const colors = [0x13263b, 0x173042, 0x1b394a, 0x214455, 0x2d505b, 0x3d535e];
    rect(p, 0, r * (0.11 + i * 0.075), c, r * 0.076, colors[i]);
  }
  for (let i = 0; i < 48; i++) {
    const x = (((i * 71 + 37) % 233) / 233) * c,
      y = (((i * 47 + 9) % 117) / 117) * r * 0.43;
    rect(p, x, y, i % 4 === 0 ? 0.095 : 0.045, 0.035, i % 6 === 0 ? 0xaad9db : 0x58828b);
  }
  const sunX = c * 0.68,
    sunY = r * 0.265,
    sunR = r * 0.155;
  disc(p, sunX, sunY, sunR, 0xf6a4a0, 64);
  disc(p, sunX, sunY, sunR * 0.9, 0xffb5a1, 64);
  for (let i = 0; i < 7; i++) {
    const dy = (0.12 + i * 0.12) * sunR,
      x = Math.sqrt(sunR * sunR - dy * dy);
    rect(p, sunX - x, sunY + dy, x * 2, 0.045 + i * 0.011, 0x44535f);
  }
  function towers(front) {
    const skyline = front ? 0x132a38 : 0x294252;
    const roof = front ? 0x37606a : 0x496270;
    const count = front ? 22 : 37,
      base = r * (front ? 0.68 : 0.54);
    for (let i = 0; i < count; i++) {
      const x = (i * c) / count,
        w = (c / count) * (0.68 + ((i * 13) % 6) * 0.055);
      const h = r * (front ? 0.065 : 0.045) + ((r * ((i * 17 + 7) % 19)) / 100) * (front ? 1.15 : 0.61);
      rect(p, x, base - h, w, h, skyline);
      rect(p, x, base - h, w, 0.045, roof);
      if (i % 3 === 0) {
        rect(p, x + w * 0.26, base - h - 0.18, w * 0.46, 0.2, skyline);
        line(p, x + w * 0.5, base - h - 0.18, x + w * 0.5, base - h - 0.62, 0.035, roof);
        rect(p, x + w * 0.5 - 0.03, base - h - 0.64, 0.06, 0.06, front ? 0xe59491 : 0x728e9a);
      }
      if (front) {
        const light = i % 4 === 0 ? 0xec9386 : 0x67aba9;
        for (let row = 0; row < Math.floor(h * 2.15); row++) {
          for (let col = 0; col < 3; col++)
            if ((row * 3 + col + i * 2) % 5 < 2)
              rect(p, x + w * (0.12 + col * 0.23), base - h + 0.19 + row * 0.4, w * 0.13, 0.055, light);
        }
        if (i % 5 === 1) rect(p, x + w * 0.76, base - h + 0.14, 0.045, h * 0.46, 0x80c5b7);
      }
    }
  }
  towers(false);
  rect(p, 0, r * 0.54, c, r * 0.13, 0x294252);
  towers(true);
  rect(p, 0, r * 0.675, c, r * 0.325, 0x0c1d2d);
  line(p, 0, r * 0.675, c, r * 0.675, 0.065, 0x548586);
  for (let i = -8; i <= 8; i++) {
    const x0 = c * 0.53 + i * 0.22,
      x1 = c * 0.53 + i * c * 0.13;
    const xEnd = Math.max(0, Math.min(c, x1));
    const amount = x0 === x1 ? 1 : (xEnd - x0) / (x1 - x0);
    line(p, x0, r * 0.675, xEnd, r * (0.675 + 0.325 * amount), 0.035, 0x245065);
  }
  for (let i = 1; i <= 7; i++) {
    const y = r * 0.675 + ((i * i) / 49) * r * 0.325;
    line(p, 0, y, c, y, 0.026 + i * 0.004, 0x274959);
  }
  for (let i = 0; i < 10; i++) {
    const x = c * (0.04 + i * 0.1);
    line(p, x, r * 0.64, x + 0.21, r * 0.64, 0.045, 0x6c9e9a);
  }
}

function floorMarks(p, c, r, theme, t) {
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const x = sx > 0 ? 0.35 : c - 0.35,
        y = sy > 0 ? 0.35 : r - 0.35;
      const trace = (a, b, aa, bb, w = 0.04, col = t.ink) => line(p, x + sx * a, y + sy * b, x + sx * aa, y + sy * bb, w, col);
      if (theme === 0) {
        for (let i = 0; i < 3; i++) {
          const off = i * 0.33;
          trace(0.15, 0.25 + off, 1.15 + off, 0.25 + off);
          trace(1.15 + off, 0.25 + off, 1.65 + off, 0.75 + off);
          trace(1.65 + off, 0.75 + off, 2.65 + off, 0.75 + off);
          disc(p, x + sx * (2.65 + off), y + sy * (0.75 + off), 0.065, t.ink, 6);
        }
      } else if (theme === 1) {
        for (let i = 0; i < 3; i++) {
          const u = 0.4 + i * 0.68,
            v = 1.95 - i * 0.48;
          trace(0.08, 0.1, u + 0.58, v + 0.28, 0.05);
          for (let j = 1; j <= 4; j++) {
            const k = j / 5,
              a = (u + 0.58) * k,
              b = (v + 0.28) * k;
            trace(a, b, a + 0.33, b + 0.06, 0.1);
            trace(a, b, a + 0.02, b + 0.25, 0.08);
          }
        }
      } else {
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 2; j++) {
            const rad = 0.67 - j * 0.18,
              mid = 0.7 + i * 1.35;
            let prevX = mid - rad,
              prevY = 0.9;
            for (let k = 1; k <= 8; k++) {
              const theta = (Math.PI * k) / 8,
                xx = mid - Math.cos(theta) * rad,
                yy = 0.9 - Math.sin(theta) * rad;
              trace(prevX, prevY, xx, yy);
              prevX = xx;
              prevY = yy;
            }
          }
      }
    }
}

function gridFloor(p, c, r, theme, t) {
  for (let y = 0; y < r; y += 3) {
    for (let x = (y % 2) * 3; x < c; x += 6) {
      rect(p, x, y, Math.min(3, c - x), Math.min(3, r - y), t.tile);
    }
  }
  floorMarks(p, c, r, theme, t);
  arenaEmblem(p, c * 0.5, r * 0.5, Math.min(r * 0.18, c * 0.17), theme, t.ink, t.floor);
  for (let x = 0; x <= c; x++) line(p, x, 0, x, r, 0.018, t.grid);
  for (let y = 0; y <= r; y++) line(p, 0, y, c, y, 0.018, t.grid);
  for (let y = 3; y < r; y += 3)
    for (let x = 3; x < c; x += 3) {
      rect(p, x - 0.08, y - 0.017, 0.16, 0.034, t.ink);
      rect(p, x - 0.017, y - 0.08, 0.034, 0.16, t.ink);
    }
}

function scenery(p, state, theme, v) {
  const t = palettes[theme],
    c = state.cols,
    r = state.rows;
  // The camera can pull back and roll slightly beyond the resting frame.
  rect(p, v.left - v.width * 0.15, v.top - v.height * 0.15, v.width * 1.3, v.height * 1.3, t.outside);
  // Fine rails extend through the spare margin when the display is extra wide.
  for (const side of [-1, 1]) {
    const bx = side < 0 ? -0.6 : c + 0.6;
    line(p, bx, v.top, bx, v.top + v.height, 0.035, t.ink);
    for (let j = 0; j <= r; j++) {
      const end = bx + side * (j % 4 === 0 ? 0.32 : 0.14);
      line(p, bx, j, end, j, 0.035, j % 4 === 0 ? t.edge : t.ink);
    }
    const margin = (v.width - c) / 2;
    if (margin > 2.1) {
      const x = side < 0 ? -margin * 0.55 : c + margin * 0.55;
      arenaEmblem(p, x, r * 0.5, Math.min(1, margin * 0.26), theme, t.ink, t.outside);
      for (const yy of [r * 0.18, r * 0.83]) {
        line(p, x - 0.3, yy, x + 0.3, yy, 0.025, t.edge);
        line(p, x, yy - 0.3, x, yy + 0.3, 0.025, t.edge);
      }
    }
  }
  if (state.phase === 'title') {
    bevel(p, -0.22, -0.22, c + 0.44, r + 0.44, 0.38, t.edge);
    bevel(p, -0.14, -0.14, c + 0.28, r + 0.28, 0.31, t.outside);
  } else {
    // Paired edge lights mark where each lane continues on the opposite side.
    for (let x = 0.5; x < c; x++) {
      for (const y of [-0.2, r + 0.14]) rect(p, x - 0.11, y, 0.22, 0.06, t.edge);
    }
    for (let y = 0.5; y < r; y++) {
      for (const x of [-0.2, c + 0.14]) rect(p, x, y - 0.11, 0.06, 0.22, t.edge);
    }
  }
  rect(p, 0, 0, c, r, t.floor);
  if (state.phase === 'title' && theme === 0) cityPrint(p, c, r);
  else gridFloor(p, c, r, theme, t);
  for (const x of [0, c])
    for (const y of [0, r]) {
      const sx = x === 0 ? 1 : -1,
        sy = y === 0 ? 1 : -1;
      line(p, x + sx * 0.12, y - sy * 0.2, x + sx * 1.1, y - sy * 0.2, 0.085, t.accent);
      line(p, x - sx * 0.2, y + sy * 0.12, x - sx * 0.2, y + sy * 0.76, 0.085, t.accent);
      for (let i = 0; i < 3; i++) {
        const xx = x + sx * (1.28 + i * 0.22);
        line(p, xx, y - sy * 0.18, xx + sx * 0.09, y - sy * 0.18, 0.045, t.edge);
      }
    }
  if (state.phase === 'title') return;
  for (const patrol of state.enemies || []) {
    // The two stops and dashed track reveal the whole patrol before it moves.
    const y = patrol.y + 0.5;
    for (let x = patrol.left; x < patrol.right; x++) {
      line(p, x + 0.72, y, x + 1.28, y, 0.055, 0x99594f);
    }
    for (const end of [patrol.left, patrol.right]) {
      line(p, end + 0.50, y - 0.14, end + 0.50, y + 0.14, 0.065, 0xd6806c);
    }
  }
  for (const cell of state.obstacles || []) {
    const x = cell.x,
      y = cell.y;
    bevel(p, x + 0.045, y + 0.1, 0.91, 0.88, 0.14, t.outside);
    bevel(p, x + 0.075, y + 0.055, 0.85, 0.79, 0.13, t.wall);
    p.poly(
      [x + 0.1, y + 0.18, x + 0.23, y + 0.055, x + 0.79, y + 0.055, x + 0.89, y + 0.16, x + 0.8, y + 0.22, x + 0.21, y + 0.22],
      t.wallTop,
    );
    if (theme === 0) {
      rect(p, x + 0.23, y + 0.4, 0.53, 0.1, t.ink);
      rect(p, x + 0.24, y + 0.41, 0.2, 0.045, t.accent);
    } else if (theme === 1) {
      line(p, x + 0.2, y + 0.64, x + 0.74, y + 0.25, 0.063, t.ink);
      line(p, x + 0.28, y + 0.7, x + 0.79, y + 0.32, 0.03, t.wallTop);
    } else {
      p.poly([x + 0.5, y + 0.28, x + 0.7, y + 0.46, x + 0.5, y + 0.64, x + 0.3, y + 0.46], t.ink);
      rect(p, x + 0.47, y + 0.43, 0.06, 0.06, t.wallTop);
    }
  }
}

function drawFood(p, food, t, theme, time) {
  if (!food) return;
  const x = food.x + 0.5,
    y = food.y + 0.5;
  const lift = 0.035 * Math.sin(time * 3),
    h = y + lift;
  ring(p, x, y, 0.44 + 0.025 * Math.sin(time * 4), 0.028, t.food, 8, Math.PI / 8);
  if (theme === 1) {
    bevel(p, x - 0.24, h - 0.26, 0.48, 0.52, 0.1, t.food);
    rect(p, x - 0.055, h - 0.17, 0.11, 0.34, t.gem);
    rect(p, x - 0.16, h - 0.055, 0.32, 0.11, t.gem);
  } else {
    p.poly([x, h - 0.35, x + 0.25, h - 0.04, x, h + 0.31, x - 0.25, h - 0.04], t.food);
    p.poly([x, h - 0.35, x + 0.06, h - 0.04, x - 0.25, h - 0.04], t.gem);
    p.poly([x + 0.06, h - 0.04, x + 0.25, h - 0.04, x, h + 0.31], t.gem);
    if (theme === 2) rect(p, x - 0.09, h + 0.3, 0.18, 0.045, t.food);
  }
}

function drawPowerup(p, item, time) {
  if (!item) return;
  const x = item.x + 0.5,
    y = item.y + 0.5;
  const h = y + 0.035 * Math.sin(time * 2.4);
  if (item.type === 'shield') {
    // The pointed base and split metal face read even on a small projected tile.
    p.poly([x - 0.36, h - 0.28, x, h - 0.41, x + 0.36, h - 0.28, x + 0.31, h + 0.12, x, h + 0.41, x - 0.31, h + 0.12], 0x9dfaff);
    p.poly([x - 0.26, h - 0.21, x, h - 0.3, x + 0.26, h - 0.21, x + 0.22, h + 0.08, x, h + 0.29, x - 0.22, h + 0.08], 0x09859c);
    p.poly([x, h - 0.28, x + 0.23, h - 0.2, x + 0.19, h + 0.07, x, h + 0.26], 0x174b70);
    line(p, x - 0.14, h - 0.05, x - 0.03, h + 0.07, 0.076, 0xffffff);
    line(p, x - 0.03, h + 0.07, x + 0.16, h - 0.12, 0.076, 0xffffff);
  } else {
    bevel(p, x - 0.39, h - 0.32, 0.78, 0.64, 0.14, 0xffdf78);
    bevel(p, x - 0.33, h - 0.26, 0.66, 0.52, 0.11, 0x613777);
    for (const dx of [-0.19, 0.03]) {
      line(p, x + dx, h - 0.15, x + dx + 0.13, h, 0.078, 0xffeb92);
      line(p, x + dx + 0.13, h, x + dx, h + 0.15, 0.078, 0xffeb92);
    }
  }
}

function drawPatrol(p, enemy, alpha) {
  const x = enemy.previousX + (enemy.x - enemy.previousX) * alpha + 0.5;
  const y = enemy.previousY + (enemy.y - enemy.previousY) * alpha + 0.5;
  const facing = enemy.dx < 0 ? -1 : 1;
  for (const side of [-1, 1]) {
    const wing = y + side * 0.35;
    line(p, x - facing * 0.24, y + side * 0.12, x - facing * 0.37, wing, 0.12, 0xff654c);
    line(p, x - facing * 0.37, wing, x + facing * 0.12, wing, 0.11, 0xff9970);
  }
  bevel(p, x - 0.34, y - 0.23, 0.68, 0.46, 0.13, 0x811f35);
  p.poly(
    [x - facing * 0.23, y - 0.18, x + facing * 0.14, y - 0.18, x + facing * 0.37, y, x + facing * 0.14, y + 0.18, x - facing * 0.23, y + 0.18],
    0xef5349,
  );
  line(p, x + facing * 0.1, y - 0.11, x + facing * 0.1, y + 0.11, 0.095, 0xffedb7);
}

const headFacets = [
  ['outside', [
    -0.46, -0.29, -0.31, -0.46, -0.06, -0.44, 0.49, -0.22, 0.57, -0.11,
    0.57, 0.11, 0.49, 0.22, -0.06, 0.44, -0.31, 0.46, -0.46, 0.29,
  ]],
  ['side', [
    -0.39, -0.26, -0.26, -0.39, -0.04, -0.38, 0.45, -0.18, 0.51, -0.1,
    0.51, 0.1, 0.45, 0.18, -0.04, 0.38, -0.26, 0.39, -0.39, 0.26,
  ]],
  ['skin', [-0.38, -0.24, -0.24, -0.39, -0.03, -0.36, 0.46, -0.16, 0.47, -0.06, 0.28, 0.03, -0.13, 0.17, -0.32, 0.06]],
  ['accent', [-0.33, -0.18, -0.23, -0.29, -0.12, -0.25, 0.31, -0.08, -0.05, -0.13]],
  ['outside', [-0.18, -0.36, -0.05, -0.37, 0.24, -0.25, 0.12, -0.22, -0.1, -0.26]],
  ['outside', [-0.18, 0.36, -0.05, 0.37, 0.24, 0.25, 0.12, 0.22, -0.1, 0.26]],
  ['light', [-0.1, -0.34, -0.02, -0.33, 0.15, -0.26, 0.05, -0.26, -0.08, -0.29]],
  ['light', [-0.1, 0.34, -0.02, 0.33, 0.15, 0.26, 0.05, 0.26, -0.08, 0.29]],
  ['outside', [0.29, 0.15, 0.46, 0.1, 0.49, 0.08, 0.47, 0.13, 0.31, 0.19]],
];
const bodyFacets = [
  ['outside', [-0.52, -0.18, -0.35, -0.35, 0.28, -0.35, 0.48, -0.2, 0.48, 0.2, 0.28, 0.35, -0.35, 0.35, -0.52, 0.18]],
  ['side', [-0.49, -0.16, -0.33, -0.3, 0.28, -0.3, 0.44, -0.16, 0.44, 0.16, 0.28, 0.3, -0.33, 0.3, -0.49, 0.16]],
  ['skin', [-0.47, -0.16, -0.31, -0.3, 0.27, -0.3, 0.4, -0.17, 0.25, 0.1, -0.28, 0.1]],
  ['stripe', [-0.33, -0.28, -0.23, -0.3, -0.11, 0.08, -0.19, 0.17]],
];

// Each pen consumes its polygon synchronously, including clipping at a seam.
const segmentPoints = [];
function segment(p, x, y, dx, dy, t, index, isHead, width) {
  const facets = isHead ? headFacets : bodyFacets;
  for (let face = 0; face < facets.length; face++) {
    const material = facets[face][0], coords = facets[face][1];
    segmentPoints.length = coords.length;
    for (let i = 0; i < coords.length; i += 2) {
      const u = coords[i], v = coords[i + 1] * width;
      segmentPoints[i] = x + u * dx - v * dy;
      segmentPoints[i + 1] = y + u * dy + v * dx;
    }
    const color = material === 'stripe' ? (index % 3 === 0 ? t.light : t.accent) : t[material];
    p.poly(segmentPoints, color);
  }
}

function shortestDelta(delta, period) {
  return delta - Math.round(delta / period) * period;
}

// Split a polygon at the seam and translate its far side into the paired lane.
// Splitting each axis also handles a facet or spark straddling a corner.
function wrapPolygon(points, axis, period, emit) {
  let min = points[axis], max = min;
  for (let i = axis + 2; i < points.length; i += 2) {
    min = Math.min(min, points[i]);
    max = Math.max(max, points[i]);
  }
  if (min >= 0 && max <= period) {
    emit(points);
    return;
  }
  const edge = min < 0 ? 0 : period;
  const offset = min < 0 ? period : -period;
  const near = [], far = [];
  const other = 1 - axis;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const a = points[j + axis], b = points[i + axis];
    const aOutside = edge === 0 ? a < edge : a > edge;
    const bOutside = edge === 0 ? b < edge : b > edge;
    if (aOutside !== bOutside) {
      const t = (edge - a) / (b - a);
      const cross = points[j + other] + t * (points[i + other] - points[j + other]);
      near.push(axis === 0 ? edge : cross, axis === 0 ? cross : edge);
      far.push(axis === 0 ? edge + offset : cross, axis === 0 ? cross : edge + offset);
    }
    if (bOutside) far.push(points[i] + (axis === 0 ? offset : 0), points[i + 1] + (axis === 1 ? offset : 0));
    else near.push(points[i], points[i + 1]);
  }
  if (near.length >= 6) emit(near);
  if (far.length >= 6) emit(far);
}

function wrapPen(p, cols, rows) {
  return {
    poly(points, color) {
      wrapPolygon(points, 0, cols, band => wrapPolygon(band, 1, rows, tile => p.poly(tile, color)));
    },
  };
}

function interpolateBody(state, alpha, points) {
  const previous = state.previousBody || [],
    now = state.body || [];
  points.length = now.length;
  for (let i = 0; i < now.length; i++) {
    const point = now[i];
    const pos = points[i] || (points[i] = {});
    const from = previous[Math.min(i, previous.length - 1)] || point;
    const dx = shortestDelta(point.x - from.x, state.cols);
    const dy = shortestDelta(point.y - from.y, state.rows);
    if (Math.abs(dx) + Math.abs(dy) > 1) {
      pos.x = point.x + 0.5;
      pos.y = point.y + 0.5;
    } else {
      pos.x = from.x + dx * alpha + 0.5;
      pos.y = from.y + dy * alpha + 0.5;
    }
  }
}

// Draw the attract-mode serpent as an engraving of articulated metallic plates.
const titlePath = Array.from({ length: 30 }, (_, i) => {
  const q = i / 29;
  return {
    x: 0.07 + 0.77 * q,
    y: 0.735 - 0.31 * q + 0.145 * Math.sin(q * Math.PI * 2.65 - 0.9),
    phase: q * 7,
    amplitude: 0.06 + 0.15 * q,
    size: 0.1 + Math.pow(q, 0.7) * 0.86,
  };
});
function titleSerpent(p, c, r, t, time, points) {
  const count = titlePath.length;
  points.length = count;
  for (let i = 0; i < count; i++) {
    const base = titlePath[i];
    const pos = points[i] || (points[i] = {});
    const wobble = Math.sin(time * 1.7 - base.phase) * base.amplitude;
    pos.x = c * base.x + wobble * 0.2;
    pos.y = r * base.y + wobble;
  }
  for (let i = 0; i < count; i++) {
    const a = points[i],
      b = points[Math.min(count - 1, i + 1)],
      prev = points[Math.max(0, i - 1)];
    const dx = b.x - prev.x,
      dy = b.y - prev.y,
      d = Math.hypot(dx, dy) || 1;
    const size = titlePath[i].size;
    const head = i === count - 1;
    if (!head) line(p, a.x, a.y, b.x, b.y, size * 1.35, 0x0b2630);
    const scale = head ? 2.9 : 1.8;
    if (head) {
      const nx = dx / d,
        ny = dy / d;
      const ox = a.x + nx * 1.52,
        oy = a.y + ny * 1.52,
        tx = ox + nx * 0.4,
        ty = oy + ny * 0.4;
      line(p, ox, oy, tx, ty, 0.095, t.food);
      line(p, tx, ty, tx + nx * 0.27 - ny * 0.11, ty + ny * 0.27 + nx * 0.11, 0.065, t.food);
      line(p, tx, ty, tx + nx * 0.27 + ny * 0.11, ty + ny * 0.27 - nx * 0.11, 0.065, t.food);
    }
    segment(p, a.x, a.y, (dx / d) * scale, (dy / d) * scale, t, i, head, head ? 1.1 : size);
  }
}

function drawBurst(p, burst, palette, time) {
  if (!burst) return;
  const age = (time - burst.time) / 0.38;
  if (age < 0 || age >= 1) return;
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8 + 0.15;
    const radius = 0.32 + 0.79 * age;
    const x = burst.x + Math.cos(angle) * radius,
      y = burst.y + Math.sin(angle) * radius;
    const size = 0.1 * (1 - age);
    line(p, x, y, x + Math.cos(angle) * size * 1.8, y + Math.sin(angle) * size * 1.8, size, i % 2 ? palette.gem : palette.food);
  }
}

function moving(p, state, alpha, time, theme, burst, body) {
  const t = palettes[theme],
    title = state.phase === 'title';
  if (title) {
    titleSerpent(p, state.cols, state.rows, t, time, body);
    return;
  }
  interpolateBody(state, alpha, body);
  const direction = state.direction || { x: 1, y: 0 };
  const wrapped = wrapPen(p, state.cols, state.rows);
  drawFood(p, state.food, t, theme, time);
  drawPowerup(p, state.powerup, time);
  for (const enemy of state.enemies || []) drawPatrol(p, enemy, alpha);
  drawBurst(wrapped, burst, t, time);
  for (let i = body.length - 1; i >= 0; i--) {
    const pos = body[i],
      next = body[i - 1];
    const atEdge = pos.x < 2 || pos.x > state.cols - 2 || pos.y < 2 || pos.y > state.rows - 2;
    const pen = atEdge ? wrapped : p;
    let dx = direction.x,
      dy = direction.y;
    if (next) {
      const vx = shortestDelta(next.x - pos.x, state.cols),
        vy = shortestDelta(next.y - pos.y, state.rows),
        length = Math.hypot(vx, vy);
      if (length > 0.02 && length < 1.8) {
        dx = vx / length;
        dy = vy / length;
        line(pen, pos.x, pos.y, pos.x + vx, pos.y + vy, 0.44, t.side);
      }
    }
    // Taper scales on the final three links.
    const width = i === 0 ? 1 : Math.min(1, 0.52 + (body.length - 1 - i) * 0.21);
    segment(pen, pos.x, pos.y, dx, dy, t, i, i === 0, width);
    if (i === 0 && state.shield) {
      ring(pen, pos.x, pos.y, 0.6, 0.055, 0x91f6ff, 8, Math.PI / 8);
    }
  }
}

function viewFor(width, height, cols, rows) {
  const scale = Math.min(width / (cols + 1.4), height / (rows + 1.4));
  const w = width / scale,
    h = height / scale;
  return { left: (cols - w) / 2, top: (rows - h) / 2, width: w, height: h, scale };
}

const shotLength = { start: 1.1, pickup: 0.42, impact: 0.48, clear: 1.25 };
const still = { zoom: 1, x: 0, y: 0, roll: 0 };

function frameShot(shot, elapsed, dir) {
  if (shot.start === null) {
    shot.start = elapsed;
    shot.direction = dir || { x: 1, y: 0 };
  }
  const u = Math.min(1, Math.max(0, (elapsed - shot.start) / shotLength[shot.name]));
  if (u >= 1) return still;
  const tail = (1 - u) * (1 - u);
  if (shot.name === 'start') {
    return { zoom: 1 - 0.115 * tail, x: -0.28 * tail, y: 0.36 * tail, roll: -0.016 * tail };
  }
  const pulse = Math.sin(u * Math.PI);
  if (shot.name === 'clear') {
    return { zoom: 1 - 0.075 * pulse * pulse, x: 0, y: -0.23 * pulse * pulse, roll: 0.012 * pulse * pulse };
  }
  if (shot.name === 'impact') {
    const recoil = Math.sin(u * Math.PI * 5) * tail;
    return { zoom: 1 - 0.025 * pulse, x: 0.24 * recoil * shot.direction.x, y: 0.24 * recoil * shot.direction.y, roll: 0.012 * recoil };
  }
  return { zoom: 1 + 0.022 * pulse * pulse, x: 0.07 * pulse * shot.direction.x, y: 0.07 * pulse * shot.direction.y, roll: 0 };
}

export function createRenderer(canvas) {
  let renderer = null,
    scene,
    camera,
    material,
    fixed,
    live,
    ctx,
    backing,
    backgroundCtx;
  let width = 0,
    height = 0,
    cached = null,
    view,
    disposed = false;
  let burst = null, pickupPending = false;
  let shot = null;
  const points = [];
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  function cue(name) {
    pickupPending = name === 'pickup';
    if (!pickupPending) burst = null;
    if (typeof shotLength[name] === 'number' && !reducedMotion?.matches) shot = { name, start: null };
  }
  try {
    const glOptions = { alpha: false, antialias: true, depth: false, stencil: false, powerPreference: 'low-power' };
    const gl = canvas.getContext('webgl2', glOptions) || canvas.getContext('webgl', glOptions);
    if (gl) renderer = new WebGLRenderer({ canvas, context: gl, ...glOptions });
  } catch (_) {
    /* Canvas2D also supports devices that decline WebGL. */
  }
  let surface = canvas;
  if (renderer) {
    scene = new Scene();
    camera = new OrthographicCamera(0, 1, 0, 1, 0.1, 10);
    camera.position.z = 1;
    material = new ShaderMaterial({
      side: DoubleSide,
      depthTest: false,
      depthWrite: false,
      vertexShader:
        'attribute vec3 tint; varying mediump vec3 vTint; void main(){ vTint=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'precision mediump float; varying mediump vec3 vTint; void main(){ gl_FragColor=vec4(vTint,1.0); }',
    });
    fixed = gpuBatch(scene, material, 0, 12000);
    live = gpuBatch(scene, material, 1, 4096);
  } else {
    ctx = canvas.getContext('2d', { alpha: false });
    // Some runtimes create a WebGL context but reject renderer initialization.
    if (!ctx && canvas.parentNode) {
      surface = canvas.cloneNode(false);
      canvas.parentNode.replaceChild(surface, canvas);
      ctx = surface.getContext('2d', { alpha: false });
    }
    backing = surface.ownerDocument.createElement('canvas');
    backgroundCtx = backing.getContext('2d', { alpha: false });
  }
  function resize() {
    if (disposed) return;
    const bounds = surface.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(1.5, window.devicePixelRatio || 1, 1280 / bounds.width, 900 / bounds.height);
    const w = Math.max(1, Math.round(bounds.width * ratio)),
      h = Math.max(1, Math.round(bounds.height * ratio));
    if (w === width && h === height) return;
    width = w;
    height = h;
    cached = null;
    if (renderer) renderer.setSize(w, h, false);
    else {
      surface.width = backing.width = w;
      surface.height = backing.height = h;
    }
  }
  function baseTransform(context) {
    context.setTransform(view.scale, 0, 0, view.scale, -view.left * view.scale, -view.top * view.scale);
  }
  function draw(state, alpha = 1, elapsedSeconds = 0) {
    if (disposed || !state || !state.cols || !state.rows) return;
    if (!width || !height) resize();
    if (!width || !height) return;
    const level = state.levelIndex || 0,
      theme = Math.max(0, Math.min(2, Math.floor(level / 3)));
    const title = state.phase === 'title';
    if (title || (burst && elapsedSeconds - burst.time >= 0.38)) burst = null;
    if (!title && pickupPending && state.body.length) {
      burst = { x: state.body[0].x + 0.5, y: state.body[0].y + 0.5, time: elapsedSeconds };
    }
    pickupPending = false;
    if (
      !cached ||
      cached.cols !== state.cols ||
      cached.rows !== state.rows ||
      cached.level !== level ||
      cached.title !== title ||
      cached.obstacles !== state.obstacles
    ) {
      view = viewFor(width, height, state.cols, state.rows);
      if (renderer) {
        camera.left = -view.width / 2;
        camera.right = view.width / 2;
        camera.top = -view.height / 2;
        camera.bottom = view.height / 2;
        camera.updateProjectionMatrix();
        fixed.begin();
        scenery(fixed, state, theme, view);
        fixed.end();
      } else {
        baseTransform(backgroundCtx);
        scenery(canvasPen(backgroundCtx), state, theme, view);
      }
      cached = { cols: state.cols, rows: state.rows, level, title, obstacles: state.obstacles };
    }
    const blend = Math.max(0, Math.min(1, alpha));
    if (title || reducedMotion?.matches) shot = null;
    const pose = shot ? frameShot(shot, elapsedSeconds, state.direction) : still;
    if (pose === still) shot = null;
    const cx = state.cols / 2 + pose.x, cy = state.rows / 2 + pose.y;
    if (renderer) {
      camera.position.x = cx;
      camera.position.y = cy;
      camera.rotation.z = pose.roll;
      if (camera.zoom !== pose.zoom) {
        camera.zoom = pose.zoom;
        camera.updateProjectionMatrix();
      }
      live.begin();
      moving(live, state, blend, elapsedSeconds, theme, burst, points);
      live.end();
      renderer.render(scene, camera);
    } else if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (pose === still) {
        ctx.drawImage(backing, 0, 0);
        baseTransform(ctx);
      } else {
        ctx.fillStyle = css(palettes[theme].outside);
        ctx.fillRect(0, 0, width, height);
        const scale = pose.zoom * view.scale;
        const a = scale * Math.cos(pose.roll), b = -scale * Math.sin(pose.roll);
        // Inverse camera pose projects the cached arena and foreground together.
        ctx.setTransform(a, b, -b, a, width / 2 - a * cx + b * cy, height / 2 - b * cx - a * cy);
        ctx.drawImage(backing, view.left, view.top, view.width, view.height);
      }
      if (!title) {
        // Canvas rasterizers can antialias a clipped polygon beyond its edge.
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, state.cols, state.rows);
        ctx.clip();
      }
      moving(canvasPen(ctx), state, blend, elapsedSeconds, theme, burst, points);
      if (!title) ctx.restore();
    }
  }
  resize();
  return {
    draw,
    resize,
    cue,
    get animating() {
      return Boolean(shot || burst || pickupPending);
    },
    mode: renderer ? 'webgl' : '2d',
    dispose() {
      disposed = true;
      if (renderer) {
        fixed.dispose();
        live.dispose();
        material.dispose();
        renderer.dispose();
      } else if (backing) {
        backing.width = backing.height = 1;
      }
    },
  };
}
