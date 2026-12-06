// Everything Yaver knows lives on this device, in IndexedDB. On start every record is
// loaded into memory so screens read synchronously; each write goes to memory first
// and to IndexedDB right after. If IndexedDB is unavailable (private mode, sandboxed
// previews) the app still works for the session from memory.

const DB = 'yaver-v4';
const STORES = ['tasks', 'events', 'logs', 'kv'];
const mem = Object.fromEntries(STORES.map(s => [s, new Map()]));
const listeners = new Set();
let idb = null;

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function open() {
  try {
    idb = await new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await Promise.all(STORES.map(s => new Promise(res => {
      const q = idb.transaction(s).objectStore(s).getAll();
      q.onsuccess = () => { for (const row of q.result) mem[s].set(row.id, row); res(); };
      q.onerror = () => res();
    })));
  } catch { idb = null; }
}

function persist(store, op, value) {
  if (!idb) return;
  try {
    const t = idb.transaction(store, 'readwrite').objectStore(store);
    op === 'put' ? t.put(value) : t.delete(value);
  } catch { /* memory copy still holds it */ }
}

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
let pending = null;
function changed(store) {
  if (pending) { pending.add(store); return; }
  pending = new Set([store]);
  queueMicrotask(() => { const s = pending; pending = null; for (const fn of listeners) fn(s); });
}

export const all = store => [...mem[store].values()];
export const get = (store, id) => mem[store].get(id);

export function put(store, row) {
  const now = new Date().toISOString();
  const rec = { ...row, id: row.id || uid(), createdAt: row.createdAt || now, updatedAt: now };
  mem[store].set(rec.id, rec);
  persist(store, 'put', rec);
  changed(store);
  return rec;
}

export function remove(store, id) {
  const old = mem[store].get(id);
  mem[store].delete(id);
  persist(store, 'delete', id);
  changed(store);
  return old;
}

// Settings: one record per key in the kv store.
export const setting = (key, fallback = null) => mem.kv.has(key) ? mem.kv.get(key).value : fallback;
export function setSetting(key, value) {
  const rec = { id: key, value };
  mem.kv.set(key, rec);
  persist('kv', 'put', rec);
  changed('kv');
}

// A full copy of the data, for backups. Device-only secrets stay out.
const SECRET = new Set(['geminiKey', 'claudeKey', 'botSecret']);
export function exportAll() {
  const data = { app: 'yaver', version: 4, at: new Date().toISOString() };
  for (const s of STORES) data[s] = all(s).filter(r => !(s === 'kv' && SECRET.has(r.id)));
  return data;
}
export function importAll(data) {
  for (const s of STORES) for (const row of data[s] || []) {
    if (s === 'kv' && SECRET.has(row.id)) continue;
    mem[s].set(row.id, row); persist(s, 'put', row);
  }
  for (const s of STORES) changed(s);
}

// Reads tasks, events and expenses-free basics from the old Yaver M III database on this
// same site, so nothing typed there is lost. Returns how many records came across.
export async function importOldYaver() {
  const old = await new Promise((res, rej) => {
    const r = indexedDB.open('yaver-m3');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onupgradeneeded = () => { r.transaction.abort(); rej(new Error('No old Yaver data on this device.')); };
  });
  const read = s => new Promise(res => {
    if (!old.objectStoreNames.contains(s)) return res([]);
    const q = old.transaction(s).objectStore(s).getAll();
    q.onsuccess = () => res(q.result || []); q.onerror = () => res([]);
  });
  const [tasks, events] = await Promise.all([read('tasks'), read('events')]);
  old.close();
  let n = 0;
  for (const t of tasks) {
    if (mem.tasks.has('m3-' + t.id)) continue;
    put('tasks', { id: 'm3-' + t.id, title: t.title, date: t.due ? String(t.due).slice(0, 10) : null, time: null, area: 'work', size: 'm', done: !!t.done, doneAt: t.done ? (t.updatedAt || null) : null, source: 'old' });
    n++;
  }
  for (const e of events) {
    if (mem.events.has('m3-' + e.id)) continue;
    put('events', { id: 'm3-' + e.id, title: e.title, start: e.start, end: e.end || e.start, location: e.location || '', notes: e.notes || '', area: 'work', source: 'old' });
    n++;
  }
  return n;
}

// Ask screens to redraw without changing data.
export const poke = () => changed('ui');
