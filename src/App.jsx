import { useEffect, useRef } from 'react';
import Scene from './book/Scene';
import TopBar, { toggleFullscreen, toggleSound } from './ui/TopBar';
import Controls from './ui/Controls';
import Viewer from './ui/Viewer';
import Sky from './ui/Sky';
import CursorTrail from './ui/CursorTrail';
import Gate from './ui/Gate';
import { watchGate, watchSafeArea } from './bili';
import { EndCard, Hint, WindLayer, Toc, Loader } from './ui/Overlays';
import { ctl } from './book/controller';
import { texMgr } from './book/textures';
import { WC, HC } from './book/geometry';
import { useBook } from './store';
import { FACES, N, layout, isTouch } from './config';
import { sfx } from './audio';

const sleep = ms => new Promise(r => setTimeout(r, ms));

let booted = false;
async function boot() {
  if (booted) return;
  booted = true;
  const t0 = performance.now();
  // the book always starts closed (no position restored from the URL)
  const faces = [0, 1, 2, 3, 4, FACES - 2, FACES - 1];
  let done = 0;
  await Promise.race([
    Promise.all(faces.map(f => texMgr.load(f).then(() => { done++; useBook.setState({ progress: done / faces.length }); }))),
    sleep(15000)
  ]);
  sfx.preload();
  await sleep(Math.max(0, 1100 - (performance.now() - t0)));
  useBook.setState({ progress: 1, ready: true });
  await sleep(380);
  ctl.introStart = performance.now();
  await sleep(2300);
  {
    const text = isTouch
      ? (ctl.portrait ? '左右滑动翻页 · 轻点页面放大阅读' : '轻点封面翻开 · 拖动书页翻页 · 轻点页面放大')
      : '点击封面翻开 · 拖动页角翻页 · 点击页面放大阅读';
    useBook.setState({ hint: { text, ms: 5500 } });
  }
}

export default function App() {
  const topRef = useRef(), bottomRef = useRef();
  const ready = useBook(s => s.ready);

  // measure the UI so the camera frames the book between the bars; choose single/double page mode
  useEffect(() => {
    const measure = () => {
      const tb = topRef.current.getBoundingClientRect();
      const cb = bottomRef.current.getBoundingClientRect();
      layout.top = tb.bottom + 4;
      layout.bottom = innerHeight - cb.top + 4;
      const bandH = innerHeight - layout.top - layout.bottom, bandW = innerWidth;
      const spreadScale = Math.min((bandW * 0.96) / (2 * WC), bandH / HC);
      const singleScale = Math.min((bandW * 0.92) / WC, bandH / HC);
      ctl.setPortrait(spreadScale < 0.72 * singleScale);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(topRef.current); ro.observe(bottomRef.current);
    addEventListener('resize', measure);
    return () => { ro.disconnect(); removeEventListener('resize', measure); };
  }, []);

  useEffect(() => { boot(); }, []);
  useEffect(() => watchSafeArea(), []);
  // check follow / 三连 status once the book is up, and whenever the viewer comes back to the page
  useEffect(() => (ready ? watchGate() : undefined), [ready]);

  // keyboard
  useEffect(() => {
    const key = e => {
      if (e.target.closest && e.target.closest('input,textarea')) return;
      const st = useBook.getState();
      if (st.viewer || st.gateOpen) return;
      if (st.tocOpen) { if (e.key === 'Escape' || e.key === 't' || e.key === 'T') useBook.setState({ tocOpen: false }); return; }
      if (ctl.drag || ctl.introStart < 0) return;
      if (e.repeat && /^(Arrow|Page| )/.test(e.key)) { e.preventDefault(); return; }   // holding a key must not race through the book
      switch (e.key) {
        case 'ArrowRight': case 'PageDown': case ' ': e.preventDefault(); sfx.unlock(); ctl.next(); break;
        case 'ArrowLeft': case 'PageUp': e.preventDefault(); sfx.unlock(); ctl.prev(); break;
        case 'Home': sfx.unlock(); ctl.goto(0); break;
        case 'End': sfx.unlock(); ctl.goto(N); break;
        case 't': case 'T': useBook.setState({ tocOpen: true }); break;
        case 'f': case 'F': try { toggleFullscreen(); } catch { /* unsupported */ } break;
        case 'm': case 'M': toggleSound(); break;
        default:
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  return (
    <>
      <Sky />
      <WindLayer />
      <Scene />
      <div className={'ui' + (ready ? ' ready' : '')}>
        <TopBar ref={topRef} />
        <Hint />
        <EndCard />
        <Controls ref={bottomRef} />
      </div>
      <CursorTrail />
      <Toc />
      <Viewer />
      <Gate />
      <Loader />
    </>
  );
}
