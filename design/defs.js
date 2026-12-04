// Shared SVG symbols for the texture designs (gold gradient, corner ornament, stars, emblem).
document.body.insertAdjacentHTML('afterbegin', `
<svg class="defs" aria-hidden="true">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff6d8"/><stop offset=".35" stop-color="#ecc97f"/>
      <stop offset=".7" stop-color="#b98a3e"/><stop offset="1" stop-color="#f3d798"/>
    </linearGradient>
    <linearGradient id="goldV" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff6d8"/><stop offset=".5" stop-color="#e2b86b"/><stop offset="1" stop-color="#a97b35"/>
    </linearGradient>
    <symbol id="star4" viewBox="0 0 100 100">
      <path d="M50 0C53 35 65 47 100 50 65 53 53 65 50 100 47 65 35 53 0 50 35 47 47 35 50 0Z" fill="currentColor"/>
    </symbol>
    <symbol id="corner" viewBox="0 0 230 230">
      <g fill="none" stroke="url(#gold)" stroke-linecap="round">
        <path d="M12 226V58Q12 12 58 12H226" stroke-width="5"/>
        <path d="M34 200V78Q34 34 78 34H200" stroke-width="2.2"/>
        <path d="M78 34c0 26-18 44-44 44" stroke-width="2.2"/>
        <path d="M60 60c34-4 52 14 46 36-5 17-27 19-31 5-3-10 7-16 13-10" stroke-width="3.2"/>
        <path d="M120 34c10 10 24 12 36 4M34 120c10 10 12 24 4 36" stroke-width="2"/>
      </g>
      <path d="M34 22l12 12-12 12-12-12z" fill="url(#gold)"/>
      <path d="M60 46C61 55 65 59 74 60 65 61 61 65 60 74 59 65 55 61 46 60 55 59 59 55 60 46Z" fill="#fff6d8"/>
      <circle cx="226" cy="12" r="5" fill="url(#gold)"/><circle cx="12" cy="226" r="5" fill="url(#gold)"/>
      <circle cx="200" cy="34" r="3.5" fill="url(#gold)"/><circle cx="34" cy="200" r="3.5" fill="url(#gold)"/>
    </symbol>
    <symbol id="emblem" viewBox="0 0 200 200">
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="66" stroke-width="2.6"/>
        <circle cx="100" cy="100" r="76" stroke-width="1.2" stroke-dasharray="1.5 6" stroke-linecap="round"/>
        <circle cx="100" cy="100" r="88" stroke-width="1" opacity=".55"/>
        <path d="M100 12v22M100 166v22M12 100h22M166 100h22" stroke-width="1.6"/>
      </g>
      <path d="M100 30C104 76 124 96 170 100 124 104 104 124 100 170 96 124 76 104 30 100 76 96 96 76 100 30Z" fill="currentColor"/>
      <path d="M100 70C101.6 90 110 98.4 130 100 110 101.6 101.6 110 100 130 98.4 110 90 101.6 70 100 90 98.4 98.4 90 100 70Z" fill="#fff" opacity=".55"/>
      <g fill="currentColor"><circle cx="100" cy="4" r="3.4"/><circle cx="100" cy="196" r="3.4"/><circle cx="4" cy="100" r="3.4"/><circle cx="196" cy="100" r="3.4"/></g>
    </symbol>
  </defs>
</svg>`);

// frame helper: <div data-frame="inset"> → gold double border + 4 corner ornaments
document.querySelectorAll('[data-frame]').forEach(host => {
  const i = +host.dataset.frame || 40;
  host.insertAdjacentHTML('beforeend', `
    <svg class="frame" viewBox="0 0 1384 1957" preserveAspectRatio="none">
      <rect class="line" x="${i}" y="${i}" width="${1384 - 2 * i}" height="${1957 - 2 * i}" rx="10" stroke-width="5"/>
      <rect class="line" x="${i + 16}" y="${i + 16}" width="${1384 - 2 * i - 32}" height="${1957 - 2 * i - 32}" rx="6" stroke-width="2" opacity=".8"/>
    </svg>
    <svg class="corner tl"><use href="#corner"/></svg><svg class="corner tr"><use href="#corner"/></svg>
    <svg class="corner bl"><use href="#corner"/></svg><svg class="corner br"><use href="#corner"/></svg>`);
});
