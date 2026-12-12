// The new Yaver (next/) end to end: adding by typing, the parser, ticking off with XP,
// undo, repeats, Plan, Me, editing, themes, the Telegram inbox, and no console errors.
// Run with the site served on port 8765: node tests/next-app.mjs  (SHOTS=1 saves screenshots)
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = 'http://localhost:8765/next/';
const shots = process.env.SHOTS ? 'tests/shots' : null;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
let failed = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };
const shot = async (page, name) => { if (shots) { await page.waitForTimeout(350); await page.screenshot({ path: `${shots}/next-${name}.png` }); } };

async function open(device, { scheme = 'dark', path = '' } = {}) {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block', colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(base + path);
  await page.waitForSelector('.top');
  return { ctx, page, errors };
}
const tick = (page, title) => page.locator('.task, .hero', { hasText: title }).locator('.check').first().click();
const add = async (page, text) => { await page.fill('.composer .big', text); await page.press('.composer .big', 'Enter'); };
const tasks = page => page.evaluate(async () => { const s = await import('./js/store.js'); return s.all('tasks'); });
const events = page => page.evaluate(async () => { const s = await import('./js/store.js'); return s.all('events'); });
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };

// ---------- the parser on its own ----------
{
  const { ctx, page } = await open(devices['iPhone 13']);
  const p = (text) => page.evaluate(async t => { const d = await import('./js/dates.js'); return d.parseQuick(t, new Date(2026, 11, 6, 12, 0)); }, text); // Sunday 6 Dec 2026
  let r = await p('call mom tomorrow 6pm');
  ok(r.title === 'Call mom' && r.date === '2026-12-07' && r.time === '18:00' && r.kind === 'task', 'parser: "call mom tomorrow 6pm"');
  r = await p('dentist fri 15:30 for 45m');
  ok(r.title === 'Dentist' && r.date === '2026-12-11' && r.time === '15:30' && r.minutes === 45 && r.kind === 'event', 'parser: an event with a length');
  r = await p('gym every weekday 7am');
  ok(r.title === 'Gym' && r.repeat === 'weekdays' && r.time === '07:00', 'parser: repeats');
  r = await p('Buy 2 tickets');
  ok(r.title === 'Buy 2 tickets' && !r.date && !r.time, 'parser: a bare number is not a time');
  r = await p('report !!!');
  ok(r.title === 'Report' && r.size === 'l', 'parser: !!! means big');
  r = await p('toplantı yarın 14:00');
  ok(r.date === '2026-12-07' && r.time === '14:00' && r.kind === 'event', 'parser: Turkish day words');
  r = await p('pay rent 20 dec');
  ok(r.title === 'Pay rent' && r.date === '2026-12-20', 'parser: a date');
  r = await p('standup 9-9:30am');
  ok(r.time === '09:00' && r.minutes === 30 && r.kind === 'event', 'parser: a time range');
  r = await p('review in 3 days');
  ok(r.date === '2026-12-09' && r.title === 'Review', 'parser: "in 3 days"');
  await ctx.close();
}

