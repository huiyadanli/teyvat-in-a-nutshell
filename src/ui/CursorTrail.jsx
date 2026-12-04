import { useEffect, useRef } from 'react';
import { reduceMotion } from '../config';

const finePointer = typeof matchMedia !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches;
const RIBBON_MS = 240;

/** golden stardust trail that follows the mouse (desktop only) */
export default function CursorTrail() {
  const ref = useRef();

  useEffect(() => {
    if (!finePointer || reduceMotion) return;
    const cv = ref.current, ctx = cv.getContext('2d');
    let w = 0, h = 0, dpr = 1, raf = 0, running = false, last = null;
    const pts = [];      // ribbon points
    const parts = [];    // sparkles

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = innerWidth; h = innerHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const spark = (x, y) => {
      const a = Math.random() * Math.PI * 2, sp = 0.01 + Math.random() * 0.03;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 0.012, t0: performance.now(), life: 550 + Math.random() * 450, r: 1.6 + Math.random() * 2.4, rot: Math.random() * Math.PI, gold: Math.random() < 0.75 });
      if (parts.length > 160) parts.shift();
    };

    const move = e => {
      if (e.pointerType !== 'mouse') return;
      const now = performance.now(), x = e.clientX, y = e.clientY;
      pts.push({ x, y, t: now });
      if (last) {
        const d = Math.hypot(x - last.x, y - last.y);
        for (let k = 0; k < Math.min(4, Math.floor(d / 16)); k++) spark(x + (last.x - x) * Math.random(), y + (last.y - y) * Math.random());
      }
      last = { x, y };
      if (!running) { running = true; raf = requestAnimationFrame(draw); }
    };

    const star = (x, y, r, rot) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -r * 2.2); ctx.quadraticCurveTo(r * 0.25, -r * 0.25, r * 2.2, 0);
      ctx.quadraticCurveTo(r * 0.25, r * 0.25, 0, r * 2.2); ctx.quadraticCurveTo(-r * 0.25, r * 0.25, -r * 2.2, 0);
      ctx.quadraticCurveTo(-r * 0.25, -r * 0.25, 0, -r * 2.2);
      ctx.fill(); ctx.restore();
    };

    // pre-rendered glow (canvas shadowBlur is slow and was recomputed for every stroke)
    const glow = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,226,160,.9)'); g.addColorStop(0.4, 'rgba(255,210,130,.35)'); g.addColorStop(1, 'rgba(255,210,130,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return c;
    })();

    let prevT = performance.now();
    function draw(now) {
      const dt = Math.min(48, now - prevT); prevT = now;
      ctx.clearRect(0, 0, w, h);
      while (pts.length && now - pts[0].t > RIBBON_MS) pts.shift();

      // tapered ribbon
      if (pts.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const k = 1 - (now - b.t) / RIBBON_MS;          // 1 = newest
          ctx.strokeStyle = `rgba(255, 214, 140, ${(0.22 * k).toFixed(3)})`;   // soft halo
          ctx.lineWidth = 3 + 9 * k;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255, 246, 220, ${(0.85 * k).toFixed(3)})`;
          ctx.lineWidth = 0.6 + 3.2 * k;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      // sparkles
      ctx.globalCompositeOperation = 'lighter';
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i], age = (now - p.t0) / p.life;
        if (age >= 1) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += 0.004 * dt;
        const al = (age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85);
        const gr = p.r * 4;
        ctx.globalAlpha = al * 0.8;
        ctx.drawImage(glow, p.x - gr, p.y - gr, gr * 2, gr * 2);
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.gold ? `rgba(255, 232, 170, ${al.toFixed(3)})` : `rgba(255, 255, 255, ${al.toFixed(3)})`;
        star(p.x, p.y, p.r * (1 - age * 0.5), p.rot);
      }
      ctx.globalCompositeOperation = 'source-over';

      if (pts.length > 1 || parts.length) raf = requestAnimationFrame(draw);
      else { running = false; ctx.clearRect(0, 0, w, h); }
    }

    const leave = () => { last = null; };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('resize', resize);
    document.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('resize', resize);
      document.removeEventListener('pointerleave', leave);
    };
  }, []);

  if (!finePointer || reduceMotion) return null;
  return <canvas ref={ref} className="cursor-trail" aria-hidden="true" />;
}
