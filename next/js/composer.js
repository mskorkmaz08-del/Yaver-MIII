// Adding and editing. The composer is one text box that understands days and times as
// you type ("call mom tomorrow 6pm"), with chips to fix anything it got wrong.

import { h, icon, sheet, closeSheet, toast, blip, haptic } from './ui.js';
import * as store from './store.js';
import * as game from './game.js';
import * as ai from './ai.js';
import { today, addDays, nice, niceTime, parseQuick, fromYmd } from './dates.js';
import { addItem, localDay, localTime } from './planner.js';

// Guess the life area from the words, so most tasks need no extra taps.
const GUESS = [
  ['body', /(?<!\p{L})(gym|run|workout|walk|sleep|doctor|dentist|stretch|yoga|swim|meal|protein|water|spor|koşu|врач|зал)(?!\p{L})/iu],
  ['mind', /(?<!\p{L})(read|study|learn|course|lesson|book|practice|homework|exam|write|journal|ders|oku|çalış|учить|читать)(?!\p{L})/iu],
  ['people', /(?<!\p{L})(call|mom|dad|friend|family|birthday|visit|gift|text|anne|baba|ara|мама|папа|позвонить)(?!\p{L})/iu],
  ['home', /(?<!\p{L})(clean|laundry|dishes|groceries|buy|shop|fix|cook|trash|tidy|market|temizlik|alışveriş|купить|убрать)(?!\p{L})/iu],
  ['money', /(?<!\p{L})(pay|bill|rent|bank|invoice|budget|tax|transfer|fatura|kira|öde|оплатить|счет)(?!\p{L})/iu],
];
export const guessArea = text => (GUESS.find(([, re]) => re.test(text)) || ['work'])[0];

const dayChoices = () => {
  const t = today(), sat = addDays(t, (6 - fromYmd(t).getDay() + 7) % 7 || 7);
  return [[t, 'Today'], [addDays(t, 1), 'Tomorrow'], [sat, 'Saturday'], [null, 'Someday']];
};

function chipRow(options, value, onPick, style = () => ({})) {
  const row = h('div.chips', { role: 'group' });
  const draw = v => { row.replaceChildren(...options.map(([val, label, glyph]) =>
    h('button.chip' + (val === v ? '.on' : ''), { type: 'button', 'aria-pressed': String(val === v), style: style(val), onclick: () => { onPick(val); draw(val); } }, glyph && h('i', {}, glyph), label))); };
  draw(value);
  return { el: row, set: draw };
}
const areaOptions = () => Object.entries(game.AREAS).map(([k, a]) => [k, a.name, a.glyph]);
const areaStyle = k => ({ '--chip': game.AREAS[k].color, '--on-chip': '#14122b' });
const sizeOptions = () => Object.entries(game.SIZES).map(([k, s]) => [k, `${s.name} · ${s.xp} XP`]);

