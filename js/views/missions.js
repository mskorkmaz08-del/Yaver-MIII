// Missions: the inventor path. Nine missions of hands-on tasks, each ending with a demo.
// Tick tasks here or tell Yaver "done with A*"; Ask opens the chat with the mission named,
// so a question about a task reaches Yaver with its context (get_missions).
import * as M from '../missions.js';
import { html, raw, haptic, toast } from '../util.js';
import { icon } from '../icons.js';
import { openAssistant } from '../ai/assistant.js';

const hours = h => `${h}h`;
const opened = new Set();
let lastArg = null;

export function render(root, go, arg) {
  const tt = M.totals(), cur = M.current();
  if (arg !== lastArg || !opened.size) { opened.clear(); opened.add(arg ? Number(arg) : cur?.n); lastArg = arg; }

  root.innerHTML = html`
    <header class="page-head">
      <div><p class="path">Study</p><h1>Missions</h1></div>
      <button class="icon-btn" data-back aria-label="Back">${raw(icon('chevronLeft'))}</button>
    </header>

    <div class="stat-row">
      <div><b>${tt.missionsDone}/${tt.missions}</b><small>missions</small></div>
      <div><b>${tt.tasksDone}/${tt.tasks}</b><small>tasks</small></div>
      <div><b>${tt.hoursDone}/${tt.hours}h</b><small>hours of work</small></div>
    </div>
    <p class="small muted ms-intro">Each task is something to build or measure. Finish a mission with its demo, then retake that section of the <a href="${M.EXAM_URL}" target="_blank" rel="noopener">exam</a> (pass 80%). Stuck on anything: Ask.</p>

    ${raw(M.MISSIONS.map(m => {
      const p = M.progress(m);
      const state = p.complete ? 'done' : m === cur ? 'now' : '';
      return html`
      <details class="card mission ${raw(state)}" data-m="${m.n}" ${raw(opened.has(m.n) ? 'open' : '')}>
        <summary>
          <span class="ms-n">${m.n}</span>
          <span class="ms-main"><b>${m.name}</b><small>${p.done}/${p.total} tasks · ${hours(p.hours)}${raw(state === 'now' ? ' · <em>now</em>' : state === 'done' ? ' · done' : '')}</small></span>
          ${raw(icon('chevronDown'))}
        </summary>
        <div class="bar"><div style="width:${raw(Math.round((p.done / p.total) * 100))}%"></div></div>
        <p class="ms-demo"><span class="label">demo</span> ${m.demo}</p>
        ${raw(m.tasks.map(x => html`
          <div class="ms-task ${raw(M.isDone(x.id) ? 'done' : '')}">
            <label class="task"><input type="checkbox" data-tick="${x.id}" ${raw(M.isDone(x.id) ? 'checked' : '')}><span><b>${x.name}</b> <small>${hours(x.h)}</small><br>${x.text}</span></label>
            <button class="link-btn" data-ask-task="${x.id}" aria-label="Ask Yaver about ${x.name}">Ask</button>
          </div>`).join(''))}
        <div class="btn-row">
          <button class="btn ghost" data-ask="${m.n}">${raw(icon('chat'))} Ask about mission ${m.n}</button>
          <button class="btn ghost" data-start="${m.n}">${raw(icon('play'))} How do I start?</button>
        </div>
      </details>`;
    }).join(''))}

    <p class="small muted">Made from your inventor readiness exam. The full plan with parts and what was left out: <a href="${M.PLAN_URL}" target="_blank" rel="noopener">Inventor path</a>.</p>`;

  root.querySelector('[data-back]').onclick = () => go('study');
  root.querySelectorAll('details.mission').forEach(d => d.addEventListener('toggle', () => (d.open ? opened.add(Number(d.dataset.m)) : opened.delete(Number(d.dataset.m)))));
  root.querySelectorAll('[data-tick]').forEach(cb => (cb.onchange = async () => {
    haptic();
    const x = M.findTask(cb.dataset.tick), m = M.mission(x.mission);
    await M.setDone(x.id, cb.checked);
    if (cb.checked && M.progress(m).complete) toast(`Mission ${m.n} done. Show the demo, then retake its exam section.`, 4000);
  }));
  root.querySelectorAll('[data-ask]').forEach(b => (b.onclick = () => {
    const m = M.mission(b.dataset.ask);
    openAssistant('', { draft: `Mission ${m.n} (${m.name}): ` });
  }));
  root.querySelectorAll('[data-ask-task]').forEach(b => (b.onclick = () => {
    const x = M.findTask(b.dataset.askTask), m = M.mission(x.mission);
    openAssistant('', { draft: `Mission ${m.n} (${m.name}), task "${x.name}": ` });
  }));
  root.querySelectorAll('[data-start]').forEach(b => (b.onclick = () => {
    const m = M.mission(b.dataset.start), next = m.tasks.find(x => !M.isDone(x.id)) || m.tasks[0];
    openAssistant(`Mission ${m.n} (${m.name}), task "${next.name}": how do I start? Check get_missions, then give me only the first small step to do now on my Mac, with the exact commands or code to type. I'll come back when it's done.`);
  }));
}
