import { useEffect, useRef } from 'react';
import { createSky } from '../fx/sky';

/**
 * Page background (behind the transparent WebGL canvas): a starry Teyvat night —
 * nebula glow, painted Milky Way, twinkling / glinting stars, star-chart constellations,
 * shooting stars and golden motes. See fx/sky.js.
 */
export default function Sky() {
  const ref = useRef();
  useEffect(() => createSky(ref.current), []);
  return (
    <div className="sky" ref={ref} aria-hidden="true">
      <div className="sky-grad" />
      <div className="sky-nebula" />
      <div className="sky-milky" />
      <canvas className="sky-stars" />
      <div className="sky-horizon" />
      <div className="sky-wash" />
    </div>
  );
}
