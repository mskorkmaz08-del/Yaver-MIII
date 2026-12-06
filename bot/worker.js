// Yaver's Telegram bot, as one Cloudflare Worker (free plan is enough).
//
// What it does
//   - Telegram sends every message you write to the bot here (a webhook).
//   - Text, voice notes, video notes, videos, audio and photos are read by Gemini and
//     turned into tasks and calendar events. They wait in an inbox (Workers KV) until
//     the Yaver app collects them, usually within seconds of opening it.
//   - /today lists what is on your plate; "done 2" ticks the second one off.
//   - Every minute it checks whether something with a time is due and reminds you, and
//     at 08:00 your time it sends the day's list.
//
// What it needs (Settings > Variables in the Cloudflare dashboard; see README.md)
//   BOT_TOKEN   secret   the token @BotFather gave you
//   APP_SECRET  secret   any long password you make up; the app uses it to talk to this service
//   GEMINI_KEY  secret   optional; without it only text works, and the app reads days and times
//   KV          binding  a Workers KV namespace
//
// Only the first person to press Start in the bot can use it; everyone else is ignored.

const TG = 'https://api.telegram.org';
const GEM = 'https://generativelanguage.googleapis.com';
const INLINE_MAX = 1536 * 1024;         // larger files go through Gemini's file upload
const FILE_MAX = 20 * 1024 * 1024;      // Telegram lets bots download up to 20 MB

const SCHEMA = {
  type: 'object', required: ['items', 'reply'],
  properties: {
    items: { type: 'array', items: { type: 'object', required: ['kind', 'title', 'date', 'time', 'minutes', 'repeat', 'area', 'size', 'notes'], properties: {
      kind: { type: 'string', enum: ['task', 'event'] },
      title: { type: 'string' },
      date: { type: 'string', nullable: true, description: 'YYYY-MM-DD, or null when no day was given' },
      time: { type: 'string', nullable: true, description: 'HH:MM 24h, or null' },
      minutes: { type: 'integer', nullable: true },
      repeat: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly'] },
      area: { type: 'string', enum: ['body', 'mind', 'work', 'people', 'home', 'money'] },
      size: { type: 'string', enum: ['s', 'm', 'l'] },
      notes: { type: 'string' },
    } } },
    reply: { type: 'string' },
  },
};

// ---------- small helpers ----------
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...CORS } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400' };
const kvGet = async (env, key, fallback) => { const v = await env.KV.get(key, 'json'); return v ?? fallback; };
const kvPut = (env, key, value) => env.KV.put(key, JSON.stringify(value));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function safeEqual(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// The local date and time in the owner's time zone, as plain strings.
export function localNow(tz, at = new Date()) {
  let parts;
  try { parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'long' }).formatToParts(at); }
  catch { return localNow('UTC', at); }
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, weekday: p.weekday };
}