// ---------- Composer ----------
export function openComposer({ date = today() } = {}) {
  const st = { kind: 'task', date, time: null, minutes: null, area: null, size: 'm', repeat: null, touched: {} };
  const input = h('input.big', { placeholder: 'What needs doing?', enterkeyhint: 'done', autocomplete: 'off', 'aria-label': 'New task' });
  const added = h('div.added', { 'aria-live': 'polite' });
  const preview = h('div.preview', { 'aria-live': 'polite' });
  const drawPreview = () => { preview.textContent = input.value.trim() ? [st.kind === 'event' ? 'Event' : 'Task', nice(st.date), st.time && niceTime(st.time), st.kind === 'event' && `${parsed.minutes || 60} min`, st.repeat && 'repeats ' + st.repeat].filter(Boolean).join(' · ') : ''; };
  const dateIn = h('input.in', { type: 'date', style: { display: 'none' }, 'aria-label': 'Pick a date', onchange: () => { st.date = dateIn.value || null; st.touched.date = true; drawDays(); drawPreview(); } });
  const days = h('div.chips');
  const timeIn = h('input.in', { type: 'time', 'aria-label': 'Time', style: { maxWidth: '150px' }, onchange: () => { st.time = timeIn.value || null; st.touched.time = true; } });
  const repeatIn = h('select.in', { 'aria-label': 'Repeat', style: { maxWidth: '170px' }, onchange: () => { st.repeat = repeatIn.value || null; st.touched.repeat = true; } },
    [['', 'No repeat'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => h('option', { value: v }, l)));

  function drawDays() {
    const known = dayChoices();
    const custom = st.date && !known.some(([d]) => d === st.date);
    days.replaceChildren(
      ...known.map(([d, label]) => h('button.chip' + (st.date === d ? '.on' : ''), { type: 'button', onclick: () => { st.date = d; st.touched.date = true; drawDays(); drawPreview(); } }, label)),
      h('button.chip' + (custom ? '.on' : ''), { type: 'button', 'aria-label': 'Pick a date', onclick: () => { dateIn.style.display = ''; dateIn.showPicker?.(); dateIn.focus(); } }, icon('cal', 16), custom ? nice(st.date) : 'Pick'));
  }
  const kind = chipRow([['task', 'Task'], ['event', 'Event']], st.kind, v => { st.kind = v; st.touched.kind = true; sizes.el.parentElement.style.display = v === 'event' ? 'none' : ''; });
  const areas = chipRow(areaOptions(), st.area, v => { st.area = v; st.touched.area = true; }, areaStyle);
  const sizes = chipRow(sizeOptions(), st.size, v => { st.size = v; st.touched.size = true; });

  // Read the day, time and area out of what is typed, unless a chip was picked by hand.
  let parsed = { title: '' };
  input.addEventListener('input', () => {
    parsed = parseQuick(input.value);
    if (!st.touched.date) { st.date = parsed.date || date; drawDays(); }
    if (!st.touched.time) { st.time = parsed.time; timeIn.value = parsed.time || ''; }
    if (!st.touched.repeat) { st.repeat = parsed.repeat; repeatIn.value = parsed.repeat || ''; }
    if (!st.touched.size && parsed.size) { st.size = parsed.size; sizes.set(st.size); }
    if (!st.touched.kind) { st.kind = parsed.kind; kind.set(st.kind); sizes.el.parentElement.style.display = st.kind === 'event' ? 'none' : ''; }
    if (!st.touched.area) { st.area = input.value.trim() ? guessArea(input.value) : null; areas.set(st.area); }
    drawPreview();
  });

  function save() {
    const title = (parsed.title || input.value).trim();
    if (!title) { input.focus(); return; }
    const { kind: k, rec } = addItem({ kind: st.kind, title, date: st.date, time: st.time, minutes: parsed.minutes || st.minutes, repeat: st.repeat, area: st.area || guessArea(title), size: st.size });
    blip('add'); haptic(8);
    added.prepend(h('div', {}, `Added: ${rec.title} · ${k === 'event' ? nice(localDay(rec.start)) + ' ' + niceTime(localTime(rec.start)) : nice(rec.date) + (rec.time ? ' ' + niceTime(rec.time) : '')}`));
    input.value = ''; parsed = { title: '' };
    st.time = null; st.repeat = null; st.area = null; st.size = 'm'; sizes.set('m'); st.kind = 'task'; kind.set('task'); sizes.el.parentElement.style.display = ''; st.touched = { date: st.touched.date }; if (!st.touched.date) { st.date = date; drawDays(); }
    timeIn.value = ''; repeatIn.value = ''; areas.set(null); drawPreview();
    input.focus();
  }
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } });

  // Smart add: hand a longer note (or a voice note) to the AI and let it split it up.
  async function smart(run) {
    smartBtn.disabled = true; mic.disabled = true;
    try {
      const out = await run();
      for (const it of out.items || []) { const { rec } = addItem(it); added.prepend(h('div', {}, `Added: ${rec.title}`)); }
      if (out.items?.length) { blip('add'); input.value = ''; } else toast(out.reply || 'Nothing to add in that.');
    } catch (e) { toast(e.message || 'That did not work.'); }
    smartBtn.disabled = false; mic.disabled = false;
  }
  const smartBtn = h('button.btn.ghost.small', { type: 'button', title: 'Let AI split a long note into tasks and events', onclick: () => input.value.trim() && smart(() => ai.parseText(input.value)) }, icon('spark', 16), 'Smart add');
  let rec = null;
  const mic = h('button.mic', { type: 'button', 'aria-label': 'Record a voice note', onclick: async () => {
    if (rec) { rec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); mic.classList.remove('rec'); const blob = new Blob(chunks, { type: rec.mimeType }); rec = null; smart(() => ai.parseAudio(blob)); };
      rec.start(); mic.classList.add('rec');
    } catch { toast('The microphone is not available here.'); }
  } }, icon('mic'));

  const more = h('div.grp', { style: { display: 'none' } },
    h('small', {}, 'Time and repeat'), h('div.row', {}, timeIn, repeatIn),
    h('small', { style: { marginTop: '12px' } }, 'Kind'), kind.el);
  const moreBtn = h('button.btn.ghost.small', { type: 'button', onclick: () => { more.style.display = ''; moreBtn.remove(); } }, 'More');

  const panel = sheet(h('div', {},
    h('div.row', { style: { flexWrap: 'nowrap' } }, input, ai.hasGemini() && mic, h('button.send', { type: 'button', 'aria-label': 'Add', onclick: save }, icon('check', 26))),
    preview, added,
    h('div.grp', {}, h('small', {}, 'When'), days, dateIn),
    h('div.grp', {}, h('small', {}, 'Area'), areas.el),
    h('div.grp', {}, h('small', {}, 'Size'), sizes.el),
    more,
    h('div.row', { style: { marginTop: '14px' } }, moreBtn, ai.hasAI() && smartBtn, h('div.grow'), h('button.btn.small', { type: 'button', onclick: closeSheet }, 'Close')),
    h('p.hint', {}, 'Tip: type the day and time, like “dentist fri 15:30” or “gym every weekday 7am”.')), { cls: 'composer' });
  drawDays();
  setTimeout(() => input.focus(), 60);
  return panel;
}

