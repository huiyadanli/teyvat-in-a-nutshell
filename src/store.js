import { create } from 'zustand';

function initialSound() {
  try { return localStorage.getItem('tivat-sound') !== '0'; } catch { return true; }
}

// UI-facing state. The 3D book keeps its per-frame state in book/controller.js.
export const useBook = create(() => ({
  spread: 0,          // number of turned leaves
  focus: 'right',     // single-page mode: which page of the spread is shown
  portrait: false,    // single-page mode
  progress: 0,        // loading progress 0..1
  ready: false,       // loader finished
  tocOpen: false,
  viewer: null,       // { page, rect }
  sound: initialSound(),
  hint: null,
  // Bilibili gate (follow / 三连 status of the current viewer)
  gate: { checking: false, at: 0, following: null, liked: null, coin: null, fav: null, bvid: '', title: '', cover: '', error: null, noVideo: false },
  gateOpen: null      // 'source' | 'download' | null
}));
