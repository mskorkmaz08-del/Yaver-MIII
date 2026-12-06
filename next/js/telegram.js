// The Telegram side of Yaver. A small bot service (bot/worker.js, on your own free
// Cloudflare account) receives what you send the bot, turns it into tasks and events,
// and keeps them in an inbox. This file collects that inbox into the app, and tells the
// bot what is on your plate so it can answer /today and send reminders.

import * as store from './store.js';
import * as game from './game.js';
import { today, addDays, parseQuick } from './dates.js';
import { addItem, overdue, tasksOn, eventsForDay, localDay } from './planner.js';
import { guessArea } from './composer.js';
import { toast } from './ui.js';

export const configured = () => !!(store.setting('botUrl') && store.setting('botSecret'));
const url = path => store.setting('botUrl').replace(/\/+$/, '') + path;
const call = (path, opts = {}) => fetch(url(path), { ...opts, headers: { authorization: 'Bearer ' + store.setting('botSecret'), 'content-type': 'application/json', ...(opts.headers || {}) }, signal: AbortSignal.timeout(12000) });

export async function status() {
  const r = await call('/status');
  if (r.status === 401) throw new Error('The secret does not match the bot service.');
  if (!r.ok) throw new Error(`The bot service answered ${r.status}.`);
  return r.json();
}
export async function connectWebhook() {
  const r = await call('/setup', { method: 'POST' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(j.error || `Setup failed (${r.status}).`);
  return j;
}

// Pull new items in. Each inbox entry is saved once (its id becomes part of the record id).
let busy = false, lastSnap = '';
export async function sync({ quiet = true } = {}) {
  if (!configured() || busy) return 0;
  busy = true;
  let n = 0;
  try {
    const r = await call('/inbox');
    if (!r.ok) throw new Error(r.status === 401 ? 'The secret does not match the bot service.' : `The bot service answered ${r.status}.`);
    const { entries = [] } = await r.json();
    const ack = [];
    for (const e of entries) {
      if (e.type === 'done') {
        const t = store.get('tasks', e.taskId);
        if (t && !t.done) game.complete(t);
      } else if (e.type === 'items') {
        (e.items || []).forEach((it, i) => {
          const id = `tg-${e.id}-${i}`;
          if (store.get('tasks', id) || store.get('events', id)) return;
          addItem(it, { id, source: 'telegram' }); n++;
        });
      } else if (e.type === 'raw') {
        // the bot had no AI key: read the day and time here instead
        const id = `tg-${e.id}-0`;
        if (!store.get('tasks', id) && !store.get('events', id)) {
          const p = parseQuick(e.text, new Date(e.at));
          addItem({ ...p, title: p.title || e.text, area: guessArea(e.text), size: p.size || 'm' }, { id, source: 'telegram' }); n++;
        }
      }
      ack.push(e.id);
    }
    if (ack.length) await call('/ack', { method: 'POST', body: JSON.stringify({ ids: ack }) });
    store.setSetting('botLastSync', new Date().toISOString());
    store.setSetting('botError', '');
    if (n) toast(`${n} new from Telegram`);
    await pushSnapshot();
  } catch (e) {
    store.setSetting('botError', e.message || 'Could not reach the bot service.');
    if (!quiet) throw e;
  } finally { busy = false; }
  return n;
}

// What the bot may talk about: open tasks for today and tomorrow, and the next two days of events.
export async function pushSnapshot() {
  if (!configured()) return;
  const t = today(), tm = addDays(t, 1);
  const slim = x => ({ id: x.id, title: x.title, date: x.date, time: x.time || null });
  const snap = {
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    tasks: [...overdue(), ...tasksOn(t).filter(x => !x.done), ...tasksOn(tm).filter(x => !x.done)].map(slim),
    events: [...eventsForDay(t), ...eventsForDay(tm)].filter((e, i, a) => a.findIndex(x => x.id === e.id) === i).map(e => ({ id: e.id, title: e.title, start: e.start, day: localDay(e.start) })),
    level: game.levelOf(game.totalXp()).level, streak: game.streak(),
  };
  const body = JSON.stringify(snap);
  if (body === lastSnap) return;
  const r = await call('/snapshot', { method: 'POST', body });
  if (r.ok) lastSnap = body;
}

// Keep collecting while the app is open and visible.
export function start() {
  let timer = null, snapTimer = null;
  const tick = () => { if (document.visibilityState === 'visible') sync(); };
  document.addEventListener('visibilitychange', tick);
  timer = setInterval(tick, 120000);
  store.onChange(s => { if (!configured() || !(s.has('tasks') || s.has('events'))) return; clearTimeout(snapTimer); snapTimer = setTimeout(() => pushSnapshot().catch(() => {}), 4000); });
  tick();
  return () => clearInterval(timer);
}
