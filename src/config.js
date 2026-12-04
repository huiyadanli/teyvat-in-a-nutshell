// ---------- book content ----------
export const BASE = import.meta.env.BASE_URL;
export const PDF_PAGES = 20;
export const RATIO = 1957 / 1384;               // page height / width
export const FACES = PDF_PAGES + 6;             // cover · endpaper · title · 20 pages · 未完待续 · endpaper · back
export const N = FACES / 2;                     // leaves (13)

export const PDF = {
  url: `${BASE}download/teyvat-in-a-nutshell.pdf`,
  name: '果壳里的提瓦特.pdf',
  size: '17.1 MB'
};

// Official source of the book (this site is an unofficial third-party viewer)
export const SOURCE = {
  url: 'https://mhyurl.cn/O1hx7M3zT',
  site: '原神提瓦特纪念站',
  label: '书籍官方来源：米哈游「原神提瓦特纪念站」',
  thirdParty: '本站为第三方展示，非官方页面'
};

// Bilibili Toy gate (see src/bili.js):
//  - 「前往官方来源」 requires following the UP (the author of this Toy)
//  - 「下载 PDF」 requires following the UP + 三连 (like, coin, favourite) on the video below
export const BILI = {
  videoBvid: '',   // the video to 三连, e.g. 'BV1xx411c7mD'; empty → the author's most recently published video
  upMid: ''        // optional: the UP's mid, used by 「去关注」 to open the space page (empty → opens the video page)
};

// face index → what is printed on it
export const kindOf = f =>
  f === 0 ? 'cover'
    : f === FACES - 1 ? 'back'
      : (f === 1 || f === FACES - 2) ? 'endpaper'
        : f === 2 ? 'title'
          : f === FACES - 3 ? 'colophon'
            : 'page';
export const pdfOf = f => (f >= 3 && f <= PDF_PAGES + 2 ? f - 2 : 0);
export const spreadOfFace = f => (f % 2 ? (f + 1) / 2 : f / 2);

export const pageUrl = (size, n) => `${BASE}pages/${size}/${String(n).padStart(2, '0')}.webp`;
export const textureUrl = kind => `${BASE}textures/${kind}.webp`;
export const faceUrl = (f, size) => (kindOf(f) === 'page' ? pageUrl(size, pdfOf(f)) : textureUrl(kindOf(f)));
export const thumbUrl = f => (kindOf(f) === 'page' ? pageUrl('thumb', pdfOf(f)) : textureUrl(kindOf(f)));

export function spreadLabel(sp) {
  if (sp <= 0) return '封面';
  if (sp >= N) return '封底';
  if (sp === 1) return '扉页';
  if (sp === N - 1) return '未完待续';
  return `${2 * sp - 3}–${2 * sp - 2} / ${PDF_PAGES}`;
}
export function faceLabel(f) {
  const k = kindOf(f);
  if (k === 'page') return `${pdfOf(f)} / ${PDF_PAGES}`;
  return { cover: '封面', back: '封底', endpaper: '环衬', title: '扉页', colophon: '未完待续' }[k];
}

// ---------- environment ----------
export const isTouch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
export const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// screen-space room taken by the top bar / bottom controls (measured by the UI)
export const layout = { top: 96, bottom: 96 };
