import * as THREE from 'three';
import { FACES, faceUrl, isTouch, spreadOfFace } from '../config';
import { isHard } from './geometry';

/*
 * Page textures, built so that fast page turning never stalls a frame:
 *  - images are decoded off the main thread (fetch → createImageBitmap)
 *  - GPU uploads are queued and done one at a time (renderer.initTexture), nearest pages first,
 *    and throttled while pages are turning
 *  - a page only receives its texture once it is on the GPU (until then: BLANK, same shader → no recompiles)
 *  - far-away pages are released to keep GPU memory low on phones
 */
const canBitmap = typeof createImageBitmap === 'function' && typeof fetch === 'function';
const fallbackLoader = new THREE.TextureLoader();
const entries = new Map();     // face → { tex, ready, promise }
const queue = [];              // faces waiting for GPU upload
let renderer = null;
let maxAniso = 4;
let frame = 0;
const size = isTouch ? 'md' : 'lg';

// back faces of paper leaves are seen from behind → mirror horizontally (box covers don't need it)
const mirrored = f => f % 2 === 1 && !isHard((f - 1) / 2);

/** 1×1 paper-coloured stand-in: every material always has a map, so swapping maps never recompiles shaders */
export const BLANK = (() => {
  const t = new THREE.DataTexture(new Uint8Array([243, 238, 228, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
})();

function makeTexture(f, image, isBitmap) {
  const tex = new THREE.Texture(image);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  if (isBitmap) { tex.flipY = false; tex.repeat.y = -1; tex.offset.y = 1; }   // ImageBitmaps can't be flipped on upload
  if (mirrored(f)) { tex.repeat.x = -1; tex.offset.x = 1; }
  tex.needsUpdate = true;
  return tex;
}

export const texMgr = {
  setRenderer(gl) { renderer = gl; maxAniso = Math.min(8, gl.capabilities.getMaxAnisotropy()); },

  /** the texture if it is already on the GPU, else null (and make sure it is on its way) */
  get(f) {
    const e = entries.get(f);
    if (!e) { this.load(f); return null; }
    return e.ready ? e.tex : null;
  },

  /** decode a face; resolves once the image is decoded (upload follows via pump) */
  load(f) {
    if (f < 0 || f >= FACES) return Promise.resolve(null);
    if (entries.has(f)) return entries.get(f).promise;
    const e = { tex: null, ready: false, promise: null };
    entries.set(f, e);
    const url = faceUrl(f, size);
    const done = (image, isBitmap) => {
      if (entries.get(f) !== e) { if (isBitmap && image.close) image.close(); return null; }
      e.tex = makeTexture(f, image, isBitmap);
      queue.push(f);
      return e.tex;
    };
    e.promise = canBitmap
      ? fetch(url).then(r => r.blob()).then(b => createImageBitmap(b)).then(bmp => done(bmp, true)).catch(() => null)
      : new Promise(resolve => fallbackLoader.load(url, t => resolve(done(t.image, false)), undefined, () => resolve(null)));
    return e.promise;
  },

  /** upload queued textures to the GPU: one per frame when idle, one every 4th frame while pages turn */
  pump(spread, busy) {
    frame++;
    if (!renderer || !queue.length) return;
    if (busy && frame % 4) return;
    queue.sort((a, b) => Math.abs(spreadOfFace(a) - spread) - Math.abs(spreadOfFace(b) - spread));
    const f = queue.shift();
    const e = entries.get(f);
    if (!e || !e.tex) return;
    renderer.initTexture(e.tex);
    e.ready = true;
  },

  release(f) {
    const e = entries.get(f);
    if (!e) return;
    entries.delete(f);
    const i = queue.indexOf(f);
    if (i >= 0) queue.splice(i, 1);
    if (e.tex) {
      const img = e.tex.image;
      e.tex.dispose();
      if (img && img.close) img.close();
    }
  }
};
