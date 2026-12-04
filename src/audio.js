import { BASE } from './config';
import { useBook } from './store';

/*
 * 内页和封面翻动时，从两段纸张实录中随机选一段。
 */
const clip = (name, gain) => ({ url: `${BASE}audio/${name}.mp3`, gain, download: null, decoded: null });
const turns = [clip('page-turn-1', 0.65), clip('page-turn-2', 3.8)];

let ctx;
let output;
let resuming;

function preload(recording) {
  if (recording.decoded) return;
  recording.download ??= fetch(recording.url)
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null)
    .then(bytes => {
      if (!bytes) recording.download = null;
      return bytes;
    });
}

function decode(recording) {
  if (!recording.decoded) {
    preload(recording);
    recording.decoded = recording.download
      .then(bytes => bytes && ctx.decodeAudioData(bytes))
      .catch(() => null)
      .then(buffer => {
        recording.download = null;
        if (!buffer) recording.decoded = null;
        return buffer;
      });
  }
  return recording.decoded;
}

async function play(recording, vol, rate) {
  if (!ctx || !useBook.getState().sound) return;
  const buffer = await decode(recording);
  if (!buffer) return;
  if (ctx.state !== 'running') await resuming;
  if (ctx.state !== 'running' || !useBook.getState().sound) return;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const gain = ctx.createGain();
  gain.gain.value = recording.gain * vol;
  source.connect(gain).connect(output);
  source.start();
}

export const sfx = {
  preload() {
    if (useBook.getState().sound) turns.forEach(preload);
  },

  unlock() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      try { ctx = new AudioContext(); } catch { return; }
      output = ctx.createGain();
      output.gain.value = Number(useBook.getState().sound);
      output.connect(ctx.destination);
      useBook.subscribe((state, previous) => {
        if (state.sound !== previous.sound) output.gain.value = Number(state.sound);
      });
    }
    if (ctx.state !== 'running') resuming = ctx.resume().catch(() => {});
  },

  /** 翻页开始。hard 表示硬封面，翻动声的播放速度略低。 */
  flip(vol = 1, { hard = false } = {}) {
    const turn = turns[Math.floor(Math.random() * turns.length)];
    const rate = (hard ? 0.88 : 0.96) + Math.random() * 0.08;
    play(turn, vol, rate);
  }
};
