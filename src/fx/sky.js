import { ctl } from '../book/controller';
import { reduceMotion, isTouch } from '../config';

/*
 * Starry Teyvat night behind the book.
 *  - Milky Way: painted once into a canvas (dust, dark lanes, thousands of tiny stars); only moved by CSS.
 *  - One animated canvas: twinkling stars at three depths, glinting four-point stars,
 *    star-chart constellations, shooting stars and rising golden motes — all drawn from pre-rendered sprites.
 *  - Each page turn sends a shooting star across in the turn's direction.
 */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
function sprite(size, stops) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), h = size / 2;
  const g = x.createRadialGradient(h, h, 0, h, h, h);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}
/** four-point glint (the Genshin star) */
function glintSprite(size, color) {
  const c = mkCanvas(size, size), x = c.getContext('2d'), h = size / 2;
  x.translate(h, h);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, color); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.beginPath();
  x.moveTo(0, -h); x.quadraticCurveTo(h * 0.07, -h * 0.07, h, 0); x.quadraticCurveTo(h * 0.07, h * 0.07, 0, h);
  x.quadraticCurveTo(-h * 0.07, h * 0.07, -h, 0); x.quadraticCurveTo(-h * 0.07, -h * 0.07, 0, -h);
  x.fill();
  const core = x.createRadialGradient(0, 0, 0, 0, 0, h * 0.28);
  core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = core; x.beginPath(); x.arc(0, 0, h * 0.28, 0, 7); x.fill();
  return c;
}