async function tg(env, method, body) {
  const r = await fetch(`${TG}/bot${env.BOT_TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  return r.json().catch(() => ({ ok: false, description: `Telegram answered ${r.status}` }));
}
const say = (env, chat, text, extra = {}) => tg(env, 'sendMessage', { chat_id: chat, text, ...extra });

// ---------- Gemini ----------
function systemPrompt(tz) {
  const n = localNow(tz);
  return `You turn what the user says into to-do tasks and calendar events for their planner.
Now it is ${n.weekday} ${n.day} ${n.time} in the user's time zone (${tz || 'UTC'}).
Rules:
- One item per separate thing to do. Short imperative titles, in the user's language.
- kind "event" when it happens at a set time with others or at a place (meeting, class, appointment, flight); otherwise "task".
- Resolve relative days ("tomorrow", "next Friday", "yarın", "завтра") to YYYY-MM-DD. No day given: date null for tasks; events default to today.
- time is 24h HH:MM or null. minutes is the length for events (default 60), else null.
- area: body (health, sport, sleep), mind (study, reading), work, people (family, friends), home (chores, errands), money.
- size: s for a few minutes, m for normal, l for big efforts.
- notes: useful details only (place, link, who), else "".
- For audio, video or photos: first understand what is said or shown, then extract the items.
- reply: one short friendly line in the user's language saying what you added. If there is nothing to add, items is [] and reply answers briefly.`;
}

async function geminiModel(env) {
  const cached = await kvGet(env, 'model');
  if (cached && Date.now() - cached.at < 7 * 864e5) return cached.model;
  let model = 'gemini-3.6-flash';
  try {
    const r = await fetch(`${GEM}/v1beta/models?pageSize=200`, { headers: { 'x-goog-api-key': env.GEMINI_KEY } });
    if (r.ok) {
      const names = ((await r.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace('models/', '')).filter(n => /^gemini-[\d.]+-flash(-\d+)?$/.test(n));
      const ver = n => parseFloat(n.match(/^gemini-([\d.]+)/)[1]);
      names.sort((a, b) => ver(b) - ver(a) || a.length - b.length);
      if (names[0]) model = names[0];
    }
  } catch { /* keep the default */ }
  await kvPut(env, 'model', { model, at: Date.now() });
  return model;
}

async function gemini(env, parts, tz) {
  const model = await geminiModel(env);
  const r = await fetch(`${GEM}/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: systemPrompt(tz) }] }, contents: [{ role: 'user', parts }], generationConfig: { responseMimeType: 'application/json', responseSchema: SCHEMA } }),
  });
  if (!r.ok) {
    if (r.status === 404) await env.KV.delete('model');
    const e = await r.json().catch(() => ({}));
    throw new Error(e.error?.message || `Gemini answered ${r.status}`);
  }
  const j = await r.json();
  const text = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('') || '{"items":[],"reply":""}';
  return JSON.parse(text);
}

function toBase64(buf) {
  const bytes = new Uint8Array(buf); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// Hand a larger file to Gemini's file store (the bytes stream straight through), then wait until it is ready.
async function geminiUpload(env, body, mime, size) {
  const start = await fetch(`${GEM}/upload/v1beta/files`, { method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_KEY, 'x-goog-upload-protocol': 'resumable', 'x-goog-upload-command': 'start', 'x-goog-upload-header-content-length': String(size), 'x-goog-upload-header-content-type': mime, 'content-type': 'application/json' }, body: JSON.stringify({ file: { display_name: 'telegram' } }) });
  const to = start.headers.get('x-goog-upload-url');
  if (!start.ok || !to) throw new Error('Gemini did not accept the file.');
  const up = await fetch(to, { method: 'POST', headers: { 'content-length': String(size), 'x-goog-upload-offset': '0', 'x-goog-upload-command': 'upload, finalize' }, body });
  if (!up.ok) throw new Error('Uploading the file to Gemini failed.');
  let file = (await up.json()).file;
  for (let i = 0; i < 20 && file.state === 'PROCESSING'; i++) {
    await new Promise(r => setTimeout(r, 1500));
    file = await (await fetch(`${GEM}/v1beta/${file.name}`, { headers: { 'x-goog-api-key': env.GEMINI_KEY } })).json();
  }
  if (file.state && file.state !== 'ACTIVE') throw new Error('Gemini could not read that file.');
  return { fileData: { mimeType: file.mimeType || mime, fileUri: file.uri } };
}

// The media in a Telegram message, if any: which file, and what kind it is.
export function mediaOf(m) {
  if (m.voice) return { id: m.voice.file_id, size: m.voice.file_size, mime: m.voice.mime_type || 'audio/ogg', what: 'voice note' };
  if (m.video_note) return { id: m.video_note.file_id, size: m.video_note.file_size, mime: 'video/mp4', what: 'video note' };
  if (m.video) return { id: m.video.file_id, size: m.video.file_size, mime: m.video.mime_type || 'video/mp4', what: 'video' };
  if (m.audio) return { id: m.audio.file_id, size: m.audio.file_size, mime: m.audio.mime_type || 'audio/mpeg', what: 'audio' };
  if (m.photo?.length) { const p = m.photo[m.photo.length - 1]; return { id: p.file_id, size: p.file_size, mime: 'image/jpeg', what: 'photo' }; }
  if (m.document && /^(audio|video|image)\//.test(m.document.mime_type || '')) return { id: m.document.file_id, size: m.document.file_size, mime: m.document.mime_type, what: 'file' };
  return null;
}

async function mediaPart(env, media) {
  if ((media.size || 0) > FILE_MAX) throw new Error('That file is over 20 MB, which is more than Telegram lets a bot download. Try a shorter one.');
  const info = await tg(env, 'getFile', { file_id: media.id });
  if (!info.ok) throw new Error('Telegram would not hand over that file.');
  const res = await fetch(`${TG}/file/bot${env.BOT_TOKEN}/${info.result.file_path}`);
  if (!res.ok) throw new Error('Downloading the file from Telegram failed.');
  const size = info.result.file_size || media.size || 0;
  if (size && size <= INLINE_MAX) return { inlineData: { mimeType: media.mime, data: toBase64(await res.arrayBuffer()) } };
  if (!size) { const buf = await res.arrayBuffer(); return buf.byteLength <= INLINE_MAX ? { inlineData: { mimeType: media.mime, data: toBase64(buf) } } : geminiUpload(env, buf, media.mime, buf.byteLength); }
  return geminiUpload(env, res.body, media.mime, size);
}

// ---------- inbox ----------
// Each entry is its own KV key, so a new message can never be lost to an app collecting at the same moment.
async function pushInbox(env, entry) {
  const id = uid();
  await env.KV.put('in:' + id, JSON.stringify({ id, at: new Date().toISOString(), ...entry }), { expirationTtl: 60 * 86400 });
}
async function readInbox(env) {
  const { keys = [] } = await env.KV.list({ prefix: 'in:', limit: 100 });
  const entries = (await Promise.all(keys.map(k => env.KV.get(k.name, 'json')))).filter(Boolean);
  return entries.sort((a, b) => a.at < b.at ? -1 : 1);
}

function describe(items) {
  return items.map(it => {
    const when = [it.date, it.time].filter(Boolean).join(' ');
    return `${it.kind === 'event' ? '📅' : '✅'} ${it.title}${when ? ` (${when})` : ''}`;
  }).join('\n');
}

function agenda(snap, tz) {
  const n = localNow(tz);
  const tasks = (snap.tasks || []).filter(t => !t.date || t.date <= n.day);
  const events = (snap.events || []).filter(e => e.day === n.day);
  if (!tasks.length && !events.length) return { text: 'Nothing on your list for today. Send me something to add.', tasks };
  const lines = [];
  if (events.length) lines.push('📅 Today', ...events.map(e => `• ${localNow(tz, new Date(e.start)).time} ${e.title}`), '');
  if (tasks.length) lines.push('✅ To do', ...tasks.map((t, i) => `${i + 1}. ${t.title}${t.time ? ` (${t.time})` : ''}${t.date && t.date < n.day ? ' ⏰' : ''}`), '', 'Reply "done 1" to tick one off.');
  return { text: lines.join('\n'), tasks };
}

// ---------- a message from Telegram ----------
async function onMessage(env, m) {
  const chat = m.chat?.id;
  if (!chat || m.chat.type !== 'private') return;
  let owner = await kvGet(env, 'owner');
  const text = (m.text || m.caption || '').trim();

  if (!owner) {
    if (!/^\/start\b/.test(text)) return;
    owner = { chat, user: m.from?.id, name: m.from?.first_name || '' };
    await kvPut(env, 'owner', owner);
    return say(env, chat, `Hi ${owner.name || 'there'}! I am your Yaver bot, and now I only listen to you.\n\nSend me anything you need to do, as text, a voice note or a video note, and it goes to your tasks or calendar.\n\n/today shows your day.`);
  }
  if (owner.chat !== chat) return;   // not the owner: say nothing

  const snap = await kvGet(env, 'snapshot', {});
  const tz = snap.tz || 'UTC';

  if (/^\/start\b/.test(text) || /^\/help\b/.test(text)) return say(env, chat, 'Send me a task, a voice note or a video note and I add it to Yaver.\n\n/today  your day\ndone 2  tick off task 2 from /today');
  if (/^\/today\b/.test(text)) { const a = agenda(snap, tz); await kvPut(env, 'lastList', a.tasks.map(t => ({ id: t.id, title: t.title }))); return say(env, chat, a.text); }

  const done = text.match(/^(?:\/?done|bitti|готово)\s+(\d+)$/i);
  if (done) {
    const list = await kvGet(env, 'lastList', []);
    const t = list[Number(done[1]) - 1];
    if (!t) return say(env, chat, 'I do not have that number. Send /today first.');
    await pushInbox(env, { type: 'done', taskId: t.id });
    snap.tasks = (snap.tasks || []).filter(x => x.id !== t.id);
    await kvPut(env, 'snapshot', snap);
    return say(env, chat, `Done: ${t.title} 💥 XP lands when you open Yaver.`);
  }

  const media = mediaOf(m);
  if (!text && !media) return say(env, chat, 'I can read text, voice notes, video notes, videos and photos.');

  if (!env.GEMINI_KEY) {
    if (media && !text) return say(env, chat, `I need a Gemini key to understand a ${media.what}. Add GEMINI_KEY to the bot service, or send it as text.`);
    await pushInbox(env, { type: 'raw', text });
    return say(env, chat, `Added: ${text}`);
  }

  tg(env, 'sendChatAction', { chat_id: chat, action: 'typing' });
  try {
    const parts = [];
    if (media) parts.push(await mediaPart(env, media));
    parts.push({ text: text || `This is a ${media.what}. Extract the items.` });
    const out = await gemini(env, parts, tz);
    const items = (out.items || []).filter(i => i && i.title);
    if (!items.length) return say(env, chat, out.reply || 'I did not find anything to add in that.');
    await pushInbox(env, { type: 'items', items });
    return say(env, chat, `${out.reply ? out.reply + '\n\n' : ''}${describe(items)}`);
  } catch (e) {
    if (text) { await pushInbox(env, { type: 'raw', text }); return say(env, chat, `Saved as written (the AI step failed: ${e.message}).`); }
    return say(env, chat, `Sorry, that did not work: ${e.message}`);
  }
}

// ---------- reminders (runs every minute) ----------
async function onTick(env) {
  const owner = await kvGet(env, 'owner');
  if (!owner) return;
  const snap = await kvGet(env, 'snapshot');
  if (!snap) return;
  const tz = snap.tz || 'UTC', n = localNow(tz);
  const sent = await kvGet(env, 'sent', {});
  const out = [];
  const once = key => { if (sent[key]) return false; sent[key] = Date.now(); return true; };

  for (const t of snap.tasks || []) if (t.date === n.day && t.time === n.time && once(`t:${t.id}:${t.date}:${t.time}`)) out.push(`⏰ ${t.title}`);
  const soon = localNow(tz, new Date(Date.now() + 10 * 60e3));
  for (const e of snap.events || []) { const s = localNow(tz, new Date(e.start)); if (s.day === soon.day && s.time === soon.time && once(`e:${e.id}:${e.start}`)) out.push(`📅 In 10 minutes: ${e.title}`); }
  if (n.time === '08:00' && once(`am:${n.day}`)) { const a = agenda(snap, tz); await kvPut(env, 'lastList', a.tasks.map(t => ({ id: t.id, title: t.title }))); out.push(`Good morning! 🔥 ${snap.streak || 0}-day streak, level ${snap.level || 1}.\n\n${a.text}`); }

  if (!out.length) return;
  for (const k of Object.keys(sent)) if (Date.now() - sent[k] > 3 * 864e5) delete sent[k];
  await kvPut(env, 'sent', sent);
  for (const text of out) await say(env, owner.chat, text);
}

// ---------- routes ----------
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (!env.BOT_TOKEN || !env.APP_SECRET || !env.KV) return json({ ok: false, error: 'The bot service is missing BOT_TOKEN, APP_SECRET or the KV binding.' }, 500);

    // Telegram's webhook. Telegram proves itself with the secret we gave it in /setup.
    if (url.pathname === '/telegram' && req.method === 'POST') {
      if (!safeEqual(req.headers.get('x-telegram-bot-api-secret-token'), env.APP_SECRET)) return new Response('no', { status: 403 });
      const update = await req.json().catch(() => null);
      if (update?.message) ctx.waitUntil(onMessage(env, update.message).catch(e => console.error('message failed', e)));
      return new Response('ok');
    }

    if (url.pathname === '/') return new Response('Yaver bot service is running.', { headers: CORS });

    // Everything else is for the app, and needs the secret.
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!safeEqual(auth, env.APP_SECRET)) return json({ ok: false, error: 'Wrong secret.' }, 401);

    if (url.pathname === '/status') {
      const [me, hook, owner] = await Promise.all([tg(env, 'getMe'), tg(env, 'getWebhookInfo'), kvGet(env, 'owner')]);
      return json({ ok: !!me.ok, bot: me.result?.username || null, webhook: hook.result?.url === `${url.origin}/telegram`, owner: !!owner, ai: !!env.GEMINI_KEY, error: me.ok ? undefined : 'Telegram rejected the bot token.' });
    }
    if (url.pathname === '/setup' && req.method === 'POST') {
      const r = await tg(env, 'setWebhook', { url: `${url.origin}/telegram`, secret_token: env.APP_SECRET, allowed_updates: ['message'], drop_pending_updates: false });
      await tg(env, 'setMyCommands', { commands: [{ command: 'today', description: 'Your day' }, { command: 'help', description: 'What I can do' }] });
      return json({ ok: !!r.ok, error: r.ok ? undefined : r.description }, r.ok ? 200 : 502);
    }
    if (url.pathname === '/inbox' && req.method === 'GET') return json({ ok: true, entries: await readInbox(env) });
    if (url.pathname === '/ack' && req.method === 'POST') {
      const { ids = [] } = await req.json().catch(() => ({}));
      await Promise.all(ids.slice(0, 100).filter(id => /^[a-z0-9]+$/.test(id)).map(id => env.KV.delete('in:' + id)));
      return json({ ok: true });
    }
    if (url.pathname === '/snapshot' && req.method === 'POST') {
      const s = await req.json().catch(() => null);
      if (!s || typeof s !== 'object') return json({ ok: false, error: 'Bad snapshot.' }, 400);
      await kvPut(env, 'snapshot', { tz: String(s.tz || 'UTC'), tasks: (s.tasks || []).slice(0, 200), events: (s.events || []).slice(0, 200), level: s.level || 1, streak: s.streak || 0 });
      return json({ ok: true });
    }
    if (url.pathname === '/owner' && req.method === 'POST') { await env.KV.delete('owner'); return json({ ok: true }); }
    return json({ ok: false, error: 'Not found.' }, 404);
  },

  async scheduled(event, env, ctx) { ctx.waitUntil(onTick(env).catch(e => console.error('tick failed', e))); },
};
