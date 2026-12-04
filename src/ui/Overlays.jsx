import { useEffect, useState } from 'react';
import { useBook } from '../store';
import { ctl } from '../book/controller';
import { N, PDF, SOURCE, thumbUrl, spreadLabel, reduceMotion } from '../config';
import { sfx } from '../audio';
import { guard } from '../bili';
import { Close, Book as BookIco, Download, Link, Home, Star, ELEMENTS, Emblem } from './Icons';

/* ---------- end of the book: 未完待续 + source credit ---------- */
export function EndCard() {
  const spread = useBook(s => s.spread);
  const ready = useBook(s => s.ready);
  const show = ready && spread >= N - 1;
  return (
    <aside className={'endcard' + (show ? ' show' : '')} aria-hidden={!show}>
      <div className="endcard-head"><Star className="endcard-star" /><b>未完待续</b><Star className="endcard-star" /></div>
      <p>本书的官方来源为米哈游<br />「{SOURCE.site}」</p>
      <div className="endcard-row">
        <button className="g-chip" type="button" tabIndex={show ? 0 : -1} onClick={() => ctl.goto(0)}><Home />回到封面</button>
        <a className="g-chip" href={PDF.url} download={PDF.name} tabIndex={show ? 0 : -1} onClick={guard('download')}><Download />下载 PDF</a>
      </div>
      <small className="endcard-3p">{SOURCE.thirdParty}</small>
    </aside>
  );
}

/* ---------- transient hint ---------- */
export function Hint() {
  const hint = useBook(s => s.hint);
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!hint) return;
    setShown(hint);
    const t = setTimeout(() => setShown(null), hint.ms || 4500);
    return () => clearTimeout(t);
  }, [hint]);
  return <div className={'hint' + (shown ? ' show' : '')} role="status">{(shown || hint)?.text}</div>;
}

/* ---------- wind streaks that sweep across when a page turns ---------- */
const WIND_PATHS = [
  'M0 70 C120 30 260 110 400 60 S620 20 700 70 C760 110 700 150 660 118 C628 92 668 62 712 80',
  'M0 40 C160 80 300 0 460 40 S700 90 820 40',
  'M40 110 C200 70 330 150 520 100 C600 80 660 60 700 40 C736 22 770 50 750 70 C734 86 712 72 726 60'
];
export function WindLayer() {
  const [gusts, setGusts] = useState([]);
  useEffect(() => {
    if (reduceMotion) return;
    let id = 0;
    return ctl.on((type, d) => {
      if (type !== 'flip') return;
      const g = { id: ++id, dir: d.dir, top: 18 + Math.random() * 50, delay: (d.delay || 0) + 120, scale: 0.8 + Math.random() * 0.5 };
      setGusts(list => [...list.slice(-4), g]);
      setTimeout(() => setGusts(list => list.filter(x => x.id !== g.id)), 2200 + g.delay);
    });
  }, []);
  return (
    <div className="wind" aria-hidden="true">
      {gusts.map(g => (
        <svg key={g.id} className="gust" viewBox="0 0 840 170"
          style={{ top: `${g.top}%`, animationDelay: `${g.delay}ms`, '--dir': g.dir > 0 ? -1 : 1, '--sc': g.scale }}>
          {WIND_PATHS.map((p, i) => [
            <path key={'g' + i} className="glow" d={p} style={{ animationDelay: `${g.delay + i * 90}ms` }} />,
            <path key={i} d={p} style={{ animationDelay: `${g.delay + i * 90}ms`, opacity: i ? 0.75 : 1 }} />
          ])}
        </svg>
      ))}
    </div>
  );
}

/* ---------- table of contents ---------- */
export function Toc() {
  const open = useBook(s => s.tocOpen);
  const spread = useBook(s => s.spread);
  const close = () => useBook.setState({ tocOpen: false });
  const items = [];
  for (let sp = 0; sp <= N; sp++) {
    const faces = [];
    if (sp > 0) faces.push(2 * sp - 1);
    if (sp < N) faces.push(2 * sp);
    const label = sp >= 2 && sp <= N - 2 ? `第 ${2 * sp - 3}–${2 * sp - 2} 页` : spreadLabel(sp);
    items.push({ sp, faces, label });
  }
  return (
    <section className={'overlay toc' + (open ? ' open' : '')} aria-hidden={!open} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="g-panel toc-panel">
        <div className="panel-head">
          <BookIco className="panel-ico" />
          <h2>目录</h2>
          <small>点击跳转 · 共 20 页 · 未完待续</small>
          <button className="g-round close" type="button" aria-label="关闭" onClick={close}><Close /></button>
        </div>
        <div className="toc-grid">
          {items.map(it => (
            <button key={it.sp} type="button" className={'toc-item' + (it.sp === spread ? ' current' : '')} style={{ '--d': it.sp }}
              onClick={() => { close(); sfx.unlock(); setTimeout(() => ctl.goto(it.sp, it.sp >= 2 && it.sp <= N - 2 ? 'left' : undefined), 280); }}>
              <span className={'toc-spread' + (it.faces.length === 1 ? ' single' : '')}>
                {open && it.faces.map(f => <img key={f} src={thumbUrl(f)} alt="" loading="lazy" />)}
              </span>
              <span className="toc-label">{it.label}</span>
            </button>
          ))}
        </div>
        <div className="panel-foot">
          <p className="panel-3p">{SOURCE.label} · {SOURCE.thirdParty}</p>
          <a className="g-pill" href={PDF.url} download={PDF.name} onClick={guard('download')}><span className="g-pill-ico"><Download /></span><span>下载 PDF 原文件</span><em>{PDF.size}</em></a>
          <a className="g-pill gold" href={SOURCE.url} target="_blank" rel="noopener noreferrer" onClick={guard('source')}><span className="g-pill-ico"><Link /></span><span>官方来源 · {SOURCE.site}</span></a>
        </div>
      </div>
    </section>
  );
}

/* ---------- loading screen: seven glyphs fill up ---------- */
export function Loader() {
  const progress = useBook(s => s.progress);
  const ready = useBook(s => s.ready);
  const [gone, setGone] = useState(false);
  useEffect(() => { if (ready) { const t = setTimeout(() => setGone(true), 1400); return () => clearTimeout(t); } }, [ready]);
  if (gone) return null;
  return (
    <div className={'loader' + (ready ? ' done' : '')}>
      <div className="loader-glyphs">
        {ELEMENTS.map((g, i) => {
          const f = Math.max(0, Math.min(1, progress * 7 - i));
          return (
            <svg key={i} viewBox="0 0 100 100" className="glyph">
              <defs><clipPath id={'lc' + i}><rect x="0" y="0" width={100 * f} height="100" /></clipPath></defs>
              <g className="glyph-base">{g}</g>
              <g className="glyph-fill" clipPath={`url(#lc${i})`}>{g}</g>
            </svg>
          );
        })}
      </div>
      <div className="loader-title"><Emblem className="loader-emblem" />果壳里的提瓦特</div>
      <div className="loader-sub">{ready ? '旅途即将开始' : `正在展开书页 · ${Math.round(progress * 100)}%`}</div>
    </div>
  );
}

