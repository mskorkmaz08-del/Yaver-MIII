// The game layer: life areas, XP, levels, streaks and badges. Finishing a task is the
// only way to earn XP, so the game always rewards real progress, never app fiddling.

import * as store from './store.js';
import { today, addDays, fromYmd, ymd } from './dates.js';

// Life areas. Each one is a stat you level up, with its own colour and glyph.
export const AREAS = {
  body:   { name: 'Body',   color: 'var(--c-lime)',    glyph: '◆' },
  mind:   { name: 'Mind',   color: 'var(--c-cyan)',    glyph: '✦' },
  work:   { name: 'Work',   color: 'var(--c-yellow)',  glyph: '▲' },
  people: { name: 'People', color: 'var(--c-pink)',    glyph: '●' },
  home:   { name: 'Home',   color: 'var(--c-orange)',  glyph: '■' },
  money:  { name: 'Money',  color: 'var(--c-violet)',  glyph: '★' },
};
export const SIZES = { s: { name: 'Quick', xp: 10 }, m: { name: 'Normal', xp: 25 }, l: { name: 'Big', xp: 60 } };

// Level n needs 100·n^1.5 XP in total, so early levels come fast and later ones take a while.
export const xpForLevel = n => Math.round(100 * Math.pow(n - 1, 1.5));
export function levelOf(xp) {
  let n = 1; while (xpForLevel(n + 1) <= xp) n++;
  const lo = xpForLevel(n), hi = xpForLevel(n + 1);
  return { level: n, into: xp - lo, need: hi - lo, pct: (xp - lo) / (hi - lo) };
}
const TITLES = ['Rookie', 'Starter', 'Mover', 'Runner', 'Climber', 'Builder', 'Ranger', 'Pathfinder', 'Hero', 'Champion', 'Legend', 'Mythic'];
export const titleFor = level => TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))];

export const totalXp = () => store.all('logs').reduce((n, l) => n + (l.xp || 0), 0);
export function areaXp() {
  const out = Object.fromEntries(Object.keys(AREAS).map(k => [k, 0]));
  for (const l of store.all('logs')) if (out[l.area] != null) out[l.area] += l.xp || 0;
  return out;
}

// Days in a row with at least one finished task, counting today if it already has one.
export function streak() {
  const days = new Set(store.all('logs').map(l => l.day));
  let d = today(), n = 0;
  if (!days.has(d)) d = addDays(d, -1);
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const doneOn = day => store.all('logs').filter(l => l.day === day).length;

// Combo: tasks finished within 20 minutes of each other build a multiplier (up to x3).
function combo() {
  const recent = store.all('logs').filter(l => Date.now() - Date.parse(l.at) < 20 * 60e3).length;
  return Math.min(3, 1 + recent * 0.25);
}

// Finish a task: log the XP, and for a repeating task schedule the next one.
// Returns what happened so the screen can celebrate it.
export function complete(task) {
  const before = levelOf(totalXp()).level;
  const mult = combo();
  const base = SIZES[task.size || 'm'].xp;
  const onTime = !task.date || task.date >= today();
  const xp = Math.round(base * mult * (onTime ? 1 : 0.6));
  const log = store.put('logs', { at: new Date().toISOString(), day: today(), taskId: task.id, title: task.title, area: task.area || 'work', xp });
  let next = null;
  if (task.repeat) {
    next = store.put('tasks', { ...task, id: undefined, createdAt: undefined, date: nextDate(task), done: false, doneAt: null, prevId: task.id });
  }
  store.put('tasks', { ...task, done: true, doneAt: log.at, logId: log.id, nextId: next?.id || null });
  const after = levelOf(totalXp()).level;
  const badge = newBadges();
  return { xp, mult, levelUp: after > before ? after : null, badge, streak: streak() };
}

export function undo(task) {
  const t = store.get('tasks', task.id) || task;
  if (t.logId) store.remove('logs', t.logId);
  if (t.nextId) { const n = store.get('tasks', t.nextId); if (n && !n.done) store.remove('tasks', t.nextId); }
  store.put('tasks', { ...t, done: false, doneAt: null, logId: null, nextId: null });
}

function nextDate(task) {
  const from = task.date || today();
  if (task.repeat === 'daily') return addDays(from > today() ? from : today(), 1);
  if (task.repeat === 'weekdays') { let d = addDays(from > today() ? from : today(), 1); while ([0, 6].includes(fromYmd(d).getDay())) d = addDays(d, 1); return d; }
  if (task.repeat === 'weekly') { let d = addDays(from, 7); while (d <= today()) d = addDays(d, 7); return d; }
  if (task.repeat === 'monthly') { const d = fromYmd(from); d.setMonth(d.getMonth() + 1); return ymd(d); }
  return addDays(today(), 1);
}

// ---------- Badges ----------
export const BADGES = [
  { id: 'first',   name: 'First blood',   hint: 'Finish your first task',         test: s => s.count >= 1 },
  { id: 'ten',     name: 'Ten down',      hint: 'Finish 10 tasks',                test: s => s.count >= 10 },
  { id: 'fifty',   name: 'Half century',  hint: 'Finish 50 tasks',                test: s => s.count >= 50 },
  { id: 'hundred', name: 'Centurion',     hint: 'Finish 100 tasks',               test: s => s.count >= 100 },
  { id: 'streak3', name: 'On a roll',     hint: '3-day streak',                   test: s => s.streak >= 3 },
  { id: 'streak7', name: 'Week warrior',  hint: '7-day streak',                   test: s => s.streak >= 7 },
  { id: 'streak30',name: 'Unbreakable',   hint: '30-day streak',                  test: s => s.streak >= 30 },
  { id: 'clear',   name: 'Board cleared', hint: 'Finish everything due today',    test: s => s.clearedToday },
  { id: 'five',    name: 'Power hour',    hint: '5 tasks in one day',             test: s => s.todayCount >= 5 },
  { id: 'big',     name: 'Boss fight',    hint: 'Finish a Big task',              test: s => s.bigs >= 1 },
  { id: 'all',     name: 'All-rounder',   hint: 'Earn XP in every life area',     test: s => s.areas >= Object.keys(AREAS).length },
  { id: 'early',   name: 'Early bird',    hint: 'Finish a task before 8 am',      test: s => s.early },
];
function stats() {
  const logs = store.all('logs');
  const t = today();
  const due = store.all('tasks').filter(x => x.date && x.date <= t);
  return {
    count: logs.length, streak: streak(), todayCount: logs.filter(l => l.day === t).length,
    clearedToday: due.length > 0 && due.every(x => x.done),
    bigs: store.all('tasks').filter(x => x.done && x.size === 'l').length,
    areas: new Set(logs.map(l => l.area)).size,
    early: logs.some(l => new Date(l.at).getHours() < 8),
  };
}
export const earned = () => store.setting('badges', {});
function newBadges() {
  const got = { ...earned() }, s = stats();
  const fresh = BADGES.filter(b => !got[b.id] && b.test(s));
  if (!fresh.length) return null;
  for (const b of fresh) got[b.id] = new Date().toISOString();
  store.setSetting('badges', got);
  return fresh[0];
}

// Words for the burst that pops when a task is finished.
const WORDS = ['DONE!', 'NICE!', 'BOOM!', 'CLEAR!', 'YES!', 'GOT IT!', 'SMASH!', 'ZAP!'];
export const burstWord = () => WORDS[Math.floor(Math.random() * WORDS.length)];
