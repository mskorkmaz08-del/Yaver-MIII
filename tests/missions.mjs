// Inventor missions: off until switched on, the Missions screen, ticking tasks (kept in kv,
// so they sync), the Study card, Ask opening the chat with the mission named, and the AI tools.
// Run with the site served on port 8765: node tests/missions.mjs  (SHOTS=1 saves screenshots)
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = 'http://localhost:8765/';
const shots = process.env.SHOTS ? 'tests/shots' : null;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failed++; };
const shot = async (page, name) => { if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: `${shots}/${name}.png` }); } };

for (const [label, device] of [['phone', devices['iPhone 13']], ['laptop', { viewport: { width: 1440, height: 900 } }]]) {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/localhost:8787|127\.0\.0\.1:8787|ERR_CONNECTION_REFUSED|Failed to load resource/.test(m.text() + m.location().url)) errors.push('console: ' + m.text()); });

  await page.goto(base);
  await page.waitForSelector('.sheet h2');
  await page.fill('input[name=userName]', 'Mustafa');
  await page.click('.sheet button[type=submit]');
  await page.waitForSelector('.preset-grid');
  await page.evaluate(() => { location.hash = 'study'; });
  await page.waitForSelector('.page-head h1');
  ok(await page.locator('[data-missions]').count() === 0, `${label}: missions stay hidden until switched on`);

  await page.goto(base + '?missions=1');
  await page.waitForSelector('details.mission');
  ok(await page.locator('details.mission').count() === 9, `${label}: ?missions switches them on and shows nine missions`);
  ok(await page.locator('details.mission[open]').count() === 1 && await page.locator('details.mission[open]').getAttribute('data-m') === '1', `${label}: mission 1 is open as the current one`);
  ok(await page.locator('details.mission[data-m="1"] [data-tick]').count() === 5, `${label}: mission 1 lists its five tasks`);
  await shot(page, `missions-${label}`);

  // tick every mission 1 task: it completes and mission 2 becomes current
  for (const id of ['m1-git', 'm1-shell', 'm1-env', 'm1-comp', 'm1-debug']) { await page.locator(`label:has(> [data-tick="${id}"])`).click(); await page.waitForTimeout(80); }
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => import('./js/db.js').then(db => db.setting('mission:m1-git', null)?.done === true)), `${label}: a tick is saved as a kv row (synced)`);
  ok(await page.locator('details.mission[data-m="1"]').evaluate(d => d.classList.contains('done') && d.open), `${label}: mission 1 shows done and stays open after the redraw`);
  ok(await page.locator('details.mission[data-m="2"]').evaluate(d => d.classList.contains('now')), `${label}: mission 2 becomes current`);
  // untick one
  await page.locator('label:has(> [data-tick="m1-debug"])').click();
  await page.waitForTimeout(200);
  ok(!(await page.locator('[data-tick="m1-debug"]').isChecked()) && await page.locator('details.mission[data-m="1"]').evaluate(d => d.classList.contains('now')), `${label}: unticking reopens the mission`);

  // Ask on a task opens the chat with the mission and task named, ready to type
  await page.locator('details.mission[data-m="1"]').evaluate(d => { d.open = true; });
  await page.click('[data-ask-task="m1-debug"]');
  await page.waitForTimeout(400);
  const draft = await page.inputValue('[data-input]');
  ok(draft === 'Mission 1 (Workbench), task "Debugging": ', `${label}: Ask fills the chat box with the mission and task (${JSON.stringify(draft)})`);
  await shot(page, `missions-ask-${label}`);
  await page.click('[data-close]').catch(() => {});

  // Study card
  await page.evaluate(() => { location.hash = 'study'; });
  await page.waitForSelector('[data-missions]');
  ok((await page.textContent('[data-missions]')).includes('Mission 1: Workbench'), `${label}: Study shows the current mission and next task`);
  await shot(page, `missions-study-${label}`);

  // the assistant's tools and context
  const r = await page.evaluate(async () => {
    const T = await import('./js/ai/tools.js'); const C = await import('./js/ai/claude.js');
    const all = await T.runTool('get_missions', {});
    const one = await T.runTool('tick_mission_task', { id: 'm1-debug' });
    const bad = await T.runTool('tick_mission_task', { id: 'nope' });
    return { n: all.missions.length, cur: all.current_mission, tasks: all.totals.tasks, one, bad, ctx: C.dynamicContext(), listed: T.toolDefinitions.some(t => t.name === 'get_missions') };
  });
  ok(r.n === 9 && r.cur === 1 && r.tasks === 43 && r.listed, `${label}: get_missions returns 9 missions, 43 tasks, current mission`);
  ok(r.one.mission === 1 && r.one.mission_progress.complete && r.one.next === null, `${label}: tick_mission_task finishes mission 1`);
  ok(!!r.bad.error, `${label}: an unknown task id is an error, not a crash`);
  ok(/on mission 2 \(Path planner\)/.test(r.ctx) && /3D printer/.test(r.ctx), `${label}: the assistant's context names the current mission and the setup`);

  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${label}: nothing scrolls sideways`);
  ok(errors.length === 0, `${label}: no script errors ${errors.join(' | ')}`);
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
