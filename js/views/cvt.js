// CVT, the computer vision trainer, as a Health tab (Yaver M III). The camera app itself
// is cvt/ (CaliCoach from Yaver Mark II, renamed); this screen holds it and shows what
// it recorded: progress per exercise, form score trend, the one fault to fix, the next
// step, and push / pull / legs / core balance (all from js/cvt.js).
import * as CV from '../cvt.js';
import { html, raw, fmtDay, toast } from '../util.js';
import { icon } from '../icons.js';
import { openAssistant } from '../ai/assistant.js';
import { healthTabs, wireHealthTabs } from './health.js';

let loaded = false;
let frame = null, onMsg = null, summaryEl = null, goRef = null;

// The trainer itself runs inside this screen (cvt/?embed): its own tabs sit on top as pills,
// the frame grows to fit, and while training (or with a sheet open) it fills the screen.
// The page is drawn once per visit, so a redraw never restarts a workout; new data only
// redraws the summary below (update(), called by the app instead of a full redraw).
export function render(root, go) {
  goRef = go;
  if (!loaded) { loaded = true; CV.refresh().then(n => { if (n) toast(`${n} CVT workout${n === 1 ? '' : 's'} added`); }).catch(() => {}); }
  if (frame && root.contains(frame)) { update(); return; }

  root.innerHTML = html`
    <header class="page-head">
      <div><p class="path">Health <b>·</b> CVT</p><h1>Computer vision trainer</h1></div>
      <div class="head-btns"><a class="icon-btn" href="${CV.APP_PATH}" target="_blank" rel="noopener" aria-label="Open CVT on its own">${raw(icon('external'))}</a></div>
    </header>
    ${raw(healthTabs('cvt'))}
    <section class="cvt-frame-wrap"><iframe class="cvt-frame" title="CVT, the computer vision trainer" src="${CV.APP_PATH}?embed=1" allow="camera; microphone; fullscreen; screen-wake-lock" loading="eager"></iframe></section>
    <div class="cvt-summary"></div>`;

  wireHealthTabs(root, go);
  frame = root.querySelector('.cvt-frame');
  summaryEl = root.querySelector('.cvt-summary');
  update();

  removeEventListener('message', onMsg);
  onMsg = e => {
    if (e.origin !== location.origin || e.source !== frame?.contentWindow || !e.data?.cvt) return;
    const m = e.data;
    if (m.type === 'height') frame.style.height = `${Math.max(320, m.h)}px`;
    if (m.type === 'full') {
      document.body.classList.toggle('cvt-full', m.on);
      if (!m.on) CV.refresh().catch(() => {});
    }
    if (m.type === 'saved') CV.refresh().then(n => { if (n) toast(`Workout added to Health`); }).catch(() => {});
  };
  addEventListener('message', onMsg);
}

export function cleanup() {
  removeEventListener('message', onMsg);
  onMsg = null; frame = null; summaryEl = null;
  document.body.classList.remove('cvt-full');
}

/** Redraw what CVT recorded: balance, and progress, the next step and faults per exercise. */
export function update() {
  if (!summaryEl) return;
  const list = CV.all();
  const ws = CV.workouts();
  const bal = CV.balance(14);
  const totalBal = Object.values(bal).reduce((a, b) => a + b, 0);
  summaryEl.innerHTML = list.length ? html`
    <div class="cvt-sec"><h2>Your training</h2><span class="small muted">${ws.length} workout${ws.length === 1 ? '' : 's'} in all</span></div>
    <section class="card">
      <div class="card-head"><p class="label">last 14 days</p></div>
      ${raw(totalBal ? html`<div class="cvt-bal">${raw(['push', 'pull', 'legs', 'core'].map(k => html`<div><small>${k}</small><b class="mono">${bal[k]}</b><span class="bar"><i style="width:${raw(((bal[k] / Math.max(1, ...Object.values(bal))) * 100).toFixed(0))}%"></i></span></div>`).join(''))}</div>
        ${raw(bal.push > 2 * Math.max(1, bal.pull) ? '<p class="small">Much more pushing than pulling: add rows or pull-ups to keep the shoulders balanced.</p>' : '')}` : '<p class="small muted">No workouts in the last two weeks.</p>')}
    </section>
    <div class="cvt-ex-grid">
    ${raw(list.map(e => html`<section class="card cvt-ex">
      <div class="card-head"><p class="label">${e.name}</p><span class="chip-tag">${e.next.kind === 'progress' ? 'Ready to progress' : e.next.kind === 'form' ? 'Fix form' : e.next.kind === 'regress' ? 'Easier variation' : 'Build'}</span></div>
      <div class="macro-grid"><div><small>Form</small><b class="mono">${e.lastScore}</b></div><div><small>Best set</small><b class="mono">${e.lastBestSet} ${e.unit}</b></div><div><small>Sessions</small><b class="mono">${e.sessions}</b></div><div><small>Trend</small><b class="mono">${e.trend == null ? '—' : `${e.trend > 0 ? '+' : ''}${e.trend}`}</b></div></div>
      <p class="small">${e.next.text}</p>
      ${raw(e.faults.length ? html`<p class="small muted">Faults lately: ${e.faults.map(f => `${f.label}${f.share != null ? ` ${f.share}%` : ''}`).join(' · ')}</p>` : '')}
      <p class="small muted">Last ${fmtDay(e.last)}.</p>
    </section>`).join(''))}
    </div>
    <div class="btn-row"><button class="btn ghost" data-ai>${raw(icon('sparkle'))} Plan my next two weeks</button></div>`
    : html`<p class="small muted cvt-note">Workouts you save here count as active minutes in Health, light the muscle map in Body and are readable by the assistant. Ones from the old CaliCoach in this browser come in too.</p>`;
  summaryEl.querySelector('[data-ai]')?.addEventListener('click', () => openAssistant('Look at my CVT training (get_cvt) and my health goals (get_health). Name the one fault to fix first, then plan my next two weeks: days, exercises, sets, reps and the variation for each.'));
}
