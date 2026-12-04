import * as THREE from 'three';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { ctl } from './controller';
import { bookApi } from './Book';
import { W, H, HC } from './geometry';
import { N, kindOf, pdfOf } from '../config';
import { useBook } from '../store';
import { sfx } from '../audio';

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const inv = new THREE.Matrix4();
const vo = new THREE.Vector3(), vd = new THREE.Vector3(), vp = new THREE.Vector3();
const ZT = 0.03;   // approx. height of the open pages' surface

/** pointer → book-space hit point; drag / swipe / tap / hover handling */
export default function Interaction() {
  const { gl, camera } = useThree();

  useEffect(() => {
    const el = gl.domElement;
    const group = () => bookApi.group;

    function toBook(cx, cy) {
      const g = group();
      if (!g) return null;
      const r = el.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      inv.copy(g.matrixWorld).invert();
      const o = vo.copy(ray.ray.origin).applyMatrix4(inv);
      const d = vd.copy(ray.ray.direction).transformDirection(inv);
      if (Math.abs(d.z) < 1e-6) return null;
      const t = (ZT - o.z) / d.z;
      return { x: o.x + d.x * t, y: o.y + d.y * t };
    }
    function pageRect(side) {
      const g = group();
      const r = el.getBoundingClientRect();
      const xs = side === 'r' ? [0, W] : [-W, 0];
      let l = 1e9, t = 1e9, rr = -1e9, b = -1e9;
      for (const x of xs) for (const y of [-H / 2, H / 2]) {
        const v = vp.set(x, y, ZT).applyMatrix4(g.matrixWorld).project(camera);
        const px = r.left + ((v.x + 1) / 2) * r.width, py = r.top + ((1 - v.y) / 2) * r.height;
        l = Math.min(l, px); rr = Math.max(rr, px); t = Math.min(t, py); b = Math.max(b, py);
      }
      return { left: l, top: t, width: rr - l, height: b - t };
    }
    const openViewer = (page, side) => useBook.setState({ viewer: { page, rect: pageRect(side) } });

    let P = null;

    function hover(e) {
      if (e.pointerType !== 'mouse' || ctl.portrait || ctl.introStart < 0) return;
      const b = toBook(e.clientX, e.clientY);
      if (!b) return;
      const u = b.x / W, v = b.y / H, s = ctl.s;
      const inY = Math.abs(b.y) < HC / 2;
      // the closer to the outer edge, the more the page edge lifts toward the cursor;
      // the cursor height picks the corner (bottom → bottom corner curls)
      const tw = Math.max(-1, Math.min(1, -v * 2.6));
      const lift = x => { const k = Math.max(0, Math.min(1, (x - 0.72) / 0.28)); return k * k * (3 - 2 * k); };
      let cursor = '';
      if (inY && u > 0.72 && u < 1.12 && s < N) {
        ctl.hoverEdge(ctl.leaves[s], lift(Math.min(u, 1)), tw); cursor = 'grab';
      } else if (inY && u < -0.72 && u > -1.12 && s > 0) {
        ctl.hoverEdge(ctl.leaves[s - 1], lift(Math.min(-u, 1)), tw); cursor = 'grab';
      } else {
        ctl.unpeek();
        if (inY && Math.abs(u) <= 1) {
          const f = u >= 0 ? 2 * s : 2 * s - 1;
          if ((u >= 0 && s < N) || (u < 0 && s > 0)) cursor = kindOf(f) === 'page' ? 'zoom-in' : 'pointer';
        }
      }
      el.style.cursor = cursor;
    }

    function down(e) {
      if (e.button !== 0 || P || ctl.introStart < 0) return;
      sfx.unlock();
      const b = toBook(e.clientX, e.clientY);
      P = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: e.timeStamp, b0: b, mode: null, hist: [[e.clientX, e.timeStamp]] };
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    function move(e) {
      if (!P) { hover(e); return; }
      if (e.pointerId !== P.id) return;
      const dx = e.clientX - P.x0, dy = e.clientY - P.y0;
      P.hist.push([e.clientX, e.timeStamp]);
      if (P.hist.length > 8) P.hist.shift();
      if (!P.mode && Math.hypot(dx, dy) > 8) {
        if (Math.abs(dx) > Math.abs(dy) * 0.8) {
          if (ctl.portrait || !P.b0) P.mode = 'swipe';
          else {
            const side = P.b0.x < 0 ? 'l' : 'r';
            P.mode = ctl.beginDrag(side, P.b0.x, P.b0.y / H) ? 'drag' : 'none';
            if (P.mode === 'drag') el.style.cursor = 'grabbing';
          }
        } else P.mode = 'none';
      }
      if (P.mode === 'drag') {
        const b = toBook(e.clientX, e.clientY);
        if (b) ctl.dragTo(b.x);
      }
    }
    function up(e, cancelled) {
      if (!P || e.pointerId !== P.id) return;
      const p = P; P = null;
      const h = p.hist, a = h[0], z = h[h.length - 1];
      const v = z[1] - a[1] > 0 ? (z[0] - a[0]) / (z[1] - a[1]) : 0;
      const dx = e.clientX - p.x0;
      if (p.mode === 'drag') { ctl.endDrag(v, cancelled); el.style.cursor = ''; return; }
      if (cancelled) return;
      if (p.mode === 'swipe') { if (Math.abs(dx) > 36 || Math.abs(v) > 0.4) (dx < 0 ? ctl.next() : ctl.prev()); return; }
      if (p.mode === null && e.timeStamp - p.t0 < 600) tap(e.clientX, e.clientY);
    }
    function tap(x, y) {
      if (ctl.portrait) {
        const r = el.getBoundingClientRect();
        const u = (x - r.left) / r.width;
        if (u < 0.2) return ctl.prev();
        if (u > 0.8) return ctl.next();
        const f = ctl.curFace();
        if (kindOf(f) === 'page') return openViewer(pdfOf(f), ctl.focus === 'left' ? 'l' : 'r');
        return f === 2 * N - 1 ? ctl.prev() : ctl.next();
      }
      const b = toBook(x, y);
      if (!b) return;
      const a = ctl.tapAction(b.x, b.y);
      if (!a) return;
      if (a.type === 'next') ctl.next();
      else if (a.type === 'prev') ctl.prev();
      else openViewer(a.page, a.side);
    }

    let wheelAcc = 0, wheelLock = 0;
    function wheel(e) {
      e.preventDefault();
      const t = performance.now();
      if (t < wheelLock) return;
      wheelAcc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(wheelAcc) > 60) { sfx.unlock(); (wheelAcc > 0 ? ctl.next() : ctl.prev()); wheelAcc = 0; wheelLock = t + 480; }
    }
    const upH = e => up(e, false), cancelH = e => up(e, true);
    const leave = e => { if (e.pointerType === 'mouse' && !P) { ctl.unpeek(); el.style.cursor = ''; } };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', upH);
    el.addEventListener('pointercancel', cancelH);
    el.addEventListener('pointerleave', leave);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', upH);
      el.removeEventListener('pointercancel', cancelH);
      el.removeEventListener('pointerleave', leave);
      el.removeEventListener('wheel', wheel);
    };
  }, [gl, camera]);

  return null;
}
