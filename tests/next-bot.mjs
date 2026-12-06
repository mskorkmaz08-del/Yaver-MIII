// The Telegram bot service (bot/worker.js) against a pretend Telegram, Gemini and KV.
// Run: node tests/next-bot.mjs
import worker, { localNow, mediaOf } from '../bot/worker.js';

let failed = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };

const kv = new Map();
const KV = {
  get: async (k, t) => kv.has(k) ? (t === 'json' ? JSON.parse(kv.get(k)) : kv.get(k)) : null,
  put: async (k, v) => { kv.set(k, v); },
  delete: async k => { kv.delete(k); },
  list: async ({ prefix }) => ({ keys: [...kv.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })) }),
};
const env = { BOT_TOKEN: '1:test', APP_SECRET: 'secret-secret-secret', GEMINI_KEY: 'g', KV };
const sent = [], calls = [];
let geminiOut = { items: [], reply: '' }, lastGeminiBody = null, uploads = 0;
globalThis.fetch = async (url, opts = {}) => {
  url = String(url); calls.push(url);
  const J = (o, headers = {}) => new Response(JSON.stringify(o), { headers });
  if (url.includes('/sendMessage')) { sent.push(JSON.parse(opts.body)); return J({ ok: true }); }
  if (url.includes('/getFile')) { const id = JSON.parse(opts.body).file_id; return J({ ok: true, result: { file_path: 'f/' + id, file_size: id === 'big' ? 5e6 : 1000 } }); }
  if (url.includes('/file/bot')) return new Response(new Uint8Array(url.endsWith('big') ? 5e6 : 1000));
  if (url.includes('/getMe')) return J({ ok: true, result: { username: 'yaver_test_bot' } });
  if (url.includes('/getWebhookInfo')) return J({ ok: true, result: { url: kv.get('hook') || '' } });
  if (url.includes('/setWebhook')) { const b = JSON.parse(opts.body); kv.set('hook', b.url); kv.set('hooksecret', b.secret_token); return J({ ok: true }); }
  if (url.includes('api.telegram.org')) return J({ ok: true });
  if (url.endsWith('/upload/v1beta/files')) { uploads++; return J({}, { 'x-goog-upload-url': 'https://generativelanguage.googleapis.com/upload/session1' }); }
  if (url.endsWith('/upload/session1')) { await new Response(opts.body).arrayBuffer(); return J({ file: { name: 'files/abc', uri: 'https://g/files/abc', mimeType: 'video/mp4', state: 'ACTIVE' } }); }
  if (url.includes('/models?')) return J({ models: [{ name: 'models/gemini-3.8-flash', supportedGenerationMethods: ['generateContent'] }, { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }] });
  if (url.includes(':generateContent')) { lastGeminiBody = JSON.parse(opts.body); return J({ candidates: [{ content: { parts: [{ text: JSON.stringify(geminiOut) }] } }] }); }
  throw new Error('unexpected fetch ' + url);
};

const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const call = async (path, { method = 'GET', body, auth = env.APP_SECRET, headers = {} } = {}) => {
  const r = await worker.fetch(new Request('https://bot.example' + path, { method, body: body && JSON.stringify(body), headers: { ...(auth ? { authorization: 'Bearer ' + auth } : {}), ...headers } }), env, ctx);
  await Promise.all(waits.splice(0));
  return r;
};
const tgSend = (message, secret = env.APP_SECRET) => call('/telegram', { method: 'POST', auth: null, body: { message }, headers: { 'x-telegram-bot-api-secret-token': secret } });
const me = { chat: { id: 7, type: 'private' }, from: { id: 7, first_name: 'Mustafa' } };
const item = (o) => ({ kind: 'task', title: 'x', date: null, time: null, minutes: null, repeat: 'none', area: 'work', size: 'm', notes: '', ...o });

// --- the app's side needs the secret
ok((await call('/inbox', { auth: 'wrong' })).status === 401, 'wrong secret is refused');
ok((await call('/inbox', { auth: null })).status === 401, 'no secret is refused');
ok((await tgSend({ ...me, text: '/start' }, 'forged')).status === 403, 'a webhook call without Telegram\'s secret is refused');
ok(sent.length === 0 && !kv.has('owner'), 'the forged call changed nothing');

// --- setup and status
let st = await (await call('/status')).json();
ok(st.bot === 'yaver_test_bot' && st.webhook === false && st.owner === false && st.ai === true, 'status before setup');
ok((await (await call('/setup', { method: 'POST' })).json()).ok, 'setup points Telegram at the service');
ok(kv.get('hook') === 'https://bot.example/telegram' && kv.get('hooksecret') === env.APP_SECRET, 'webhook url and secret are set');
st = await (await call('/status')).json();
ok(st.webhook === true, 'status sees the webhook');

// --- ownership
await tgSend({ ...me, text: 'buy milk' });
ok(sent.length === 0, 'before Start, messages are ignored');
await tgSend({ ...me, text: '/start' });
ok(sent.length === 1 && /only listen to you/.test(sent[0].text), 'Start claims the bot');
await tgSend({ chat: { id: 99, type: 'private' }, from: { id: 99 }, text: '/start' });
await tgSend({ chat: { id: 99, type: 'private' }, from: { id: 99 }, text: 'steal' });
ok(sent.length === 1, 'a stranger gets no answer');
ok((await (await call('/inbox')).json()).entries.length === 0, 'and adds nothing');

