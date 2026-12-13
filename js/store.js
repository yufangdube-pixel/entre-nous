// Entre nous — stockage local (localStorage), toujours chiffré.
import { deriveKey, encryptJSON, decryptJSON, makeKeyPair, sealForOwner, openSealed, b64, unb64 } from './crypto.js';

const K = {
  meta: 'entreNous.meta',     // en clair : clé publique, langue, réglage « mots des proches »
  vault: 'entreNous.vault',   // chiffré : tout le carnet
  outbox: 'entreNous.outbox', // chiffré pour le carnet : mots des proches en attente
  fails: 'entreNous.fails',   // essais de code ratés (anti-devinette)
  theme: 'entreNous.theme'    // en clair : thème d'affichage de ce téléphone (aucune donnée personnelle)
};
const THEME_IDS = ['indigo', 'cloud', 'glass', 'dark'];
const ITERATIONS = 310000;

function get(k) {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : null;
  } catch (e) {
    return null;
  }
}
function set(k, v) {
  localStorage.setItem(k, JSON.stringify(v));
}

export function getMeta() {
  return get(K.meta);
}
export function hasVault() {
  return !!(get(K.meta) && get(K.vault));
}
export function setMetaField(field, value) {
  const m = getMeta();
  if (!m) return;
  m[field] = value;
  set(K.meta, m);
}
export function getTheme() {
  const th = get(K.theme);
  return THEME_IDS.includes(th) ? th : null;
}
export function setTheme(th) {
  try {
    if (THEME_IDS.includes(th)) set(K.theme, th);
  } catch (e) {
    // stockage plein : le thème ne sera simplement pas retenu
  }
}

async function writeVault(pin, data) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(pin, salt, ITERATIONS);
  const box = await encryptJSON(key, data);
  set(K.vault, { salt: b64(salt), iter: ITERATIONS, iv: box.iv, ct: box.ct });
  return key;
}

export async function createVault(pin, data, opts) {
  const kp = await makeKeyPair();
  data.priv = kp.priv;
  const key = await writeVault(pin, data);
  set(K.meta, { app: 'entre-nous', v: 1, pub: kp.pub, allowFriend: true, lang: opts && opts.lang === 'en' ? 'en' : 'fr' });
  return key;
}

export async function unlock(pin) {
  const v = get(K.vault);
  if (!v) throw new Error('no-vault');
  const key = await deriveKey(pin, unb64(v.salt), v.iter);
  const data = await decryptJSON(key, v); // échoue si le code est faux
  return { key, data };
}

export async function saveVault(key, data) {
  const v = get(K.vault);
  const box = await encryptJSON(key, data);
  set(K.vault, { salt: v.salt, iter: v.iter, iv: box.iv, ct: box.ct });
}

export async function changeCode(oldPin, newPin, data) {
  await unlock(oldPin); // vérifie l'ancien code
  return writeVault(newPin, data);
}

// --- Mots des proches : écrits sans le code, lisibles seulement après déverrouillage
export async function addFriendNote(note) {
  const m = getMeta();
  if (!m || !m.pub || m.allowFriend === false) throw new Error('not-allowed');
  const sealed = await sealForOwner(m.pub, note);
  const out = get(K.outbox) || [];
  out.push(sealed);
  set(K.outbox, out);
}
export async function readOutbox(privJwk) {
  const out = get(K.outbox) || [];
  const notes = [];
  for (const s of out) {
    try {
      notes.push(await openSealed(privJwk, s));
    } catch (e) {
      // mot illisible : ignoré
    }
  }
  return notes;
}
export function clearOutbox() {
  localStorage.removeItem(K.outbox);
}

// --- Essais ratés : délai croissant après 5 erreurs
export function registerFail() {
  const f = get(K.fails) || { count: 0, until: 0 };
  f.count += 1;
  if (f.count >= 5) {
    const wait = Math.min(15 * 60000, 30000 * Math.pow(2, f.count - 5));
    f.until = Date.now() + wait;
  }
  set(K.fails, f);
  return f;
}
export function lockoutRemaining() {
  const f = get(K.fails);
  return f && f.until ? Math.max(0, f.until - Date.now()) : 0;
}
export function resetFails() {
  localStorage.removeItem(K.fails);
}

// --- Sauvegarde (reste chiffrée)
export function exportAll() {
  return { format: 'entre-nous-backup', v: 1, exported: Date.now(), meta: get(K.meta), vault: get(K.vault), outbox: get(K.outbox) || [] };
}
export function isBackup(o) {
  return !!(o && o.format === 'entre-nous-backup' && o.meta && o.meta.pub && o.vault && o.vault.salt && o.vault.iv && o.vault.ct && o.vault.iter);
}
export function importAll(o) {
  set(K.meta, o.meta);
  set(K.vault, o.vault);
  set(K.outbox, Array.isArray(o.outbox) ? o.outbox : []);
  localStorage.removeItem(K.fails);
}
export function wipe() {
  Object.values(K).forEach((k) => localStorage.removeItem(k));
}
