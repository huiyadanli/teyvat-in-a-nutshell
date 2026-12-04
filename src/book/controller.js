import { useBook } from '../store';
import { N, kindOf, pdfOf, reduceMotion } from '../config';
import { sfx } from '../audio';
import { W, HC, isHard } from './geometry';

const now = () => performance.now();
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = t => 1 - Math.pow(1 - t, 3);
const FLIP_MS = reduceMotion ? 450 : 1350;

function makeLeaf(i) {
  return { i, hard: isHard(i), p: 0, anim: null, dir: 1, amp: 1, lead: 0.15, tw: 0, twc: 0.6, pow: 1.6, dirty: true };
}

/**
 * Book state machine. Leaves are turned by tweening `p` (0 → right, 1 → left);
 * the 3D layer reads the leaves every frame. `s` = number of turned leaves (spread).
 */
export const ctl = {
  leaves: Array.from({ length: N }, (_, i) => makeLeaf(i)),
  s: 0,
  lastDir: 1,
  focus: 'right',
  portrait: false,
  slideLeaf: null,          // single-page mode: leaf whose turn drives the camera pan
  hover: null,              // { L, base, lift, tw, active } — page edge following the mouse
  _lastT: 0,
  drag: null,
  bump: { t: -1e9, dir: 0 },
  introStart: -1,
  _listeners: new Set(),

  on(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); },
  emit(type, data) { for (const fn of this._listeners) fn(type, data); },

  // ---------- animation ----------
  flipTo(L, to, o = {}) {
    const from = L.p, dist = Math.abs(to - from);
    if (dist < 1e-4) { L.anim = null; L.p = to; L.dirty = true; return; }
    const delay = o.delay || 0;
    const dur = o.dur ?? Math.max(320, FLIP_MS * Math.pow(dist, 0.7));
    L.anim = { from, to, start: now() + delay, dur, ease: o.ease || easeInOut };
    L.dir = to > from ? 1 : -1;
    L.amp = o.amp ?? 1.5;
    L.lead = o.lead ?? 0.25;
    L.pow = o.pow ?? 1.7;
    L.twc = o.twc ?? 0.7;
    L.tw = o.tw ?? 0.55 + Math.random() * 0.4;           // turns are pulled from the bottom corner → diagonal curl
    if (!o.silent) {
      setTimeout(() => sfx.flip(L.hard ? 0.85 : 1, { hard: L.hard }), delay);
      this.emit('flip', { leaf: L, dir: L.dir, delay, dur });
    }
  },

  update(t) {
    const dt = Math.min(0.05, Math.max(0, (t - (this._lastT || t)) / 1000));
    this._lastT = t;
    // the hovered page edge is pulled toward the cursor (spring), and springs back when released
    const h = this.hover;
    if (h) {
      const L = h.L;
      if (L.anim) this.hover = null;
      else {
        const MAX = 0.045;                 // max hover lift (fraction of a full turn)
        const tp = h.active ? (h.base === 0 ? h.lift * MAX : 1 - h.lift * MAX) : h.base;
        const k = 1 - Math.exp(-dt * 13);
        L.p += (tp - L.p) * k;
        L.tw += (h.tw - L.tw) * k;
        if (!h.active && Math.abs(L.p - h.base) < 1e-3) { L.p = h.base; this.hover = null; }
        L.dirty = true;
      }
    }
    for (const L of this.leaves) {
      const a = L.anim;
      if (!a) continue;
      const k = (t - a.start) / a.dur;
      if (k < 0) continue;
      if (k >= 1) { L.p = a.to; L.anim = null; this.emit('land', { leaf: L }); }
      else L.p = a.from + (a.to - a.from) * a.ease(k);
      L.dirty = true;
    }
  },

  // ---------- state ----------
  setState(ns, nf) {
    if (ns !== this.s) this.lastDir = ns > this.s ? 1 : -1;   // used to preload pages ahead
    this.s = clamp(ns, 0, N);
    if (nf) this.focus = nf;
    if (this.s === 0) this.focus = 'right';
    if (this.s === N) this.focus = 'left';
    useBook.setState({ spread: this.s, focus: this.focus });
  },
  curFace() { return this.focus === 'left' ? 2 * this.s - 1 : 2 * this.s; },
  setPortrait(b) {
    if (b === this.portrait) return;
    this.portrait = b;
    if (b && this.s > 0 && this.s < N) this.focus = 'left';
    useBook.setState({ portrait: b, focus: this.focus });
  },
  bounce(dir) { this.bump = { t: now(), dir }; },

  // ---------- navigation ----------
  next() {
    this.unpeek();
    const s = this.s;
    if (s >= N) return this.bounce(1);
    if (this.portrait) {
      if (this.focus === 'left' && s > 0 && s < N - 1) { this.slideLeaf = null; this.setState(s, 'right'); return; }
      const keep = s === 0 || s === N - 1;            // cover→title, 未完待续→back: stay on the same side
      this.slideLeaf = keep ? null : this.leaves[s];
      this.flipTo(this.leaves[s], 1);
      this.setState(s + 1, keep ? (s === 0 ? 'right' : 'left') : 'left');
    } else {
      this.flipTo(this.leaves[s], 1);
      this.setState(s + 1, 'left');
    }
  },
  prev() {
    this.unpeek();
    const s = this.s;
    if (s <= 0) return this.bounce(-1);
    if (this.portrait) {
      if (this.focus === 'right' && s > 1 && s < N) { this.slideLeaf = null; this.setState(s, 'left'); return; }
      const keep = s === 1 || s === N;
      this.slideLeaf = keep ? null : this.leaves[s - 1];
      this.flipTo(this.leaves[s - 1], 0);
      this.setState(s - 1, keep ? (s === 1 ? 'right' : 'left') : 'right');
    } else {
      this.flipTo(this.leaves[s - 1], 0);
      this.setState(s - 1, 'right');
    }
  },
  goto(t, nf) {
    this.unpeek();
    this.slideLeaf = null;
    t = clamp(t, 0, N);
    const s = this.s;
    if (t === s) { this.setState(s, nf); return; }
    const list = [];
    if (t > s) for (let i = s; i < t; i++) list.push(i);
    else for (let i = s - 1; i >= t; i--) list.push(i);
    const n = list.length;
    const stagger = n > 1 ? Math.min(130, 1200 / n) : 0;
    const dur = n > 1 ? Math.max(650, FLIP_MS * 0.75) : undefined;
    list.forEach((li, k) => this.flipTo(this.leaves[li], t > s ? 1 : 0, { delay: k * stagger, dur, silent: n > 1 && k % 2 === 1 }));
    this.setState(t, nf || (t > s ? 'left' : 'right'));
  },

  // ---------- page edge snaps to the mouse (hover) ----------
  /** lift: 0..1 how close the cursor is to the outer edge; tw: +1 bottom corner … -1 top corner */
  hoverEdge(L, lift, tw) {
    if (L.anim || this.drag) return;
    const h = this.hover;
    if (h && h.L === L) { h.lift = lift; h.tw = tw; h.active = true; return; }
    if (h) {                           // another page was held: let it settle with a short tween
      const P = h.L;
      this.hover = null;
      this.flipTo(P, h.base, { dur: 260, ease: easeOut, silent: true, amp: P.amp, lead: P.lead, pow: P.pow, twc: P.twc, tw: P.tw });
    }
    if (L.p !== 0 && L.p !== 1) return;
    Object.assign(L, { dir: L.p === 0 ? 1 : -1, amp: 2.3, lead: 0.8, pow: 3.2, twc: 0.9 });
    this.hover = { L, base: L.p, lift, tw, active: true };
  },
  unpeek() { if (this.hover) this.hover.active = false; },

  // ---------- drag (x, v in book space; v: -0.5 bottom … 0.5 top) ----------
  beginDrag(side, x, v) {
    this.unpeek();
    let L = null, dir = 0;
    if (side === 'r' && this.s < N) { L = this.leaves[this.s]; dir = 1; }
    else if (side === 'l' && this.s > 0) { L = this.leaves[this.s - 1]; dir = -1; }
    if (!L) return false;
    if (this.hover && this.hover.L === L) this.hover = null;   // keep its lifted pose as the drag start
    L.anim = null;
    this.drag = { L, dir, p0: L.p, th0: Math.acos(clamp(x / W, -1, 1)) };
    L.dir = dir; L.amp = 1.6; L.lead = 0.55; L.pow = 2; L.twc = 0.8;
    L.tw = clamp(-2 * v, -1, 1);
    sfx.flip(0.45);
    this.emit('dragstart', { leaf: L, dir });
    return true;
  },
  dragTo(x) {
    const d = this.drag;
    if (!d) return;
    // the grabbed point maps to the current progress; the far edge maps to fully turned / back
    const th = Math.acos(clamp(x / W, -1, 1)), th0 = d.th0;
    d.L.p = th >= th0
      ? clamp(d.p0 + ((th - th0) / Math.max(1e-3, Math.PI - th0)) * (1 - d.p0), 0, 1)
      : clamp(d.p0 * (th / Math.max(1e-3, th0)), 0, 1);
    d.L.dirty = true;
  },
  endDrag(vx, cancelled) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    const L = d.L;
    const done = !cancelled && (d.dir > 0 ? (L.p > 0.4 || vx < -0.3) : (L.p < 0.6 || vx > 0.3));
    const to = d.dir > 0 ? (done ? 1 : 0) : (done ? 0 : 1);
    const { amp, lead, pow, twc, tw } = L;
    const dur = Math.max(280, 750 * Math.abs(to - L.p));
    // the page settles
    this.flipTo(L, to, { ease: easeOut, silent: true, dur, amp, lead: done ? -0.2 : lead, pow, twc, tw });
    if (done) {
      this.emit('flip', { leaf: L, dir: d.dir, delay: 0, dur: 600 });
      const s = this.s;
      this.setState(s + d.dir, d.dir > 0 ? 'left' : 'right');
    }
  },

  /** what a tap at book-space (x, y) should do (two-page mode) */
  tapAction(x, y) {
    if (Math.abs(y) > HC / 2) return null;
    const u = x / W, s = this.s;
    if (u >= 0) {
      if (s >= N || u > 1.05) return null;
      const f = 2 * s;
      if (u > 0.76 || kindOf(f) !== 'page') return { type: 'next' };
      return { type: 'view', page: pdfOf(f), side: 'r' };
    }
    if (s <= 0 || u < -1.05) return null;
    const f = 2 * s - 1;
    if (u < -0.76 || kindOf(f) !== 'page') return { type: 'prev' };
    return { type: 'view', page: pdfOf(f), side: 'l' };
  },

  totalP() { let t = 0; for (const L of this.leaves) t += L.p; return t; }
};

// handy for debugging from the console: __tivat.leaves[2].p = .5
if (typeof window !== 'undefined') { window.__tivat = ctl; window.__sfx = sfx; }

