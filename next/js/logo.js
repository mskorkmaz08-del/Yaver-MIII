// The living logo: a swirl of blades that grows as you level up, so it looks different for everyone.
// Level 1 has two blades and each level adds one, up to ten. From level 10 a white inner
// swirl grows the same way, and from level 18 small sparks gather around it.

let seq = 0;

export function logoParts(level) {
  const lv = Math.max(1, Math.floor(level) || 1);
  return {
    outer: Math.min(10, lv + 1),
    inner: lv >= 10 ? Math.min(10, lv - 7) : 0,
    sparks: lv >= 18 ? Math.min(12, lv - 17) : 0,
  };
}

// The drawing itself, for a 100 by 100 box. `parts` is what logoParts returns.
export function logoInner(parts, id = 'yl' + (++seq)) {
  const { outer, inner = 0, sparks = 0 } = parts;
  const turn = (n, i, off = 0) => (360 / n * i + off).toFixed(1);
  let s = `<defs><linearGradient id="${id}" x1="0.2" y1="1" x2="0.9" y2="0"><stop offset="0" stop-color="#2456c8"/><stop offset="0.6" stop-color="#6fb6ff"/><stop offset="1" stop-color="#f2f8ff"/></linearGradient></defs>`;
  for (let i = 0; i < outer; i++) s += `<path d="M50 50C50 34 59 19 76 12 80 30 70 45 50 50Z" fill="url(#${id})" opacity="0.82" transform="rotate(${turn(outer, i)} 50 50)"/>`;
  for (let i = 0; i < inner; i++) s += `<path d="M50 50C50 42 54 34 62 30 64 40 59 47 50 50Z" fill="#fff" opacity="0.9" transform="rotate(${turn(inner, i, 180 / inner)} 50 50)"/>`;
  for (let i = 0; i < sparks; i++) s += `<circle cx="50" cy="6.5" r="1.8" fill="#bfe0ff" transform="rotate(${turn(sparks, i, 15)} 50 50)"/>`;
  return s;
}

// A whole SVG on the dark tile, as text. Used for the marks in the app and the browser tab icon.
export function logoSvg(level, { parts = logoParts(level), radius = 22, label = '' } = {}) {
  const aria = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${aria}><rect width="100" height="100" rx="${radius}" fill="#080b11"/><g transform="translate(8 8) scale(0.84)">${logoInner(parts)}</g></svg>`;
}

// Keeps the browser tab icon in step with the level.
let shown = 0;
export function syncTabIcon(level) {
  if (level === shown) return;
  shown = level;
  const link = document.querySelector('link[rel="icon"]');
  if (link) link.href = 'data:image/svg+xml,' + encodeURIComponent(logoSvg(level));
}