// --- text becomes items
geminiOut = { items: [item({ title: 'Call the bank', date: '2026-12-07', time: '10:00', area: 'money' })], reply: 'Added.' };
await tgSend({ ...me, text: 'call the bank tomorrow 10am' });
let inbox = (await (await call('/inbox')).json()).entries;
ok(inbox.length === 1 && inbox[0].type === 'items' && inbox[0].items[0].title === 'Call the bank', 'text lands in the inbox as an item');
ok(/Call the bank \(2026-12-07 10:00\)/.test(sent.at(-1).text), 'the bot confirms what it added');
ok(lastGeminiBody.generationConfig.responseSchema && /gemini-3\.8-flash:/.test(calls.filter(c => c.includes(':generateContent')).at(-1)), 'asks the newest Flash model for structured output');

// --- voice note (small: sent inline) and video (large: uploaded)
geminiOut = { items: [item({ kind: 'event', title: 'Dentist', date: '2026-12-11', time: '15:30', minutes: 60, area: 'body' }), item({ title: 'Buy milk', area: 'home', size: 's' })], reply: 'Two things added.' };
await tgSend({ ...me, voice: { file_id: 'v1', file_size: 1000, mime_type: 'audio/ogg' } });
ok(lastGeminiBody.contents[0].parts[0].inlineData?.mimeType === 'audio/ogg', 'a voice note goes to Gemini as audio');
inbox = (await (await call('/inbox')).json()).entries;
ok(inbox.length === 2 && inbox[1].items.length === 2, 'a voice note can add several items');
await tgSend({ ...me, video_note: { file_id: 'big', file_size: 5e6 } });
ok(uploads === 1 && lastGeminiBody.contents[0].parts[0].fileData?.fileUri === 'https://g/files/abc', 'a large video note is uploaded, not inlined');
await tgSend({ ...me, video: { file_id: 'huge', file_size: 30e6 } });
ok(/over 20 MB/.test(sent.at(-1).text), 'a file over 20 MB gets a clear reply');
ok(mediaOf({ photo: [{ file_id: 'a' }, { file_id: 'b' }] }).id === 'b' && mediaOf({ text: 'hi' }) === null, 'picks the largest photo; plain text has no media');

// --- ack removes only what the app saved
const ids = (await (await call('/inbox')).json()).entries.map(e => e.id);
await call('/ack', { method: 'POST', body: { ids: [ids[0], '../owner'] } });
ok((await (await call('/inbox')).json()).entries.length === ids.length - 1 && kv.has('owner'), 'ack removes that entry and nothing else');

// --- snapshot, /today, done N
const today = localNow('Asia/Almaty').day;
await call('/snapshot', { method: 'POST', body: { tz: 'Asia/Almaty', level: 4, streak: 9, tasks: [{ id: 't1', title: 'Morning run', date: today, time: '07:30' }, { id: 't2', title: 'Read 20 pages', date: today, time: null }], events: [{ id: 'e1', title: 'Team sync', start: new Date().toISOString(), day: today }] } });
await tgSend({ ...me, text: '/today' });
ok(/1\. Morning run \(07:30\)/.test(sent.at(-1).text) && /2\. Read 20 pages/.test(sent.at(-1).text) && /Team sync/.test(sent.at(-1).text), '/today lists events and numbered tasks');
await tgSend({ ...me, text: 'done 2' });
inbox = (await (await call('/inbox')).json()).entries;
ok(inbox.some(e => e.type === 'done' && e.taskId === 't2') && /Done: Read 20 pages/.test(sent.at(-1).text), '"done 2" queues the tick for the app');
await tgSend({ ...me, text: 'done 9' });
ok(/do not have that number/.test(sent.at(-1).text), 'a wrong number is explained');

// --- reminders
const n = localNow('Asia/Almaty');
await call('/snapshot', { method: 'POST', body: { tz: 'Asia/Almaty', tasks: [{ id: 't5', title: 'Stretch', date: n.day, time: n.time }], events: [{ id: 'e2', title: 'Standup', start: new Date(Date.now() + 10 * 60e3).toISOString(), day: n.day }] } });
let before = sent.length;
await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
const texts = sent.slice(before).map(s => s.text).join('|');
ok(/⏰ Stretch/.test(texts) && /In 10 minutes: Standup/.test(texts), 'a due task and an event 10 minutes away are announced');
before = sent.length;
await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
ok(sent.length === before, 'and only once');

// --- without a Gemini key: text is kept as written, media is explained
delete env.GEMINI_KEY;
await tgSend({ ...me, text: 'water the plants friday' });
inbox = (await (await call('/inbox')).json()).entries;
ok(inbox.some(e => e.type === 'raw' && e.text === 'water the plants friday'), 'without AI, text is saved raw for the app to read');
await tgSend({ ...me, voice: { file_id: 'v2', file_size: 1000 } });
ok(/Gemini key/.test(sent.at(-1).text), 'without AI, a voice note gets an explanation');

ok(localNow('Europe/Istanbul', new Date('2026-12-06T22:30:00Z')).day === '2026-12-07', 'local day follows the time zone');
ok(!sent.some(s => s.chat_id !== 7), 'every message went to the owner only');

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
