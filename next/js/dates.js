// Dates as plain local strings: a day is 'YYYY-MM-DD', a time 'HH:MM'.

const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const addDays = (day, n) => { const d = fromYmd(day); d.setDate(d.getDate() + n); return ymd(d); };
export const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const weekday = (day, style = 'short') => fromYmd(day).toLocaleDateString(undefined, { weekday: style });
export const monthName = (day, style = 'long') => fromYmd(day).toLocaleDateString(undefined, { month: style });
export const daysBetween = (a, b) => Math.round((fromYmd(b) - fromYmd(a)) / 864e5);

export function nice(day) {
  if (!day) return 'Someday';
  const diff = daysBetween(today(), day);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return weekday(day, 'long');
  return fromYmd(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function niceTime(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

// Start of the week (Monday) for a day.
export function weekStart(day) { const d = fromYmd(day); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return ymd(d); }

// ---------- Quick-add parser ----------
// Pulls a day, a time, a length, a repeat and a size out of what was typed, without AI:
// "call mom tomorrow 6pm", "gym every weekday 7:00", "report fri !!", "dentist 12/20 at 15:30 for 1h".
// English plus the most common Turkish and Russian day words. Returns the cleaned title too.
const DAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
  pazar: 0, pazartesi: 1, salı: 2, sali: 2, çarşamba: 3, carsamba: 3, perşembe: 4, persembe: 4, cuma: 5, cumartesi: 6 };
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const EVENT_WORDS = /(?<!\p{L})(meet|meeting|call with|appointment|dentist|doctor|class|lesson|interview|dinner|lunch|party|flight|exam|toplantı|randevu|встреча)(?!\p{L})/iu;

export function parseQuick(text, now = new Date()) {
  let s = ' ' + text.trim() + ' ';
  const out = { title: '', date: null, time: null, minutes: null, repeat: null, size: null, kind: 'task' };
  const base = ymd(now);
  const take = (re, fn) => { const m = s.match(re); if (m) { fn(m); s = s.replace(m[0], ' '); } return !!m; };

  // size: !, !!, !!! (small, medium, big)
  take(/\s(!{1,3})(?=\s)/, m => { out.size = ['s', 'm', 'l'][m[1].length - 1]; });
  // repeat
  take(/\s(every ?day|daily|her gün|каждый день)(?=\s)/i, () => { out.repeat = 'daily'; });
  take(/\s(every weekday|weekdays|hafta içi)(?=\s)/i, () => { out.repeat = 'weekdays'; });
  take(/\s(weekly|every week)(?=\s)/i, () => { out.repeat = 'weekly'; });
  take(/\s(monthly|every month)(?=\s)/i, () => { out.repeat = 'monthly'; });
  take(/\severy (sun|mon|tue|wed|thu|fri|sat)[a-z]*(?=\s)/i, m => { out.repeat = 'weekly'; out.date = nextWeekday(base, DAYS[m[1].toLowerCase()], true); });
  // length: "for 1h", "for 30m", "for 90 min"
  take(/\sfor (\d+(?:\.\d+)?) ?(h|hr|hrs|hours?|m|min|mins|minutes?)(?=\s)/i, m => { out.minutes = Math.round(parseFloat(m[1]) * (/^h/i.test(m[2]) ? 60 : 1)); });
  // time range "3-4pm" / "15:00-16:30"
  take(/\s(?:at |@ ?)?(\d{1,2})(?::(\d{2}))? ?(am|pm)? ?[-–] ?(\d{1,2})(?::(\d{2}))? ?(am|pm)?(?=\s)/i, m => {
    const ap2 = m[6] || m[3];
    const a = to24(+m[1], +(m[2] || 0), m[3] || ap2), b = to24(+m[4], +(m[5] || 0), ap2);
    if (a && b) { out.time = a; out.minutes = Math.max(15, mins(b) - mins(a)); }
  });
  // time: "at 5", "5pm", "17:30", "@9"
  if (!out.time) take(/\s(?:at |@ ?|saat )?(\d{1,2})(?::(\d{2}))? ?(am|pm)(?=\s)/i, m => { out.time = to24(+m[1], +(m[2] || 0), m[3]); })
    || take(/\s(?:at |@ ?|saat |в )?(\d{1,2}):(\d{2})(?=\s)/i, m => { out.time = to24(+m[1], +m[2]); })
    || take(/\s(?:at |@ ?|saat )(\d{1,2})(?=\s)/i, m => { out.time = to24(+m[1], 0); });
  // tonight / morning
  take(/\s(tonight|this evening|bu akşam)(?=\s)/i, () => { out.date ||= base; out.time ||= '20:00'; });
  // day words
  take(/\s(today|bugün|bugun|сегодня)(?=\s)/i, () => { out.date = base; })
    || take(/\s(tomorrow|tmrw|tmr|yarın|yarin|завтра)(?=\s)/i, () => { out.date = addDays(base, 1); })
    || take(/\s(?:day after tomorrow|öbür gün|послезавтра)(?=\s)/i, () => { out.date = addDays(base, 2); })
    || take(/\sin (\d+) (day|days|week|weeks)(?=\s)/i, m => { out.date = addDays(base, +m[1] * (/week/i.test(m[2]) ? 7 : 1)); })
    || take(/\snext week(?=\s)/i, () => { out.date = addDays(weekStart(base), 7); })
    || take(/\s(?:on |next |this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues|tue|wed|thurs|thur|thu|fri|sat|pazartesi|salı|sali|çarşamba|carsamba|perşembe|persembe|cumartesi|cuma|pazar)(?=\s)/i, m => { out.date = nextWeekday(base, DAYS[m[1].toLowerCase()]); })
    || take(/\s(?:on )?(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]*(?=\s)/i, m => { out.date = dateFromParts(now, MONTHS[m[2].toLowerCase()], +m[1]); })
    || take(/\s(?:on )?(jan|feb|mar|apr|may|jun|jul|aug|sept|sep|oct|nov|dec)[a-z]* (\d{1,2})(?:st|nd|rd|th)?(?=\s)/i, m => { out.date = dateFromParts(now, MONTHS[m[1].toLowerCase()], +m[2]); })
    || take(/\s(?:on )?(\d{4})-(\d{2})-(\d{2})(?=\s)/, m => { out.date = `${m[1]}-${m[2]}-${m[3]}`; })
    || take(/\s(?:on )?(\d{1,2})[./](\d{1,2})(?=\s)/, m => { out.date = dateFromParts(now, +m[2] - 1, +m[1]); });
  if (out.time && !out.date) out.date = base;
  if (out.repeat && !out.date) out.date = base;
  out.title = s.replace(/\s+/g, ' ').replace(/\s(at|on|by)\s*$/i, '').trim();
  out.title = out.title.charAt(0).toUpperCase() + out.title.slice(1);
  if (out.time && (out.minutes || EVENT_WORDS.test(text))) out.kind = 'event';
  return out;
}

const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const minsOf = mins;
export const timeFromMins = n => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
function to24(h, m, ap) {
  if (h > 23 || m > 59) return null;
  if (ap) { ap = ap.toLowerCase(); if (h > 12) return null; if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0; }
  return `${pad(h)}:${pad(m)}`;
}
function nextWeekday(base, dow, includeToday = false) {
  const d = fromYmd(base); let k = (dow - d.getDay() + 7) % 7; if (k === 0 && !includeToday) k = 7;
  d.setDate(d.getDate() + k); return ymd(d);
}
function dateFromParts(now, month, day) {
  let d = new Date(now.getFullYear(), month, day);
  if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d = new Date(now.getFullYear() + 1, month, day);
  return ymd(d);
}
