import * as THREE from 'three';

// Procedurally drawn textures (no image files): paper details for the book.
const cache = new Map();
function make(key, w, h, draw, opts = {}) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}
/** ambient occlusion for the gutter (u = 0 at the spine) */
export const gutterAO = () => make('gutter', 256, 4, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgb(105,105,105)');
  g.addColorStop(0.025, 'rgb(170,170,170)');
  g.addColorStop(0.09, 'rgb(238,238,238)');
  g.addColorStop(0.2, 'rgb(255,255,255)');
  g.addColorStop(0.985, 'rgb(255,255,255)');
  g.addColorStop(1, 'rgb(225,225,225)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}, { linear: true });

/** page edges seen on the side of the book block (vertical: stripes vary along u) */
export const edgeTexture = (vertical = false) => make('edge' + vertical, vertical ? 64 : 8, vertical ? 8 : 64, (x, w, h) => {
  const n = vertical ? w : h;
  for (let k = 0; k < n; k++) {
    const l = k % 4 === 0 ? 200 : 238 + Math.random() * 12;
    x.fillStyle = `rgb(${l},${l - 6},${l - 18})`;
    if (vertical) x.fillRect(k, 0, 1, h); else x.fillRect(0, k, w, 1);
  }
}, { repeat: true });

/** soft contact shadow */
export const blobTexture = () => make('blob', 256, 256, (x, w) => {
  const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(30,50,100,.55)'); g.addColorStop(0.55, 'rgba(30,50,100,.25)'); g.addColorStop(1, 'rgba(30,50,100,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, w);
});

/** book spine (brown cloth with gold bands, matching the cover's binding strip) */
export const spineTexture = () => make('spine', 64, 512, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#3f2621'); g.addColorStop(0.5, '#6a4335'); g.addColorStop(1, '#3f2621');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = '#e2bf79';
  for (const y of [28, 36, h - 40, h - 32]) x.fillRect(0, y, w, 3);
  x.beginPath(); x.moveTo(w / 2, h / 2 - 18); x.lineTo(w / 2 + 9, h / 2); x.lineTo(w / 2, h / 2 + 18); x.lineTo(w / 2 - 9, h / 2); x.fill();
});
