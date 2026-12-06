// The rows every list is made of: a task you can tick, swipe or open, and an event.

import { h, icon, burst, floatXp, blip, haptic, toast, levelUp } from './ui.js';
import * as game from './game.js';
import * as store from './store.js';
import { today, nice, niceTime, addDays } from './dates.js';
import { localDay, localTime, moveTask } from './planner.js';
import { openEditor, openEventEditor } from './composer.js';

// Finish a task with the full celebration. `origin` is the element the burst comes from.
export function finish(task, origin, row) {
  const r = origin.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  origin.classList.add('hit');
  row?.classList.add('going');
  const area = game.AREAS[task.area] || game.AREAS.work;
  burst(x, y, game.burstWord(), area.color);
  haptic(18); blip('done');
  setTimeout(() => {
    const res = game.complete(task);
    floatXp(x, y - 30, `+${res.xp} XP${res.mult > 1 ? ` ×${res.mult.toFixed(2).replace(/0$/, '')}` : ''}`);
    if (res.levelUp) setTimeout(() => levelUp(res.levelUp, game.titleFor(res.levelUp)), 500);
    else toast(res.badge ? `Badge unlocked: ${res.badge.name}` : `Done: ${task.title}`, { ms: res.badge ? 4500 : 3200, action: { label: 'Undo', run: () => game.undo(task) } });
  }, 430);
}

export function taskRow(task, { showDay = false } = {}) {
  const area = game.AREAS[task.area] || game.AREAS.work;
  const late = !task.done && task.date && task.date < today();
  const check = h('button.check', { 'aria-label': (task.done ? 'Undo: ' : 'Finish: ') + task.title, onclick: e => {
    e.stopPropagation();
    if (task.done) { game.undo(task); haptic(8); } else finish(task, check, row);
  } }, icon('check'));
  const meta = [
    (showDay || late) && task.date && h('span', { class: late ? 'late' : '' }, nice(task.date)),
    task.time && h('span', {}, icon('clock', 13), niceTime(task.time)),
    task.repeat && h('span', {}, icon('repeat', 13), task.repeat),
    task.source === 'telegram' && h('span', {}, icon('tg', 13), 'Telegram'),
    h('span', {}, area.name),
  ].filter(Boolean);
  const row = h('div.task' + (task.done ? '.done' : ''), { 'data-id': task.id, style: { '--area': area.color } },
    check,
    h('button.body', { onclick: () => openEditor(task), 'aria-label': 'Edit: ' + task.title },
      h('div.name', {}, task.title), h('div.meta', {}, meta)),
    !task.done && h('span.xp', {}, '+' + game.SIZES[task.size || 'm'].xp));
  if (!task.done) swipe(row, {
    right: () => finish(task, check, row),
    left: () => { const to = addDays(today(), 1); const old = task.date; moveTask(task, to); haptic(); toast('Moved to tomorrow', { action: { label: 'Undo', run: () => store.put('tasks', { ...store.get('tasks', task.id), date: old }) } }); },
  });
  return row;
}

// Horizontal swipe on a row: right finishes, left pushes to tomorrow.
function swipe(el, { left, right }) {
  let x0 = null, y0 = 0, dx = 0, locked = false;
  el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; x0 = e.clientX; y0 = e.clientY; dx = 0; locked = false; });
  el.addEventListener('pointermove', e => {
    if (x0 == null) return;
    dx = e.clientX - x0;
    if (!locked) { if (Math.abs(e.clientY - y0) > 12) { x0 = null; return; } if (Math.abs(dx) < 14) return; locked = true; el.classList.add('swiping'); }
    el.style.transform = `translateX(${dx}px) rotate(${dx / 60}deg)`;
    el.style.borderColor = dx > 70 ? 'var(--c-lime)' : dx < -70 ? 'var(--c-orange)' : '';
  });
  const end = () => {
    if (x0 == null) return; x0 = null;
    el.classList.remove('swiping'); el.style.transform = ''; el.style.borderColor = '';
    if (locked) { el.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); }
    if (dx > 80) right(); else if (dx < -80) left();
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

export function eventRow(ev) {
  const past = Date.parse(ev.end || ev.start) < Date.now();
  const multi = localDay(ev.start) !== localDay(ev.end || ev.start);
  return h('button.event' + (past ? '.past' : ''), { onclick: () => openEventEditor(ev), 'aria-label': 'Edit event: ' + ev.title },
    h('div.when', {}, niceTime(localTime(ev.start)), h('small', {}, multi ? 'multi-day' : 'to ' + niceTime(localTime(ev.end || ev.start)))),
    h('div.body', {}, h('div.name', { style: { fontWeight: 650 } }, ev.title),
      (ev.location || ev.notes) && h('div.hint', { style: { marginTop: '2px' } }, ev.location || ev.notes)));
}

// Events and tasks of one day, in the order the day runs.
export function dayList(tasks, events, opts) {
  const items = [
    ...events.map(e => ({ t: localTime(e.start), el: eventRow(e) })),
    ...tasks.map(t => ({ t: t.time || '99:99', el: taskRow(t, opts) })),
  ].sort((a, b) => a.t < b.t ? -1 : a.t > b.t ? 1 : 0);
  return h('div.list', {}, items.map(i => i.el));
}
