import { useEffect, useRef, useState } from 'react';
import { useBook } from '../store';
import { ctl } from '../book/controller';
import { PDF_PAGES, RATIO, pageUrl, spreadOfFace, reduceMotion } from '../config';
import { Close, Prev, Next, ZoomIn, ZoomOut } from './Icons';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** full-resolution page viewer: pinch / wheel zoom, pan, double-tap, swipe between pages */
export default function Viewer() {
  const viewer = useBook(s => s.viewer);
  const open = !!viewer;
  const [page, setPage] = useState(1);
  const [tipHidden, setTipHidden] = useState(false);
  const stageRef = useRef(), imgRef = useRef();
  const V = useRef({ sc: 1, tx: 0, ty: 0, fit: null, ptrs: new Map(), g: null, lastTap: 0, page: 1 }).current;

  const layout = () => {
    const r = stageRef.current.getBoundingClientRect();
    const narrow = r.width < 700;
    const padX = narrow ? 8 : 40, padT = narrow ? 64 : 70, padB = narrow ? 84 : 92;
    const aw = r.width - padX * 2, ah = r.height - padT - padB;
    let h = ah, w = h / RATIO;
    if (w > aw) { w = aw; h = w * RATIO; }
    V.fit = { l: (r.width - w) / 2, t: padT + (ah - h) / 2, w, h, W: r.width, H: r.height, rl: r.left, rt: r.top };
    Object.assign(imgRef.current.style, { left: V.fit.l + 'px', top: V.fit.t + 'px', width: w + 'px', height: h + 'px' });
  };
  const apply = smooth => {
    const F = V.fit, w = F.w * V.sc, h = F.h * V.sc;
    V.tx = w <= F.W ? (F.w / 2) * (1 - V.sc) : clamp(V.tx, F.W - w - F.l, -F.l);
    V.ty = h <= F.H ? (F.h / 2) * (1 - V.sc) : clamp(V.ty, F.H - h - F.t, -F.t);
    const el = imgRef.current;
    el.style.transition = smooth ? 'transform .35s cubic-bezier(.2,.8,.2,1)' : 'none';
    el.style.transform = `translate(${V.tx}px,${V.ty}px) scale(${V.sc})`;
    stageRef.current.classList.toggle('zoomed', V.sc > 1.01);
  };
  const reset = () => { V.sc = 1; V.tx = 0; V.ty = 0; apply(false); };
  const zoomAt = (px, py, ns, smooth) => {
    ns = clamp(ns, 1, 5);
    const F = V.fit, u = (px - F.l - V.tx) / V.sc, v = (py - F.t - V.ty) / V.sc;
    V.sc = ns; V.tx = px - F.l - ns * u; V.ty = py - F.t - ns * v;
    apply(smooth);
  };
  const zoomBy = k => zoomAt(V.fit.W / 2, V.fit.H / 2, V.sc * k, true);

  const show = (n, dir) => {
    V.page = n; setPage(n);
    const img = imgRef.current;
    img.src = pageUrl('md', n);
    const hi = new Image();
    hi.onload = () => { if (V.page === n) img.src = pageUrl('lg', n); };
    hi.src = pageUrl('lg', n);
    if (dir && img.animate && !reduceMotion) img.animate([{ translate: `${dir * 90}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
  };
  const go = d => { const n = clamp(V.page + d, 1, PDF_PAGES); if (n === V.page) return; reset(); show(n, d); };
  const close = () => {
    useBook.setState({ viewer: null });
    const f = V.page + 2, sp = spreadOfFace(f), side = f % 2 ? 'left' : 'right';
    if (sp !== ctl.s || (ctl.portrait && side !== ctl.focus)) ctl.goto(sp, side);
  };

  // open
  useEffect(() => {
    if (!viewer) return;
    layout(); reset(); show(viewer.page, 0);
    setTipHidden(false);
    const t = setTimeout(() => setTipHidden(true), 3000);
    const from = viewer.rect, img = imgRef.current;
    if (from && img.animate && !reduceMotion) {
      const F = V.fit, k = from.width / F.w;
      img.animate([
        { translate: `${from.left - (F.rl + F.l)}px ${from.top - (F.rt + F.t)}px`, scale: `${k}`, opacity: 0.5 },
        { translate: '0 0', scale: '1', opacity: 1 }
      ], { duration: 560, easing: 'cubic-bezier(.2,.85,.25,1)' });
    }
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer]);

  // keyboard + resize while open
  useEffect(() => {
    if (!open) return;
    const key = e => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
      else if (e.key === 'Escape') close();
      else if (e.key === '+' || e.key === '=') zoomBy(1.4);
      else if (e.key === '-') zoomBy(1 / 1.4);
      e.stopPropagation();
    };
    const rs = () => { layout(); apply(false); };
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', rs);
    return () => { window.removeEventListener('keydown', key, true); window.removeEventListener('resize', rs); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // gestures
  useEffect(() => {
    const st = stageRef.current;
    const pt = e => ({ x: e.clientX - V.fit.rl, y: e.clientY - V.fit.rt });
    const start = (ts = performance.now()) => {
      const pts = [...V.ptrs.values()];
      if (pts.length >= 2) {
        const [a, b] = pts, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        V.g = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, sc0: V.sc, u: (mx - V.fit.l - V.tx) / V.sc, v: (my - V.fit.t - V.ty) / V.sc };
      } else if (pts.length === 1) V.g = { type: 'pan', x0: pts[0].x, y0: pts[0].y, tx0: V.tx, ty0: V.ty, t0: ts, moved: false, dx: 0 };
      else V.g = null;
    };
    const down = e => { if (!V.fit) return; st.setPointerCapture(e.pointerId); V.ptrs.set(e.pointerId, pt(e)); start(e.timeStamp); };
    const move = e => {
      if (!V.ptrs.has(e.pointerId)) return;
      V.ptrs.set(e.pointerId, pt(e));
      const g = V.g; if (!g) return;
      const pts = [...V.ptrs.values()];
      if (g.type === 'pinch' && pts.length >= 2) {
        const [a, b] = pts, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const ns = clamp((g.sc0 * Math.hypot(a.x - b.x, a.y - b.y)) / g.d0, 1, 5);
        V.sc = ns; V.tx = mx - V.fit.l - ns * g.u; V.ty = my - V.fit.t - ns * g.v;
        apply(false);
      } else if (g.type === 'pan') {
        const dx = pts[0].x - g.x0, dy = pts[0].y - g.y0;
        if (Math.hypot(dx, dy) > 6) g.moved = true;
        if (V.sc > 1.01) { V.tx = g.tx0 + dx; V.ty = g.ty0 + dy; apply(false); }
        else { const el = imgRef.current; el.style.transition = 'none'; el.style.transform = `translate(${V.tx + dx * 0.6}px,${V.ty}px) scale(1)`; g.dx = dx; }
      }
    };
    const end = e => {
      if (!V.ptrs.has(e.pointerId)) return;
      const g = V.g;
      V.ptrs.delete(e.pointerId);
      if (g && g.type === 'pan' && V.ptrs.size === 0) {
        if (V.sc <= 1.01) {
          if (Math.abs(g.dx) > 60) { apply(false); go(g.dx < 0 ? 1 : -1); } else apply(true);
        }
        if (!g.moved && e.timeStamp - g.t0 < 300) {
          const t = e.timeStamp, p = pt(e);
          if (t - V.lastTap < 320) { V.lastTap = 0; zoomAt(p.x, p.y, V.sc > 1.01 ? 1 : 2.6, true); }
          else {
            V.lastTap = t;
            const F = V.fit;
            const onImg = p.x > F.l + V.tx && p.x < F.l + V.tx + F.w * V.sc && p.y > F.t + V.ty && p.y < F.t + V.ty + F.h * V.sc;
            if (!onImg) setTimeout(() => { if (V.lastTap === t) close(); }, 330);
          }
        }
      }
      start(e.timeStamp);
    };
    const wheel = e => { e.preventDefault(); if (V.fit) zoomAt(e.clientX - V.fit.rl, e.clientY - V.fit.rt, V.sc * Math.exp(-e.deltaY * 0.0018), false); };
    st.addEventListener('pointerdown', down);
    st.addEventListener('pointermove', move);
    st.addEventListener('pointerup', end);
    st.addEventListener('pointercancel', end);
    st.addEventListener('wheel', wheel, { passive: false });
    return () => {
      st.removeEventListener('pointerdown', down); st.removeEventListener('pointermove', move);
      st.removeEventListener('pointerup', end); st.removeEventListener('pointercancel', end); st.removeEventListener('wheel', wheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className={'overlay viewer' + (open ? ' open' : '')} aria-hidden={!open}>
      <div className="v-stage" ref={stageRef}><img ref={imgRef} alt={`第 ${page} 页`} draggable="false" /></div>
      <button className="g-round v-close" type="button" aria-label="关闭" onClick={close}><Close /></button>
      <div className="v-bar g-bar">
        <button className="g-round" type="button" aria-label="上一页" disabled={page <= 1} onClick={() => go(-1)}><Prev /></button>
        <span className="page-label">{page} / {PDF_PAGES}</span>
        <button className="g-round" type="button" aria-label="下一页" disabled={page >= PDF_PAGES} onClick={() => go(1)}><Next /></button>
        <i className="v-sep" />
        <button className="g-round" type="button" aria-label="缩小" onClick={() => zoomBy(1 / 1.5)}><ZoomOut /></button>
        <button className="g-round" type="button" aria-label="放大" onClick={() => zoomBy(1.5)}><ZoomIn /></button>
      </div>
      <div className={'v-tip' + (tipHidden ? ' hide' : '')}>双指 / 滚轮缩放 · 双击放大 · 左右滑动翻页</div>
    </section>
  );
}
