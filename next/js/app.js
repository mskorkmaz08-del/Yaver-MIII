// Yaver: start-up, the three screens, and redrawing when data changes.

import * as store from './store.js';
import { h, icon } from './ui.js';
import { openComposer } from './composer.js';
import { applyTheme } from './views/settings.js';
import * as todayView from './views/today.js';
import * as planView from './views/plan.js';
import * as meView from './views/me.js';
import * as tg from './telegram.js';
import { seedDemo } from './demo.js';
import { today } from './dates.js';
import * as game from './game.js';
import { syncTabIcon } from './logo.js';

const VIEWS = { today: todayView, plan: planView, me: meView };
const TABS = [['today', 'Today', 'today'], ['plan', 'Plan', 'plan'], ['me', 'Me', 'me']];
const view = document.getElementById('view');
const route = () => (location.hash.slice(1) in VIEWS ? location.hash.slice(1) : 'today');

function render() {
  const r = route();
  const y = window.scrollY;
  view.replaceChildren(VIEWS[r].render());
  syncTabIcon(game.levelOf(game.totalXp()).level);
  document.querySelectorAll('.tab').forEach(t => { const on = t.dataset.view === r; t.classList.toggle('on', on); on ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'); });
  window.scrollTo(0, y);
}

applyTheme();
matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
await store.open();
if (new URLSearchParams(location.search).has('demo') || window.YAVER_DEMO) seedDemo();

document.getElementById('tabs').append(
  ...TABS.map(([id, label, ic]) => h('a.tab', { href: '#' + id, 'data-view': id }, icon(ic), h('span', {}, label))),
  h('button.fab', { 'aria-label': 'New task', onclick: () => openComposer() }, icon('plus')));

store.onChange(render);
addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
render();

// A new day while the app stays open: redraw so "today" moves on.
let day = today();
setInterval(() => { if (today() !== day) { day = today(); render(); } }, 60000);

// Keyboard: N opens the composer anywhere outside a text field.
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') && !document.querySelector('.scrim')) { e.preventDefault(); openComposer(); } });

tg.start();
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.YAVER_DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
