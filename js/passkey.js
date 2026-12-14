// Entre nous — ouvrir le carnet avec Face ID ou l'empreinte.
// Une passkey est créée dans le gestionnaire de mots de passe du téléphone (trousseau iCloud,
// gestionnaire de Google). Son extension PRF donne un secret qui sert à ouvrir la clé du carnet.
// L'appli ne voit jamais le visage ni l'empreinte : c'est le téléphone qui les vérifie.
import { b64, unb64 } from './crypto.js';

const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

export function available() {
  return !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
}

// Le téléphone a-t-il un capteur (Face ID, Touch ID, empreinte) utilisable par le web ?
export async function platformAvailable() {
  if (!available() || !window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) return false;
  try {
    return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch (e) {
    return false;
  }
}

function prfResult(cred) {
  const ext = cred && cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
  const r = ext && ext.prf && ext.prf.results && ext.prf.results.first;
  return r ? new Uint8Array(r) : null;
}

// Crée la passkey. Certains téléphones donnent le secret tout de suite, d'autres seulement
// à la première ouverture : dans ce cas, prf vaut null et il faut appeler open().
export async function create(saltB64, excludeIds, label) {
  if (!available()) throw new Error('no-webauthn');
  const cred = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Entre nous', id: location.hostname },
      user: { id: rand(16), name: label, displayName: label },
      challenge: rand(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
      excludeCredentials: (excludeIds || []).map((id) => ({ type: 'public-key', id: unb64(id) })),
      attestation: 'none',
      timeout: 120000,
      extensions: { prf: { eval: { first: unb64(saltB64) } } }
    }
  });
  const ext = cred.getClientExtensionResults ? cred.getClientExtensionResults() : {};
  if (!ext.prf || (ext.prf.enabled !== true && !(ext.prf.results && ext.prf.results.first))) throw new Error('no-prf');
  return { id: b64(cred.rawId), prf: prfResult(cred) };
}

// Demande Face ID ou l'empreinte et renvoie le secret de la passkey utilisée.
export async function open(saltB64, ids) {
  if (!available()) throw new Error('no-webauthn');
  const cred = await navigator.credentials.get({
    publicKey: {
      challenge: rand(32),
      rpId: location.hostname,
      allowCredentials: (ids || []).map((id) => ({ type: 'public-key', id: unb64(id) })),
      userVerification: 'required',
      timeout: 120000,
      extensions: { prf: { eval: { first: unb64(saltB64) } } }
    }
  });
  const prf = prfResult(cred);
  if (!prf) throw new Error('no-prf');
  return { id: b64(cred.rawId), prf };
}
