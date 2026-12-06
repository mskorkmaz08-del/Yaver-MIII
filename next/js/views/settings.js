// Settings: a short list. Look, name, AI keys, Telegram, backup.

import { h, icon, sheet, closeSheet, toast } from '../ui.js';
import * as store from '../store.js';
import * as tg from '../telegram.js';
import * as ai from '../ai.js';

export function applyTheme() {
  const pref = localStorage.getItem('yaverLook') || 'auto';
  const theme = pref === 'light' || (pref === 'auto' && matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#f3f6fb' : '#080b11');
}

const seg = (options, value, onPick) => {
  const el = h('div.seg');
  const draw = v => el.replaceChildren(...options.map(([val, label]) => h('button' + (val === v ? '.on' : ''), { type: 'button', 'aria-pressed': String(val === v), onclick: () => { onPick(val); draw(val); } }, label)));
  draw(value); return el;
};
const row = (title, sub, control) => h('div.set', {}, h('div', {}, h('b', {}, title), sub && h('small', {}, sub)), control);
const keyField = (id, placeholder) => {
  const input = h('input.in', { type: 'password', placeholder, value: store.setting(id, '') || '', autocomplete: 'off', 'aria-label': placeholder,
    onchange: () => { store.setSetting(id, input.value.trim()); ai.resetClients(); toast(input.value.trim() ? 'Saved on this device' : 'Removed'); } });
  return input;
};

export function openSettings() {
  const name = h('input.in', { value: store.setting('name', '') || '', placeholder: 'Your name', 'aria-label': 'Your name', style: { maxWidth: '180px' }, onchange: () => store.setSetting('name', name.value.trim()) });
  const file = h('input', { type: 'file', accept: 'application/json', style: { display: 'none' }, onchange: async () => {
    try { store.importAll(JSON.parse(await file.files[0].text())); toast('Backup restored'); } catch { toast('That file is not a Yaver backup.'); }
  } });
  sheet(h('div', {},
    h('h2', {}, 'Settings'),
    row('Look', 'Dark, light, or follow the device', seg([['auto', 'Auto'], ['dark', 'Dark'], ['light', 'Light']], localStorage.getItem('yaverLook') || 'auto', v => { localStorage.setItem('yaverLook', v); applyTheme(); })),
    row('Sounds', 'A soft tone when you finish something', seg([[true, 'On'], [false, 'Off']], JSON.parse(localStorage.getItem('yaverSound') ?? 'true'), v => localStorage.setItem('yaverSound', JSON.stringify(v)))),
    row('Name', null, name),
    row('Telegram bot', tg.configured() ? 'Connected. Send it tasks, voice and video notes.' : 'Send tasks, voice and video notes from Telegram', h('button.btn.small', { onclick: openTelegram }, tg.configured() ? 'Manage' : 'Set up')),
    h('label.f', {}, 'Gemini key (voice notes and Smart add)'), keyField('geminiKey', 'Gemini API key'),
    h('p.hint', {}, 'Free from ', h('a', { href: 'https://aistudio.google.com/apikey', target: '_blank', rel: 'noopener' }, 'Google AI Studio'), '. Stays on this device.'),
    h('label.f', {}, 'Claude key (optional, for Smart add)'), keyField('claudeKey', 'Anthropic API key'),
    h('label.f', {}, 'Your data'),
    h('div.row', {},
      h('button.btn.ghost.small', { onclick: () => { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' })), download: `yaver-backup-${new Date().toISOString().slice(0, 10)}.json` }); a.click(); } }, 'Save a backup'),
      h('button.btn.ghost.small', { onclick: () => file.click() }, 'Restore'), file,
      h('button.btn.ghost.small', { onclick: async () => { try { const n = await store.importOldYaver(); toast(n ? `Brought over ${n} tasks and events` : 'Nothing new to bring over'); } catch (e) { toast(e.message); } } }, 'Import from old Yaver')),
    h('p.hint', {}, 'Everything is stored on this device. The previous Yaver is still at ', h('a', { href: '../' }, 'its old address'), '.'),
    h('div.row.end', { style: { marginTop: '16px' } }, h('button.btn', { onclick: closeSheet }, 'Done'))));
}

export function openTelegram() {
  const urlIn = h('input.in', { value: store.setting('botUrl', '') || '', placeholder: 'https://yaver-bot.your-name.workers.dev', inputmode: 'url', 'aria-label': 'Bot service address' });
  const secIn = h('input.in', { type: 'password', value: store.setting('botSecret', '') || '', placeholder: 'APP_SECRET', autocomplete: 'off', 'aria-label': 'Secret' });
  const state = h('div', { style: { margin: '12px 0' }, 'aria-live': 'polite' });
  const show = (cls, text) => state.replaceChildren(h('span.pill' + (cls ? '.' + cls : ''), {}, text));
  async function check() {
    store.setSetting('botUrl', urlIn.value.trim()); store.setSetting('botSecret', secIn.value.trim());
    if (!tg.configured()) return show('', 'Not set up yet');
    show('', 'Checking…');
    try {
      const s = await tg.status();
      if (!s.webhook) { await tg.connectWebhook(); }
      const s2 = s.webhook ? s : await tg.status();
      show('ok', `Connected to @${s2.bot || 'your bot'}${s2.owner ? '' : ' · now open the bot and press Start'}${s2.ai ? '' : ' · no Gemini key on the bot, so text only'}`);
      await tg.sync({ quiet: false });
    } catch (e) { show('bad', e.message || 'Could not reach the bot service.'); }
  }
  sheet(h('div', {},
    h('h2', {}, 'Telegram bot'),
    h('p.hint', {}, 'Message your own bot, by text, voice or video note, and it lands in your tasks or calendar. The bot runs on your own free Cloudflare account, so it answers even when this app is closed.'),
    h('ol.steps', {},
      h('li', {}, 'In Telegram, open ', h('a.link', { href: 'https://t.me/BotFather', target: '_blank', rel: 'noopener' }, '@BotFather'), ', send ', h('code', {}, '/newbot'), ' and copy the token it gives you.'),
      h('li', {}, 'Create the bot service with the one-page guide: ', h('a.link', { href: 'https://github.com/mskorkmaz08-del/yaver-miii/blob/main/bot/README.md', target: '_blank', rel: 'noopener' }, 'bot/README.md'), '.'),
      h('li', {}, 'Paste its address and the secret you chose below, then press Connect.')),
    h('label.f', {}, 'Bot service address'), urlIn,
    h('label.f', {}, 'Secret'), secIn,
    state,
    h('div.row', {},
      tg.configured() && h('button.btn.danger.small', { onclick: () => { store.setSetting('botUrl', ''); store.setSetting('botSecret', ''); closeSheet(); toast('Telegram disconnected on this device'); } }, 'Disconnect'),
      h('div.grow'), h('button.btn.ghost.small', { onclick: openSettings }, 'Back'), h('button.btn.pink', { onclick: check }, icon('tg', 18), 'Connect'))));
  if (tg.configured()) { const err = store.setting('botError'); show(err ? 'bad' : 'ok', err || 'Connected'); } else show('', 'Not set up yet');
}
