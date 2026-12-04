import { useBook } from './store';
import { BILI } from './config';

/*
 * Bilibili Toy SDK integration (see ../toy-js-sdk-abilities.md).
 *  - 「前往官方来源」: viewer must follow the UP (toy.getAuthorRelation)
 *  - 「下载 PDF」     : follow + like + coin + favourite on BILI.videoBvid (toy.getVideoUserActions)
 * Status is fetched ahead of time (load, page becoming visible again, opening the dialog) so a click
 * can be decided synchronously and the real link keeps its user gesture.
 * In `npm run dev` the gate is bypassed so the site can be worked on outside Bilibili.
 */

const BYPASS = import.meta.env.DEV;

let toyPromise = null;
/** resolves to window.toy once the async SDK script has loaded, or null after a timeout */
export function getToy() {
  if (!toyPromise) {
    toyPromise = new Promise(resolve => {
      const t0 = performance.now();
      (function wait() {
        if (window.toy) return resolve(window.toy);
        if (performance.now() - t0 > 8000) return resolve(null);
        setTimeout(wait, 120);
      })();
    });
  }
  return toyPromise;
}

// outside a Bilibili Toy page the SDK calls can hang forever — never wait more than this
const CALL_TIMEOUT = 6000;
const timed = p => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ type: 'timeout' }), CALL_TIMEOUT))]);

export const GATE_MSG = {
  timeout: '校验超时：请确认是在哔哩哔哩内打开的本页面，或稍后点「刷新状态」重试',
  nosdk: '请在哔哩哔哩内打开本页面后再试',
  unsupported: '请在哔哩哔哩 App 内打开本页面',
  unauthorized: '请先登录哔哩哔哩账号',
  not_logged_in: '请先登录哔哩哔哩账号',
  denied: '需要允许读取你与 UP 主的互动关系后才能校验',
  novideo: '暂时没有找到需要三连的视频',
  unavailable: '暂时无法校验，请稍后点「刷新状态」重试'
};
const reason = x => (x && (x.status || x.type)) || 'unavailable';

const set = patch => useBook.setState(s => ({ gate: { ...s.gate, ...patch } }));

/** fetch follow / 三连 status (throttled; force = ignore the throttle) */
export async function refreshGate(force = false) {
  const g = useBook.getState().gate;
  if (g.checking) return;
  if (!force && performance.now() - g.at < 3000) return;
  set({ checking: true });
  const next = { checking: false, at: performance.now(), error: null, noVideo: false };
  try {
    const toy = await getToy();
    if (!toy) { next.error = 'nosdk'; return; }

    // relation and the default video in parallel
    let bvid = g.bvid || BILI.videoBvid;
    const [rel, range] = await Promise.allSettled([
      timed(toy.getAuthorRelation()),
      bvid ? Promise.resolve(null) : timed(toy.getAuthorVideoRange())
    ]);
    if (rel.status === 'fulfilled') {
      const r = rel.value;
      if (r && r.status === 'ok') next.following = !!(r.data && r.data.isFollowing);
      else next.error = reason(r);
    } else next.error = reason(rel.reason);
    if (next.error === 'timeout') return;          // SDK not answering here — don't wait for more calls

    if (!bvid) {   // default: the author's most recently published video (items come oldest → newest)
      if (range.status === 'fulfilled' && range.value) {
        const items = range.value.items || [];
        const v = items[items.length - 1];
        if (v) { bvid = v.bvid; next.title = v.title; next.cover = v.cover; }
      } else if (range.status === 'rejected') next.error = next.error || reason(range.reason);
    } else if (!g.title) {
      try {
        const r = await timed(toy.getAuthorVideos({ videos: [{ bvid }] }));
        const it = (r && (r.items || r.data || r.videos)) || [];
        const d = it[0] && (it[0].data || it[0]);
        if (d && d.title) { next.title = d.title; next.cover = d.cover || ''; }
      } catch { /* title is optional */ }
    }
    next.bvid = bvid || '';
    if (!bvid) { next.noVideo = true; return; }

    try {
      const r = await timed(toy.getVideoUserActions({ videos: [{ bvid }] }));
      const it = r && r.items && r.items[0];
      if (it && it.status === 'ok') { next.liked = !!it.liked; next.coin = (it.coinCount || 0) > 0; next.fav = !!it.favorited; }
      else next.error = next.error || reason(it || r);
    } catch (e) { next.error = next.error || reason(e); }
  } finally {
    set(next);
  }
}

export const canSource = g => BYPASS || g.following === true;
export const canDownload = g => BYPASS || (g.following === true && g.liked === true && g.coin === true && g.fav === true);

/** onClick for links: let the link through when unlocked, otherwise open the gate dialog */
export const guard = kind => e => {
  const g = useBook.getState().gate;
  if (kind === 'source' ? canSource(g) : canDownload(g)) return;
  e.preventDefault();
  useBook.setState({ gateOpen: kind });
  refreshGate(true);
};

// navigate must run synchronously inside the click handler (user gesture)
function nav(req) {
  const toy = window.toy;
  if (!toy) { set({ error: 'nosdk' }); return; }
  try {
    toy.navigate(req).catch(e => set({ error: reason(e) }));
  } catch (e) { set({ error: reason(e) }); }
}
export function goVideo() {
  const bvid = useBook.getState().gate.bvid;
  if (!bvid) { set({ noVideo: true }); return; }
  nav({ type: 'video', id: bvid, extra: { from: 'toy' } });
}
export function goFollow() {
  if (BILI.upMid) nav({ type: 'space', id: String(BILI.upMid), extra: { from: 'toy' } });
  else goVideo();
}

/** refresh when the viewer comes back (e.g. after 三连 on the video page) */
export function watchGate() {
  const onVis = () => { if (!document.hidden) refreshGate(); };
  document.addEventListener('visibilitychange', onVis);
  refreshGate(true);
  return () => document.removeEventListener('visibilitychange', onVis);
}

/** keep the UI clear of the App's status bar / capsule / bottom bar */
export function watchSafeArea() {
  let off = null, dead = false;
  (async () => {
    const toy = await getToy();
    if (!toy || dead) return;
    try {
      if (!(await timed(toy.isSupport('getContainerState')))) return;
      const root = document.documentElement.style;
      const apply = st => {
        const a = st && st.safeArea;
        if (!a) return;
        root.setProperty('--toy-top', `${a.top || 0}px`);
        root.setProperty('--toy-bottom', `${a.bottom || 0}px`);
      };
      apply(await timed(toy.getContainerState()));
      if (!dead && (await timed(toy.isSupport('onContainerChange')))) off = toy.onContainerChange(apply);
    } catch { /* web: no container */ }
  })();
  return () => { dead = true; if (off) off(); };
}
