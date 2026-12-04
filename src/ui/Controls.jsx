import { forwardRef, useRef, useState } from 'react';
import { useBook } from '../store';
import { ctl } from '../book/controller';
import { N, FACES, spreadLabel, faceLabel, spreadOfFace, thumbUrl } from '../config';
import { sfx } from '../audio';
import { Prev, Next } from './Icons';

const Controls = forwardRef(function Controls(_, ref) {
  const spread = useBook(s => s.spread);
  const focus = useBook(s => s.focus);
  const portrait = useBook(s => s.portrait);
  const [tip, setTip] = useState(null);
  const slider = useRef();

  const face = focus === 'left' ? 2 * spread - 1 : 2 * spread;
  const max = portrait ? FACES - 1 : N;
  const value = tip ? tip.value : portrait ? face : spread;
  const label = portrait ? faceLabel(face) : spreadLabel(spread);

  const onInput = e => {
    const v = +e.target.value;
    const faces = portrait ? [v] : [2 * v - 1, 2 * v].filter(f => f >= 0 && f < FACES);
    const r = slider.current.getBoundingClientRect();
    setTip({ value: v, faces, label: portrait ? faceLabel(v) : spreadLabel(v), x: (v / max) * (r.width - 20) + 10 });
  };
  const commit = () => {
    if (!tip) return;
    sfx.unlock();
    const v = tip.value;
    if (portrait) ctl.goto(spreadOfFace(v), v % 2 ? 'left' : 'right');
    else ctl.goto(v);
    setTip(null);
  };

  return (
    <footer className="controls" ref={ref}>
      <div className="ctrl-bar">
        <i className="ctrl-orn l" /><i className="ctrl-orn r" />
        <button className="g-round nav" type="button" aria-label="上一页" disabled={spread === 0} onClick={() => { sfx.unlock(); ctl.prev(); }}><Prev /></button>
        <div className="scrub">
          <input
            ref={slider} type="range" min="0" max={max} step="1" value={value} aria-label="页码"
            style={{ '--fill': `${(value / max) * 100}%` }}
            onChange={onInput} onPointerUp={commit} onKeyUp={commit} onBlur={() => setTip(null)}
          />
          {tip && (
            <div className="scrub-tip" style={{ left: tip.x }}>
              <div className="scrub-thumbs">{tip.faces.map(f => <img key={f} src={thumbUrl(f)} alt="" />)}</div>
              <span>{tip.label}</span>
            </div>
          )}
        </div>
        <span className="page-label">{label}</span>
        <button className="g-round nav" type="button" aria-label="下一页" disabled={spread === N} onClick={() => { sfx.unlock(); ctl.next(); }}><Next /></button>
      </div>
    </footer>
  );
});
export default Controls;
