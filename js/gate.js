// Entre nous — porte d'entrée : vérifie si l'appli est en maintenance avant de la lancer.
//
// L'interrupteur est le fichier maintenance.json (à la racine du site) :
//   "actif": true  -> la page de maintenance s'affiche, le carnet ne s'ouvre pas ;
//   "actif": false -> l'appli s'ouvre normalement.
// Ce fichier n'est jamais mis en cache (voir sw.js) : un changement compte dès la prochaine ouverture.
//
// Ce fichier NE TOUCHE PAS aux données : il ne lit que la langue (en clair dans entreNous.meta)
// et n'écrit rien dans localStorage. Le carnet chiffré reste tel quel sur le téléphone.
//
// Pour voir l'appli pendant la maintenance (tests) : ouvrir le site avec ?apercu à la fin de l'adresse.
// Valable pour cet onglet seulement. Ce n'est pas une protection : c'est juste un passage pour tester.

const TEXTE = {
  fr: {
    titre: 'Entre nous est en maintenance',
    corps: 'On améliore l’appli. Elle revient bientôt.',
    donnees: 'Votre carnet est en sécurité. Tout reste sur ce téléphone, chiffré. Rien n’est effacé.',
    plusTard: 'Revenez un peu plus tard. Pas besoin de réinstaller l’appli.',
    reessayer: 'Réessayer',
    ouvrir: 'Ouvrir mon carnet quand même',
    aide: 'Besoin de parler à quelqu’un maintenant ? Le 9-8-8 (appel ou texto), Info-Social 811 au Québec, le 911 en cas d’urgence.',
    langue: 'Langue'
  },
  en: {
    titre: 'Entre nous is under maintenance',
    corps: 'We are improving the app. It will be back soon.',
    donnees: 'Your journal is safe. Everything stays on this phone, encrypted. Nothing is erased.',
    plusTard: 'Please come back a little later. No need to reinstall the app.',
    reessayer: 'Try again',
    ouvrir: 'Open my journal anyway',
    aide: 'Need to talk to someone now? 9-8-8 (call or text), Info-Social 811 in Québec, 911 in an emergency.',
    langue: 'Language'
  }
};

function apercu() {
  try {
    if (new URLSearchParams(location.search).has('apercu')) sessionStorage.setItem('entreNous.apercu', '1');
    return sessionStorage.getItem('entreNous.apercu') === '1';
  } catch (e) {
    return false;
  }
}

// Lit maintenance.json. Hors ligne, lent ou illisible -> on ouvre l'appli comme d'habitude.
async function lireInterrupteur() {
  const ctrl = new AbortController();
  const minuterie = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch('./maintenance.json?t=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.actif === true ? j : null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(minuterie);
  }
}

function langueDepart() {
  try {
    const m = JSON.parse(localStorage.getItem('entreNous.meta') || 'null'); // lecture seule
    if (m && m.lang) return m.lang === 'en' ? 'en' : 'fr';
  } catch (e) { /* ignoré */ }
  return (navigator.language || 'fr').toLowerCase().startsWith('en') ? 'en' : 'fr';
}

function el(tag, attrs, texte) {
  const n = document.createElement(tag);
  for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
  if (texte) n.textContent = texte; // jamais innerHTML : le message vient d'un fichier
  return n;
}

function afficher(conf, L) {
  const t = TEXTE[L];
  document.documentElement.lang = L;
  document.title = 'Entre nous';
  const app = document.getElementById('app');
  app.textContent = '';
  const s = el('section', { class: 'screen night lock safe scroll maint' });

  const seg = el('div', { class: 'seg dark', role: 'group', 'aria-label': t.langue });
  for (const l of ['fr', 'en']) {
    const b = el('button', { type: 'button', 'aria-pressed': String(l === L) }, l.toUpperCase());
    b.addEventListener('click', () => afficher(conf, l));
    seg.appendChild(b);
  }
  const haut = el('div', { class: 'row end' });
  haut.appendChild(seg);
  s.appendChild(haut);

  s.appendChild(el('img', { class: 'logo', src: 'icons/favicon.svg', width: '64', height: '64', alt: '' }));
  s.appendChild(el('h1', { class: 'brand maint-titre' }, t.titre));
  s.appendChild(el('p', { class: 'tagline' }, t.corps));
  const perso = L === 'en' ? conf.message_en : conf.message_fr;
  if (typeof perso === 'string' && perso.trim()) s.appendChild(el('p', { class: 'tagline maint-perso' }, perso.trim().slice(0, 300)));

  const boite = el('div', { class: 'card-dark maint-boite' });
  boite.appendChild(el('p', {}, t.donnees));
  boite.appendChild(el('p', {}, t.plusTard));
  s.appendChild(boite);

  const re = el('button', { type: 'button', class: 'btn light big wide' }, t.reessayer);
  re.addEventListener('click', () => location.reload());
  s.appendChild(re);

  if (conf.ouvrir_quand_meme === true) {
    const ouvrir = el('button', { type: 'button', class: 'linkbtn light maint-ouvrir' }, t.ouvrir);
    ouvrir.addEventListener('click', lancerAppli);
    s.appendChild(ouvrir);
  }

  s.appendChild(el('p', { class: 'privacy maint-aide' }, t.aide));
  s.appendChild(el('div', { class: 'grow' }));
  s.appendChild(el('p', { class: 'foot' }, 'Entre nous · © DIYu'));
  app.appendChild(s);
}

let lancee = false;
function lancerAppli() {
  if (lancee) return;
  lancee = true;
  document.getElementById('app').textContent = '';
  import('./app.js');
}

async function demarrer() {
  if (window.top !== window.self || apercu()) return lancerAppli();
  const conf = await lireInterrupteur();
  if (!conf) return lancerAppli();
  afficher(conf, langueDepart());
  // Le service worker continue de s'installer : la prochaine version arrivera toute seule.
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
demarrer();
