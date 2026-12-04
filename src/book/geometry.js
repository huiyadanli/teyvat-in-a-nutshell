import { N, RATIO } from '../config';

// ---------- dimensions (world units; one page is 1 wide) ----------
export const W = 1;
export const H = RATIO;
export const T = 0.0034;            // paper leaf thickness
export const CT = 0.016;            // hard-cover board thickness
export const WC = W + 0.026;        // cover overhang
export const HC = H + 0.04;
export const SX = 40;               // mesh segments across a page
export const SY = 20;               // mesh segments down a page

export const isHard = i => i === 0 || i === N - 1;
const thick = i => (isHard(i) ? CT : T);

// stack heights: leaf i lying on the right (all j > i below it) / on the left (all j < i below it)
const zRight = [], zLeft = [];
for (let i = 0; i < N; i++) {
  let r = 0, l = 0;
  for (let j = i + 1; j < N; j++) r += thick(j);
  for (let j = 0; j < i; j++) l += thick(j);
  zRight.push(r); zLeft.push(l);
}
export const BOOK_THICKNESS = zRight[0] + thick(0);

/** z of the hinge (centre line of the leaf) for leaf i at turn progress p */
export function hingeZ(i, p) {
  const r = zRight[i] + thick(i) / 2, l = zLeft[i] + thick(i) / 2;
  return r + (l - r) * p;
}

// pages dip into the gutter near the spine (rest pose of an open book)
const G = 0.3, SG = 0.065;
const gutter = s => (s < SG ? G * (1 - s / SG) ** 2 : 0);
let L0 = 0;   // rise of a resting page over its gutter dip
{
  const ds = W / SX;
  for (let i = 1; i <= SX; i++) L0 += ds * Math.sin(gutter((i - 0.5) * ds));
}

export { L0 };
const PI = Math.PI;

/**
 * Bend a paper leaf. Each row of the mesh is integrated as an inextensible strip whose
 * turning angle φ(s) = θ + curl·(s/W)^pow + twist + gutter, giving a continuous paper curl.
 *  p    0 → lying on the right, 1 → lying on the left
 *  dir  +1 turning forward, -1 backward
 *  amp  curl strength (rad), lead  how much the free edge leads (>0) or trails (<0)
 *  tw   which corner is pulled: +1 bottom, -1 top, 0 straight; twc → how much rows differ
 */
export function deformPaper(L, arr) {
  const p = L.p;
  const th = PI * p, sp = Math.sin(PI * p), cp = Math.cos(PI * p);
  const q = L.dir > 0 ? p : 1 - p;                       // progress along the motion
  // the corner lifts before the page swings (sin^0.7), leads early and trails when landing (cos πq)
  const curl = L.amp * Math.pow(sp, 0.7) * (Math.cos(PI * q) + L.lead) * L.dir;
  const twist = 0.55 * sp * L.dir * L.tw;
  // pages rise out of the gutter from their hinge, so they never dip into the leaves below
  const zh = hingeZ(L.i, p) + sp * 0.006;
  const ds = W / SX;
  const pow = L.pow;
  const cols = SX + 1;
  for (let j = 0; j <= SY; j++) {
    const y = H / 2 - (j * H) / SY;
    const rs = -2 * (y / H);                              // +1 bottom row … -1 top row
    const rowTh = th + twist * rs;
    const rowCurl = curl * Math.max(0.05, 1 + L.twc * rs * L.tw);
    let X = 0, Z = 0;
    let k = j * cols * 3;
    arr[k] = 0; arr[k + 1] = y; arr[k + 2] = zh;
    for (let i = 1; i <= SX; i++) {
      const s = (i - 0.5) * ds;
      let phi = rowTh + rowCurl * Math.pow(s / W, pow) + gutter(s) * cp;
      phi = phi < 0 ? 0 : phi > PI ? PI : phi;
      X += ds * Math.cos(phi);
      Z += ds * Math.sin(phi);
      k += 3;
      arr[k] = X; arr[k + 1] = y; arr[k + 2] = zh + Z;
    }
  }
}

const smooth = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Hard cover: a rigid board hinged on its page-facing edge, so it never cuts into the pages.
 *  front cover: pivot = bottom inner edge, rests on top of the right stack, ends lying under the left side
 *  back cover : pivot = top inner edge, rests under the right side, ends on top of the left stack
 * The pivot only moves up / down while the board is over the empty side (θ beyond 90°, or before 90° for the back).
 */
export function coverTransform(L) {
  const p = L.p, i = L.i;
  let z;
  // + L0: resting pages rise that much above their hinge, keep the board clear of them
  if (i === 0) z = zRight[0] + L0 + (CT - zRight[0] - L0) * smooth((p - 0.5) / 0.5);
  else z = CT + (zLeft[i] + L0 - CT) * smooth(p / 0.5);
  return { rotY: -PI * p, z };
}
/** where the cover's pivot sits inside the board (z offset applied to the box geometry) */
export const coverPivotOffset = i => (i === 0 ? CT / 2 : -CT / 2);
