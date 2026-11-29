// CVT inside Yaver M III: Health › CVT holds the trainer in the page with the app's look,
// the frame grows to fit, a workout takes the whole screen and hands back on finish, and
// the app's theme reaches the trainer. Phone and laptop, light and dark, no console errors.
// Run with the site served on port 8765: node tests/cvt-embed.mjs  (SHOTS=1 saves screenshots)
import { chromium, devices } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = 'http://localhost:8765/';
const shots = process.env.SHOTS ? 'tests/shots' : null;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`); if (!cond) failed++; };

for (const [name, device, scheme] of [['phone', devices['iPhone 13'], 'light'], ['laptop', { viewport: { width: 1400, height: 900 } }, 'dark']]) {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block', colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_CONNECTION_REFUSED|mediapipe|wasm|WebGL|GPU/i.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto(base);
  await page.waitForSelector('.sheet h2');
  await page.fill('input[name=userName]', 'Ada');
  await page.click('.sheet button[type=submit]');
  await page.waitForSelector('.preset-grid');
  await page.evaluate(() => { location.hash = 'cvt'; });
  await page.waitForSelector('iframe.cvt-frame');
  const f = page.frameLocator('iframe.cvt-frame');
  await f.locator('#btnStart').waitFor();
  await page.waitForTimeout(600);
  const inner = page.frames().find(x => x.url().includes('cvt/?embed'));
  ok(!!inner, `${name}: CVT runs inside the Health › CVT screen`);
  ok(await inner.evaluate(() => document.documentElement.classList.contains('embed')), `${name}: CVT knows it is embedded`);
  ok(!(await f.locator('.brand').isVisible()) && !(await f.locator('.back-home').isVisible()), `${name}: no separate header or back link inside the app`);
  ok(await f.locator('#tabs button[data-view=history]').isVisible(), `${name}: CVT's sections show as tabs on top`);
  const h = await page.$eval('iframe.cvt-frame', el => el.getBoundingClientRect().height);
  const ih = await inner.evaluate(() => document.getElementById('views').scrollHeight);
  ok(h >= ih, `${name}: the frame grows to fit its content (${Math.round(h)} ≥ ${ih})`);
  const bgs = await inner.evaluate(() => getComputedStyle(document.querySelector('.card')).backgroundColor);
  ok(scheme === 'dark' ? bgs === 'rgb(21, 24, 31)' : bgs === 'rgb(255, 255, 255)', `${name}: trainer cards follow the ${scheme} theme (${bgs})`);
  if (shots) await page.screenshot({ path: `${shots}/cvt-embed-${name}.png`, fullPage: true });

  // sub-tab inside
  await f.locator('#tabs button[data-view=guide]').click();
  await page.waitForTimeout(400);
  ok(await f.locator('#view-guide').isVisible(), `${name}: switching CVT's tabs works inside the app`);
  await f.locator('#tabs button[data-view=train]').click();

  // a demo workout takes the whole screen
  await f.locator('[data-src=demo]').click();
  await f.locator('#btnStart').click();
  await page.waitForFunction(() => document.body.classList.contains('cvt-full'), null, { timeout: 8000 }).catch(() => {});
  const full = await page.$eval('iframe.cvt-frame', el => { const r = el.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.x, y: r.y }; });
  const vp = page.viewportSize();
  ok(Math.abs(full.w - vp.width) < 2 && Math.abs(full.h - vp.height) < 2 && full.x === 0 && full.y === 0, `${name}: a workout fills the screen (${full.w}×${full.h} at ${full.x},${full.y})`);
  await page.waitForTimeout(1500);
  if (shots) await page.screenshot({ path: `${shots}/cvt-embed-${name}-training.png` });
  await f.locator('#btnFinish').click();
  await page.waitForTimeout(800);
  // summary sheet (demo) stays full screen until closed
  if (await f.locator('#sheet').isVisible()) {
    ok(await page.evaluate(() => document.body.classList.contains('cvt-full')), `${name}: the summary sheet keeps the whole screen`);
    await f.locator('#btnDiscard').click();
  }
  await page.waitForFunction(() => !document.body.classList.contains('cvt-full'), null, { timeout: 5000 }).catch(() => {});
  ok(!(await page.evaluate(() => document.body.classList.contains('cvt-full'))), `${name}: finishing hands the screen back to the app`);

  // theme from Settings reaches the trainer live
  await page.evaluate(() => { localStorage.setItem('yaverAccent', 'green'); });
  await inner.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'yaverAccent' })));
  ok(await inner.evaluate(() => document.documentElement.dataset.accent) === 'green', `${name}: the app's accent reaches CVT`);

  // a redraw from new data doesn't reload the trainer
  await inner.evaluate(() => { window.__alive = 1; });
  await page.evaluate(async () => { const db = await import('./js/db.js'); await db.put('cvtSessions', { id: 'x1', date: new Date().toISOString().slice(0, 10), start: new Date().toISOString(), end: new Date().toISOString(), sets: [{ exercise: 'push_up', reps: 5, score: 80 }] }); });
  await page.waitForTimeout(300);
  const still = page.frames().find(x => x.url().includes('cvt/?embed'));
  ok(await still.evaluate(() => window.__alive === 1), `${name}: new data doesn't restart the trainer`);

  ok(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${name}: no sideways scrolling`);
  ok(errors.length === 0, `${name}: no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await ctx.close();
}
await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
