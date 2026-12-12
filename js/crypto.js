// Entre nous — chiffrement (Web Crypto, rien ne sort du téléphone)
// - Carnet : AES-GCM 256 bits, clé dérivée du code avec PBKDF2-SHA256.
// - Mots des proches : chiffrés avec la clé publique du carnet (RSA-OAEP + AES-GCM),
//   lisibles seulement une fois le carnet déverrouillé.

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function unb64(str) {
  const bin = atob(str);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function deriveKey(pin, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptJSON(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(ct) };
}

export async function decryptJSON(key, box) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(dec.decode(pt));
}

const RSA = { name: 'RSA-OAEP', hash: 'SHA-256' };

export async function makeKeyPair() {
  const kp = await crypto.subtle.generateKey(
    { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['encrypt', 'decrypt']
  );
  return {
    pub: await crypto.subtle.exportKey('jwk', kp.publicKey),
    priv: await crypto.subtle.exportKey('jwk', kp.privateKey)
  };
}

// Chiffre un objet pour le propriétaire du carnet (sans connaître son code).
export async function sealForOwner(pubJwk, obj) {
  const pub = await crypto.subtle.importKey('jwk', pubJwk, RSA, false, ['encrypt']);
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const raw = await crypto.subtle.exportKey('raw', aes);
  const ek = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, raw);
  const box = await encryptJSON(aes, obj);
  return { ek: b64(ek), iv: box.iv, ct: box.ct };
}

export async function openSealed(privJwk, sealed) {
  const priv = await crypto.subtle.importKey('jwk', privJwk, RSA, false, ['decrypt']);
  const raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, priv, unb64(sealed.ek));
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return decryptJSON(aes, sealed);
}
