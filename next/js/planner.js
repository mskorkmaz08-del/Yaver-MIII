// The planner's data: tasks (things to finish, worth XP) and events (things that happen
// at a time). Screens ask these helpers what belongs to a day.

import * as store from './store.js';
import { today, addDays, timeFromMins, minsOf } from './dates.js';

const byTime = (a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : (a.createdAt < b.createdAt ? -1 : 1);

export const openTasks = () => store.all('tasks').filter(t => !t.done);
export const overdue = () => openTasks().filter(t => t.date && t.date < today()).sort((a, b) => a.date < b.date ? -1 : 1);
export const tasksOn = day => store.all('tasks').filter(t => t.date === day).sort((a, b) => a.done - b.done || byTime(a, b));
export const someday = () => openTasks().filter(t => !t.date).sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);
export const upcoming = () => openTasks().filter(t => t.date && t.date > today()).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : byTime(a, b));

export const eventsOn = day => store.all('events').filter(e => e.start.slice(0, 10) <= day && (e.end || e.start).slice(0, 10) >= day)
  .sort((a, b) => a.start < b.start ? -1 : 1);
export const localDay = iso => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const localTime = iso => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

// Events are stored with ISO start/end; this gives local day keys for lookups.
export function eventsForDay(day) {
  return store.all('events').filter(e => localDay(e.start) <= day && localDay(e.end || e.start) >= day).sort((a, b) => a.start < b.start ? -1 : 1);
}

// The one thing to look at next: the next event within 3 hours, else the first open task for today.
export function nextUp() {
  const now = Date.now();
  const ev = store.all('events').filter(e => Date.parse(e.end || e.start) > now && Date.parse(e.start) - now < 3 * 3600e3).sort((a, b) => a.start < b.start ? -1 : 1)[0];
  if (ev) return { kind: 'event', item: ev };
  const t = [...overdue(), ...tasksOn(today()).filter(x => !x.done)][0];
  return t ? { kind: 'task', item: t } : null;
}

// Save something the quick-add, the AI or the bot produced.
export function addItem(it, extra = {}) {
  const repeat = it.repeat && it.repeat !== 'none' ? it.repeat : null;
  if (it.kind === 'event') {
    const day = it.date || today();
    const t = it.time || '09:00';
    const start = new Date(`${day}T${t}:00`);
    const end = new Date(start.getTime() + (it.minutes || 60) * 60e3);
    return { kind: 'event', rec: store.put('events', { title: it.title, start: start.toISOString(), end: end.toISOString(), location: '', notes: it.notes || '', area: it.area || 'work', ...extra }) };
  }
  return { kind: 'task', rec: store.put('tasks', { title: it.title, date: it.date || null, time: it.time || null, area: it.area || 'work', size: it.size || 'm', repeat, notes: it.notes || '', done: false, ...extra }) };
}

export function moveTask(t, day) { store.put('tasks', { ...t, date: day }); }
export const tomorrow = () => addDays(today(), 1);
export const endTime = (time, minutes) => timeFromMins(minsOf(time) + (minutes || 60));
