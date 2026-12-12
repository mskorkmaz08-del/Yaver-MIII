// Today: how the day stands as one big number, the one thing to do next, then the rest.

import { logoSvg } from '../logo.js';
import { h, icon } from '../ui.js';
import * as game from '../game.js';
import * as store from '../store.js';
import { today, niceTime, nice, weekStart, addDays } from '../dates.js';
import { overdue, tasksOn, eventsForDay, nextUp, localTime } from '../planner.js';
import { taskRow, dayList, finish } from '../rows.js';
import { openComposer, openEditor, openEventEditor } from '../composer.js';

let showDone = false;

export function levelChip() {
  const lv = game.levelOf(game.totalXp()), s = game.streak();
  return h('a.lvl', { href: '#me', 'aria-label': `Level ${lv.level}, ${s} day streak` }, h('span.mark', { html: logoSvg(lv.level) }), `Lv ${lv.level} ·`, h('b', {}, `${s} day streak`));
}

// Seven small bars, Monday to Sunday: how much got done each day this week.
function weekBars() {
  const start = weekStart(today());
  const counts = Array.from({ length: 7 }, (_, i) => game.doneOn(addDays(start, i)));
  const max = Math.max(4, ...counts);
  return h('div.wk', { role: 'img', 'aria-label': 'Tasks done each day this week: ' + counts.join(', ') },
    counts.map((n, i) => { const d = addDays(start, i); return h('div' + (d === today() ? '.now' : n ? '.has' : ''), {}, h('i', { style: { '--v': String(n / max) } }), 'MTWTFSS'[i]); }));
}

export function render() {
  const t = today();
  const late = overdue();
  const tasks = tasksOn(t);
  const open = tasks.filter(x => !x.done), done = tasks.filter(x => x.done);
  const events = eventsForDay(t);
  const total = late.length + tasks.length;
  const next = nextUp();
  const doneCount = done.length;

  let hero;
  if (next?.kind === 'task') {
    const it = next.item;
    const check = h('button.check', { 'aria-label': 'Finish: ' + it.title, onclick: () => finish(it, check, hero) }, icon('check'), 'Mark done');
    hero = h('div.hero', {},
      h('div.tag', {}, h('span', {}, 'Next'), h('span', {}, `+${game.SIZES[it.size || 'm'].xp} XP`)),
      h('button.grow', { onclick: () => openEditor(it), 'aria-label': 'Edit: ' + it.title }, h('h2', {}, it.title),
        (it.date < t || it.time) && h('div.meta', {}, [it.date < t ? 'From ' + nice(it.date).toLowerCase() : null, it.time && niceTime(it.time)].filter(Boolean).join(' · '))),
      check);
  } else if (next?.kind === 'event') {
    const ev = next.item;
    hero = h('button.hero', { onclick: () => openEventEditor(ev), 'aria-label': 'Edit event: ' + ev.title },
      h('div.tag', {}, h('span', {}, Date.parse(ev.start) < Date.now() ? 'Now' : 'Coming up'), h('span', {}, niceTime(localTime(ev.start)))),
      h('div.grow', {}, h('h2', {}, ev.title), ev.location && h('div.meta', {}, ev.location)));
  } else if (total > 0) {
    hero = h('div.hero.clear', {}, h('div.tag', {}, h('span', {}, 'All clear')), h('div.grow', {}, h('h2', {}, 'Everything for today is done.'), h('div.meta', {}, 'Rest, or pull something in from Plan.')));
  }

  const rest = open.filter(x => x.id !== next?.item?.id);
  const lateRest = late.filter(x => x.id !== next?.item?.id);

  return h('div', {},
    h('header.top', {}, h('div.kicker', {}, new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })), levelChip()),
    h('div.score', {},
      h('div', {}, h('div.num', { 'aria-label': `${doneCount} of ${total} done today` }, String(doneCount), h('span', {}, '/' + total)), h('p', {}, 'done today')),
      weekBars()),
    hero,
    total === 0 && !events.length && h('div.empty', {}, h('h3', {}, 'A clean slate'), 'Add the first thing you want to get done today.',
      h('div', {}, h('button.btn.pink', { onclick: () => openComposer() }, icon('plus', 18), 'Add a task'))),
    lateRest.length > 0 && [h('div.sec.warn', {}, h('h3', {}, 'Carried over'), h('span.count', {}, String(lateRest.length))), h('div.list', {}, lateRest.map(x => taskRow(x)))],
    (rest.length > 0 || events.length > 0) && dayList(rest, events.filter(e => e.id !== next?.item?.id)),
    doneCount > 0 && [h('div.sec', {}, h('h3', {}, 'Done'), h('button.count', { onclick: () => { showDone = !showDone; store.poke(); } }, showDone ? 'Hide' : `Show ${doneCount}`)),
      showDone && h('div.list', {}, done.map(x => taskRow(x)))]);
}
