// Plan: a week strip (or a month) to pick a day, that day's list, and a Someday pile.

import { h, icon } from '../ui.js';
import * as store from '../store.js';
import { today, addDays, weekStart, weekday, fromYmd, ymd, nice } from '../dates.js';
import { tasksOn, eventsForDay, someday } from '../planner.js';
import { taskRow, dayList } from '../rows.js';
import { openComposer } from '../composer.js';

let sel = today(), mode = 'cal', month = false;
const redraw = () => store.poke();

function dayCell(d, { out = false } = {}) {
  const ts = tasksOn(d), ev = eventsForDay(d);
  const pips = [...ev.slice(0, 1).map(() => 'e'), ...ts.filter(t => !t.done).slice(0, 2).map(() => ''), ...ts.filter(t => t.done).slice(0, 1).map(() => 'd')];
  return h('button.day' + (d === sel ? '.on' : '') + (d === today() ? '.today' : '') + (out ? '.out' : ''),
    { 'aria-label': `${nice(d)}, ${ts.filter(t => !t.done).length} tasks, ${ev.length} events`, 'aria-pressed': String(d === sel), onclick: () => { sel = d; redraw(); } },
    !month && h('small', {}, weekday(d)), h('b', {}, String(fromYmd(d).getDate())), h('div.pips', {}, pips.map(c => h('i' + (c ? '.' + c : '')))));
}

export function render() {
  const head = h('header.top', {}, h('div', {}, h('div.kicker', {}, 'Plan'), h('h1.title', {}, mode === 'cal' ? nice(sel) : 'Someday')),
    h('div.seg', { role: 'tablist' }, [['cal', 'Days'], ['later', 'Someday']].map(([m, l]) => h('button' + (mode === m ? '.on' : ''), { role: 'tab', 'aria-selected': String(mode === m), onclick: () => { mode = m; redraw(); } }, l))));

  if (mode === 'later') {
    const list = someday();
    return h('div', {}, head,
      list.length ? h('div.list', {}, list.map(t => taskRow(t))) : h('div.empty', {}, h('h3', {}, 'Nothing parked'), 'Tasks without a day wait here until you pull them in.'),
      h('div', { style: { marginTop: '16px', textAlign: 'center' } }, h('button.btn.ghost', { onclick: () => openComposer({ date: null }) }, icon('plus', 18), 'Park an idea')));
  }

  let cells, label;
  if (month) {
    const first = fromYmd(sel); first.setDate(1);
    const start = weekStart(ymd(first));
    cells = Array.from({ length: 42 }, (_, i) => addDays(start, i)).map(d => dayCell(d, { out: fromYmd(d).getMonth() !== first.getMonth() }));
    label = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  } else {
    const start = weekStart(sel);
    cells = Array.from({ length: 7 }, (_, i) => dayCell(addDays(start, i)));
    label = fromYmd(start).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' – ' + fromYmd(addDays(start, 6)).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  const step = n => { if (month) { const d = fromYmd(sel); d.setDate(1); d.setMonth(d.getMonth() + n); sel = ymd(d); } else sel = addDays(sel, 7 * n); redraw(); };
  const tasks = tasksOn(sel), events = eventsForDay(sel);

  return h('div', {}, head,
    h('div.navrow', {},
      h('button.iconbtn', { 'aria-label': 'Earlier', onclick: () => step(-1) }, icon('left')),
      h('button', { onclick: () => { month = !month; redraw(); }, 'aria-label': month ? 'Show one week' : 'Show the month' }, h('h2', {}, label, ' ', month ? '▴' : '▾')),
      h('button.iconbtn', { 'aria-label': 'Later', onclick: () => step(1) }, icon('right'))),
    h('div.week' + (month ? '.month' : ''), {}, cells),
    sel !== today() && h('div', { style: { textAlign: 'center' } }, h('button.more', { onclick: () => { sel = today(); redraw(); } }, 'Back to today')),
    h('div.sec', {}, h('h3', {}, nice(sel)), h('span.count', {}, `${tasks.filter(t => !t.done).length} to do`)),
    tasks.length || events.length ? dayList(tasks, events) : h('div.empty', {}, 'Nothing planned for this day.'),
    h('div', { style: { marginTop: '16px', textAlign: 'center' } }, h('button.btn.ghost', { onclick: () => openComposer({ date: sel }) }, icon('plus', 18), 'Add to ' + nice(sel))));
}
