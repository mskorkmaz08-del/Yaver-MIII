// Optional AI: turns loose words, or a voice note, into tasks and events.
// Gemini handles text and audio; Claude handles text. Keys are typed on each device
// and never leave it except to go to their own provider.

import * as store from './store.js';
import { today } from './dates.js';

export const hasGemini = () => !!store.setting('geminiKey');
export const hasClaude = () => !!store.setting('claudeKey');
export const hasAI = () => hasGemini() || hasClaude();

export const ITEM_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['items', 'reply'],
  properties: {
    items: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['kind', 'title', 'date', 'time', 'minutes', 'repeat', 'area', 'size', 'notes'],
      properties: {
        kind: { type: 'string', enum: ['task', 'event'] },
        title: { type: 'string' },
        date: { type: ['string', 'null'], description: 'YYYY-MM-DD or null when no day was given' },
        time: { type: ['string', 'null'], description: 'HH:MM 24h or null' },
        minutes: { type: ['integer', 'null'] },
        repeat: { type: 'string', enum: ['none', 'daily', 'weekdays', 'weekly', 'monthly'] },
        area: { type: 'string', enum: ['body', 'mind', 'work', 'people', 'home', 'money'] },
        size: { type: 'string', enum: ['s', 'm', 'l'] },
        notes: { type: 'string' },
      } } },
    reply: { type: 'string' },
  },
};

export function prompt(now = new Date()) {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `You turn what the user says into to-do tasks and calendar events for their planner.
Now: ${now.toString()} (today is ${today()}, ${now.toLocaleDateString('en', { weekday: 'long' })}, time zone ${tz}).
Rules:
- One item per separate thing to do. Keep titles short and imperative, in the user's language.
- kind "event" when it happens at a set time with others or at a place (meeting, class, appointment, flight); otherwise "task".
- Resolve relative days ("tomorrow", "next Friday", "yarın") to YYYY-MM-DD. No day given: date null for tasks; events default to today.
- time is 24h HH:MM or null. minutes is the length for events (default 60) or null.
- area: body (health, sport, sleep), mind (study, reading), work, people (family, friends), home (chores, errands), money.
- size: s for a few minutes, m for normal, l for big efforts.
- notes: useful details only (place, link, who), else "".
- reply: one short friendly line in the user's language confirming what you added. If nothing to add, items is [] and reply answers briefly.`;
}

// ---------- Gemini ----------
const G = 'https://generativelanguage.googleapis.com/v1beta';
async function geminiModel() {
  const cached = store.setting('geminiModelPick');
  if (cached && Date.now() - cached.at < 7 * 864e5) return cached.model;
  let model = 'gemini-3.6-flash';
  try {
    const r = await fetch(`${G}/models?pageSize=200`, { headers: { 'x-goog-api-key': store.setting('geminiKey') } });
    if (r.ok) {
      const names = ((await r.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map(m => m.name.replace('models/', '')).filter(n => /^gemini-[\d.]+-flash(-\d+)?$/.test(n));
      const ver = n => parseFloat(n.match(/^gemini-([\d.]+)/)[1]);
      names.sort((a, b) => ver(b) - ver(a) || a.length - b.length);
      if (names[0]) model = names[0];
    }
  } catch { /* keep default */ }
  store.setSetting('geminiModelPick', { model, at: Date.now() });
  return model;
}

// Gemini's schema dialect wants "nullable" instead of type arrays.
function geminiSchema(s) {
  if (Array.isArray(s)) return s.map(geminiSchema);
  if (!s || typeof s !== 'object') return s;
  const out = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === 'additionalProperties') continue;
    if (k === 'type' && Array.isArray(v)) { out.type = v.find(t => t !== 'null'); out.nullable = true; }
    else out[k] = geminiSchema(v);
  }
  return out;
}

async function gemini(parts) {
  const model = await geminiModel();
  const r = await fetch(`${G}/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': store.setting('geminiKey') },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: prompt() }] },
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: geminiSchema(ITEM_SCHEMA) },
    }),
  });
  if (!r.ok) {
    if (r.status === 404) store.setSetting('geminiModelPick', null);
    const e = await r.json().catch(() => ({}));
    throw new Error(e.error?.message || `Gemini said ${r.status}`);
  }
  const j = await r.json();
  const text = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '{}';
  return JSON.parse(text);
}

// ---------- Claude ----------
let claudeClient = null;
async function claude(text) {
  if (!claudeClient) {
    const { default: Anthropic } = await import('../vendor/anthropic-sdk.js');
    claudeClient = new Anthropic({ apiKey: store.setting('claudeKey'), dangerouslyAllowBrowser: true, maxRetries: 2 });
  }
  const msg = await claudeClient.messages.create({
    model: 'claude-opus-5-5', max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ITEM_SCHEMA } },
    system: prompt(),
    messages: [{ role: 'user', content: text }],
  });
  if (msg.stop_reason === 'refusal') throw new Error('Claude declined this one.');
  const out = msg.content.find(b => b.type === 'text')?.text || '{}';
  return JSON.parse(out);
}

export function resetClients() { claudeClient = null; }

// Text in, items out. Prefers Claude for text when both keys exist.
export async function parseText(text) {
  if (hasClaude()) return claude(text);
  if (hasGemini()) return gemini([{ text }]);
  throw new Error('Add a Gemini or Claude key in Settings to use AI.');
}

// A recorded voice note (Blob) in, items out. Needs Gemini.
export async function parseAudio(blob) {
  if (!hasGemini()) throw new Error('Voice notes need a Gemini key (Settings).');
  const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
  return gemini([{ inlineData: { mimeType: (blob.type || 'audio/webm').split(';')[0], data: b64 } }, { text: 'This is a voice note. Transcribe it, then extract the items.' }]);
}