// ---------- phone: empty app, add, finish, undo ----------
{
  const { ctx, page, errors } = await open(devices['iPhone 13']);
  ok(await page.locator('.empty').isVisible(), 'a new app starts with a clean slate');
  await shot(page, 'phone-empty');
  await page.click('.fab');
  await page.waitForSelector('.composer .big');
  await page.fill('.composer .big', 'call mom tomorrow 6pm');
  ok((await page.textContent('.preview')).includes('Tomorrow') && (await page.textContent('.preview')).includes('6:00'), 'the composer shows what it understood');
  ok(await page.locator('.chip.on', { hasText: 'People' }).count() === 1, 'and guesses the life area');
  await page.press('.composer .big', 'Enter');
  ok((await page.textContent('.added')).includes('Call mom'), 'Enter adds and keeps the composer open');
  await add(page, 'Write the report !!!');
  await add(page, 'Read 10 pages every day');
  await add(page, 'dentist today 23:30 for 20m');
  await page.click('.sheet .btn:has-text("Close")');
  await page.waitForSelector('.scrim', { state: 'detached' });
  let all = await tasks(page);
  ok(all.length === 3 && all.find(t => t.title === 'Call mom').date === day(1) && all.find(t => t.title === 'Call mom').time === '18:00', 'tasks are saved with their day and time');
  ok(all.find(t => t.title === 'Write the report').size === 'l' && all.find(t => t.title.startsWith('Read')).repeat === 'daily', 'size and repeat are saved');
  ok((await events(page)).length === 1, 'a timed thing with a length becomes an event');
  ok(await page.locator('.hero').isVisible(), 'Today shows the next thing up');
  await shot(page, 'phone-today');

  // finish from the list
  await tick(page, 'Read 10 pages');
  await page.waitForSelector('.burst');
  ok(true, 'ticking a task pops the burst');
  await page.waitForSelector('.toast.show');
  all = await tasks(page);
  ok(all.find(t => t.title === 'Read 10 pages' && t.done), 'the task is done');
  ok(all.some(t => t.title === 'Read 10 pages' && !t.done && t.date === day(1)), 'a repeating task comes back tomorrow');
  let xp = await page.evaluate(async () => (await import('./js/game.js')).totalXp());
  ok(xp === 25, `finishing a normal task gives 25 XP (got ${xp})`);
  ok((await page.textContent('.score .num')).startsWith('1/'), 'the day\'s number moves');

  // undo
  await page.click('.toast button');
  all = await tasks(page);
  xp = await page.evaluate(async () => (await import('./js/game.js')).totalXp());
  ok(xp === 0 && all.filter(t => t.title === 'Read 10 pages').length === 1 && !all[0].done, 'Undo takes the XP and the repeat back');

  // finish the big one from the hero: level 2 at 100 XP needs a few
  await tick(page, 'Write the report');
  await page.waitForFunction(async () => (await import('./js/game.js')).totalXp() >= 60);
  await page.waitForSelector('.toast.show');
  const badges = await page.evaluate(async () => Object.keys((await import('./js/game.js')).earned()));
  ok(badges.includes('first') && badges.includes('big'), 'badges are earned (first task, big task)');

  // reload: everything is still there
  await page.reload(); await page.waitForSelector('.top');
  ok((await tasks(page)).length === 3 && await page.evaluate(async () => (await import('./js/game.js')).totalXp()) >= 60, 'data survives a reload');

  // edit a task
  await page.locator('.task .body, .hero .grow', { hasText: 'Read 10 pages' }).first().click();
  await page.waitForSelector('.sheet h2:has-text("Edit task")');
  await page.fill('.sheet input[aria-label=Title]', 'Read 20 pages');
  await page.click('.sheet button[type=submit]');
  await page.waitForSelector('.scrim', { state: 'detached' });
  ok((await tasks(page)).some(t => t.title === 'Read 20 pages'), 'editing a task saves');

  // Plan
  await page.click('.tab[data-view=plan]');
  await page.waitForSelector('.week');
  ok(await page.locator('.week .day').count() === 7, 'Plan shows a week');
  await page.locator('.week .day', { has: page.locator('.pips i') }).filter({ hasNot: page.locator('.today') }).first().click().catch(() => {});
  await shot(page, 'phone-plan');
  await page.click('.navrow h2');
  ok(await page.locator('.week.month .day').count() === 42, 'and opens into a month');
  await page.click('.seg button:has-text("Someday")');
  ok(await page.locator('.task', { hasText: 'Write the report' }).count() === 0 && await page.locator('.empty, .task').count() > 0, 'Someday lists undated tasks');

  // Me
  await page.click('.tab[data-view=me]');
  await page.waitForSelector('.mecard');
  ok(await page.locator('.badge.got').count() >= 2 && await page.locator('.area').count() === 6, 'Me shows level, six areas and badges');
  await shot(page, 'phone-me');

  // Settings: theme
  await page.click('button[aria-label=Settings]');
  await page.click('.seg button:has-text("Light")');
  ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'the look switches to Light');
  await shot(page, 'phone-settings');
  await page.click('.sheet .btn:has-text("Done")');
  ok(errors.length === 0, 'no console errors on the phone' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------- level up ----------
{
  const { ctx, page, errors } = await open(devices['iPhone 13']);
  await page.evaluate(async () => { const s = await import('./js/store.js'); const d = await import('./js/dates.js'); s.put('logs', { at: new Date(Date.now() - 864e5).toISOString(), day: d.addDays(d.today(), -1), area: 'work', xp: 90, title: 'x' }); s.put('tasks', { title: 'Tip it over', date: d.today(), area: 'work', size: 'm', done: false }); });
  await tick(page, 'Tip it over');
  await page.waitForSelector('.levelup.show', { timeout: 5000 });
  ok((await page.textContent('.lu-num')).trim() === '2', 'crossing 100 XP shows the level-up card');
  ok(await page.locator('.lu-logo svg path').count() === 3, 'the level-up card shows the living logo with three blades at level 2');
  await page.click('.levelup');
  await page.waitForSelector('.levelup', { state: 'detached' });
  ok(await page.locator('.lvl .mark svg path').count() === 3, 'the top bar logo has grown to three blades');
  ok((await page.getAttribute('link[rel="icon"]', 'href')).startsWith('data:image/svg+xml'), 'the browser tab icon follows the level');
  await shot(page, 'phone-levelup');
  ok(errors.length === 0, 'no console errors on level up' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------- Telegram inbox, against a pretend bot service ----------
{
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  let acked = [], snapshot = null, auth = '';
  const entries = [
    { id: 'a1', at: new Date().toISOString(), type: 'items', items: [{ kind: 'task', title: 'Buy milk', date: day(0), time: null, minutes: null, repeat: 'none', area: 'home', size: 's', notes: '' }, { kind: 'event', title: 'Dentist', date: day(2), time: '15:30', minutes: 45, repeat: 'none', area: 'body', size: 'm', notes: 'Clinic' }] },
    { id: 'a2', at: new Date().toISOString(), type: 'raw', text: 'water the plants tomorrow' },
  ];
  await page.route('https://bot.example/**', async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    auth = req.headers().authorization || auth;
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (path === '/inbox') return route.fulfill({ json: { ok: true, entries: entries.filter(e => !acked.includes(e.id)) }, headers: cors });
    if (path === '/ack') { acked.push(...req.postDataJSON().ids); return route.fulfill({ json: { ok: true }, headers: cors }); }
    if (path === '/snapshot') { snapshot = req.postDataJSON(); return route.fulfill({ json: { ok: true }, headers: cors }); }
    if (path === '/status') return route.fulfill({ json: { ok: true, bot: 'yaver_test_bot', webhook: true, owner: true, ai: true }, headers: cors });
    return route.fulfill({ status: 404, headers: cors });
  });
  await page.goto(base); await page.waitForSelector('.top');
  await page.goto(base + '#me'); await page.click('button[aria-label=Settings]');
  await page.click('.set .btn:has-text("Set up")');
  await page.fill('input[aria-label="Bot service address"]', 'https://bot.example');
  await page.fill('input[aria-label=Secret]', 'my-long-secret');
  await page.click('.sheet .btn:has-text("Connect")');
  await page.waitForSelector('.pill.ok');
  ok((await page.textContent('.pill.ok')).includes('@yaver_test_bot'), 'Connect checks the bot service');
  await page.waitForFunction(async () => (await import('./js/store.js')).all('tasks').length === 2);
  const t = await tasks(page), e = await events(page);
  ok(t.find(x => x.title === 'Buy milk')?.source === 'telegram' && e[0]?.title === 'Dentist' && e[0].notes === 'Clinic', 'items sent to the bot arrive as tasks and events');
  ok(t.find(x => x.title === 'Water the plants')?.date === day(1), 'a raw message is read by the app\'s own parser');
  ok(acked.includes('a1') && acked.includes('a2') && auth === 'Bearer my-long-secret', 'the app confirms what it saved, with the secret');
  await page.waitForFunction(() => true); await page.waitForTimeout(300);
  ok(snapshot && snapshot.tz && snapshot.tasks.some(x => x.title === 'Buy milk'), 'the app tells the bot what is on today');
  const again = await page.evaluate(async () => (await import('./js/telegram.js')).sync());
  ok(again === 0 && (await tasks(page)).length === 2, 'collecting twice adds nothing twice');
  const backup = await page.evaluate(async () => JSON.stringify((await import('./js/store.js')).exportAll()));
  ok(!backup.includes('my-long-secret'), 'the secret stays out of backups');
  ok(errors.length === 0, 'no page errors with Telegram' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// ---------- demo data on a laptop and an iPad, both looks ----------
for (const [name, device, scheme] of [['desk-dark', { viewport: { width: 1280, height: 800 } }, 'dark'], ['desk-light', { viewport: { width: 1280, height: 800 } }, 'light'], ['ipad', devices['iPad Mini'], 'light']]) {
  const { ctx, page, errors } = await open(device, { scheme, path: '?demo' });
  await page.waitForSelector('.task');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: no sideways scroll`);
  await shot(page, name + '-today');
  await page.keyboard.press('n');
  await page.waitForSelector('.composer .big');
  ok(await page.waitForFunction(() => document.activeElement?.classList.contains('big'), null, { timeout: 2000 }).then(() => true, () => false), `${name}: N opens the composer with the cursor in it`);
  await page.keyboard.press('Escape');
  await page.goto(base + '?demo#me'); await page.waitForSelector('.mecard'); await shot(page, name + '-me');
  ok(errors.length === 0, `${name}: no console errors` + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
