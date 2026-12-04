import { useEffect } from 'react';
import { useBook } from '../store';
import { PDF, SOURCE } from '../config';
import { refreshGate, canSource, canDownload, goVideo, goFollow, GATE_MSG } from '../bili';
import { Close, Download, Link } from './Icons';

const Check = ({ ok, busy }) => (
  <span className={'gate-tick' + (ok ? ' ok' : '') + (busy ? ' busy' : '')} aria-label={ok ? '已完成' : '未完成'}>
    {ok ? '✓' : busy ? '' : '·'}
  </span>
);

/** 「关注 UP 主」 / 「关注 + 三连」 before the official-source link / PDF download */
export default function Gate() {
  const kind = useBook(s => s.gateOpen);
  const g = useBook(s => s.gate);
  const open = !!kind;
  const close = () => useBook.setState({ gateOpen: null });

  useEffect(() => {
    if (!open) return;
    const key = e => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open]);

  const isDl = kind === 'download';
  const unlocked = isDl ? canDownload(g) : canSource(g);
  const busy = g.checking;
  const err = g.error ? (GATE_MSG[g.error] || GATE_MSG.unavailable) : g.noVideo && isDl ? GATE_MSG.novideo : '';

  return (
    <section className={'overlay gate' + (open ? ' open' : '')} aria-hidden={!open} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="gate-card" role="dialog" aria-modal="true" aria-label={isDl ? '下载 PDF' : '前往官方来源'}>
        <button className="g-round gate-close" type="button" aria-label="关闭" onClick={close}><Close /></button>
        <h3>{isDl ? '下载 PDF 原文件' : '前往官方来源'}</h3>
        <p className="gate-lead">
          {isDl
            ? <>关注 UP 主并为视频<b>一键三连</b>（点赞、投币、收藏）后即可下载</>
            : <>关注 UP 主后即可前往书籍的官方来源<br />米哈游「{SOURCE.site}」</>}
        </p>

        {isDl && (g.title || g.bvid) && (
          <button type="button" className="gate-video" onClick={goVideo}>
            {g.cover ? <img src={g.cover.replace(/^http:/, 'https:') + '@320w_180h_1c.webp'} alt="" referrerPolicy="no-referrer" /> : <span className="gate-video-ph">▶</span>}
            <span className="gate-video-title">{g.title || g.bvid}</span>
          </button>
        )}

        <ul className="gate-list">
          <li><Check ok={g.following === true} busy={busy} /><span>关注 UP 主</span>
            {g.following !== true && <button type="button" className="g-chip" onClick={goFollow}>去关注</button>}</li>
          {isDl && <>
            <li><Check ok={g.liked === true} busy={busy} /><span>点赞视频</span></li>
            <li><Check ok={g.coin === true} busy={busy} /><span>投币</span></li>
            <li><Check ok={g.fav === true} busy={busy} /><span>收藏</span>
              {!(g.liked && g.coin && g.fav) && <button type="button" className="g-chip" onClick={goVideo} disabled={!g.bvid}>去三连</button>}</li>
          </>}
        </ul>

        {err && <p className="gate-err">{err}</p>}

        <div className="gate-actions">
          <button type="button" className="g-chip" onClick={() => refreshGate(true)} disabled={busy}>{busy ? '校验中…' : '刷新状态'}</button>
          {unlocked
            ? (isDl
              ? <a className="g-pill gold" href={PDF.url} download={PDF.name} onClick={() => setTimeout(close, 300)}><span className="g-pill-ico"><Download /></span><span>下载 PDF</span><em>{PDF.size}</em></a>
              : <a className="g-pill gold" href={SOURCE.url} target="_blank" rel="noopener noreferrer" onClick={() => setTimeout(close, 300)}><span className="g-pill-ico"><Link /></span><span>前往官方来源</span></a>)
            : <span className="gate-locked">{isDl ? '完成关注与三连后解锁' : '关注后解锁'}</span>}
        </div>
        <small className="gate-note">完成后回到本页会自动刷新；{SOURCE.thirdParty}</small>
      </div>
    </section>
  );
}
