// Entre nous — stockage local (localStorage), toujours chiffré.
//
// Version 2 du carnet : les données sont chiffrées avec une clé du carnet (aléatoire, AES-GCM 256).
// Cette clé est elle-même rangée deux fois, chiffrée :
//   - avec le code (PBKDF2-SHA256) ;
//   - avec Face ID ou l'empreinte, si c'est activé (passkey + extension PRF, puis HKDF).
// Changer le code ne touche donc pas à Face ID, et inversement.
import { deriveKey, encryptJSON, decryptJSON, makeKeyPair, sealForOwner, openSealed, b64, unb64 } from './crypto.js';

const K = {
  meta: 'entreNous.meta',       // en clair : clé publique, langue, réglage « mots des proches »
  vault: 'entreNous.vault',     // chiffré : tout le carnet
  outbox: 'entreNous.outbox',   // chiffré pour le carnet : mots des proches en attente
  fails: 'entreNous.fails',     // essais de code ratés (anti-devinette)
  theme: 'entreNous.theme',     // en clair : thème d'affichage de ce téléphone (aucune donnée personnelle)
  pending: 'entreNous.pending'  // en clair : action prévue dans 24 h (effacement, arrêt de Face ID)
};
const THEME_IDS = ['indigo', 'cloud', 'teal', 'lavender', 'clay', 'glass'];
const MODES = ['light', 'dark', 'system'];
const PENDING_KINDS = ['wipe', 'faceOff'];
const ITERATIONS = 600000; // PBKDF2-SHA256 (recommandation actuelle de l'OWASP)
const MAX_OUTBOX = 30; // mots des proches en attente
const QUOTA = 5000000; // environ 5 Mo de texte permis par le navigateur
const enc = new TextEncoder();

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
// Thème de ce téléphone : { theme, mode } (mode : light, dark ou system)
export function getTheme() {
  let p = get(K.theme);
  if (typeof p === 'string') p = p === 'dark' ? { theme: 'indigo', mode: 'dark' } : { theme: p, mode: 'light' }; // ancien format
  return {
    theme: p && THEME_IDS.includes(p.theme) ? p.theme : 'indigo',
    mode: p && MODES.includes(p.mode) ? p.mode : 'system'
  };
}
export function setTheme(pref) {
  try {
    if (THEME_IDS.includes(pref.theme) && MODES.includes(pref.mode)) set(K.theme, { theme: pref.theme, mode: pref.mode });
  } catch (e) {
    // stockage plein : le thème ne sera simplement pas retenu
  }
}

