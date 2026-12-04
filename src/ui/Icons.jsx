const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const Star = props => (
  <svg viewBox="0 0 100 100" {...props}><path d="M50 0C53 35 65 47 100 50 65 53 53 65 50 100 47 65 35 53 0 50 35 47 47 35 50 0Z" fill="currentColor" /></svg>
);
export const Emblem = props => (
  <svg viewBox="0 0 200 200" {...props}>
    <g fill="none" stroke="currentColor">
      <circle cx="100" cy="100" r="66" strokeWidth="5" />
      <circle cx="100" cy="100" r="80" strokeWidth="2.5" strokeDasharray="2 9" strokeLinecap="round" />
      <path d="M100 8v24M100 168v24M8 100h24M168 100h24" strokeWidth="4" />
    </g>
    <path d="M100 26C104 76 124 96 174 100 124 104 104 124 100 174 96 124 76 104 26 100 76 96 96 76 100 26Z" fill="currentColor" />
  </svg>
);
export const Prev = p => <svg viewBox="0 0 24 24" {...p}><path d="M14.5 5.5L8 12l6.5 6.5" {...S} strokeWidth="2.4" /></svg>;
export const Next = p => <svg viewBox="0 0 24 24" {...p}><path d="M9.5 5.5L16 12l-6.5 6.5" {...S} strokeWidth="2.4" /></svg>;
export const Grid = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="1.9"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></g></svg>;
export const Sound = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="1.9"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" /></g></svg>;
export const Mute = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="1.9"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></g></svg>;
export const Full = p => <svg viewBox="0 0 24 24" {...p}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" {...S} strokeWidth="1.9" /></svg>;
export const Unfull = p => <svg viewBox="0 0 24 24" {...p}><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" {...S} strokeWidth="1.9" /></svg>;
export const Download = p => <svg viewBox="0 0 24 24" {...p}><path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14" {...S} strokeWidth="2.2" /></svg>;
export const Close = p => <svg viewBox="0 0 24 24" {...p}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" {...S} strokeWidth="2.4" /></svg>;
export const ZoomIn = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="1.9"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L20 20M10.5 7.5v6M7.5 10.5h6" /></g></svg>;
export const ZoomOut = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="1.9"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L20 20M7.5 10.5h6" /></g></svg>;
export const Book = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="1.8"><path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5c-3.5-.5-6.5 0-8.5 1.5z" /><path d="M12 6.5v13" /></g></svg>;
export const Link = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="2"><path d="M14 5h5v5M19 5l-8 8" /><path d="M17 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V8a1 1 0 011-1h4" /></g></svg>;
export const Home = p => <svg viewBox="0 0 24 24" {...p}><g {...S} strokeWidth="2"><path d="M4 11l8-6.5 8 6.5" /><path d="M6.5 9.5V19h11V9.5" /></g></svg>;

/* simplified seven-element glyphs for the loading bar (original drawings) */
export const ELEMENTS = [
  // wind swirl
  <g key="a" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round"><path d="M18 40c10-14 40-16 52-2 10 12 0 28-14 24-10-3-9-15 0-15" /><path d="M14 62c16 10 46 12 62-4" /></g>,
  // rock diamond
  <g key="b" fill="currentColor"><path d="M50 8l34 42-34 42-34-42z" opacity=".35" /><path d="M50 22l22 28-22 28-22-28z" /></g>,
  // lightning trefoil
  <g key="c" fill="currentColor"><path d="M50 8l10 30h30L66 58l10 32-26-20-26 20 10-32L10 38h30z" /></g>,
  // leaf
  <g key="d" fill="currentColor"><path d="M20 82C14 44 42 14 86 12c2 42-24 72-66 70z" /><path d="M24 80l44-46" stroke="#fff" strokeWidth="4" opacity=".6" /></g>,
  // water drop
  <g key="e" fill="currentColor"><path d="M50 8C64 32 80 48 80 64a30 30 0 01-60 0c0-16 16-32 30-56z" /><path d="M38 66a12 12 0 0012 12" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".6" /></g>,
  // flame
  <g key="f" fill="currentColor"><path d="M52 6c4 18 26 26 26 52a28 28 0 01-56 0c0-14 8-22 14-28 0 10 4 16 10 18-6-14 0-30 6-42z" /></g>,
  // snowflake
  <g key="g" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round"><path d="M50 10v80M15 30l70 40M85 30L15 70" /><path d="M40 16l10 10 10-10M40 84l10-10 10 10" strokeWidth="5" /></g>
];
