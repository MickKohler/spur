// Saving. On claude.ai: a database (private per person, or shared). Elsewhere: IndexedDB in this browser.
import { S, keptMoments } from './state.js';
import { toast } from './dom.js';
import { lang, t } from './i18n.js';
import { TRYOUT } from './tryout.js';

let db = null;
let assets = null;
let uid = null;
export let downloads = null;
let changed = () => {};
export const onChange = (f) => (changed = f);

export const audioCache = new Map(); // id -> base64
const urls = new Map(); // local photos: id -> object URL

const clean = (m) => ({
  trip: m.trip,
  place: m.place,
  lat: m.lat,
  lon: m.lon,
  t: m.t,
  o: m.o,
  z: m.z || null,
  text: m.text || '',
  msg: m.msg || null,
  photos: m.photos || [],
  voice: m.voice || null,
  chat: m.chat || [],
  shared: !!m.shared,
  by: m.by || null,
});
const collection = (m, name) => (m.shared ? db.collection(name) : db.collection(`data/users/${uid}/lists/${name}`));

let opening;
const local = (store, work) =>
  (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(TRYOUT ? 'spur-try' : 'spur', 1);
    request.onupgradeneeded = () => ['moments', 'audio', 'photos'].forEach((n) => request.result.createObjectStore(n));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  })).then(
    (base) =>
      new Promise((resolve, reject) => {
        const tx = base.transaction(store, 'readwrite');
        const request = work(tx.objectStore(store));
        tx.oncomplete = () => resolve(request?.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
      }),
  );

/** Starts the version for trying out afresh. */
const fillTryout = async () => {
  const { tryoutMoments } = await import('./tryoutdata.js');
  for (const name of ['moments', 'audio', 'photos']) await local(name, (s) => s.clear());
  for (const m of tryoutMoments(lang)) await local('moments', (s) => s.put(m, m.id));
};
const loadLocal = async () => {
  S.solo = true;
  try {
    if (TRYOUT && !S.local.length) await fillTryout();
    const [keys, blobs] = await Promise.all([local('photos', (s) => s.getAllKeys()), local('photos', (s) => s.getAll())]);
    keys.forEach((k, i) => urls.set(k, URL.createObjectURL(blobs[i])));
    S.local = await local('moments', (s) => s.getAll());
  } catch {}
  S.loading = false;
  changed();
};

export const connect = async () => {
  const claude = globalThis.claude;
  if (!claude?.use) return loadLocal();
  const use = (name) => claude.use(name).catch(() => null);
  const [base, user, store] = await Promise.all(['db', 'user', 'assets'].map(use));
  if (!base || !user) return loadLocal();
  [uid, S.owner] = await Promise.all([user.id(), user.isOwner()]);
  if (S.owner && !uid) return loadLocal();
  db = base;
  assets = store;
  S.live = true;
  S.solo = false;
  use('downloads').then((d) => (downloads = d));
  const rows = (snap, isShared) => snap.docs.map((d) => ({ ...clean({ ...d.data() }), id: d.id, shared: isShared }));
  const failed = () => toast(t('dbBad'));
  const listen = (path, key, isShared) =>
    db.collection(path).onSnapshot((snap) => {
      S[key] = rows(snap, isShared);
      if (key === (S.owner ? 'mine' : 'shared')) S.loading = false;
      changed();
    }, failed);
  listen('moments', 'shared', true);
  if (S.owner) listen(`data/users/${uid}/lists/moments`, 'mine', false);
  // Better an example than an empty globe, should the database stay silent.
  setTimeout(() => {
    if (!S.loading) return;
    S.loading = false;
    changed();
  }, 4000);
};

const forget = (id) => {
  for (const key of ['mine', 'shared', 'local']) S[key] = S[key].filter((m) => m.id !== id);
};
const remember = (m, id) => {
  forget(id);
  S[S.live ? (m.shared ? 'shared' : 'mine') : 'local'].push(m);
};

const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const saveRemote = async (m, old) => {
  const moved = old && old.shared !== m.shared;
  if (m.voice && (!old || moved || old.voice?.id !== m.voice.id)) {
    const b64 = audioCache.get(m.voice.id) || (old && (await collection(old, 'audio').doc(m.voice.id).get()).data()?.b64);
    if (!b64) throw Error('audio');
    audioCache.set(m.voice.id, b64);
    await collection(m, 'audio').doc(m.voice.id).set({ b64 });
  }
  await collection(m, 'moments').doc(m.id).set(clean(m));
  if (moved) await collection(old, 'moments').doc(old.id).delete();
  if (old?.voice && (moved || old.voice.id !== m.voice?.id)) await collection(old, 'audio').doc(old.voice.id).delete();
};

/** Saves a moment and returns it, or null if that failed. */
export const save = async (moment, old = null) => {
  const m = { ...clean(moment), id: old?.id || moment.id || newId('m') };
  if (S.live) {
    try {
      await saveRemote(m, old);
    } catch (e) {
      toast(t(e?.code === 'quota_exceeded' ? 'saveFull' : 'saveBad'));
      return null;
    }
  } else if (S.solo) {
    // Firefox asks the person about this, so it waits until there is something worth keeping.
    if (!S.local.length) navigator.storage?.persist?.().catch(() => {});
    try {
      await local('moments', (s) => s.put({ ...clean(m), id: m.id }, m.id));
      const b64 = m.voice && audioCache.get(m.voice.id);
      if (b64) await local('audio', (s) => s.put(b64, m.voice.id));
    } catch {
      toast(t('saveLocalBad'));
    }
  }
  remember(m, m.id);
  return m;
};

const destroy = async (m) => {
  if (S.live) {
    await collection(m, 'moments').doc(m.id).delete();
    if (m.voice) await collection(m, 'audio').doc(m.voice.id).delete();
    if (assets) await Promise.all(m.photos.map((p) => assets.delete(p).catch(() => {})));
  } else if (S.solo) {
    await local('moments', (s) => s.delete(m.id));
    for (const p of m.photos) await local('photos', (s) => s.delete(p));
    if (m.voice) await local('audio', (s) => s.delete(m.voice.id));
  }
  forget(m.id);
  S.pending.delete(m.id);
};

let waiting = null;
const flush = () => {
  if (!waiting) return;
  const { moments, timer } = waiting;
  waiting = null;
  clearTimeout(timer);
  return Promise.all(moments.map(destroy)).catch(() => {
    moments.forEach((m) => S.pending.delete(m.id));
    toast(t('removeBad'));
    changed();
  });
};
/** Deletes after seven seconds; until then it can be undone. */
export const removeSoon = (moments, message, undone) => {
  flush();
  moments.forEach((m) => S.pending.add(m.id));
  waiting = { moments, timer: setTimeout(flush, 7000) };
  toast(message, {
    ms: 7000,
    action: {
      label: t('undo'),
      run: () => {
        if (!waiting) return;
        clearTimeout(waiting.timer);
        waiting = null;
        moments.forEach((m) => S.pending.delete(m.id));
        undone();
      },
    },
  });
};
addEventListener('pagehide', flush);

export const photoSrc = (p) => urls.get(p) || (/^(data:|blob:|demo\/)/.test(p) ? p : '/_blob/' + encodeURIComponent(p));
export const storePhoto = async (blob) => {
  if (assets) return (await assets.upload(blob)).id;
  if (S.live) throw Error(t('uploadOff'));
  const id = newId('p');
  urls.set(id, URL.createObjectURL(blob));
  if (S.solo) await local('photos', (s) => s.put(blob, id)).catch(() => toast(t('saveLocalBad')));
  return id;
};
export const loadAudio = async (m) => {
  const id = m.voice.id;
  let b64 = audioCache.get(id);
  if (!b64) b64 = S.live ? (await collection(m, 'audio').doc(id).get()).data()?.b64 : await local('audio', (s) => s.get(id));
  if (b64) audioCache.set(id, b64);
  return b64;
};

/* ---------- Backup (self-hosted only) ---------- */
const toBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
export const makeBackup = async () => {
  const moments = await local('moments', (s) => s.getAll());
  const photos = {};
  const audio = {};
  for (const m of moments) {
    for (const p of m.photos) {
      const blob = await local('photos', (s) => s.get(p));
      if (blob) photos[p] = await toBase64(blob);
    }
    if (m.voice) audio[m.voice.id] = await loadAudio(m);
  }
  return new Blob([JSON.stringify({ spur: 1, moments, photos, audio })], { type: 'application/json' });
};
export const loadBackup = async (file) => {
  const data = JSON.parse(await file.text());
  if (data.spur !== 1 || !Array.isArray(data.moments)) throw Error('format');
  for (const [id, url] of Object.entries(data.photos || {})) {
    if (!/^data:image\//.test(url)) continue;
    const blob = await (await fetch(url)).blob();
    await local('photos', (s) => s.put(blob, id));
  }
  for (const [id, b64] of Object.entries(data.audio || {})) await local('audio', (s) => s.put(b64, id));
  for (const m of data.moments) await local('moments', (s) => s.put({ ...clean(m), id: String(m.id) }, String(m.id)));
  await loadLocal();
  return data.moments.length;
};

export const tripNameTaken = (name) => keptMoments().some((m) => m.trip === name);