// ---------- clé du carnet ----------
function newVaultKey() {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}
async function wrapKey(kek, key) {
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  return encryptJSON(kek, b64(raw));
}
async function unwrapKey(kek, box) {
  const raw = unb64(await decryptJSON(kek, box)); // échoue si le code ou la passkey ne correspond pas
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}
async function codeWrap(pin, key) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const kek = await deriveKey(pin, salt, ITERATIONS);
  const box = await wrapKey(kek, key);
  return { salt: b64(salt), iter: ITERATIONS, iv: box.iv, ct: box.ct };
}
async function codeUnwrap(pin, v) {
  const kek = await deriveKey(pin, unb64(v.code.salt), v.code.iter);
  return unwrapKey(kek, v.code);
}
async function prfKek(prf) {
  const base = await crypto.subtle.importKey('raw', prf, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('entre-nous/cle-du-carnet/v1') },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createVault(pin, data, opts) {
  const kp = await makeKeyPair();
  data.priv = kp.priv;
  const key = await newVaultKey();
  const face = opts && opts.face;
  const vault = { v: 2, prfSalt: face ? face.salt : b64(crypto.getRandomValues(new Uint8Array(32))), pk: [] };
  vault.code = await codeWrap(pin, key);
  if (face) {
    // Face ID choisi à l'installation : la clé est aussi rangée pour la passkey
    const box = await wrapKey(await prfKek(face.prf), key);
    vault.pk = [{ id: face.id, iv: box.iv, ct: box.ct, created: Date.now() }];
  }
  vault.data = await encryptJSON(key, data);
  set(K.vault, vault);
  set(K.meta, { app: 'entre-nous', v: 1, pub: kp.pub, allowFriend: true, lang: opts && opts.lang === 'en' ? 'en' : 'fr' });
  return key;
}

export async function unlock(pin) {
  const v = get(K.vault);
  if (!v) throw new Error('no-vault');
  if (v.v === 2) {
    const key = await codeUnwrap(pin, v);
    const data = await decryptJSON(key, v.data);
    if ((v.code.iter || 0) < ITERATIONS) {
      // ancien réglage (310 000 tours) : on réemballe tout de suite avec le réglage actuel, plus solide
      const w = await codeWrap(pin, key);
      const cur = get(K.vault);
      cur.code = w;
      set(K.vault, cur);
    }
    return { key, data };
  }
  // Carnet de la version 1 (clé tirée directement du code) : on l'ouvre puis on le passe en version 2.
  const old = await deriveKey(pin, unb64(v.salt), v.iter);
  const data = await decryptJSON(old, v); // échoue si le code est faux
  const key = await newVaultKey();
  const nv = { v: 2, prfSalt: b64(crypto.getRandomValues(new Uint8Array(32))), pk: [] };
  nv.code = await codeWrap(pin, key);
  nv.data = await encryptJSON(key, data);
  set(K.vault, nv);
  return { key, data };
}

// Vérifie le code sans rien changer (pour les actions protégées).
export async function checkCode(pin) {
  const v = get(K.vault);
  if (!v || v.v !== 2) throw new Error('no-vault');
  await codeUnwrap(pin, v);
  return true;
}

export async function saveVault(key, data) {
  const box = await encryptJSON(key, data);
  const v = get(K.vault); // relu après le chiffrement : on ne perd pas un changement fait entre-temps
  v.data = box;
  set(K.vault, v);
}

export async function changeCode(oldPin, newPin, key) {
  const v0 = get(K.vault);
  await codeUnwrap(oldPin, v0); // vérifie l'ancien code
  const w = await codeWrap(newPin, key);
  const v = get(K.vault);
  v.code = w; // Face ID reste valide : il garde sa propre copie de la clé
  set(K.vault, v);
  return key;
}

// ---------- Face ID / empreinte ----------
export function passkeyIds() {
  const v = get(K.vault);
  return v && v.v === 2 && Array.isArray(v.pk) ? v.pk.map((p) => p.id) : [];
}
export function prfSalt() {
  const v = get(K.vault);
  return v && v.prfSalt ? v.prfSalt : '';
}
export async function addPasskey(key, id, prf) {
  const box = await wrapKey(await prfKek(prf), key);
  const v = get(K.vault);
  v.pk = (v.pk || []).filter((p) => p.id !== id).concat([{ id, iv: box.iv, ct: box.ct, created: Date.now() }]);
  set(K.vault, v);
}
export async function unlockWithPasskey(id, prf) {
  const v = get(K.vault);
  const p = v && v.v === 2 && (v.pk || []).find((x) => x.id === id);
  if (!p) throw new Error('unknown-passkey');
  const key = await unwrapKey(await prfKek(prf), p);
  const data = await decryptJSON(key, v.data);
  return { key, data };
}
export function removePasskeys() {
  const v = get(K.vault);
  if (!v || v.v !== 2) return;
  v.pk = [];
  set(K.vault, v);
}

// ---------- Actions prévues dans 24 h (n'importe quel alter peut les annuler) ----------
export function getPending() {
  const p = get(K.pending);
  return p && PENDING_KINDS.includes(p.kind) && Number(p.at) > 0 ? p : null;
}
export function setPending(kind, at) {
  if (PENDING_KINDS.includes(kind)) set(K.pending, { kind, at, created: Date.now() });
}
export function clearPending() {
  localStorage.removeItem(K.pending);
}

// --- Mots des proches : écrits sans le code, lisibles seulement après déverrouillage
export async function addFriendNote(note) {
  const m = getMeta();
  if (!m || !m.pub || m.allowFriend === false) throw new Error('not-allowed');
  const sealed = await sealForOwner(m.pub, note);
  const out = get(K.outbox) || [];
  if (out.length >= MAX_OUTBOX) throw new Error('outbox-full'); // personne ne peut remplir le téléphone de mots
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

// --- Essais de code ratés : délai croissant après 5 erreurs (ne bloque pas Face ID)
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

// --- Espace utilisé par le carnet (en caractères, comme le compte le navigateur)
export function usage() {
  let used = 0;
  Object.values(K).forEach((k) => {
    const v = localStorage.getItem(k);
    if (v) used += k.length + v.length;
  });
  return { used, quota: QUOTA, pct: Math.round((used / QUOTA) * 100) };
}

// --- Sauvegarde (reste chiffrée)
export function exportAll() {
  return { format: 'entre-nous-backup', v: 1, exported: Date.now(), meta: get(K.meta), vault: get(K.vault), outbox: get(K.outbox) || [] };
}
export function isBackup(o) {
  if (!(o && o.format === 'entre-nous-backup' && o.meta && o.meta.pub && o.vault)) return false;
  const v = o.vault;
  if (v.v === 2) return !!(v.data && v.data.iv && v.data.ct && v.code && v.code.salt && v.code.iv && v.code.ct && v.code.iter);
  return !!(v.salt && v.iv && v.ct && v.iter);
}
export function importAll(o) {
  set(K.meta, o.meta);
  set(K.vault, o.vault);
  set(K.outbox, Array.isArray(o.outbox) ? o.outbox : []);
  localStorage.removeItem(K.fails);
  localStorage.removeItem(K.pending);
}
export function wipe() {
  Object.values(K).forEach((k) => localStorage.removeItem(k));
}