// ---------- Edit a task ----------
export function openEditor(task) {
  const st = { ...task };
  const title = h('input.in', { value: task.title, 'aria-label': 'Title' });
  const date = h('input.in', { type: 'date', value: task.date || '', 'aria-label': 'Day' });
  const time = h('input.in', { type: 'time', value: task.time || '', 'aria-label': 'Time' });
  const repeat = h('select.in', { 'aria-label': 'Repeat' }, [['', 'No repeat'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => h('option', { value: v, selected: (task.repeat || '') === v }, l)));
  const notes = h('textarea.in', { 'aria-label': 'Notes', placeholder: 'Notes' }, task.notes || '');
  const quick = h('div.chips', {}, [[today(), 'Today'], [addDays(today(), 1), 'Tomorrow'], [addDays(today(), 7), 'Next week'], ['', 'Someday']].map(([d, l]) =>
    h('button.chip', { type: 'button', onclick: () => { date.value = d; } }, l)));
  const save = () => {
    if (!title.value.trim()) return title.focus();
    store.put('tasks', { ...store.get('tasks', task.id), title: title.value.trim(), date: date.value || null, time: time.value || null, repeat: repeat.value || null, notes: notes.value.trim(), area: st.area, size: st.size });
    closeSheet();
  };
  sheet(h('form', { onsubmit: e => { e.preventDefault(); save(); } },
    h('h2', {}, 'Edit task'),
    h('label.f', {}, 'Title'), title,
    h('label.f', {}, 'When'), quick, h('div.row', { style: { marginTop: '8px' } }, h('div.grow', {}, date), h('div.grow', {}, time)),
    h('label.f', {}, 'Area'), chipRow(areaOptions(), st.area, v => { st.area = v; }, areaStyle).el,
    h('label.f', {}, 'Size'), chipRow(sizeOptions(), st.size || 'm', v => { st.size = v; }).el,
    h('label.f', {}, 'Repeat'), repeat,
    h('label.f', {}, 'Notes'), notes,
    h('div.row', { style: { marginTop: '18px' } },
      h('button.btn.danger.small', { type: 'button', onclick: () => { const old = store.remove('tasks', task.id); closeSheet(); toast('Task deleted', { action: { label: 'Undo', run: () => store.put('tasks', old) } }); } }, icon('trash', 16), 'Delete'),
      h('div.grow'), h('button.btn.ghost.small', { type: 'button', onclick: closeSheet }, 'Cancel'), h('button.btn.pink', { type: 'submit' }, 'Save'))));
}

// ---------- Edit an event ----------
export function openEventEditor(ev) {
  const title = h('input.in', { value: ev.title, 'aria-label': 'Title' });
  const date = h('input.in', { type: 'date', value: localDay(ev.start), 'aria-label': 'Day' });
  const from = h('input.in', { type: 'time', value: localTime(ev.start), 'aria-label': 'Starts' });
  const to = h('input.in', { type: 'time', value: localTime(ev.end || ev.start), 'aria-label': 'Ends' });
  const place = h('input.in', { value: ev.location || '', placeholder: 'Place', 'aria-label': 'Place' });
  const notes = h('textarea.in', { placeholder: 'Notes', 'aria-label': 'Notes' }, ev.notes || '');
  const save = () => {
    if (!title.value.trim() || !date.value) return;
    const s = new Date(`${date.value}T${from.value || '09:00'}:00`);
    let e = new Date(`${date.value}T${to.value || from.value || '10:00'}:00`);
    if (e <= s) e = new Date(s.getTime() + 3600e3);
    store.put('events', { ...store.get('events', ev.id), title: title.value.trim(), start: s.toISOString(), end: e.toISOString(), location: place.value.trim(), notes: notes.value.trim() });
    closeSheet();
  };
  sheet(h('form', { onsubmit: e => { e.preventDefault(); save(); } },
    h('h2', {}, 'Edit event'),
    h('label.f', {}, 'Title'), title,
    h('label.f', {}, 'Day'), date,
    h('div.row', {}, h('div.grow', {}, h('label.f', {}, 'Starts'), from), h('div.grow', {}, h('label.f', {}, 'Ends'), to)),
    h('label.f', {}, 'Place'), place,
    h('label.f', {}, 'Notes'), notes,
    h('div.row', { style: { marginTop: '18px' } },
      h('button.btn.danger.small', { type: 'button', onclick: () => { const old = store.remove('events', ev.id); closeSheet(); toast('Event deleted', { action: { label: 'Undo', run: () => store.put('events', old) } }); } }, icon('trash', 16), 'Delete'),
      h('div.grow'), h('button.btn.ghost.small', { type: 'button', onclick: closeSheet }, 'Cancel'), h('button.btn.pink', { type: 'submit' }, 'Save'))));
}
