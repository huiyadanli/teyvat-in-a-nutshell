import { useEffect, useState, forwardRef } from 'react';
import { useBook } from '../store';
import { ctl } from '../book/controller';
import { PDF } from '../config';
import { sfx } from '../audio';
import { guard } from '../bili';
import { Grid, Sound, Mute, Full, Unfull, Download, Emblem } from './Icons';

const fsEl = typeof document !== 'undefined' ? document.documentElement : null;
const canFs = !!(fsEl && (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen));
export function toggleFullscreen() {
  const cur = document.fullscreenElement || document.webkitFullscreenElement;
  if (cur) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (fsEl.requestFullscreen || fsEl.webkitRequestFullscreen).call(fsEl);
}
export function toggleSound() {
  sfx.unlock();
  const on = !useBook.getState().sound;
  useBook.setState({ sound: on });
  try { localStorage.setItem('tivat-sound', on ? '1' : '0'); } catch { /* ignore */ }
}

const TopBar = forwardRef(function TopBar(_, ref) {
  const sound = useBook(s => s.sound);
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const on = () => setFs(!!(document.fullscreenElement || document.webkitFullscreenElement));
    document.addEventListener('fullscreenchange', on);
    document.addEventListener('webkitfullscreenchange', on);
    return () => { document.removeEventListener('fullscreenchange', on); document.removeEventListener('webkitfullscreenchange', on); };
  }, []);

  return (
    <header className="topbar" ref={ref}>
      <div className="topbar-row">
        <a className="logo" href="#" onClick={e => { e.preventDefault(); ctl.goto(0); }} aria-label="回到封面">
          <Emblem className="logo-emblem" />
          <span className="logo-text">果壳里的提瓦特</span>
        </a>
        <nav className="tools">
          <button className="g-round" type="button" title="目录 (T)" aria-label="目录" onClick={() => useBook.setState({ tocOpen: true })}><Grid /></button>
          <button className={'g-round' + (sound ? '' : ' off')} type="button" title={sound ? '音效：开 (M)' : '音效：关 (M)'} aria-label="音效" onClick={toggleSound}>{sound ? <Sound /> : <Mute />}</button>
          {canFs && <button className="g-round hide-sm" type="button" title="全屏 (F)" aria-label="全屏" onClick={toggleFullscreen}>{fs ? <Unfull /> : <Full />}</button>}
          <a className="g-pill" href={PDF.url} download={PDF.name} title="下载 PDF 原文件" onClick={guard('download')}>
            <span className="g-pill-ico"><Download /></span>
            <span>下载 PDF</span><em>{PDF.size}</em>
          </a>
        </nav>
      </div>
    </header>
  );
});
export default TopBar;
