// Today: one thing to do next, then the rest of the day. Nothing else.

import { h, icon } from '../ui.js';
import * as game from '../game.js';
import * as store from '../store.js';
import { today, niceTime, nice } from '../dates.js';
import { overdue, tasksOn, eventsForDay, nextUp, localTime } from '../planner.js';
import { taskRow, dayList, finish } from '../rows.js';
import { openComposer, openEditor, openEventEditor } from '../composer.js';

let showDone = false;

export function levelChip() {
  const lv = game.levelOf(game.totalXp()), s = game.streak();
  return h('a.lvl', { href: '#me', 'aria-label': `Level ${lv.level}, ${s} day streak` },
    h('div.ring', { style: { '--p': lv.pct } }, String(lv.level)),
    h('small', {}, icon('flame', 15), String(s)));
}

export function render() {
  const t = today();
  const late = overdue();
  const tasks = tasksOn(t);
  const open = tasks.filter(x => !x.done), done = tasks.filter(x => x.done);
  const events = eventsForDay(t);
  const total = late.length + tasks.length;
  const name = store.setting('name', '');
  const hour = new Date().getHours();
  const hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const next = nextUp();

  let hero;
  if (next?.kind === 'task') {
    const check = h('button.check', { 'aria-label': 'Finish: ' + next.item.title, onclick: () => finish(next.item, check, hero) }, icon('check'));
    hero = h('div.hero', {},
      h('button.grow', { style: { textAlign: 'left' }, onclick: () => openEditor(next.item) },
        h('div.tag', {}, 'Next up'), h('h2', {}, next.item.title),
        h('div.meta', {}, [next.item.date < t ? 'From ' + nice(next.item.date) : null, next.item.time && niceTime(next.item.time), `+${game.SIZES[next.item.size || 'm'].xp} XP`].filter(Boolean).join(' · '))),
      check);
  } else if (next?.kind === 'event') {
    hero = h('button.hero.event', { style: { textAlign: 'left', width: '100%' }, onclick: () => openEventEditor(next.item) },
      h('div.grow', {}, h('div.tag', {}, Date.parse(next.item.start) < Date.now() ? 'Happening now' : 'Coming up'), h('h2', {}, next.item.title),
        h('div.meta', {}, niceTime(localTime(next.item.start)) + (next.item.location ? ' · ' + next.item.location : ''))));
  } else if (total > 0) {
    hero = h('div.hero.clear', {}, h('div.grow', {}, h('div.tag', {}, 'Board cleared'), h('h2', {}, 'Everything for today is done.'), h('div.meta', {}, 'Rest, or pull something in from Plan.')));
  }

  const rest = open.filter(x => x.id !== next?.item?.id);
  const lateRest = late.filter(x => x.id !== next?.item?.id);
  const doneCount = done.length;

  return h('div', {},
    h('header.top', {},
      h('div', {}, h('div.kicker', {}, new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })),
        h('h1.title', {}, name ? `${hello}, ${name}` : hello)),
      levelChip()),
    total > 0 && h('div.dayprog', { 'aria-label': `${doneCount} of ${total} done today` }, h('div.bar', { style: { '--p': total ? doneCount / total : 0 } }, h('i')), h('b', {}, `${doneCount}/${total}`)),
    hero,
    total === 0 && !events.length && h('div.empty', {}, h('h3', {}, 'A clean slate'), 'Add the first thing you want to get done today.',
      h('div', {}, h('button.btn.pink', { onclick: () => openComposer() }, icon('plus', 18), 'Add a task'))),
    lateRest.length > 0 && [h('div.sec.warn', {}, h('h3', {}, 'Carried over'), h('span.count', {}, String(lateRest.length))), h('div.list', {}, lateRest.map(x => taskRow(x)))],
    (rest.length > 0 || events.length > 0) && [h('div.sec', {}, h('h3', {}, 'Today'), h('span.count', {}, String(rest.length))), dayList(rest, events.filter(e => e.id !== next?.item?.id))],
    doneCount > 0 && [h('div.sec', {}, h('h3', {}, 'Done'), h('button.count', { onclick: () => { showDone = !showDone; store.poke(); } }, showDone ? 'Hide' : `Show ${doneCount}`)),
      showDone && h('div.list', {}, done.map(x => taskRow(x)))]);
}
