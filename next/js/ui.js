// Small UI kit: an element builder, icons, sheets, toasts, and the effects that make
// finishing things feel good (burst, XP float, haptics, a short sound).

export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') { for (const [p, val] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, val) : (el.style[p] = val); }
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}

const P = {
  plus: 'M12 5v14M5 12h14',
  today: 'M4 13a8 8 0 1 0 16 0M12 3v3M4.9 6.9l2.1 2.1M19.1 6.9 17 9M2 13h2M20 13h2',
  plan: 'M4 6h16M4 12h16M4 18h10M8 3v4M16 3v4',
  me: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  check: 'M5 12.5 10 17l9-10',
  x: 'M6 6l12 12M18 6 6 18',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  send: 'M4 12 20 4l-6 16-3-7-7-1z',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  repeat: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  flame: 'M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 9 0 4 3 7 7 7z',
  tg: 'M21 4 3 11l6 2 2 6 3-4 5 4 2-15zM9 13l9-6-7 8',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  moon: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
};
export const icon = (name, size = 22) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('width', size); el.setAttribute('height', size);
  el.setAttribute('fill', 'none'); el.setAttribute('stroke', 'currentColor'); el.setAttribute('stroke-width', '2.2');
  el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round'); el.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || ''); el.append(p);
  return el;
};

// ---------- Sheets ----------
// A sheet slides up from the bottom (centred on wide screens). Only one at a time.
let current = null;
export function sheet(content, { onClose, cls = '' } = {}) {
  closeSheet();
  const panel = h('div.sheet' + (cls ? '.' + cls : ''), { role: 'dialog', 'aria-modal': 'true' }, h('div.grab'), content);
  const scrim = h('div.scrim', { onclick: e => { if (e.target === scrim) closeSheet(); } }, panel);
  document.body.append(scrim);
  requestAnimationFrame(() => scrim.classList.add('open'));
  current = { scrim, onClose };
  const esc = e => { if (e.key === 'Escape') closeSheet(); };
  document.addEventListener('keydown', esc); current.esc = esc;
  // drag down to close
  let y0 = null;
  panel.querySelector('.grab').addEventListener('pointerdown', e => { y0 = e.clientY; panel.setPointerCapture(e.pointerId); });
  panel.addEventListener('pointermove', e => { if (y0 != null) panel.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  panel.addEventListener('pointerup', e => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; panel.style.transform = ''; if (d > 90) closeSheet(); });
  return panel;
}
export function closeSheet() {
  if (!current) return;
  const { scrim, onClose, esc } = current; current = null;
  document.removeEventListener('keydown', esc);
  scrim.classList.remove('open');
  setTimeout(() => scrim.remove(), 260);
  onClose?.();
}

// ---------- Toasts ----------
export function toast(msg, { action, ms = 3200 } = {}) {
  document.querySelector('.toast')?.remove();
  const el = h('div.toast', { role: 'status' }, h('span', {}, msg),
    action && h('button', { onclick: () => { action.run(); el.remove(); } }, action.label));
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, ms);
}

// ---------- Effects ----------
export const haptic = (ms = 12) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let ac = null;
export function blip(kind = 'done') {
  if (!JSON.parse(localStorage.getItem('yaverSound') ?? 'true')) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'level' ? [523, 659, 784, 1047] : kind === 'add' ? [440, 660] : [660, 990];
    notes.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.07;
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.18);
    });
  } catch { /* audio blocked */ }
}

// A comic-style starburst with a word, plus ink dots flying out, at a point on screen.
export function burst(x, y, word, color = 'var(--c-yellow)') {
  if (reduced()) return;
  const layer = h('div.fx', { style: { left: x + 'px', top: y + 'px' } });
  const star = h('div.burst', { style: { '--c': color } }, h('span', {}, word));
  layer.append(star);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3, d = 60 + Math.random() * 70;
    layer.append(h('i.dot', { style: { '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d + 'px', '--s': (4 + Math.random() * 8) + 'px', background: ['var(--c-pink)', 'var(--c-cyan)', 'var(--c-yellow)', 'var(--c-lime)'][i % 4] } }));
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 900);
}
export function floatXp(x, y, text) {
  const el = h('div.xpfloat', { style: { left: x + 'px', top: y + 'px' } }, text);
  document.body.append(el);
  setTimeout(() => el.remove(), 1200);
}

// Full-screen level-up card.
export function levelUp(level, title) {
  blip('level'); haptic([20, 40, 20]);
  const el = h('div.levelup', { onclick: () => close() },
    h('div.lu-card', {},
      h('div.lu-kicker', {}, 'SYSTEM'),
      h('div.lu-big', {}, 'LEVEL UP'),
      h('div.lu-num', {}, String(level)),
      h('div.lu-title', {}, 'You are now a ', h('b', {}, title)),
      h('div.lu-tap', {}, 'tap to continue')));
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); };
  setTimeout(close, 4200);
}

export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
