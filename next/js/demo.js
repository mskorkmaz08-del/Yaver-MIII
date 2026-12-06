// Sample data for previews and tests (?demo). Only fills an empty app.

import * as store from './store.js';
import { today, addDays } from './dates.js';

export function seedDemo() {
  if (store.all('tasks').length || store.all('logs').length) return;
  const t = today(), at = (d, hh) => new Date(`${d}T${hh}:00`).toISOString();
  const T = (title, date, area, size = 'm', extra = {}) => store.put('tasks', { title, date, area, size, time: null, repeat: null, notes: '', done: false, ...extra });
  T('Finish the project outline', addDays(t, -1), 'work', 'l');
  T('Morning run, 5 km', t, 'body', 'm', { time: '07:30', repeat: 'weekdays' });
  T('Read 20 pages', t, 'mind', 's', { repeat: 'daily' });
  T('Call mom', t, 'people', 's', { time: '19:00' });
  T('Pay the internet bill', t, 'money', 's');
  T('Buy groceries', t, 'home', 'm', { source: 'telegram' });
  T('Draft the weekly report', addDays(t, 1), 'work', 'm');
  T('Laundry', addDays(t, 1), 'home', 's');
  T('Gym: legs', addDays(t, 2), 'body', 'm', { time: '18:00' });
  T('Plan the summer trip', null, 'people', 'l');
  T('Learn the basics of chess openings', null, 'mind', 'm');
  store.put('events', { title: 'Team sync', start: at(t, '11:00'), end: at(t, '11:45'), location: 'Online', notes: '', area: 'work' });
  store.put('events', { title: 'Dentist', start: at(addDays(t, 3), '15:30'), end: at(addDays(t, 3), '16:15'), location: 'Clinic', notes: '', area: 'body' });
  // some history, so the level, streak and areas are not empty
  const areas = ['body', 'mind', 'work', 'people', 'home', 'money'];
  for (let d = 1; d <= 9; d++) for (let i = 0; i < 1 + (d * 7) % 4; i++) {
    const day = addDays(t, -d);
    store.put('logs', { at: at(day, `${String(8 + i * 3).padStart(2, '0')}:10`), day, title: 'Earlier task', area: areas[(d + i) % areas.length], xp: [10, 25, 25, 60][(d + i) % 4] });
  }
  store.setSetting('badges', { first: at(addDays(t, -9), '09:00'), ten: at(addDays(t, -4), '09:00'), streak3: at(addDays(t, -6), '09:00'), streak7: at(addDays(t, -2), '09:00') });
  if (!store.setting('name')) store.setSetting('name', 'Mustafa');
}
