// Me: your level, the six life areas as stats, the last five weeks, and badges.

import { logoSvg } from '../logo.js';
import { h, icon } from '../ui.js';
import * as game from '../game.js';
import * as store from '../store.js';
import { today, addDays, weekStart } from '../dates.js';
import { openSettings } from './settings.js';

export function render() {
  const xp = game.totalXp(), lv = game.levelOf(xp), ax = game.areaXp(), got = game.earned();
  const start = addDays(weekStart(today()), -28);
  const heat = Array.from({ length: 35 }, (_, i) => { const d = addDays(start, i); const n = game.doneOn(d); return h('i' + (d === today() ? '.now' : ''), { 'data-n': String(Math.min(3, n ? Math.ceil(n / 2) : 0)), title: `${d}: ${n} done`, style: d > today() ? { opacity: .3 } : null }); });

  return h('div', {},
    h('header.top', {}, h('div', {}, h('div.kicker', {}, 'Me'), h('h1.title', {}, store.setting('name', '') || 'Player one')),
      h('button.iconbtn', { 'aria-label': 'Settings', onclick: openSettings }, icon('gear'))),
    h('div.card.mecard', {},
      h('div.row', { style: { alignItems: 'flex-end', position: 'relative', zIndex: 1 } }, h('div.num', {}, String(lv.level)), h('div', {}, h('small', {}, 'LEVEL'), h('div.who', {}, game.titleFor(lv.level))),
        h('div.melogo', { title: 'Your logo grows as you level up', html: logoSvg(lv.level, { label: `Your logo at level ${lv.level}` }) })),
      h('div.bar', { style: { '--p': lv.pct, position: 'relative', zIndex: 1 } }, h('i')),
      h('small', { style: { position: 'relative', zIndex: 1, display: 'block', marginTop: '6px' } }, `${lv.into} / ${lv.need} XP to level ${lv.level + 1}`)),
    h('div.stats3', {},
      h('div.stat', {}, h('b', {}, String(game.streak())), h('small', {}, 'Day streak')),
      h('div.stat', {}, h('b', {}, String(game.doneOn(today()))), h('small', {}, 'Done today')),
      h('div.stat', {}, h('b', {}, String(store.all('logs').length)), h('small', {}, 'All time'))),
    h('div.sec', {}, h('h3', {}, 'Life areas')),
    h('div.card.areas', {}, Object.entries(game.AREAS).map(([k, a]) => { const l = game.levelOf(ax[k]); return h('div.area', { style: { '--c': a.color } }, h('i', {}, a.glyph), a.name, h('div.bar', { style: { '--p': l.pct } }, h('i')), h('b', {}, 'Lv ' + l.level)); })),
    h('div.sec', {}, h('h3', {}, 'Last 5 weeks')),
    h('div.card', {}, h('div.heat', {}, heat)),
    h('div.sec', {}, h('h3', {}, 'Badges'), h('span.count', {}, `${Object.keys(got).length}/${game.BADGES.length}`)),
    h('div.badges', {}, game.BADGES.map(b => h('div.badge' + (got[b.id] ? '.got' : ''), {}, h('b', {}, b.name), b.hint))));
}