/** Milky Way band from lower-left to upper-right, painted once */
function paintMilkyWay(W, H, dense) {
  const c = mkCanvas(W, H), x = c.getContext('2d'), r = rng(2024);
  const ax = -0.05 * W, ay = H * 0.95, bx = 1.05 * W, by = H * 0.05;   // band axis
  const len = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
  const gauss = () => (r() + r() + r() + r() - 2) / 2;
  const width = Math.min(W, H) * 0.22;
  // glowing dust
  const hues = [[150, 120, 255], [90, 150, 255], [255, 140, 200], [120, 220, 255], [255, 210, 160]];
  for (let i = 0; i < 70; i++) {
    const t = r(), off = gauss() * width * 0.9;
    const px = ax + ux * len * t + nx * off, py = ay + uy * len * t + ny * off;
    const rad = width * (0.35 + r() * 0.9);
    const [cr, cg, cb] = hues[Math.floor(r() * hues.length)];
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.05 + r() * 0.07})`); g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  }
  // bright core along the axis
  for (let i = 0; i < 30; i++) {
    const t = r(), off = gauss() * width * 0.25;
    const px = ax + ux * len * t + nx * off, py = ay + uy * len * t + ny * off, rad = width * (0.2 + r() * 0.35);
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(235,225,255,${0.05 + r() * 0.06})`); g.addColorStop(1, 'rgba(235,225,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  }
  // dark dust lanes
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 22; i++) {
    const t = r(), off = gauss() * width * 0.3;
    const px = ax + ux * len * t + nx * off, py = ay + uy * len * t + ny * off, rad = width * (0.12 + r() * 0.25);
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, `rgba(0,0,0,${0.25 + r() * 0.3})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(px, py, rad * 1.8, rad * 0.7, Math.atan2(uy, ux), 0, 7); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  // star dust: dense near the axis, sparse everywhere
  const n = dense ? 2600 : 1300;
  for (let i = 0; i < n; i++) {
    let px, py;
    if (i < n * 0.7) { const t = r(), off = gauss() * width * 0.8; px = ax + ux * len * t + nx * off; py = ay + uy * len * t + ny * off; }
    else { px = r() * W; py = r() * H; }
    const b = r(), s = b > 0.97 ? 1.6 : b > 0.85 ? 1.1 : 0.7;
    x.fillStyle = `rgba(${220 + r() * 35 | 0},${225 + r() * 30 | 0},255,${0.25 + r() * 0.6})`;
    x.fillRect(px, py, s, s);
  }
  return c;
}

// star-chart constellations (normalised coordinates; anchor in viewport fractions)
const SHAPES = [
  { at: [0.04, 0.1], s: 0.15, pts: [[0, 0.32], [0.22, 0.08], [0.48, 0.2], [0.7, 0], [0.95, 0.18], [0.58, 0.52], [0.3, 0.66]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6]] },
  { at: [0.8, 0.06], s: 0.13, pts: [[0, 0.1], [0.3, 0.3], [0.62, 0.18], [0.9, 0.42], [0.48, 0.62]], edges: [[0, 1], [1, 2], [2, 3], [1, 4]] },
  { at: [0.86, 0.58], s: 0.11, pts: [[0.2, 0], [0, 0.4], [0.42, 0.62], [0.8, 0.45], [0.62, 0.1]], edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]] },
  { at: [0.05, 0.62], s: 0.1, pts: [[0, 0], [0.35, 0.22], [0.7, 0.12], [0.95, 0.5]], edges: [[0, 1], [1, 2], [2, 3]] }
];

export function createSky(root) {
  const cv = root.querySelector('.sky-stars'), ctx = cv.getContext('2d');
  const milkyEl = root.querySelector('.sky-milky');
  const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5);   // soft glows: no need for full retina
  const R = rng(99);

  const S = {
    dot: sprite(32, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(225,235,255,.75)'], [1, 'rgba(225,235,255,0)']]),
    warm: sprite(32, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,232,190,.8)'], [1, 'rgba(255,232,190,0)']]),
    mote: sprite(48, [[0, 'rgba(255,250,230,1)'], [0.2, 'rgba(255,220,150,.85)'], [0.55, 'rgba(255,205,120,.2)'], [1, 'rgba(255,205,120,0)']]),
    glintW: glintSprite(96, 'rgba(210,228,255,.85)'),
    glintG: glintSprite(96, 'rgba(255,226,160,.9)'),
    halo: sprite(128, [[0, 'rgba(160,190,255,.35)'], [0.4, 'rgba(140,170,255,.12)'], [1, 'rgba(140,170,255,0)']])
  };

  let W = 0, H = 0, stars = [], glints = [], cons = [], motes = [], shoots = [];

  function layout() {
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const k = isTouch ? 0.55 : 1;
    const n = Math.round(Math.min(260, (W * H) / 6500) * k);
    stars = Array.from({ length: n }, () => {
      const b = R();
      return { x: R() * W, y: R() * H, r: b > 0.9 ? 1.6 + R() * 1.4 : 0.5 + R() * 1, d: 0.15 + R() * 0.85, ph: R() * 6.28, sp: 0.5 + R() * 2.2, warm: R() < 0.22 };
    });
    glints = Array.from({ length: isTouch ? 7 : 12 }, () => ({ x: R() * W, y: R() * H * 0.85, s: 14 + R() * 22, d: 0.3 + R() * 0.7, ph: R() * 6.28, sp: 0.3 + R() * 0.6, gold: R() < 0.45, rot: R() * 0.6 }));
    const span = Math.max(W, 900);
    cons = SHAPES.map((sh, i) => ({
      pts: sh.pts.map(([px, py]) => [sh.at[0] * W + px * sh.s * span, sh.at[1] * H + py * sh.s * span]),
      edges: sh.edges, ph: R() * 6.28, delay: 600 + i * 700
    }));
    motes = Array.from({ length: isTouch ? 14 : 26 }, () => ({ x: R() * W, y: R() * H, r: 0.8 + R() * 1.6, v: 5 + R() * 12, ph: R() * 6.28, d: 0.3 + R() * 0.7 }));
    // Milky Way canvas, a bit larger than the screen so parallax never shows its edge
    const mw = paintMilkyWay(W * 1.2, H * 1.2, !isTouch);
    mw.className = 'sky-milky-cv';
    milkyEl.replaceChildren(mw);
  }

  function shootingStar(t, dir = -1, gold = false) {
    const fromRight = dir < 0;
    shoots.push({
      x: fromRight ? W * (0.55 + R() * 0.4) : W * (0.05 + R() * 0.4),
      y: H * (0.04 + R() * 0.3),
      vx: (fromRight ? -1 : 1) * (0.55 + R() * 0.35), vy: 0.18 + R() * 0.14,
      t0: t, life: 900 + R() * 500, gold
    });
  }

  let mx = 0, my = 0, tmx = 0, tmy = 0, wind = 0, raf = 0, last = 0, acc = 0, nextShoot = 4000, t0 = 0;
  const onMove = e => { tmx = (e.clientX / innerWidth) * 2 - 1; tmy = (e.clientY / innerHeight) * 2 - 1; };
  const off = ctl.on((type, d) => {
    if (type !== 'flip') return;
    wind += 1.2 * (d.dir || 1);
    setTimeout(() => shootingStar(performance.now(), d.dir > 0 ? -1 : 1, true), (d.delay || 0) + 150);
  });

  function draw(t, dt) {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    // stars
    for (const s of stars) {
      const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.001 * s.sp + s.ph));
      const x = s.x - mx * 22 * s.d, y = s.y - my * 14 * s.d;
      ctx.globalAlpha = tw * (0.5 + 0.5 * s.d);
      const rr = s.r * 3.2;
      ctx.drawImage(s.warm ? S.warm : S.dot, x - rr, y - rr, rr * 2, rr * 2);
    }
    // glinting four-point stars
    for (const g of glints) {
      const p = 0.5 + 0.5 * Math.sin(t * 0.001 * g.sp + g.ph);
      const sz = g.s * (0.55 + 0.45 * p);
      const x = g.x - mx * 30 * g.d, y = g.y - my * 18 * g.d;
      ctx.globalAlpha = 0.18 * p;
      ctx.drawImage(S.halo, x - sz * 1.6, y - sz * 1.6, sz * 3.2, sz * 3.2);
      ctx.globalAlpha = 0.35 + 0.65 * p;
      ctx.save(); ctx.translate(x, y); ctx.rotate(g.rot);
      ctx.drawImage(g.gold ? S.glintG : S.glintW, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    // constellations: lines draw in once, then breathe
    for (const c of cons) {
      const k = Math.min(1, Math.max(0, (t - t0 - c.delay) / 1800));
      if (k <= 0) continue;
      const br = 0.75 + 0.25 * Math.sin(t * 0.0007 + c.ph);
      const px = -mx * 16, py = -my * 10;
      ctx.globalAlpha = 0.32 * br;
      ctx.strokeStyle = 'rgba(255,236,196,1)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const [i, j] of c.edges) {
        const [x1, y1] = c.pts[i], [x2, y2] = c.pts[j];
        ctx.moveTo(x1 + px, y1 + py);
        ctx.lineTo(x1 + (x2 - x1) * k + px, y1 + (y2 - y1) * k + py);
      }
      ctx.stroke();
      c.pts.forEach(([x, y], n) => {
        const pulse = 0.6 + 0.4 * Math.sin(t * 0.0021 + c.ph + n * 1.3);
        ctx.globalAlpha = 0.3 * k * br;
        ctx.beginPath(); ctx.arc(x + px, y + py, 7 + pulse * 1.5, 0, 7); ctx.stroke();
        ctx.globalAlpha = k * (0.6 + 0.4 * pulse);
        ctx.drawImage(S.warm, x + px - 6, y + py - 6, 12, 12);
      });
    }
    // shooting stars
    for (let i = shoots.length - 1; i >= 0; i--) {
      const s = shoots[i], k = (t - s.t0) / s.life;
      if (k >= 1) { shoots.splice(i, 1); continue; }
      if (k < 0) continue;
      const x = s.x + s.vx * k * s.life, y = s.y + s.vy * k * s.life, a = Math.sin(Math.PI * k);
      const tail = 220;
      const g = ctx.createLinearGradient(x, y, x - s.vx * tail, y - s.vy * tail);
      const col = s.gold ? '255,226,165' : '225,236,255';
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - s.vx * tail, y - s.vy * tail); ctx.stroke();
      ctx.globalAlpha = a; ctx.drawImage(s.gold ? S.glintG : S.glintW, x - 9, y - 9, 18, 18);
    }
    // rising golden motes
    for (const m of motes) {
      m.y -= m.v * dt * 0.001;
      m.x += (Math.sin(t * 0.001 + m.ph) * 6 - wind * 50 * m.d) * dt * 0.001;
      if (m.y < -10) { m.y = H + 10; m.x = R() * W; }
      if (m.x < -10) m.x = W + 10; else if (m.x > W + 10) m.x = -10;
      ctx.globalAlpha = 0.3 + 0.7 * Math.max(0, Math.sin(t * 0.0028 * m.d + m.ph));
      const sz = m.r * 4;
      ctx.drawImage(S.mote, m.x - mx * 26 * m.d - sz, m.y - my * 16 * m.d - sz, sz * 2, sz * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(64, t - last);
    acc += dt; last = t;
    // 60 fps when idle; 30 fps on phones and while a page is turning (leaves the GPU to the book)
    const minFrame = isTouch || ctl.leaves.some(L => L.anim) ? 1000 / 30 : 0;
    if (acc < minFrame) return;
    const step = acc; acc = 0;
    mx += (tmx - mx) * Math.min(1, step * 0.003);
    my += (tmy - my) * Math.min(1, step * 0.003);
    wind *= Math.exp(-step * 0.0015);
    root.style.setProperty('--mx', mx.toFixed(3));
    root.style.setProperty('--my', my.toFixed(3));
    nextShoot -= step;
    if (nextShoot < 0) { nextShoot = 5000 + Math.random() * 8000; shootingStar(t, -1, false); }
    draw(t, step);
  }

  layout();
  let rt = 0;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(layout, 200); };
  const start = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); };
  const onVis = () => { cancelAnimationFrame(raf); if (!document.hidden && !reduceMotion) start(); };
  addEventListener('resize', onResize);
  addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('visibilitychange', onVis);
  t0 = performance.now();
  if (reduceMotion) draw(t0 + 1e5, 0);
  else start();

  return () => {
    cancelAnimationFrame(raf); off(); clearTimeout(rt);
    removeEventListener('resize', onResize);
    removeEventListener('pointermove', onMove);
    document.removeEventListener('visibilitychange', onVis);
  };
}
