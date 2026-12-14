// Entre nous — application (JavaScript simple, sans dépendance)
// © DIYu. Tout reste sur le téléphone, chiffré avec le code du système.
import { T } from './i18n.js';
import * as store from './store.js';
import * as passkey from './passkey.js';
import { b64 } from './crypto.js';
import { demoData } from './demo.js';

const VERSION = '1.8.3';
const MIN_CODE = 6; // pour ouvrir : les anciens codes de 6 chiffres marchent encore
const MIN_NEW_CODE = 8; // pour un nouveau code : 8 chiffres ou plus
const MAX_CODE = 12;
const AUTOLOCK_MS = 5 * 60 * 1000; // verrouillage après 5 min sans activité
const HIDDEN_LOCK_MS = 60 * 1000; // ou après 1 min dans une autre appli
const GREY = '#8A90A6';
const COLORS = ['#3F5BD8', '#C4502A', '#1F7F73', '#7B45C9', '#A15C00', '#B83280', '#2B6E9B', '#5B6B2E'];
// Type d'alter (ce qu'il est) et rôle dans le système (ce qu'il fait) : deux listes séparées, plusieurs choix possibles.
// On enregistre un identifiant ; le nom s'affiche en français ou en anglais selon l'interface (voir i18n.js).
const TYPE_IDS = ['little', 'teen', 'ageslider', 'nonhuman', 'introject'];
const ROLE_IDS = ['protector', 'traumaHolder', 'gatekeeper', 'healer', 'persecutor', 'caretaker', 'host', 'social', 'ish', 'sexual'];
// 6 thèmes, chacun en clair et en sombre (couleurs complètes dans css/themes.css)
const THEMES = [
  { id: 'indigo', name: 'Indigo', sw: { light: ['#1F2A6B', '#2D3A8C', '#F1F2F7'], dark: ['#0F1220', '#23283D', '#9DB0FF'] }, meta: { light: '#1F2A6B', dark: '#0B0D18' } },
  { id: 'cloud', name: 'Cloud', sw: { light: ['#F0EEE9', '#3D5A50', '#2B2A28'], dark: ['#171614', '#2C2A26', '#A9C7B8'] }, meta: { light: '#F0EEE9', dark: '#12110F' } },
  { id: 'teal', name: 'Teal', sw: { light: ['#0B4A50', '#0B6B6B', '#E1EEED'], dark: ['#06181B', '#133035', '#5ED1C9'] }, meta: { light: '#0B4A50', dark: '#041417' } },
  { id: 'lavender', name: 'Lavender', sw: { light: ['#45367C', '#6447B0', '#EEE8F8'], dark: ['#141020', '#28203B', '#C4B2FF'] }, meta: { light: '#45367C', dark: '#100C1B' } },
  { id: 'clay', name: 'Clay', sw: { light: ['#6A2D1A', '#A0482A', '#9CB8A6'], dark: ['#1A110D', '#2F211A', '#F0A07A'] }, meta: { light: '#6A2D1A', dark: '#130B08' } },
  { id: 'glass', name: 'Glass', sw: { light: ['#DCE4FF', '#F3E1F3', '#4338CA'], dark: ['#151B3D', '#2B1739', '#A5B4FC'] }, meta: { light: '#2A2F78', dark: '#0E1233' } }
];
// Crayons pour dessiner (couleurs franches, faciles à reconnaître pour un enfant)
const PEN_COLORS = ['#1A1A1A', '#E5484D', '#F76B15', '#FFC53D', '#30A46C', '#0090FF', '#8E4EC6', '#E93D82', '#8D5A3B'];
const PAD_W = 320;
const PAD_H_TRACE = 220; // zone de dessin du fil
const PAD_H_DRAW = 300; // page de dessin du mode simple (plus grande)
const DAY = 24 * 60 * 60 * 1000;
const PROTECT_DELAY = DAY; // effacer tout ou arrêter Face ID : 24 h pour que n'importe quel alter puisse annuler
const TRASH_DAYS = 30; // un espace retiré reste récupérable 30 jours
const MOODS = [
  { id: 'calm', color: '#2B7A9B' },
  { id: 'joy', color: '#C08A00' },
  { id: 'tired', color: '#6B6F86' },
  { id: 'scared', color: '#8E5AC8' },
  { id: 'angry', color: '#C2412D' }
];

const $app = document.getElementById('app');
const $toast = document.getElementById('toast');

const ui = {
  screen: 'boot',
  setupStep: 'welcome',
  baseLang: 'fr',
  pin: '',
  pin1: '',
  err: '',
  busy: false,
  key: null,
  data: null,
  front: [],
  frontUnknown: false,
  pickFront: [],
  pickUnknown: false,
  tab: 'feed',
  sheet: null,
  fullMode: false,
  revealed: {},
  langOverride: null,
  drafts: {},
  draftMood: null,
  draftUnsure: false,
  draftDifficult: false,
  draftPaths: [],
  penColor: null,
  padH: PAD_H_TRACE,
  editEntry: null,
  editMsg: null,
  multiOpen: {},
  facePending: null,
  shortCode: 0, // longueur du code utilisé s'il fait moins de 8 chiffres (bannière)
  saveFailed: false, // l'enregistrement a échoué (espace plein)
  draftLinked: false, // la feuille ouverte correspond au brouillon gardé
  origShown: {}, // versions d'origine affichées
  showCode: false, // écran verrouillé : Face ID d'abord, le code seulement si on le demande ou si Face ID échoue
  canFace: false, // le téléphone a Face ID / Touch ID / empreinte (vérifié au démarrage)
  setupFace: null, // installation : passkey créée avant le code { id, prf, salt }
  setupFaceId: null, // installation : passkey créée, secret à confirmer
  msgTo: 'all',
  msgDifficult: false,
  claimFor: null,
  profileId: null,
  editId: null,
  form: { color: COLORS[0], lang: 'fr', simple: false, symbol: '', photo: '' },
  qIdx: 0,
  thanksTo: null,
  simpleSavedMood: null,
  confirm: null
};

// ---------- petits outils ----------
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const safeColor = (c) => (/^#[0-9a-fA-F]{6}$/.test(c || '') ? c : GREY);
const safePath = (p) => String(p || '').replace(/[^MLZmlz0-9 .\-]/g, '');
const safePhoto = (p) => (typeof p === 'string' && p.length < 400000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p) ? p : '');
function padH(v) {
  const n = Math.round(Number(v));
  return n >= 100 && n <= 400 ? n : 140; // 140 : hauteur des dessins de la version 1.0
}
// Les photos restent dans le carnet chiffré ; à l'écran, on les affiche par une adresse « blob: » courte.
const photoURLs = new Map();
function photoURL(p) {
  if (!safePhoto(p)) return '';
  let u = photoURLs.get(p);
  if (!u) {
    const comma = p.indexOf(',');
    const bin = atob(p.slice(comma + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    u = URL.createObjectURL(new Blob([bytes], { type: p.slice(5, p.indexOf(';')) }));
    photoURLs.set(p, u);
  }
  return u;
}
function revokePhotos() {
  photoURLs.forEach((u) => URL.revokeObjectURL(u));
  photoURLs.clear();
}
function mixHex(hex, target, amt) {
  const a = parseInt(safeColor(hex).slice(1), 16);
  const b = parseInt(target.slice(1), 16);
  const m = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * amt);
  return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')';
}

function alters() {
  return ui.data ? ui.data.alters.filter((a) => !a.removed) : [];
}
// alter(id) : n'importe quel espace, même retiré (pour afficher les noms dans le fil)
function alter(id) {
  return (ui.data ? ui.data.alters : []).find((a) => a.id === id) || null;
}
// liveAlter(id) : seulement les espaces actifs (choix au front, destinataires…)
function liveAlter(id) {
  return alters().find((a) => a.id === id) || null;
}
function namesOf(ids) {
  return (ids || []).map((id) => (alter(id) || { name: '?' }).name).join(' + ');
}
function initial(a) {
  return a ? (a.name.trim().charAt(0) || '?').toUpperCase() : '?';
}
function firstFront() {
  return ui.front.length ? alter(ui.front[0]) : null;
}
function frontLabel() {
  return ui.front.length ? namesOf(ui.front) : t('unknownFront');
}
function inkColor() {
  const f = firstFront();
  return f ? f.color : '#1A2150';
}
function isSimple() {
  const f = firstFront();
  return ui.screen === 'app' && !ui.fullMode && !!(f && f.simple);
}

function lang() {
  // Pendant l'inscription d'un alter, l'interface suit tout de suite la langue choisie dans le formulaire.
  if ((ui.sheet === 'alterForm' && ui.key) || (ui.screen === 'setup' && ui.setupStep === 'first')) return ui.form.lang === 'en' ? 'en' : 'fr';
  if (ui.screen === 'who') {
    const a = ui.pickFront.length ? alter(ui.pickFront[0]) : null;
    return a ? a.lang : ui.baseLang;
  }
  if (ui.screen !== 'app') return ui.baseLang;
  if (ui.langOverride) return ui.langOverride;
  const f = firstFront();
  return f ? f.lang : ui.baseLang;
}
function t(key, vars) {
  let s = T[lang()][key];
  if (s === undefined) s = T.fr[key];
  if (s === undefined) return key;
  if (vars && typeof s === 'string') Object.keys(vars).forEach((k) => { s = s.replace('{' + k + '}', vars[k]); });
  return s;
}
function fmt(ts) {
  const loc = lang() === 'fr' ? 'fr-CA' : 'en-CA';
  const now = new Date();
  if (now.getTime() - ts < 60000) return t('justNow');
  const d = new Date(ts);
  const time = d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return time;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return t('yesterday') + ', ' + time;
  return d.toLocaleDateString(loc, { day: 'numeric', month: 'short' }) + ', ' + time;
}
function tint(hex, amt) {
  const n = parseInt(safeColor(hex).slice(1), 16);
  const mix = (c) => Math.round(c + (255 - c) * amt);
  return 'rgb(' + mix((n >> 16) & 255) + ',' + mix((n >> 8) & 255) + ',' + mix(n & 255) + ')';
}
function ageText(a) {
  const v = String(a.age || '').trim();
  return /^\d{1,3}$/.test(v) ? t('ageFmt', { n: v }) : v;
}
function typeName(x) {
  return TYPE_IDS.includes(x) ? t('types')[x] : x || '';
}
function roleName(r) {
  return ROLE_IDS.includes(r) ? t('roles')[r] : r || '';
}
function kindsText(list, nameOf) {
  return (list || []).map(nameOf).filter(Boolean).join(', ');
}
function roleAge(a) {
  return [kindsText(a.types, typeName), kindsText(a.roles, roleName), ageText(a)].filter(Boolean).join(' · ');
}
function subOf(a) {
  return [roleAge(a), a.lang.toUpperCase(), a.simple ? t('simpleBadge') : ''].filter(Boolean).join(' · ');
}
// Une trace ou un message peut être modifié par l'alter (ou le blend) qui l'a écrit, s'il est au front.
function isMine(ids) {
  const list = ids || [];
  return list.length ? list.some((id) => ui.front.includes(id)) : !ui.front.length;
}
// Anciennes valeurs (versions 1.0 à 1.2) → listes d'identifiants de types et de rôles.
const norm = (v) => String(v || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
let ALIASES = null;
function aliasMap() {
  if (ALIASES) return ALIASES;
  ALIASES = {};
  const add = (kind, id, words) => words.forEach((w) => { ALIASES[norm(w)] = [kind, id]; });
  ROLE_IDS.forEach((id) => add('role', id, [id, T.fr.roles[id], T.en.roles[id]]));
  TYPE_IDS.forEach((id) => add('type', id, [id, T.fr.types[id], T.en.types[id]]));
  add('role', 'host', ['hote', 'host']);
  add('role', 'protector', ['protecteur', 'protectrice']);
  add('role', 'persecutor', ['persecuteur', 'persecutrice']);
  add('role', 'gatekeeper', ['gardienne']);
  add('role', 'healer', ['soignante']);
  add('role', 'caretaker', ['caretaker', 'caregiver']);
  add('role', 'traumaHolder', ['porteur de trauma', 'porteuse de trauma']);
  add('role', 'social', ['social', 'sociale', 'alter social', 'alter sociale']);
  add('role', 'sexual', ['alter sexuel', 'alter sexuelle', 'sex alter']);
  add('type', 'little', ['petit', 'petite', 'enfant']);
  add('type', 'teen', ['ado', 'adolescent', 'adolescente']);
  add('type', 'nonhuman', ['non humain', 'non-humain', 'non humaine', 'non-humaine', 'non human', 'nonhuman']);
  add('type', 'ageslider', ['age slider', 'age-slider']);
  return ALIASES;
}
function migrateRole(a) {
  if (a.age === undefined) {
    // version 1.0 : un seul champ libre « Rôle ou âge »
    a.age = '';
    const m = String(a.role || '').trim().match(/^(\d{1,3})\s*(ans?|y\.?\s?o\.?|years?(\s+old)?|yrs?)?$/i);
    if (m) {
      a.age = m[1];
      a.role = '';
    }
  }
  // versions 1.0 à 1.2 : un seul type (a.type) et un seul rôle (a.role) ; maintenant des listes
  const inTypes = Array.isArray(a.types) ? a.types : a.type ? [a.type] : [];
  const inRoles = Array.isArray(a.roles) ? a.roles : a.role ? [a.role] : [];
  const types = [];
  const roles = [];
  const put = (list, v) => {
    const x = String(v || '').trim().slice(0, 40);
    if (x && !list.includes(x)) list.push(x);
  };
  const sort = (v, fallback) => {
    const hit = TYPE_IDS.includes(v) ? ['type', v] : ROLE_IDS.includes(v) ? ['role', v] : aliasMap()[norm(v)];
    if (hit) put(hit[0] === 'type' ? types : roles, hit[1]);
    else put(fallback, v); // terme inconnu : gardé tel quel, jamais effacé
  };
  inTypes.forEach((v) => sort(v, types));
  inRoles.forEach((v) => sort(v, roles));
  a.types = types.slice(0, 10);
  a.roles = roles.slice(0, 12);
  delete a.type;
  delete a.role;
  a.age = String(a.age || '').slice(0, 12);
}
function nextColor() {
  const used = alters().map((a) => a.color);
  return COLORS.find((c) => !used.includes(c)) || COLORS[alters().length % COLORS.length];
}
function migrate(d) {
  d.alters = Array.isArray(d.alters) ? d.alters : [];
  d.alters = d.alters.filter((a) => !a.removed || Date.now() - a.removed < TRASH_DAYS * DAY); // corbeille vidée après 30 jours
  d.feed = Array.isArray(d.feed) ? d.feed : [];
  d.messages = Array.isArray(d.messages) ? d.messages : [];
  d.settings = d.settings || {};
  d.alters.forEach((a) => {
    a.color = safeColor(a.color);
    a.lang = a.lang === 'en' ? 'en' : 'fr';
    a.name = String(a.name || '?');
    a.symbol = SYM[a.symbol] ? a.symbol : '';
    a.photo = safePhoto(a.photo);
    migrateRole(a);
  });
  d.feed.forEach((e) => {
    delete e.like; // ancien champ « Ça ressemblait à qui ? » : retiré
  });
  d.messages.forEach((m) => {
    m.seenBy = Array.isArray(m.seenBy) ? m.seenBy : [];
    m.from = Array.isArray(m.from) ? m.from : [];
  });
  return d;
}

// ---------- icônes (traits simples) ----------
const I = {
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  msg: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  buoy: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"/><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"/><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"/><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  del: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  undo: '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>',
  face: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
};
// Symboles d'avatar (icônes Feather, MIT, et Lucide, ISC)
const SYM = {
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  heart: I.heart,
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
  cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  flower: '<circle cx="12" cy="7" r="3"/><circle cx="16.8" cy="10.5" r="3"/><circle cx="15" cy="16" r="3"/><circle cx="9" cy="16" r="3"/><circle cx="7.2" cy="10.5" r="3"/><circle cx="12" cy="12" r="1.5"/>',
  paw: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
  cat: '<path d="M12 5c.67 0 1.35.09 2 .26 1.78-2 5.03-2.84 6.42-2.26 1.4.58-.42 7-.42 7 .57 1.07 1 2.24 1 3.44C21 17.9 16.97 21 12 21s-9-3-9-7.56c0-1.25.5-2.4 1-3.44 0 0-1.89-6.42-.5-7 1.39-.58 4.72.23 6.5 2.23A9.04 9.04 0 0 1 12 5Z"/><path d="M8 14v.5"/><path d="M16 14v.5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  book: I.book,
  feather: '<path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><line x1="16" y1="8" x2="2" y2="22"/><line x1="17.5" y1="15" x2="9" y2="15"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>'
};
function icon(name, size = 20, sw = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name]}</svg>`;
}
function symIcon(name, size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SYM[name]}</svg>`;
}
let _lg = 0;
const logo = () => { const n = 'lg' + (++_lg); return `<svg class="logo" width="52" height="62" viewBox="124 96 264 322" aria-hidden="true"><defs><linearGradient id="${n}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34454F"/><stop offset="1" stop-color="#151D23"/></linearGradient>
<radialGradient id="${n}glow" cx=".62" cy=".42" r=".55"><stop offset="0" stop-color="#F6DDB5" stop-opacity=".38"/><stop offset="1" stop-color="#F6DDB5" stop-opacity="0"/></radialGradient>
<linearGradient id="${n}cu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E39A68"/><stop offset="1" stop-color="#A9613A"/></linearGradient>
<linearGradient id="${n}sa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3E0BC"/><stop offset="1" stop-color="#D5B88A"/></linearGradient>
<linearGradient id="${n}cr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFBF2" stop-opacity=".98"/><stop offset="1" stop-color="#F3E8D6" stop-opacity=".9"/></linearGradient>
<linearGradient id="${n}rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M132 410V236a124 124 0 0 1 248 0V410Z" fill="url(#${n}cu)"/><path d="M132 410V236a124 124 0 0 1 248 0V410Z" fill="none" stroke="url(#${n}rim)" stroke-width="3"/><path d="M262 410V104a118 118 0 0 1 118 118V410Z" fill="url(#${n}sa)" fill-opacity=".96"/><path d="M262 410V104a118 118 0 0 1 118 118V410Z" fill="none" stroke="url(#${n}rim)" stroke-width="3"/><path d="M262 410V178a54 54 0 0 1 54 54V410Z" fill="url(#${n}cr)"/><path d="M262 410V178a54 54 0 0 1 54 54V410Z" fill="none" stroke="url(#${n}rim)" stroke-width="3"/></svg>`; };

// Avatar : photo, symbole ou initiale (dans cet ordre). « look » permet un aperçu avant d'enregistrer.
function avatar(a, size = 36, look) {
  const v = look || a || {};
  const style = `--c:${a || look ? safeColor(v.color) : GREY};--s:${size}px`;
  const ph = photoURL(v.photo);
  if (ph) return `<span class="av ph" style="${style}"><img src="${esc(ph)}" alt="" draggable="false"></span>`;
  if (SYM[v.symbol]) return `<span class="av" style="${style}">${symIcon(v.symbol, Math.max(12, Math.round(size * 0.54)))}</span>`;
  return `<span class="av" style="${style}">${esc(initial(look ? { name: v.name || '?' } : a))}</span>`;
}
function avatars(ids, size = 36) {
  if (!ids || !ids.length) return `<span class="avs">${avatar(null, size)}</span>`;
  return `<span class="avs">${ids.map((id) => avatar(alter(id), size)).join('')}</span>`;
}
// Un trait = { d, c } (tracé + couleur). Les dessins de la version 1.0 sont de simples tracés.
function strokes(paths, fallbackColor) {
  return (paths || []).map((p) => (typeof p === 'string' ? { d: p, c: fallbackColor, w: 4 } : { d: p && p.d, c: p && p.c }));
}
function strokesSVG(list) {
  return list.map((p) => `<path d="${esc(safePath(p.d))}" stroke="${safeColor(p.c)}"${p.w ? ` stroke-width="${p.w}"` : ''}/>`).join('');
}
function drawing(e) {
  const a = alter((e.authors || [])[0]);
  return `<svg class="drawing" viewBox="0 0 ${PAD_W} ${padH(e.ph)}" role="img" aria-label="${esc(t('drawAria'))}"><g fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${strokesSVG(strokes(e.paths, a ? a.color : '#1A2150'))}</g></svg>`;
}

// ---------- rendu ----------
function render() {
  const keep = {};
  $app.querySelectorAll('[data-keep]').forEach((el) => { keep[el.dataset.keep] = el.scrollTop; });
  document.documentElement.lang = lang();
  let html = '';
  switch (ui.screen) {
    case 'setup': html = renderSetup(); break;
    case 'lock': html = renderLock(); break;
    case 'friend': html = renderFriend(); break;
    case 'friendSent': html = renderFriendSent(); break;
    case 'who': html = renderWho(); break;
    case 'app': html = isSimple() ? renderSimple() : renderApp(); break;
    case 'fatal': html = `<section class="screen night center safe"><p class="tagline">${esc(t('noCrypto'))}</p></section>`; break;
    default: html = '';
  }
  if (ui.sheet && ui.key) html += renderSheet();
  if (ui.confirm) html += renderConfirm();
  $app.innerHTML = html;
  $app.querySelectorAll('[data-keep]').forEach((el) => {
    if (keep[el.dataset.keep] != null) el.scrollTop = keep[el.dataset.keep];
  });
  updateEnables();
}

function langSwitch(dark) {
  const L = ui.baseLang;
  return `<div class="seg ${dark ? 'dark' : ''}" role="group" aria-label="${esc(t('langAria'))}"><button data-act="baseLang" data-l="fr" aria-pressed="${L === 'fr'}">FR</button><button data-act="baseLang" data-l="en" aria-pressed="${L === 'en'}">EN</button></div>`;
}
function minPin() {
  return ui.screen === 'setup' ? MIN_NEW_CODE : MIN_CODE;
}
function dots() {
  const n = Math.max(minPin(), ui.pin.length);
  let s = '';
  for (let i = 0; i < n; i++) s += `<span class="dot ${i < ui.pin.length ? 'on' : ''}"></span>`;
  return `<div class="dots" aria-hidden="true">${s}</div>`;
}
function keypad(disabled) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  const dis = disabled ? 'disabled' : '';
  return `<div class="keypad">${keys.map((k) => {
    if (k === 'del') return `<button class="key" data-act="key" data-k="del" aria-label="${esc(t('erase'))}" ${dis}>${icon('del', 26)}</button>`;
    if (k === 'ok') return `<button class="key ok" data-act="key" data-k="ok" aria-label="${esc(t('ok'))}" data-enable="pinok">${icon('check', 26, 2.5)}</button>`;
    return `<button class="key" data-act="key" data-k="${k}" ${dis}>${k}</button>`;
  }).join('')}</div>`;
}
function errText() {
  if (ui.err === 'tooMany') return t('tooMany', { s: Math.ceil(store.lockoutRemaining() / 1000) });
  return t(ui.err);
}

function renderLock() {
  const meta = store.getMeta() || {};
  const wait = store.lockoutRemaining();
  const msg = ui.busy ? t('unlocking') : ui.err ? errText() : t('enterCode');
  const face = store.passkeyIds().length > 0;
  const pad = !face || ui.showCode;
  return `<section class="screen night lock safe scroll">
    <div class="row end">${langSwitch(true)}</div>
    ${logo()}
    <h1 class="brand">Entre nous</h1>
    <p class="tagline">${esc(t('tagline'))}</p>
    ${face ? `<button class="btn light big facebtn" data-act="unlockFace" ${ui.busy ? 'disabled' : ''}>${icon('face', 24)}<span>${esc(ui.showCode ? t('faceRetry') : t('faceBtn'))}</span></button>` : ''}
    ${pad ? `${dots()}
    <p class="pinmsg ${ui.err ? 'err' : ''}" role="status">${esc(msg)}</p>
    ${keypad(ui.busy || wait > 0)}` : `<p class="pinmsg ${ui.err ? 'err' : ''}" role="status">${ui.busy ? esc(t('unlocking')) : ui.err ? esc(errText()) : '&nbsp;'}</p>
    <button class="linkbtn light" data-act="showCode">${icon('lock', 18)}<span>${esc(t('useCode'))}</span></button>`}
    <p class="privacy">${icon('lock', 16)}<span>${esc(t('privacy'))}</span></p>
    ${meta.allowFriend !== false ? `<button class="linkbtn light" data-act="goFriend">${icon('pen', 18)}<span>${esc(t('friendLink'))}</span></button>` : ''}
    <div class="grow"></div>
    <p class="foot">${esc(t('footer'))}</p>
  </section>`;
}

function renderSetup() {
  const s = ui.setupStep;
  if (s === 'welcome') {
    return `<section class="screen night setup safe scroll">
      <div class="row end">${langSwitch(true)}</div>
      ${logo()}
      <h1 class="brand">Entre nous</h1>
      <p class="tagline">${esc(t('tagline'))}</p>
      <div class="card-dark"><h2>${esc(t('welcomeTitle'))}</h2><p>${esc(t('welcomeBody'))}</p></div>
      <div class="card-dark"><h2>${icon('lock', 18)}<span>${esc(t('privacyTitle'))}</span></h2><p>${esc(t('privacyBody'))}</p></div>
      <div class="card-dark"><h2>${esc(t('limitsTitle'))}</h2><p>${esc(t('limitsBody'))}</p>
        <label class="check dark"><input type="checkbox" data-toggle="setupConsent" ${ui.setupConsent ? 'checked' : ''}><span>${esc(t('consentLabel'))}</span></label>
        <button class="linkbtn light" data-act="setupPrivacy">${icon('lock', 18)}<span>${esc(t('privacyRead'))}</span></button></div>
      <button class="btn light big" data-act="setupStart" data-enable="setupConsent">${esc(t('start'))}</button>
      <label class="linkbtn light filebtn center">${icon('upload', 18)}<span>${esc(t('restore'))}</span><input type="file" accept=".json,application/json" data-file="import" class="sr"></label>
      <p class="foot">${esc(t('footer'))}</p>
    </section>`;
  }
  if (s === 'privacy') {
    return `<section class="screen night setup safe scroll">
      <div class="row between"><button class="linkbtn light" data-act="setupBack">${icon('back', 18)}<span>${esc(t('back'))}</span></button>${langSwitch(true)}</div>
      <h1 class="h1 light">${esc(t('privacyPage'))}</h1>
      <div class="card-dark">${privacyHTML()}</div>
    </section>`;
  }
  if (s === 'face') {
    const step2 = !!ui.setupFaceId;
    return `<section class="screen night setup safe scroll">
      <div class="row between"><button class="linkbtn light" data-act="setupBack">${icon('back', 18)}<span>${esc(t('back'))}</span></button>${langSwitch(true)}</div>
      <div class="logo">${icon('face', 64, 1.6)}</div>
      <h1 class="h1 light">${esc(t('faceTitle'))}</h1>
      <div class="card-dark"><p>${esc(t('faceWhy'))}</p><p>${esc(t('faceWarn'))}</p></div>
      ${step2 ? `<p class="tagline"><b>${esc(t('faceStep2'))}</b></p><button class="btn light big" data-act="setupFaceConfirm" ${ui.busy ? 'disabled' : ''}>${icon('face', 22)}<span>${esc(t('faceConfirm'))}</span></button>`
        : `<button class="btn light big" data-act="setupFace" ${ui.busy ? 'disabled' : ''}>${icon('face', 22)}<span>${esc(t('faceEnableNow'))}</span></button>`}
      <button class="linkbtn light center" data-act="setupSkipFace">${esc(t('faceSkip'))}</button>
    </section>`;
  }
  if (s === 'code' || s === 'confirm') {
    const backup = !!ui.setupFace;
    return `<section class="screen night lock safe scroll">
      <div class="row"><button class="linkbtn light" data-act="setupBack">${icon('back', 18)}<span>${esc(t('back'))}</span></button></div>
      ${backup && s === 'code' ? `<p class="okline">${icon('check', 18, 2.5)}<span>${esc(t('faceReady'))}</span></p>` : ''}
      <h1 class="h1 light">${esc(s === 'code' ? (backup ? t('createCodeBackup') : t('createCode')) : t('confirmCode'))}</h1>
      <p class="tagline">${esc(s === 'code' ? (backup ? t('createCodeBackupSub') : t('createCodeSub')) : t('confirmCodeSub'))}</p>
      ${dots()}
      <p class="pinmsg ${ui.err ? 'err' : ''}" role="status">${ui.err ? esc(t(ui.err)) : '&nbsp;'}</p>
      ${keypad(false)}
    </section>`;
  }
  if (s === 'first') {
    return `<section class="screen safe scroll setup-first">
      <h1 class="h1">${esc(t('firstTitle'))}</h1>
      <p class="muted">${esc(t('firstSub'))}</p>
      ${alterFields(false)}
      <button class="btn primary big" data-act="finishSetup" data-enable="fName">${esc(t('createSpace'))}</button>
      <div class="or"></div>
      <button class="btn secondary" data-act="finishDemo">${esc(t('tryDemo'))}</button>
      <p class="muted small">${esc(t('tryDemoSub'))}</p>
    </section>`;
  }
  return `<section class="screen night center safe"><div class="spinner" aria-hidden="true"></div><p class="tagline" role="status">${esc(t('creating'))}</p></section>`;
}

function alterFields(full) {
  const f = ui.form;
  const d = ui.drafts;
  const look = { name: d.fName || '?', color: f.color, symbol: f.symbol, photo: f.photo };
  return `<label class="field"><span>${esc(t('name'))}</span><input type="text" maxlength="40" autocomplete="off" data-draft="fName" value="${esc(d.fName || '')}"></label>
    ${full ? `<div class="field"><span>${esc(t('avatarLabel'))}</span>
      <div class="avrow">${avatar(null, 64, look)}<label class="btn secondary filebtn grow">${icon('camera', 18)}<span>${esc(t('avPhoto'))}</span><input type="file" accept="image/*" data-file="avatar" class="sr"></label></div>
      <div class="symbols" role="group" aria-label="${esc(t('avSymbol'))}"><button class="symbtn" style="--c:${safeColor(f.color)}" data-act="formSymbol" data-s="" aria-label="${esc(t('avInitial'))}" aria-pressed="${!f.symbol && !f.photo}">${esc(initial({ name: d.fName || '?' }))}</button>${Object.keys(SYM).map((s, i) => `<button class="symbtn" style="--c:${safeColor(f.color)}" data-act="formSymbol" data-s="${s}" aria-label="${esc(t('avSymbol'))} ${i + 1}" aria-pressed="${!f.photo && f.symbol === s}">${symIcon(s, 22)}</button>`).join('')}</div>
      <span class="muted small normal">${esc(t('avPhotoSub'))}</span></div>
    ${multiPick('fTypes', t('typeLabel'), TYPE_IDS, typeName, d.fTypes)}
    ${multiPick('fRoles', t('roleLabel'), ROLE_IDS, roleName, d.fRoles)}
    <label class="field agef"><span>${esc(t('age'))}</span><input type="text" inputmode="numeric" maxlength="12" autocomplete="off" data-draft="fAge" value="${esc(d.fAge || '')}"></label>` : ''}
    <div class="field"><span>${esc(t('color'))}</span><div class="swatches">${COLORS.map((c, i) => `<button class="swatch" style="--c:${c}" data-act="formColor" data-c="${c}" aria-label="${esc(t('color'))} ${i + 1}" aria-pressed="${f.color === c}"></button>`).join('')}</div></div>
    <div class="field"><span>${esc(t('language'))}</span><div class="chips"><button class="chip" data-act="formLang" data-l="fr" aria-pressed="${f.lang === 'fr'}">Français</button><button class="chip" data-act="formLang" data-l="en" aria-pressed="${f.lang === 'en'}">English</button></div></div>
    <label class="check"><input type="checkbox" data-form="simple" ${f.simple ? 'checked' : ''}><span>${esc(t('simpleMode'))}</span></label>
    ${full ? `<label class="field"><span>${esc(t('helps'))}</span><textarea rows="2" maxlength="300" data-draft="fHelps" placeholder="${esc(t('helpsPh'))}">${esc(d.fHelps || '')}</textarea></label>
    <label class="field"><span>${esc(t('bothers'))}</span><textarea rows="2" maxlength="300" data-draft="fBothers" placeholder="${esc(t('bothersPh'))}">${esc(d.fBothers || '')}</textarea></label>
    <label class="field"><span>${esc(t('welcome'))}</span><textarea rows="2" maxlength="300" data-draft="fWelcome" placeholder="${esc(t('welcomePh'))}">${esc(d.fWelcome || '')}</textarea></label>` : ''}`;
}

// Menu déroulant à cases à cocher (types ou rôles) : plusieurs choix possibles.
// Une ancienne valeur hors liste reste affichée, cochée, et peut être décochée.
function multiSummary(values, nameOf) {
  return kindsText(values, nameOf) || t('roleNone');
}
function multiPick(key, label, ids, nameOf, values) {
  const vals = values || [];
  const legacy = vals.filter((v) => !ids.includes(v));
  const box = (v) => `<label class="check"><input type="checkbox" data-multi="${key}" value="${esc(v)}" ${vals.includes(v) ? 'checked' : ''}><span>${esc(nameOf(v))}</span></label>`;
  return `<div class="field"><span id="${key}Label">${esc(label)} <span class="muted small normal">· ${esc(t('multiHint'))}</span></span>
    <details class="multi" data-multi-box="${key}" ${ui.multiOpen[key] ? 'open' : ''}><summary aria-labelledby="${key}Label ${key}Sum"><span id="${key}Sum" data-multi-sum="${key}">${esc(multiSummary(vals, nameOf))}</span></summary>
      <div class="multi-list">${legacy.concat(ids).map(box).join('')}</div></details></div>`;
}

function renderFriend() {
  const d = ui.drafts;
  return `<section class="screen safe scroll friendscreen">
    <div class="row"><button class="linkbtn" data-act="goLock">${icon('back', 18)}<span>${esc(t('back'))}</span></button></div>
    <span class="friendicon big">${icon('user', 28)}</span>
    <h1 class="h1">${esc(t('friendTitle'))}</h1>
    <p class="muted">${esc(t('friendIntro'))}</p>
    <label class="field"><span>${esc(t('friendName'))}</span><input type="text" maxlength="40" autocomplete="given-name" required aria-required="true" data-draft="friendName" value="${esc(d.friendName || '')}"><span class="muted small normal">${esc(t('friendNameSub'))}</span></label>
    <label class="field"><span>${esc(t('friendMsg'))}</span><textarea rows="6" maxlength="2000" required aria-required="true" data-draft="friendText" placeholder="${esc(t('friendMsgPh'))}">${esc(d.friendText || '')}</textarea></label>
    <button class="btn primary big" data-act="sendFriend" data-enable="friendText">${esc(t('friendSend'))}</button>
  </section>`;
}

function renderFriendSent() {
  return `<section class="screen safe center-col">
    <span class="okcircle">${icon('check', 34, 2.5)}</span>
    <h1 class="h1">${esc(t('friendThanksTitle'))}</h1>
    <p class="muted">${esc(t('friendThanksBody'))}</p>
    <button class="btn primary big" data-act="goLock">${esc(t('backToLock'))}</button>
  </section>`;
}

function renderWho() {
  return `<section class="screen who safe">
    <div><h1 class="h1">${esc(t('whoTitle'))}</h1><p class="muted">${esc(t('whoSub'))}</p></div>
    <div class="grid2 scroll grow" data-keep="who">
      ${alters().map((a) => {
        const on = ui.pickFront.includes(a.id);
        return `<div class="tilewrap"><button class="tile ${on ? 'on' : ''}" data-act="pick" data-id="${esc(a.id)}" aria-pressed="${on}">${avatar(a, 56)}<span class="tname">${esc(a.name)}</span><span class="tsub">${esc(subOf(a))}</span>${on ? `<span class="tick">${icon('check', 16, 3)}</span>` : ''}</button>${editPencil(a)}</div>`;
      }).join('')}
      <button class="tile add" data-act="newAlter">${icon('plus', 26)}<span>${esc(t('createSpace'))}</span></button>
    </div>
    <button class="btn outline ${ui.pickUnknown ? 'on' : ''}" data-act="pickUnknown" aria-pressed="${ui.pickUnknown}">${esc(t('dontKnow'))}</button>
    <button class="btn primary big" data-act="confirmWho" ${!ui.pickUnknown && !ui.pickFront.length ? 'disabled' : ''}>${esc(t('continue'))}</button>
    <button class="linkbtn small center" data-act="lockNow">${icon('lock', 16)}<span>${esc(t('lock'))}</span></button>
  </section>`;
}

function editPencil(a) {
  return `<button class="tile-edit" data-act="editAlter" data-id="${esc(a.id)}" aria-label="${esc(t('editNamed', { name: a.name }))}">${icon('pen', 18)}</button>`;
}

function tabBtn(id, ic, label) {
  const on = ui.tab === id;
  return `<button class="tab ${on ? 'on' : ''}" data-act="tab" data-tab="${id}" ${on ? 'aria-current="page"' : ''}>${icon(ic, 22)}<span>${esc(label)}</span></button>`;
}

function renderApp() {
  const tab = ui.tab;
  const content = tab === 'feed' ? feedHTML() : tab === 'messages' ? messagesHTML() : tab === 'spaces' ? spacesHTML() : knowHTML();
  let fab = '';
  if (tab === 'feed') fab = `<button class="fab" data-act="openTrace">${icon('pen', 20)}<span>${esc(t('leaveTrace'))}</span></button>`;
  if (tab === 'messages') fab = `<button class="fab" data-act="openMessage">${icon('pen', 20)}<span>${esc(t('write'))}</span></button>`;
  return `<section class="screen app">
    <header class="topbar">
      <button class="frontchip" data-act="goWho">${avatars(ui.front, 34)}<span class="fc-text"><span class="fc-label">${esc(t('atFront'))}</span> <span class="fc-name">${esc(frontLabel())}</span></span><span class="sr"> (${esc(t('change'))})</span></button>
      <span class="grow"></span>
      <button class="iconbtn" data-act="openSettings" aria-label="${esc(t('settings'))}">${icon('gear', 21)}</button>
      <button class="iconbtn" data-act="lockNow" aria-label="${esc(t('lock'))}">${icon('lock', 20)}</button>
      <button class="helpbtn" data-act="openHelp">${icon('buoy', 18)}<span>${esc(t('help'))}</span></button>
    </header>
    <div class="content scroll" data-keep="tab-${tab}">${content}</div>
    ${fab}
    <nav class="tabbar" aria-label="Navigation">${tabBtn('feed', 'book', t('tabFeed'))}${tabBtn('messages', 'msg', t('tabMsg'))}${tabBtn('spaces', 'users', t('tabSpaces'))}${tabBtn('know', 'heart', t('tabKnow'))}</nav>
  </section>`;
}

// Texte avant modification : toujours consultable, pour que personne ne réécrive l'histoire d'un autre.
function origHTML(x) {
  if (!x.orig) return '';
  const open = ui.origShown[x.id];
  return `<button class="linkbtn small" data-act="toggleOrig" data-id="${esc(x.id)}" aria-expanded="${!!open}">${esc(open ? t('hideOrig') : t('seeOrig'))}</button>${open ? `<p class="quote small"><b>${esc(t('origLabel'))}${esc(t('sep'))}</b>${esc(x.orig.text || '…')}</p>` : ''}`;
}

// Accueil doux pour la personne au front : pas de question, pas d'obligation.
function greetHTML() {
  const notes = ui.front.map(alter).filter((a) => a && a.welcome);
  return `<section class="box blue greet"><p class="gtitle">${esc(ui.front.length ? t('helloName', { name: namesOf(ui.front) }) : t('hello'))}</p><p class="small">${esc(t('takeTime'))}</p>
    ${notes.map((a) => `<p class="small"><b>${esc(t('welcomeForYou'))}${notes.length > 1 ? ' (' + esc(a.name) + ')' : ''}${esc(t('sep'))}</b>${esc(a.welcome)}</p>`).join('')}</section>`;
}

function feedHTML() {
  const items = ui.data.feed;
  return `${greetHTML()}${pendingHTML()}${draftHTML()}${shortCodeHTML()}${storageBannerHTML()}<h2 class="h2 mt">${esc(t('feedTitle'))}</h2><p class="muted small">${esc(t('feedSub'))}</p>
    ${items.length ? `<div class="list">${items.map(feedItem).join('')}</div>` : `<p class="empty">${esc(t('feedEmpty'))}</p>`}`;
}

function feedItem(e) {
  const authors = e.authors || [];
  const time = fmt(e.ts);
  if (e.type === 'system') {
    return `<div class="arrival sys">${icon('shield', 18)}<span class="grow minw"><b>${esc(authors.length ? namesOf(authors) : t('someone'))}</b> ${esc(sysText(e))}</span><span class="time">${esc(time)}</span></div>`;
  }
  if (e.type === 'arrival') {
    return `<div class="arrival">${avatars(authors, 24)}<span class="grow minw"><b>${esc(authors.length ? namesOf(authors) : t('unknownFront'))}</b>${authors.length > 1 ? ' (' + esc(t('blend')) + ')' : ''} · ${esc(t('arrivalLabel'))}</span><span class="time">${esc(time)}</span></div>`;
  }
  const hidden = !!e.difficult && !ui.revealed[e.id];
  const claimer = e.claimedBy ? alter(e.claimedBy) : null;
  const md = e.mood ? MOODS.find((x) => x.id === e.mood) : null;
  let cls = 'card';
  let head = avatars(authors, 36);
  let title = (authors.length ? namesOf(authors) : t('someone')) + (authors.length > 1 ? ' (' + t('blend') + ')' : '');
  let sub = time + (e.edited ? ' · ' + t('editedLabel') : '');
  let extra = '';
  let unsure = '';
  if (e.type === 'friend') {
    cls += ' friend';
    head = `<span class="friendicon">${icon('user', 18)}</span>`;
    title = t('friendNote') + (e.friendName ? ' · ' + e.friendName : '');
  }
  if (e.type === 'trace' && !hidden && isMine(authors)) {
    extra = `<div class="row end"><button class="linkbtn small" data-act="editEntry" data-id="${esc(e.id)}">${icon('pen', 16)}<span>${esc(t('edit'))}</span></button></div>`;
  }
  if (e.type === 'thanks') {
    cls += ' thanks';
    const to = alter(e.to);
    title = namesOf(authors) + ' → ' + (to ? to.name : '?');
    sub = t('thanksLabel') + ' · ' + time;
  }
  if (e.type === 'trace' && e.unsure && !claimer) unsure = t('unsureBadge');
  const body = hidden
    ? `<button class="hidden-box" data-act="reveal" data-id="${esc(e.id)}">${icon('eye', 20)}<span><b>${esc(t('difficult'))}</b> · ${esc(t('tapToRead'))}</span></button>`
    : `${e.text ? `<p class="text">${esc(e.text)}</p>` : ''}${origHTML(e)}${e.paths && e.paths.length ? drawing(e) : ''}`;
  return `<article class="${cls}">
    <div class="cardhead">${head}<div class="grow minw"><div class="ctitle">${esc(title)}</div><div class="csub">${esc(sub)}</div></div>${md ? `<span class="mood" style="--c:${md.color}">${esc(t('moods')[md.id])}</span>` : ''}</div>
    ${body}${extra}
    ${unsure ? `<div class="unsure"><span class="badge">${esc(unsure)}</span><button class="pill" data-act="openClaim" data-id="${esc(e.id)}">${esc(t('itWasMe'))}</button></div>` : ''}
    ${claimer ? `<div class="claimed">${avatar(claimer, 24)}<span>${esc(t('recognizedBy'))} ${esc(claimer.name)}</span></div>` : ''}
  </article>`;
}

function messagesHTML() {
  const msgs = ui.data.messages;
  return `<h2 class="h2">${esc(t('msgTitle'))}</h2><p class="muted small">${esc(t('msgSub'))}</p>
    ${msgs.length ? `<div class="list">${msgs.map((m) => {
      const from = m.from || [];
      const fa = from.length ? alter(from[0]) : null;
      const to = m.to === 'all' ? null : alter(m.to);
      const hidden = !!m.difficult && !ui.revealed[m.id];
      const forMe = m.to !== 'all' && ui.front.includes(m.to);
      return `<article class="card">
        <div class="cardhead">${avatar(fa, 36)}<div class="grow minw"><div class="ctitle">${esc(from.length ? namesOf(from) : t('someone'))} <span class="muted normal">→ ${esc(m.to === 'all' ? t('everyone') : to ? to.name : '?')}</span></div><div class="csub">${esc(fmt(m.ts) + (m.edited ? ' · ' + t('editedLabel') : ''))}</div></div>${forMe ? `<span class="badge blue">${esc(t('forYou'))}</span>` : ''}</div>
        ${hidden ? `<button class="hidden-box" data-act="reveal" data-id="${esc(m.id)}">${icon('eye', 20)}<span><b>${esc(t('difficult'))}</b> · ${esc(t('tapToRead'))}</span></button>` : `<p class="text">${esc(m.text)}</p>${origHTML(m)}`}
        <div class="row between gap"><div class="seen"><span>${esc(m.seenBy.length ? t('seenBy') : t('notSeen'))}</span>${m.seenBy.map((id) => avatar(alter(id), 22)).join('')}</div>${!hidden && isMine(from) ? `<button class="linkbtn small" data-act="editMsg" data-id="${esc(m.id)}">${icon('pen', 16)}<span>${esc(t('edit'))}</span></button>` : ''}</div>
      </article>`;
    }).join('')}</div>` : `<p class="empty">${esc(t('msgEmpty'))}</p>`}`;
}

function spacesHTML() {
  return `<h2 class="h2">${esc(t('spacesTitle'))}</h2><p class="muted small">${esc(t('spacesSub'))}</p>
    <div class="grid2">${alters().map((a) => `<div class="tilewrap"><button class="tile" data-act="openProfile" data-id="${esc(a.id)}">${avatar(a, 56)}<span class="tname">${esc(a.name)}</span><span class="tsub">${esc(roleAge(a))}</span><span class="tags"><span class="tag">${a.lang.toUpperCase()}</span>${a.simple ? `<span class="tag green">${esc(t('simpleBadge'))}</span>` : ''}</span></button>${editPencil(a)}</div>`).join('')}
      <button class="tile add" data-act="newAlter">${icon('plus', 26)}<span>${esc(t('createSpace'))}</span></button></div>
    <button class="btn secondary wide" data-act="openSettings">${icon('sliders', 18)}<span>${esc(t('settings'))}</span></button>`;
}

function knowHTML() {
  const qs = t('questions');
  const q = qs[ui.qIdx % qs.length];
  const targets = alters().filter((a) => !ui.front.includes(a.id));
  const thanks = ui.data.feed.filter((e) => e.type === 'thanks').slice(0, 5);
  const d = ui.drafts;
  return `<h2 class="h2">${esc(t('knowTitle'))}</h2><p class="muted small">${esc(t('knowSub'))}</p>
    <div class="stack">
      <section class="box"><span class="label">${esc(t('questionLabel'))}</span><p class="question">${esc(q)}</p>
        <textarea rows="3" maxlength="2000" data-draft="answer" aria-label="${esc(t('answerPh'))}" placeholder="${esc(t('answerPh'))}">${esc(d.answer || '')}</textarea>
        <div class="row gap"><button class="btn secondary grow" data-act="nextQ">${esc(t('anotherQ'))}</button><button class="btn primary grow" data-act="shareAnswer" data-enable="answer">${esc(t('shareFeed'))}</button></div>
      </section>
      <section class="box warm"><span class="label">${esc(t('thanksTitle'))}</span>
        ${targets.length ? `<div class="chips">${targets.map((a) => `<button class="chip person" data-act="thanksTo" data-id="${esc(a.id)}" aria-pressed="${ui.thanksTo === a.id}">${avatar(a, 30)}<span>${esc(a.name)}</span></button>`).join('')}</div>
        <input type="text" maxlength="300" data-draft="thanks" aria-label="${esc(t('thanksTitle'))}" placeholder="${esc(t('thanksPh'))}" value="${esc(d.thanks || '')}">
        <button class="btn primary" data-act="sendThanks" data-enable="thanks">${esc(t('sayThanks'))}</button>` : `<p class="muted small">${esc(t('thanksNobody'))}</p>`}
        ${thanks.map((e) => { const to = alter(e.to); return `<p class="thank"><b>${esc(e.authors && e.authors.length ? namesOf(e.authors) : t('someone'))} → ${esc(to ? to.name : '?')}</b><br>${esc(e.text)}</p>`; }).join('')}
      </section>
    </div>`;
}

function renderSimple() {
  const a = firstFront();
  const mine = ui.data.messages.filter((m) => m.to === a.id).slice(0, 3);
  const bg = currentMode() === 'dark' ? mixHex(a.color, '#0F1220', 0.8) : tint(a.color, 0.88);
  return `<section class="screen simple safe scroll" style="--simple-bg:${bg};--c:${safeColor(a.color)}" data-keep="simple">
    <div class="row gap">${avatar(a, 64)}<h1 class="h1 big">${esc(t('simpleHello'))} ${esc(a.name)}${esc(t('bang'))}</h1></div>
    <p class="bigq">${esc(t('simpleFeelQ'))}</p>
    <div class="grid2 tight">${MOODS.map((m) => { const l = t('moods')[m.id]; return `<button class="moodbig" data-act="simpleMood" data-m="${m.id}" aria-pressed="${ui.simpleSavedMood === m.id}"><span class="dotc big" style="--c:${m.color}"></span>${esc(l.charAt(0).toUpperCase() + l.slice(1))}</button>`; }).join('')}</div>
    ${ui.simpleSavedMood ? `<p class="noted" role="status">${esc(t('simpleNoted'))}</p>` : ''}
    ${ui.data.draft && ui.data.draft.kind === 'draw' && !ui.draftLinked ? `<button class="btn huge colored" data-act="resumeDraft">${icon('pen', 26)}<span>${esc(t('draftResumeDraw'))}</span></button>` : ''}
    <button class="btn huge colored" data-act="openTrace">${icon('pen', 26)}<span>${esc(t('simpleDraw'))}</span></button>
    <section class="box white"><span class="label big">${esc(t('simpleRead'))}</span>${mine.length ? mine.map((m) => `<p class="bigtext"><b>${esc(m.from && m.from.length ? namesOf(m.from) : t('someone'))}</b>${esc(t('sep'))}${esc(m.text)}</p>`).join('') : `<p class="muted">${esc(t('noMessages'))}</p>`}</section>
    <button class="btn huge helpbig" data-act="openHelp">${icon('buoy', 24)}<span>${esc(t('help'))}</span></button>
    <div class="row between"><button class="linkbtn" data-act="goWho">${esc(t('notMe'))}</button><button class="linkbtn" data-act="goFull">${esc(t('fullMode'))}</button></div>
  </section>`;
}

// ---------- feuilles (panneaux du bas) ----------
function renderSheet() {
  const titles = { trace: ui.editEntry ? t('editTrace') : t('traceTitle'), draw: t('simpleDraw'), message: ui.editMsg ? t('editMsg') : t('write'), help: t('helpTitle'), claim: t('claimTitle'), profile: t('profileTitle'), alterForm: ui.editId ? t('editSpace') : t('createSpace'), settings: t('settingsTitle'), privacy: t('privacyPage') };
  const bodies = { trace: sheetTrace, draw: sheetDraw, message: sheetMessage, help: sheetHelp, claim: sheetClaim, profile: sheetProfile, alterForm: sheetAlterForm, settings: sheetSettings, privacy: sheetPrivacy };
  // Bouton « Valider » toujours visible en haut, même quand le clavier cache le bas de l'écran.
  const valid = { trace: ['saveTrace', 'trace'], draw: ['saveTrace', 'trace'], message: ['sendMsg', 'msg'], alterForm: ['saveAlter', 'fName'] }[ui.sheet];
  const body = bodies[ui.sheet] ? bodies[ui.sheet]() : '';
  return `<div class="overlay" data-act="closeSheet"></div>
    <div class="sheet scroll" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" data-keep="sheet-${ui.sheet}">
      <div class="sheethead"><h2 id="sheetTitle" class="grow minw">${esc(titles[ui.sheet] || '')}</h2>${valid ? `<button class="btn primary sm" data-act="${valid[0]}" data-enable="${valid[1]}">${icon('check', 18, 2.5)}<span>${esc(t('validate'))}</span></button>` : ''}<button class="iconbtn round" data-act="closeSheet" aria-label="${esc(t('close'))}">${icon('x', 20)}</button></div>
      ${body}
    </div>`;
}

// Crayons de couleur + zone de dessin (h = hauteur de la zone)
function padHTML(h, big) {
  const a = firstFront();
  const own = a ? safeColor(a.color) : null;
  const pens = (own && !PEN_COLORS.includes(own) ? [own] : []).concat(PEN_COLORS);
  const pen = ui.penColor || pens[0];
  return `<div class="pens ${big ? 'big' : ''}" role="group" aria-label="${esc(t('penColor'))}">${pens.map((c, i) => `<button class="swatch" style="--c:${c}" data-act="penColor" data-c="${c}" aria-label="${esc(t('penColor'))} ${i + 1}" aria-pressed="${pen === c}"></button>`).join('')}</div>
    <svg id="pad" class="pad" viewBox="0 0 ${PAD_W} ${h}" data-h="${h}" role="img" aria-label="${esc(t('drawLabel'))}"><g id="padPaths" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${strokesSVG(ui.draftPaths)}</g><path id="padCur" d="" fill="none" stroke="${pen}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <div class="row end gap"><button class="linkbtn small" data-act="undoStroke">${icon('undo', 16)}<span>${esc(t('undo'))}</span></button><button class="linkbtn small" data-act="clearDrawing">${esc(t('clear'))}</button></div>`;
}

function sheetTrace() {
  return `<p class="muted small">${esc(t('signedBy'))} <b class="ink">${esc(ui.editEntry ? namesOf((ui.data.feed.find((x) => x.id === ui.editEntry) || {}).authors) || t('someone') : frontLabel())}</b></p>
    <textarea rows="4" maxlength="4000" data-draft="trace" aria-label="${esc(t('traceTitle'))}" placeholder="${esc(t('tracePh'))}">${esc(ui.drafts.trace || '')}</textarea>
    <div class="field"><span>${esc(t('moodLabel'))}</span><div class="chips">${MOODS.map((m) => `<button class="chip" data-act="mood" data-m="${m.id}" aria-pressed="${ui.draftMood === m.id}"><span class="dotc" style="--c:${m.color}"></span>${esc(t('moods')[m.id])}</button>`).join('')}</div></div>
    <div class="field"><span>${esc(t('drawLabel'))}</span>${padHTML(ui.padH, false)}</div>
    <label class="check"><input type="checkbox" data-toggle="draftUnsure" ${ui.draftUnsure ? 'checked' : ''}><span>${esc(t('unsureToggle'))}</span></label>
    <label class="check"><input type="checkbox" data-toggle="draftDifficult" ${ui.draftDifficult ? 'checked' : ''}><span>${esc(t('difficultToggle'))}</span></label>
    <div class="row gap"><button class="btn secondary grow" data-act="closeSheet">${esc(t('cancel'))}</button><button class="btn primary grow" data-act="saveTrace" data-enable="trace">${esc(t('validate'))}</button></div>`;
}

// Page de dessin du mode simple (souvent pour un little) : pas de texte, des couleurs, une grande zone.
function sheetDraw() {
  return `${padHTML(ui.padH, true)}
    <button class="btn huge colored" style="--c:${safeColor(inkColor())}" data-act="saveTrace" data-enable="trace">${icon('check', 26, 2.5)}<span>${esc(t('keepDrawing'))}</span></button>`;
}

function sheetMessage() {
  const opts = [{ id: 'all', label: t('everyone') }].concat(alters().map((a) => ({ id: a.id, label: a.name })));
  return `<p class="muted small">${esc(t('from'))} <b class="ink">${esc(frontLabel())}</b></p>
    <div class="field"><span>${esc(t('to'))}</span><div class="chips">${opts.map((o) => `<button class="chip" data-act="msgTo" data-to="${esc(o.id)}" aria-pressed="${ui.msgTo === o.id}">${esc(o.label)}</button>`).join('')}</div></div>
    <textarea rows="4" maxlength="4000" data-draft="msg" aria-label="${esc(t('write'))}" placeholder="${esc(t('msgPh'))}">${esc(ui.drafts.msg || '')}</textarea>
    <label class="check"><input type="checkbox" data-toggle="msgDifficult" ${ui.msgDifficult ? 'checked' : ''}><span>${esc(t('difficultToggle'))}</span></label>
    <div class="row gap"><button class="btn secondary grow" data-act="closeSheet">${esc(t('cancel'))}</button><button class="btn primary grow" data-act="sendMsg" data-enable="msg">${esc(ui.editMsg ? t('validate') : t('send'))}</button></div>`;
}

function privacyHTML() {
  return `<p>${esc(t('limitsBody'))}</p>${t('privacyDetail').map((x) => `<h3>${esc(x[0])}</h3><p>${esc(x[1])}</p>`).join('')}`;
}

function sheetPrivacy() {
  return `<section class="box">${privacyHTML()}</section><button class="btn secondary" data-act="closeSheet">${esc(t('close'))}</button>`;
}

function sheetHelp() {
  return `<section class="box green"><span class="label">${esc(t('groundTitle'))}</span><p>${esc(t('groundBody'))}</p><p>${esc(t('breathe'))}</p></section>
    <section class="box rose"><span class="label">${esc(t('crisisTitle'))}</span><p>${esc(t('crisisBody'))}</p>
      <div class="row gap wrap"><a class="btn primary grow" href="tel:988">${icon('phone', 18)}<span>${esc(t('call988'))}</span></a><a class="btn secondary grow" href="sms:988">${icon('msg', 18)}<span>${esc(t('text988'))}</span></a></div>
      <p class="small">${esc(t('infoSocialSub'))}</p>
      <div class="row gap wrap"><a class="btn secondary grow" href="tel:811">${icon('phone', 18)}<span>${esc(t('infoSocial'))}</span></a></div>
      <p><b>${esc(t('emergency'))}</b></p></section>
    <button class="linkbtn" data-act="openPrivacy">${icon('lock', 18)}<span>${esc(t('privacyPage'))}</span></button>
    <button class="btn secondary" data-act="closeSheet">${esc(t('close'))}</button>`;
}

function sheetClaim() {
  const e = ui.data.feed.find((x) => x.id === ui.claimFor);
  const txt = e ? e.text || (e.mood ? t('moods')[e.mood] : '') : '';
  return `${txt ? `<p class="quote">${esc(txt)}</p>` : ''}
    <div class="grid2 tight">${alters().map((a) => `<button class="tile row" data-act="claim" data-id="${esc(a.id)}">${avatar(a, 40)}<span class="tname">${esc(a.name)}</span></button>`).join('')}</div>`;
}

function sheetProfile() {
  const a = alter(ui.profileId);
  if (!a) return '';
  const count = ui.data.feed.filter((e) => e.type === 'trace' && (e.authors || []).includes(a.id)).length;
  return `<div class="row gap">${avatar(a, 64)}<div class="minw"><div class="pname">${esc(a.name)}</div><div class="muted small">${esc(subOf(a))}</div></div></div>
    ${a.welcome ? `<section class="box blue"><span class="label">${esc(t('welcome'))}</span><p>${esc(a.welcome)}</p></section>` : ''}
    <section class="infos"><span class="label">${esc(t('helps'))}</span><p>${esc(a.helps || t('notFilled'))}</p></section>
    <section class="infos"><span class="label">${esc(t('bothers'))}</span><p>${esc(a.bothers || t('notFilled'))}</p></section>
    <section class="infos"><span class="label">${esc(t('traces'))}</span><p>${esc(t('tracesCount', { n: count }))}</p></section>
    <button class="btn secondary" data-act="editAlter" data-id="${esc(a.id)}">${icon('pen', 18)}<span>${esc(t('edit'))}</span></button>`;
}

function sheetAlterForm() {
  return `${alterFields(true)}
    <p class="muted small">${esc(t('noApproval'))}</p>
    <button class="btn primary big" data-act="saveAlter" data-enable="fName">${icon('check', 20, 2.5)}<span>${esc(t('validate'))}</span></button>
    ${ui.editId ? `<button class="btn danger-outline" data-act="deleteAlter" data-id="${esc(ui.editId)}">${esc(t('deleteSpace'))}</button>` : ''}`;
}

function sheetSettings() {
  const meta = store.getMeta() || {};
  const d = ui.drafts;
  const th = currentTheme();
  const md = currentMode();
  const lo = ui.langOverride;
  const pm = themePref.mode;
  return `<section class="box"><h3>${esc(t('theme'))}</h3>
      <div class="themes">${THEMES.map((x) => `<button class="theme-opt" data-act="setTheme" data-th="${x.id}" aria-pressed="${th === x.id}"><span class="theme-sw">${x.sw[md].map((c) => `<span style="background:${c}"></span>`).join('')}</span><span class="theme-name">${esc(t('theme' + x.name))}</span><span class="theme-sub">${esc(t('theme' + x.name + 'Sub'))}</span></button>`).join('')}</div>
      <span class="label">${esc(t('modeLabel'))}</span>
      <div class="seg wide" role="group" aria-label="${esc(t('modeLabel'))}"><button data-act="setMode" data-m="light" aria-pressed="${pm === 'light'}">${icon('sun', 16)} ${esc(t('modeLight'))}</button><button data-act="setMode" data-m="dark" aria-pressed="${pm === 'dark'}">${icon('moon', 16)} ${esc(t('modeDark'))}</button><button data-act="setMode" data-m="system" aria-pressed="${pm === 'system'}">${esc(t('modeSystem'))}</button></div>
      <p class="muted small">${esc(t('modeSystemSub'))}</p>
    </section>
    <section class="box"><h3>${esc(t('uiLanguage'))}</h3>
      <div class="seg wide" role="group" aria-label="${esc(t('uiLanguage'))}"><button data-act="setUiLang" data-l="auto" aria-pressed="${!lo}">${esc(t('langAuto'))}</button><button data-act="setUiLang" data-l="fr" aria-pressed="${lo === 'fr'}">Français</button><button data-act="setUiLang" data-l="en" aria-pressed="${lo === 'en'}">English</button></div>
      <p class="muted small">${esc(t('langAutoSub'))}</p>
    </section>
    ${faceBoxHTML()}
    <label class="check big"><input type="checkbox" data-meta="allowFriend" ${meta.allowFriend !== false ? 'checked' : ''}><span><b>${esc(t('allowFriend'))}</b><br><span class="muted small">${esc(t('allowFriendSub'))}</span></span></label>
    <section class="box"><h3>${esc(t('changeCode'))}</h3>
      <label class="field"><span>${esc(t('currentCode'))}</span><input type="password" inputmode="numeric" autocomplete="off" maxlength="${MAX_CODE}" data-draft="cOld" value="${esc(d.cOld || '')}"></label>
      <label class="field"><span>${esc(t('newCode'))}</span><input type="password" inputmode="numeric" autocomplete="new-password" maxlength="${MAX_CODE}" data-draft="cNew" value="${esc(d.cNew || '')}"></label>
      <label class="field"><span>${esc(t('newCode2'))}</span><input type="password" inputmode="numeric" autocomplete="new-password" maxlength="${MAX_CODE}" data-draft="cNew2" value="${esc(d.cNew2 || '')}"></label>
      <button class="btn primary" data-act="changeCode" data-enable="code">${esc(t('changeCode'))}</button>
    </section>
    <section class="box"><h3>${esc(t('exportBackup'))}</h3><p class="muted small">${esc(t('exportSub'))}</p>
      <button class="btn secondary" data-act="exportBackup" data-enable="idle">${icon('download', 18)}<span>${esc(t('exportBackup'))}</span></button>
    </section>
    ${storageBoxHTML()}
    ${trashHTML()}
    ${wipeBoxHTML()}
    <section class="box"><h3>${esc(t('privacyPage'))}</h3><p class="muted small">${esc(t('limitsBody'))}</p>
      <button class="btn secondary" data-act="openPrivacy">${icon('lock', 18)}<span>${esc(t('privacyRead'))}</span></button></section>
    <section class="box"><h3>${esc(t('about'))}</h3><p class="muted small">${esc(t('aboutBody', { v: VERSION }))}</p><p class="muted small">© DIYu</p></section>`;
}

// Face ID ou empreinte : activer, terminer l'activation, ou arrêter (24 h plus tard)
function faceBoxHTML() {
  const d = ui.drafts;
  const on = store.passkeyIds().length > 0;
  const p = store.getPending();
  let body;
  if (ui.facePending) {
    body = `<p class="small"><b>${esc(t('faceStep2'))}</b></p><button class="btn primary" data-act="confirmFace" ${ui.busy ? 'disabled' : ''}>${icon('face', 20)}<span>${esc(t('faceConfirm'))}</span></button>`;
  } else if (on && p && p.kind === 'faceOff') {
    body = `<p class="small"><b>${esc(t('pendingFaceOff', { d: whenText(p.at) }))}</b></p><button class="btn secondary" data-act="cancelPending">${esc(t('cancelPlanned'))}</button>`;
  } else if (on) {
    body = `<p class="small"><b>${icon('check', 16, 2.5)} ${esc(t('faceIsOn'))}</b></p>
      <details class="guard" data-multi-box="guardFace" ${ui.multiOpen.guardFace ? 'open' : ''}><summary>${esc(t('faceOff'))}</summary>
        <p class="muted small">${esc(t('faceOffWhy'))}</p>
        <label class="field"><span>${esc(t('currentCode'))}</span><input type="password" inputmode="numeric" autocomplete="off" maxlength="${MAX_CODE}" data-draft="cFace" value="${esc(d.cFace || '')}"></label>
        <button class="btn danger-outline" data-act="planFaceOff" data-enable="guardFace">${esc(t('faceOffPlan'))}</button></details>`;
  } else {
    body = `<p class="muted small">${esc(t('faceWarn'))}</p><button class="btn primary" data-act="enableFace" ${ui.busy ? 'disabled' : ''}>${icon('face', 20)}<span>${esc(t('faceEnable'))}</span></button>`;
  }
  return `<section class="box"><h3>${esc(t('faceTitle'))}</h3><p class="small">${esc(t('faceWhy'))}</p>${body}</section>`;
}
// Espaces retirés : récupérables pendant 30 jours
function trashHTML() {
  const gone = ui.data ? ui.data.alters.filter((a) => a.removed) : [];
  if (!gone.length) return '';
  return `<section class="box"><h3>${esc(t('trashTitle'))}</h3><p class="muted small">${esc(t('trashSub'))}</p>
    ${gone.map((a) => `<div class="row gap">${avatar(a, 36)}<span class="grow minw"><b>${esc(a.name)}</b><br><span class="muted small">${esc(t('trashUntil', { d: whenText(a.removed + TRASH_DAYS * DAY) }))}</span></span><button class="btn secondary sm" data-act="restoreAlter" data-id="${esc(a.id)}">${esc(t('restoreSpace'))}</button></div>`).join('')}</section>`;
}
// Tout effacer : demande le code, puis se fait 24 h plus tard (n'importe quel alter peut annuler)
function wipeBoxHTML() {
  const p = store.getPending();
  if (p && p.kind === 'wipe') {
    return `<section class="box rose"><h3>${esc(t('wipe'))}</h3><p class="small"><b>${esc(t('pendingWipe', { d: whenText(p.at) }))}</b></p><button class="btn secondary" data-act="cancelPending">${esc(t('cancelPlanned'))}</button></section>`;
  }
  return `<section class="box"><h3>${esc(t('wipe'))}</h3><p class="muted small">${esc(t('wipeWhy'))}</p>
    <label class="field"><span>${esc(t('currentCode'))}</span><input type="password" inputmode="numeric" autocomplete="off" maxlength="${MAX_CODE}" data-draft="cWipe" value="${esc(ui.drafts.cWipe || '')}"></label>
    <button class="btn danger" data-act="planWipe" data-enable="guardWipe">${esc(t('wipePlan'))}</button></section>`;
}

function renderConfirm() {
  return `<div class="overlay top"></div>
    <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlgText">
      <p id="dlgText">${esc(ui.confirm.text)}</p>
      <div class="row gap"><button class="btn secondary grow" data-act="confirmNo">${esc(t('no'))}</button><button class="btn primary grow" data-act="confirmYes">${esc(t('yes'))}</button></div>
    </div>`;
}

// ---------- boutons actifs ou non ----------
function canDo(rule) {
  const d = (k) => (ui.drafts[k] || '').trim();
  switch (rule) {
    case 'pinok':
      return ui.pin.length >= minPin() && !ui.busy && !(ui.screen === 'lock' && store.lockoutRemaining() > 0);
    case 'setupConsent': return !!ui.setupConsent;
    case 'idle': return !ui.busy; // pas de sauvegarde pendant un changement de code
    case 'fName': return !!d('fName');
    case 'friendText': return !!d('friendText') && !!d('friendName') && !ui.busy;
    case 'trace': return !!d('trace') || !!ui.draftMood || ui.draftPaths.length > 0;
    case 'msg': return !!d('msg');
    case 'answer': return !!d('answer');
    case 'thanks': return !!ui.thanksTo && !!d('thanks');
    case 'guardFace': return d('cFace').length >= MIN_CODE && !ui.busy;
    case 'guardWipe': return d('cWipe').length >= MIN_CODE && !ui.busy;
    case 'code': {
      const n1 = d('cNew');
      return d('cOld').length >= MIN_CODE && n1.length >= MIN_NEW_CODE && /^\d+$/.test(n1) && n1 === d('cNew2') && !ui.busy;
    }
    default: return true;
  }
}
function updateEnables() {
  $app.querySelectorAll('[data-enable]').forEach((b) => { b.disabled = !canDo(b.dataset.enable); });
}

// ---------- enregistrement ----------
let saveTimer = null;
let saving = Promise.resolve();
function persist() {
  if (!ui.key) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; doSave(); }, 250);
}
function doSave() {
  const key = ui.key;
  const data = ui.data;
  if (!key || !data) return saving;
  saving = saving
    .then(() => store.saveVault(key, data))
    .then(() => { if (ui.saveFailed) { ui.saveFailed = false; render(); } })
    .catch(() => { ui.saveFailed = true; showToast(t('saveError')); render(); });
  return saving;
}
async function flush() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    await doSave();
  } else {
    await saving;
  }
}

let toastTimer = null;
function showToast(text) {
  if (!$toast) return;
  $toast.textContent = text;
  $toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $toast.classList.remove('show'), 2600);
}
function askConfirm(text, yes) {
  ui.confirm = { text, yes };
  render();
}

// ---------- code ----------
function onKey(k) {
  if (ui.busy) return;
  if (ui.screen === 'lock' && !ui.showCode) ui.showCode = true; // on tape le code au clavier : on l'affiche
  if (k === 'del') {
    ui.pin = ui.pin.slice(0, -1);
    if (ui.err !== 'tooMany') ui.err = '';
    return render();
  }
  if (k === 'ok') return submitPin();
  if (ui.pin.length >= MAX_CODE) return;
  ui.pin += k;
  if (ui.err !== 'tooMany') ui.err = '';
  render();
}

function submitPin() {
  if (ui.pin.length < minPin()) return;
  if (ui.screen === 'lock') return tryUnlock();
  if (ui.screen !== 'setup') return;
  if (ui.setupStep === 'code') {
    ui.pin1 = ui.pin;
    ui.pin = '';
    ui.err = '';
    ui.setupStep = 'confirm';
    return render();
  }
  if (ui.setupStep === 'confirm') {
    if (ui.pin !== ui.pin1) {
      ui.pin = '';
      ui.pin1 = '';
      ui.err = 'codesDiffer';
      ui.setupStep = 'code';
      return render();
    }
    ui.pin = '';
    ui.err = '';
    ui.setupStep = 'first';
    ui.form = { color: COLORS[0], lang: ui.baseLang, simple: false };
    ui.drafts = {};
    return render();
  }
}

let countdown = null;
function startCountdown() {
  clearInterval(countdown);
  countdown = setInterval(() => {
    if (ui.screen !== 'lock') { clearInterval(countdown); return; }
    if (store.lockoutRemaining() <= 0) { clearInterval(countdown); ui.err = ''; }
    render();
  }, 1000);
}

async function tryUnlock() {
  if (store.lockoutRemaining() > 0) {
    ui.err = 'tooMany';
    return render();
  }
  ui.busy = true;
  render();
  const pin = ui.pin;
  let opened;
  try {
    opened = await store.unlock(pin);
    ui.shortCode = pin.length < MIN_NEW_CODE ? pin.length : 0; // code court : on propose de l'allonger
  } catch (e) {
    store.registerFail();
    ui.busy = false;
    ui.pin = '';
    ui.err = store.lockoutRemaining() > 0 ? 'tooMany' : 'wrongCode';
    render();
    if (ui.err === 'tooMany') startCountdown();
    return;
  }
  await enterApp(opened.key, opened.data);
}

// Face ID ou empreinte : aucun code à retenir. La pause après des codes ratés ne s'applique pas ici.
async function unlockFace(auto) {
  if (ui.busy) return;
  ui.err = '';
  const started = Date.now();
  try {
    // appelé tout de suite (certains téléphones l'exigent juste après un toucher)
    const asked = passkey.open(store.prfSalt(), store.passkeyIds());
    ui.busy = true;
    render();
    const res = await asked;
    const opened = await store.unlockWithPasskey(res.id, res.prf);
    await enterApp(opened.key, opened.data);
  } catch (e) {
    ui.busy = false;
    const blocked = auto && e && e.name === 'NotAllowedError' && Date.now() - started < 700;
    if (!blocked) {
      // annulé ou raté : on propose le code, Face ID reste disponible
      ui.showCode = true;
      if (!(e && e.name === 'NotAllowedError')) ui.err = 'faceFail';
    }
    render();
  }
}
// Face ID se lance tout seul quand l'appli s'ouvre ou revient à l'écran (pas juste après « Verrouiller »).
let faceAuto = true;
function autoFace() {
  if (!faceAuto || ui.screen !== 'lock' || ui.busy || ui.showCode || document.visibilityState !== 'visible') return;
  if (!store.passkeyIds().length) return; // la pause après des codes faux ne bloque pas Face ID
  faceAuto = false;
  unlockFace(true);
}

async function enterApp(key, data) {
  migrate(data);
  const notes = await store.readOutbox(data.priv);
  if (notes.length) {
    notes.forEach((n) => {
      data.feed.push({ id: uid(), type: 'friend', ts: Number(n.ts) || Date.now(), friendName: String(n.name || '').slice(0, 40), text: String(n.text || '').slice(0, 2000), claimedBy: null });
    });
    data.feed.sort((a, b) => b.ts - a.ts);
    await store.saveVault(key, data);
    store.clearOutbox();
  }
  store.resetFails();
  ui.key = key;
  ui.data = data;
  ui.pin = '';
  ui.busy = false;
  ui.err = '';
  ui.facePending = null;
  lastActivity = Date.now();
  if (runDuePending()) return;
  goWho();
}

// Exécute une action prévue dont les 24 h sont passées. Renvoie true si le carnet a été effacé.
function runDuePending() {
  const p = store.getPending();
  if (!p || Date.now() < p.at) return false;
  store.clearPending();
  if (p.kind === 'faceOff') {
    store.removePasskeys();
    return false;
  }
  wipeAll();
  return true;
}

// Note discrète dans le fil : qui a fait quoi (changement de code, Face ID, effacement prévu…)
function addSys(kind, extra) {
  if (!ui.data) return;
  ui.data.feed.unshift(Object.assign({ id: uid(), type: 'system', ts: Date.now(), kind, authors: ui.front.slice() }, extra || {}));
}
function whenText(ts) {
  const loc = lang() === 'fr' ? 'fr-CA' : 'en-CA';
  return new Date(ts).toLocaleString(loc, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
}
function sysText(e) {
  const v = { name: e.name || '?', d: e.at ? whenText(e.at) : '' };
  switch (e.kind) {
    case 'code': return t('sysCode');
    case 'faceOn': return t('sysFaceOn');
    case 'faceOff': return t('sysFaceOff', v);
    case 'wipe': return t('sysWipe', v);
    case 'cancel': return t('sysCancel');
    case 'removed': return t('sysRemoved', v);
    case 'restored': return t('sysRestored', v);
    case 'spaceEdited': return t('sysSpaceEdited', v);
    default: return '';
  }
}
// Brouillon gardé (chiffré) quand l'appli s'est verrouillée pendant l'écriture
function draftHTML() {
  const d = ui.data && ui.data.draft;
  if (!d || ui.draftLinked) return '';
  const who = d.by && d.by.length ? namesOf(d.by) : t('someone');
  return `<section class="box warm draftbox" role="status"><p><b>${esc(t('draftKept', { who, when: fmt(d.ts) }))}</b></p>
    <div class="row gap"><button class="btn primary grow" data-act="resumeDraft">${esc(t('draftResume'))}</button><button class="btn secondary" data-act="discardDraft">${esc(t('draftDiscard'))}</button></div></section>`;
}
function shortCodeHTML() {
  if (!ui.shortCode) return '';
  return `<section class="box warm" role="status"><p class="small">${esc(t('shortCode', { n: ui.shortCode }))}</p><button class="btn secondary" data-act="openSettings">${esc(t('changeCode'))}</button></section>`;
}
function storageBannerHTML() {
  const u = store.usage();
  if (!ui.saveFailed && u.pct < 70) return '';
  return `<section class="box rose" role="alert"><p><b>${esc(ui.saveFailed ? t('storageFull') : t('storageWarn'))}</b></p><button class="btn secondary" data-act="exportBackup" data-enable="idle">${icon('download', 18)}<span>${esc(t('exportBackup'))}</span></button></section>`;
}
function storageBoxHTML() {
  const u = store.usage();
  const mb = (u.used / 1e6).toLocaleString(lang() === 'fr' ? 'fr-CA' : 'en-CA', { maximumFractionDigits: 2 });
  return `<section class="box"><h3>${esc(t('storageTitle'))}</h3><div class="meter" role="img" aria-label="${u.pct} %"><span style="width:${Math.min(100, u.pct)}%"></span></div>
    <p class="small">${esc(t('storageUsed', { mb, pct: u.pct }))}</p>${u.pct >= 70 ? `<p class="small"><b>${esc(t('storageWarn'))}</b></p>` : ''}</section>`;
}

function pendingHTML() {
  const p = store.getPending();
  if (!p) return '';
  const txt = p.kind === 'wipe' ? t('pendingWipe', { d: whenText(p.at) }) : t('pendingFaceOff', { d: whenText(p.at) });
  return `<section class="box rose pending" role="status"><p><b>${esc(txt)}</b></p><p class="small">${esc(t('pendingAnyone'))}</p><button class="btn secondary" data-act="cancelPending">${esc(t('cancelPlanned'))}</button></section>`;
}

async function finishSetup(useDemo) {
  let data;
  if (useDemo) {
    data = demoData(Date.now());
  } else {
    const name = (ui.drafts.fName || '').trim();
    if (!name) return;
    // L'écran verrouillé parlera la langue choisie pour ce premier espace.
    ui.baseLang = ui.form.lang === 'en' ? 'en' : 'fr';
    data = { v: 1, settings: {}, feed: [], messages: [], alters: [{ id: uid(), name: name.slice(0, 40), color: safeColor(ui.form.color), lang: ui.baseLang, simple: !!ui.form.simple, types: [], roles: [], age: '', symbol: '', photo: '', helps: '', bothers: '', welcome: '', created: Date.now() }] };
  }
  ui.setupStep = 'creating';
  render();
  try {
    const key = await store.createVault(ui.pin1, data, { lang: ui.baseLang, face: ui.setupFace });
    ui.setupFace = null; // le secret Face ID ne reste pas en mémoire
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    ui.key = key;
    ui.data = migrate(data);
    ui.pin1 = '';
    ui.drafts = {};
    ui.front = [];
    lastActivity = Date.now();
    goWho();
    if (!useDemo) {
      ui.pickFront = [data.alters[0].id]; // le premier espace est déjà coché
      render();
    }
  } catch (e) {
    ui.setupStep = 'first';
    render();
    showToast(t('saveError'));
  }
}

// ---------- navigation ----------
function goWho() {
  ui.screen = 'who';
  ui.pickFront = ui.front.filter((id) => liveAlter(id));
  ui.pickUnknown = ui.frontUnknown;
  ui.sheet = null;
  render();
}

function markSeen() {
  if (!ui.front.length) return;
  ui.data.messages.forEach((m) => {
    ui.front.forEach((id) => { if (!m.seenBy.includes(id)) m.seenBy.push(id); });
  });
}

function confirmWho() {
  const front = ui.pickUnknown ? [] : ui.pickFront.filter((id) => liveAlter(id));
  if (!front.length && !ui.pickUnknown) return;
  ui.front = front;
  ui.frontUnknown = ui.pickUnknown;
  ui.data.feed.unshift({ id: uid(), type: 'arrival', ts: Date.now(), authors: front.slice() });
  ui.langOverride = null;
  ui.fullMode = false;
  ui.tab = 'feed';
  ui.sheet = null;
  ui.simpleSavedMood = null;
  ui.revealed = {};
  ui.screen = 'app';
  const f = firstFront();
  if (f && f.simple) markSeen();
  persist();
  render();
}

function goTab(tab) {
  ui.tab = ['feed', 'messages', 'spaces', 'know'].includes(tab) ? tab : 'feed';
  if (ui.tab === 'messages') {
    markSeen();
    persist();
  }
  render();
}

// skipSave : une autre fenêtre a enregistré ; on verrouille sans écraser son travail.
async function lockNow(skipSave) {
  if (skipSave === true) {
    clearTimeout(saveTimer);
    saveTimer = null;
  } else {
    captureDraft();
    try { await flush(); } catch (e) { /* déjà signalé */ }
  }
  // Après un verrouillage, personne n'est coché dans « Qui est là ? » : chacun se choisit.
  ui.front = [];
  ui.pickFront = [];
  ui.pickUnknown = false;
  ui.shortCode = 0;
  ui.draftLinked = false;
  ui.origShown = {};
  ui.showCode = false;
  faceAuto = false; // après « Verrouiller », pas de Face ID automatique tout de suite
  if ($toast) $toast.classList.remove('show');
  ui.key = null;
  ui.data = null;
  ui.sheet = null;
  ui.confirm = null;
  ui.pin = '';
  ui.err = '';
  ui.busy = false;
  ui.fullMode = false;
  ui.revealed = {};
  ui.drafts = {};
  ui.draftPaths = [];
  ui.penColor = null;
  ui.editEntry = null;
  ui.editMsg = null;
  ui.form = { color: COLORS[0], lang: ui.baseLang, simple: false, symbol: '', photo: '' };
  ui.langOverride = null;
  ui.screen = 'lock';
  revokePhotos();
  render();
}

function closeSheet() {
  // On annule l'écriture : le brouillon gardé pour cette feuille n'a plus de raison d'être.
  if (ui.draftLinked && ui.data && ui.data.draft && ['trace', 'draw', 'message'].includes(ui.sheet)) {
    delete ui.data.draft;
    persist();
  }
  ui.draftLinked = false;
  cur = null;
  ui.sheet = null;
  ui.editId = null;
  ui.editEntry = null;
  ui.editMsg = null;
  ['cOld', 'cNew', 'cNew2'].forEach((k) => { delete ui.drafts[k]; });
  render();
}

// ---------- actions ----------
// Garde le texte (ou le dessin) en cours, chiffré, si l'appli se verrouille ou passe en arrière-plan.
function captureDraft() {
  if (!ui.data) return;
  const s = ui.sheet;
  const text = (ui.drafts.trace || '').trim();
  if ((s === 'trace' || s === 'draw') && (text || ui.draftPaths.length || ui.draftMood)) {
    ui.data.draft = { kind: s, ts: Date.now(), by: ui.front.slice(), text: ui.drafts.trace || '', mood: ui.draftMood, unsure: !!ui.draftUnsure, difficult: !!ui.draftDifficult, paths: ui.draftPaths.map((p) => ({ d: p.d, c: p.c })), ph: ui.padH, editEntry: ui.editEntry || null };
  } else if (s === 'message' && (ui.drafts.msg || '').trim()) {
    ui.data.draft = { kind: 'message', ts: Date.now(), by: ui.front.slice(), text: ui.drafts.msg || '', to: ui.msgTo, difficult: !!ui.msgDifficult, editMsg: ui.editMsg || null };
  } else {
    return; // rien en cours : on ne touche pas à un brouillon déjà gardé
  }
  ui.draftLinked = true;
  persist();
}
function resumeDraft() {
  const d = ui.data && ui.data.draft;
  if (!d) return;
  if (d.kind === 'message') {
    ui.editMsg = d.editMsg && ui.data.messages.some((m) => m.id === d.editMsg) ? d.editMsg : null;
    ui.drafts.msg = String(d.text || '');
    ui.msgTo = d.to === 'all' || liveAlter(d.to) ? d.to : 'all';
    ui.msgDifficult = !!d.difficult;
    ui.sheet = 'message';
  } else {
    ui.editEntry = d.editEntry && ui.data.feed.some((x) => x.id === d.editEntry) ? d.editEntry : null;
    ui.drafts.trace = String(d.text || '');
    ui.draftMood = d.mood || null;
    ui.draftUnsure = !!d.unsure;
    ui.draftDifficult = !!d.difficult;
    ui.draftPaths = strokes(d.paths, '#1A2150');
    ui.padH = padH(d.ph);
    ui.penColor = null;
    cur = null;
    ui.sheet = d.kind === 'draw' ? 'draw' : 'trace';
  }
  ui.draftLinked = true;
  render();
}
function discardDraft() {
  if (ui.data) delete ui.data.draft;
  ui.draftLinked = false;
  persist();
  render();
}

function openTrace() {
  ui.drafts.trace = '';
  ui.draftMood = null;
  ui.draftUnsure = false;
  ui.draftDifficult = false;
  ui.draftPaths = [];
  ui.penColor = null;
  ui.editEntry = null;
  ui.draftLinked = false;
  cur = null;
  // En mode simple : une page juste pour dessiner, plus grande, sans champ texte.
  ui.sheet = isSimple() ? 'draw' : 'trace';
  ui.padH = ui.sheet === 'draw' ? PAD_H_DRAW : PAD_H_TRACE;
  render();
}
// Modifier sa propre trace (texte, humeur, dessin), puis « Valider ».
function openEditEntry(id) {
  const e = ui.data.feed.find((x) => x.id === id);
  if (!e || e.type !== 'trace' || !isMine(e.authors)) return;
  const a = alter((e.authors || [])[0]);
  ui.editEntry = e.id;
  ui.drafts.trace = e.text || '';
  ui.draftMood = e.mood || null;
  ui.draftUnsure = !!e.unsure;
  ui.draftDifficult = !!e.difficult;
  ui.draftPaths = strokes(e.paths, a ? a.color : '#1A2150');
  ui.penColor = null;
  cur = null;
  ui.padH = e.paths && e.paths.length ? padH(e.ph) : PAD_H_TRACE;
  ui.sheet = 'trace';
  render();
}
function saveTrace() {
  if (!canDo('trace')) return;
  const fields = { mood: ui.draftMood, text: (ui.drafts.trace || '').trim(), unsure: ui.draftUnsure, difficult: ui.draftDifficult, paths: ui.draftPaths.map((p) => (p.w ? { d: p.d, c: p.c, w: p.w } : { d: p.d, c: p.c })), ph: ui.padH || PAD_H_TRACE };
  const old = ui.editEntry ? ui.data.feed.find((x) => x.id === ui.editEntry) : null;
  if (old) {
    if (!old.orig && (old.text || '') !== fields.text) old.orig = { text: old.text || '', ts: old.ts }; // la première version reste lisible
    Object.assign(old, fields, { edited: Date.now() });
  } else {
    ui.data.feed.unshift(Object.assign({ id: uid(), type: 'trace', ts: Date.now(), authors: ui.front.slice(), claimedBy: null }, fields));
    if (isSimple()) ui.simpleSavedMood = ui.simpleSavedMood || 'drawing';
  }
  if (ui.draftLinked && ui.data.draft) delete ui.data.draft;
  ui.draftLinked = false;
  ui.drafts.trace = '';
  ui.draftPaths = [];
  ui.editEntry = null;
  ui.sheet = null;
  ui.tab = 'feed';
  persist();
  render();
  showToast(t('saved'));
}
function openMessage() {
  ui.draftLinked = false;
  ui.msgTo = 'all';
  ui.msgDifficult = false;
  ui.drafts.msg = '';
  ui.editMsg = null;
  ui.sheet = 'message';
  render();
}
function openEditMsg(id) {
  const m = ui.data.messages.find((x) => x.id === id);
  if (!m || !isMine(m.from)) return;
  ui.editMsg = m.id;
  ui.msgTo = m.to === 'all' || liveAlter(m.to) ? m.to : 'all';
  ui.msgDifficult = !!m.difficult;
  ui.drafts.msg = m.text || '';
  ui.sheet = 'message';
  render();
}
function sendMsg() {
  const text = (ui.drafts.msg || '').trim();
  if (!text) return;
  const old = ui.editMsg ? ui.data.messages.find((x) => x.id === ui.editMsg) : null;
  if (old) {
    // Le texte a changé : les autres ne l'ont pas encore vu.
    if (!old.orig && old.text !== text) old.orig = { text: old.text || '', ts: old.ts }; // la première version reste lisible
    Object.assign(old, { to: ui.msgTo, text, difficult: ui.msgDifficult, edited: Date.now(), seenBy: ui.front.slice() });
  } else {
    ui.data.messages.unshift({ id: uid(), ts: Date.now(), from: ui.front.slice(), to: ui.msgTo, text, seenBy: ui.front.slice(), difficult: ui.msgDifficult });
  }
  if (ui.draftLinked && ui.data.draft) delete ui.data.draft;
  ui.draftLinked = false;
  ui.drafts.msg = '';
  ui.editMsg = null;
  ui.sheet = null;
  ui.tab = 'messages';
  persist();
  render();
  if (old) showToast(t('saved'));
}
function claim(alterId) {
  const e = ui.data.feed.find((x) => x.id === ui.claimFor);
  if (e && liveAlter(alterId)) e.claimedBy = alterId;
  ui.claimFor = null;
  ui.sheet = null;
  persist();
  render();
}
function shareAnswer() {
  const answer = (ui.drafts.answer || '').trim();
  if (!answer) return;
  const qs = t('questions');
  ui.data.feed.unshift({ id: uid(), type: 'trace', ts: Date.now(), authors: ui.front.slice(), mood: null, text: qs[ui.qIdx % qs.length] + '\n' + answer, unsure: false, difficult: false, paths: [], claimedBy: null });
  ui.drafts.answer = '';
  ui.tab = 'feed';
  persist();
  render();
}
function sendThanks() {
  const text = (ui.drafts.thanks || '').trim();
  if (!ui.thanksTo || !text) return;
  ui.data.feed.unshift({ id: uid(), type: 'thanks', ts: Date.now(), authors: ui.front.slice(), to: ui.thanksTo, text });
  ui.drafts.thanks = '';
  ui.thanksTo = null;
  persist();
  render();
  showToast(t('saved'));
}
function simpleMood(id) {
  ui.data.feed.unshift({ id: uid(), type: 'trace', ts: Date.now(), authors: ui.front.slice(), mood: id, text: '', unsure: false, difficult: false, paths: [], claimedBy: null });
  ui.simpleSavedMood = id;
  persist();
  render();
}
function openAlterForm(id) {
  const a = id ? alter(id) : null;
  ui.editId = a ? a.id : null;
  ui.form = { color: a ? a.color : nextColor(), lang: a ? a.lang : lang(), simple: a ? !!a.simple : false, symbol: a ? a.symbol || '' : '', photo: a ? a.photo || '' : '' };
  Object.assign(ui.drafts, { fName: a ? a.name : '', fTypes: a ? (a.types || []).slice() : [], fRoles: a ? (a.roles || []).slice() : [], fAge: a ? a.age || '' : '', fHelps: a ? a.helps || '' : '', fBothers: a ? a.bothers || '' : '', fWelcome: a ? a.welcome || '' : '' });
  ui.multiOpen = {};
  ui.sheet = 'alterForm';
  render();
}
function saveAlter() {
  const d = (k) => (ui.drafts[k] || '').trim();
  const name = d('fName');
  if (!name) return;
  const editing = ui.editId ? alter(ui.editId) : null;
  // des choix de la liste, ou d'anciens termes déjà enregistrés (jamais effacés sans le vouloir)
  const keep = (list, ids, old) => (list || []).filter((v, i, all) => all.indexOf(v) === i && (ids.includes(v) || (old || []).includes(v)));
  const fields = {
    name: name.slice(0, 40),
    types: keep(ui.drafts.fTypes, TYPE_IDS, editing && editing.types),
    roles: keep(ui.drafts.fRoles, ROLE_IDS, editing && editing.roles),
    age: d('fAge').slice(0, 12),
    symbol: SYM[ui.form.symbol] ? ui.form.symbol : '',
    photo: safePhoto(ui.form.photo),
    helps: d('fHelps').slice(0, 300),
    bothers: d('fBothers').slice(0, 300),
    welcome: d('fWelcome').slice(0, 300),
    color: safeColor(ui.form.color),
    lang: ui.form.lang === 'en' ? 'en' : 'fr',
    simple: !!ui.form.simple
  };
  if (editing) {
    Object.assign(editing, fields);
    if (!ui.front.includes(editing.id)) addSys('spaceEdited', { name: editing.name }); // quelqu'un d'autre a modifié cet espace
    // Si cet alter est au front, l'interface prend tout de suite sa langue.
    if (ui.front.includes(editing.id)) ui.langOverride = null;
    ui.editId = null;
    if (ui.screen === 'who') {
      ui.sheet = null;
    } else {
      ui.profileId = editing.id;
      ui.sheet = 'profile';
    }
  } else {
    // Nouvel espace : on demande « Qui est là ? » avec ce nouvel alter déjà coché (et dans sa langue).
    const a = Object.assign({ id: uid(), created: Date.now() }, fields);
    ui.data.alters.push(a);
    ui.editId = null;
    persist();
    goWho();
    ui.pickFront = [a.id];
    ui.pickUnknown = false;
  }
  persist();
  render();
  showToast(t('saved'));
}
function deleteAlter(id) {
  const a = alter(id);
  if (!a) return;
  a.removed = Date.now(); // va dans la corbeille (30 jours), ses traces restent dans le fil
  addSys('removed', { name: a.name });
  ui.front = ui.front.filter((x) => x !== id);
  ui.pickFront = ui.pickFront.filter((x) => x !== id);
  ui.sheet = null;
  ui.editId = null;
  persist();
  render();
}
function restoreAlter(id) {
  const a = alter(id);
  if (!a || !a.removed) return;
  delete a.removed;
  addSys('restored', { name: a.name });
  persist();
  render();
  showToast(t('saved'));
}
async function changeCode() {
  if (!canDo('code')) return;
  ui.busy = true;
  render();
  try {
    await flush();
    ui.key = await store.changeCode(ui.drafts.cOld.trim(), ui.drafts.cNew.trim(), ui.key);
    ['cOld', 'cNew', 'cNew2'].forEach((k) => { delete ui.drafts[k]; });
    addSys('code');
    ui.shortCode = 0;
    persist();
    showToast(t('codeChanged'));
  } catch (e) {
    showToast(t('wrongCode'));
  }
  ui.busy = false;
  render();
}
// ---------- Face ID / empreinte ----------
function faceError(e) {
  const n = e && e.name;
  const m = e && e.message;
  if (n === 'NotAllowedError' || n === 'AbortError') return t('faceCancelled');
  if (n === 'InvalidStateError') return t('faceExists');
  if (m === 'no-prf' || m === 'no-webauthn' || n === 'NotSupportedError' || n === 'SecurityError') return t('faceNoSupport');
  return t('faceFail');
}
async function enableFace() {
  if (ui.busy || !ui.key) return;
  let res;
  try {
    const asked = passkey.create(store.prfSalt(), store.passkeyIds(), 'Entre nous'); // tout de suite après le toucher
    ui.busy = true;
    render();
    res = await asked;
  } catch (e) {
    ui.busy = false;
    render();
    showToast(faceError(e));
    return;
  }
  if (!res.prf) {
    // Ce téléphone donne le secret seulement à la première ouverture : une dernière confirmation.
    ui.busy = false;
    ui.facePending = { id: res.id };
    render();
    return;
  }
  await finishFace(res.id, res.prf);
}
async function confirmFace() {
  if (ui.busy || !ui.facePending) return;
  try {
    const asked = passkey.open(store.prfSalt(), [ui.facePending.id]);
    ui.busy = true;
    render();
    const res = await asked;
    await finishFace(res.id, res.prf);
  } catch (e) {
    ui.busy = false;
    render();
    showToast(faceError(e));
  }
}
async function finishFace(id, prf) {
  try {
    await flush();
    await store.addPasskey(ui.key, id, prf);
    ui.facePending = null;
    addSys('faceOn');
    persist();
    showToast(t('faceDone'));
  } catch (e) {
    showToast(t('faceFail'));
  }
  ui.busy = false;
  render();
}

// Installation : Face ID d'abord. La clé du carnet n'existe pas encore : on garde le secret
// en mémoire le temps de choisir le code de secours, puis tout est chiffré ensemble.
async function setupFace() {
  if (ui.busy) return;
  const salt = b64(crypto.getRandomValues(new Uint8Array(32)));
  try {
    const asked = passkey.create(salt, [], 'Entre nous');
    ui.busy = true;
    render();
    const res = await asked;
    ui.busy = false;
    if (res.prf) {
      ui.setupFace = { id: res.id, prf: res.prf, salt };
      ui.setupStep = 'code';
    } else {
      ui.setupFaceId = { id: res.id, salt };
    }
    render();
  } catch (e) {
    ui.busy = false;
    const msg = faceError(e);
    if (msg === t('faceNoSupport')) ui.setupStep = 'code'; // pas possible ici : on passe au code
    render();
    showToast(msg);
  }
}
async function setupFaceConfirm() {
  if (ui.busy || !ui.setupFaceId) return;
  const pend = ui.setupFaceId;
  try {
    const asked = passkey.open(pend.salt, [pend.id]);
    ui.busy = true;
    render();
    const res = await asked;
    ui.setupFace = { id: res.id, prf: res.prf, salt: pend.salt };
    ui.setupFaceId = null;
    ui.busy = false;
    ui.setupStep = 'code';
    render();
  } catch (e) {
    ui.busy = false;
    render();
    showToast(faceError(e));
  }
}

// ---------- actions protégées : code + 24 h ----------
async function planProtected(kind, draftKey) {
  const pin = (ui.drafts[draftKey] || '').trim();
  ui.busy = true;
  render();
  try {
    await store.checkCode(pin);
  } catch (e) {
    ui.busy = false;
    render();
    showToast(t('wrongCode'));
    return;
  }
  const at = Date.now() + PROTECT_DELAY;
  store.setPending(kind, at);
  addSys(kind === 'wipe' ? 'wipe' : 'faceOff', { at });
  delete ui.drafts[draftKey];
  ui.busy = false;
  persist();
  render();
  showToast(t('planned'));
}
function cancelPending() {
  if (!store.getPending()) return;
  store.clearPending();
  addSys('cancel');
  persist();
  render();
  showToast(t('pendingCancelled'));
}

async function exportBackup() {
  if (ui.busy) return;
  try { await flush(); } catch (e) { /* ignoré */ }
  const blob = new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const d = new Date();
  const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const a = document.createElement('a');
  a.href = url;
  a.download = 'entre-nous-sauvegarde-' + day + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function handleImport(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    let o = null;
    try { o = JSON.parse(String(r.result)); } catch (e) { o = null; }
    if (!store.isBackup(o)) { showToast(t('importBad')); return; }
    const doIt = async () => {
      if (ui.key) { try { await flush(); } catch (e) { /* ignoré */ } }
      store.importAll(o);
      ui.key = null;
      ui.data = null;
      ui.sheet = null;
      ui.front = [];
      ui.pin = '';
      ui.err = '';
      ui.baseLang = o.meta.lang === 'en' ? 'en' : 'fr';
      ui.screen = 'lock';
      render();
      showToast(t('importDone'));
    };
    if (store.hasVault()) askConfirm(t('importConfirm'), doIt);
    else doIt();
  };
  r.readAsText(file);
}
function wipeAll() {
  clearTimeout(saveTimer);
  saveTimer = null;
  store.wipe();
  Object.assign(ui, { key: null, data: null, sheet: null, confirm: null, front: [], pin: '', pin1: '', err: '', drafts: {}, screen: 'setup', setupStep: 'welcome', setupConsent: false });
  render();
}
async function sendFriend() {
  const text = (ui.drafts.friendText || '').trim();
  const name = (ui.drafts.friendName || '').trim();
  if (!text || !name) return; // le prénom est obligatoire : le système sait qui a écrit
  ui.busy = true;
  render();
  try {
    await store.addFriendNote({ ts: Date.now(), text: text.slice(0, 2000), name: name.slice(0, 40) });
    ui.drafts = {};
    ui.screen = 'friendSent';
  } catch (e) {
    showToast(e && e.message === 'outbox-full' ? t('friendFull') : t('saveError'));
  }
  ui.busy = false;
  render();
}

const ACTIONS = {
  key: (d) => onKey(d.k),
  baseLang: (d) => {
    ui.baseLang = d.l === 'en' ? 'en' : 'fr';
    try { store.setMetaField('lang', ui.baseLang); } catch (e) { /* ignoré */ }
    render();
  },
  goFriend: () => { ui.drafts = {}; ui.screen = 'friend'; render(); },
  goLock: () => { ui.drafts = {}; ui.screen = 'lock'; render(); },
  sendFriend: () => sendFriend(),
  setupStart: () => { ui.setupStep = ui.canFace && !ui.setupFace ? 'face' : 'code'; ui.pin = ''; ui.pin1 = ''; ui.err = ''; render(); },
  setupFace: () => setupFace(),
  setupFaceConfirm: () => setupFaceConfirm(),
  setupSkipFace: () => { ui.setupFace = null; ui.setupFaceId = null; ui.setupStep = 'code'; render(); },
  showCode: () => { ui.showCode = true; render(); },
  setupBack: () => { ui.setupStep = ui.setupStep === 'confirm' ? 'code' : 'welcome'; ui.pin = ''; ui.pin1 = ''; ui.err = ''; render(); },
  finishSetup: () => finishSetup(false),
  finishDemo: () => finishSetup(true),
  formColor: (d) => { ui.form.color = safeColor(d.c); render(); },
  formLang: (d) => { ui.form.lang = d.l === 'en' ? 'en' : 'fr'; render(); },
  pick: (d) => {
    const p = ui.pickFront;
    ui.pickFront = p.includes(d.id) ? p.filter((x) => x !== d.id) : p.concat([d.id]);
    ui.pickUnknown = false;
    render();
  },
  pickUnknown: () => { ui.pickUnknown = !ui.pickUnknown; ui.pickFront = []; render(); },
  confirmWho: () => confirmWho(),
  newAlter: () => openAlterForm(null),
  lockNow: () => lockNow(),
  goWho: () => goWho(),
  setUiLang: (d) => { ui.langOverride = d.l === 'fr' || d.l === 'en' ? d.l : null; render(); },
  setTheme: (d) => { applyTheme({ theme: d.th, mode: themePref.mode }, true); render(); },
  setMode: (d) => { applyTheme({ theme: themePref.theme, mode: d.m }, true); render(); },
  formSymbol: (d) => { ui.form.symbol = SYM[d.s] ? d.s : ''; ui.form.photo = ''; render(); },
  editEntry: (d) => openEditEntry(d.id),
  editMsg: (d) => openEditMsg(d.id),
  penColor: (d) => { ui.penColor = safeColor(d.c); render(); },
  undoStroke: () => { ui.draftPaths.pop(); cur = null; updatePad(true); updateEnables(); },
  openHelp: () => { ui.sheet = 'help'; render(); },
  openPrivacy: () => { ui.sheet = 'privacy'; render(); },
  setupPrivacy: () => { ui.setupStep = 'privacy'; render(); },
  tab: (d) => goTab(d.tab),
  openTrace: () => openTrace(),
  openMessage: () => openMessage(),
  reveal: (d) => { ui.revealed[d.id] = true; render(); },
  openClaim: (d) => { ui.claimFor = d.id; ui.sheet = 'claim'; render(); },
  claim: (d) => claim(d.id),
  openProfile: (d) => { ui.profileId = d.id; ui.sheet = 'profile'; render(); },
  editAlter: (d) => openAlterForm(d.id),
  saveAlter: () => saveAlter(),
  deleteAlter: (d) => askConfirm(t('deleteSpaceConfirm', { name: (alter(d.id) || {}).name || '' }), () => deleteAlter(d.id)),
  restoreAlter: (d) => restoreAlter(d.id),
  resumeDraft: () => resumeDraft(),
  discardDraft: () => discardDraft(),
  toggleOrig: (d) => { ui.origShown[d.id] = !ui.origShown[d.id]; render(); },
  applyUpdate: () => { flush().catch(() => {}).finally(() => location.reload()); },
  unlockFace: () => unlockFace(),
  enableFace: () => enableFace(),
  confirmFace: () => confirmFace(),
  planFaceOff: () => askConfirm(t('faceOffConfirm'), () => planProtected('faceOff', 'cFace')),
  planWipe: () => askConfirm(t('wipeConfirm'), () => planProtected('wipe', 'cWipe')),
  cancelPending: () => cancelPending(),
  openSettings: () => { ui.multiOpen.guardFace = false; ui.sheet = 'settings'; render(); },
  closeSheet: () => closeSheet(),
  mood: (d) => { ui.draftMood = ui.draftMood === d.m ? null : d.m; render(); },
  clearDrawing: () => { ui.draftPaths = []; cur = null; updatePad(true); updateEnables(); },
  saveTrace: () => saveTrace(),
  msgTo: (d) => { ui.msgTo = d.to; render(); },
  sendMsg: () => sendMsg(),
  nextQ: () => { ui.qIdx = (ui.qIdx + 1) % T.fr.questions.length; ui.drafts.answer = ''; render(); },
  shareAnswer: () => shareAnswer(),
  thanksTo: (d) => { ui.thanksTo = ui.thanksTo === d.id ? null : d.id; render(); },
  sendThanks: () => sendThanks(),
  simpleMood: (d) => simpleMood(d.m),
  goFull: () => { ui.fullMode = true; render(); },
  changeCode: () => changeCode(),
  exportBackup: () => exportBackup(),
  confirmYes: () => { const f = ui.confirm && ui.confirm.yes; ui.confirm = null; render(); if (f) f(); },
  confirmNo: () => { ui.confirm = null; render(); }
};

// ---------- événements ----------
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el || el.disabled || !$app.contains(el)) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  ev.preventDefault();
  fn(el.dataset, el);
});

// Garde ouvert/fermé un menu à cases à cocher quand l'écran est redessiné.
document.addEventListener('toggle', (ev) => {
  const el = ev.target;
  if (el && el.dataset && el.dataset.multiBox) ui.multiOpen[el.dataset.multiBox] = el.open;
}, true);

document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (el && el.dataset && el.dataset.draft) {
    ui.drafts[el.dataset.draft] = el.value;
    updateEnables();
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (!el || !el.dataset) return;
  if (el.dataset.multi) {
    // cases à cocher d'un menu type/rôle : on met à jour le résumé sans tout redessiner (le menu reste ouvert)
    const k = el.dataset.multi;
    ui.drafts[k] = Array.from(document.querySelectorAll(`input[data-multi="${k}"]`)).filter((c) => c.checked).map((c) => c.value);
    const sum = document.querySelector(`[data-multi-sum="${k}"]`);
    if (sum) sum.textContent = multiSummary(ui.drafts[k], k === 'fTypes' ? typeName : roleName);
    return;
  }
  if (el.dataset.draft) { ui.drafts[el.dataset.draft] = el.value; updateEnables(); return; } // menus déroulants
  if (el.dataset.toggle) { ui[el.dataset.toggle] = el.checked; updateEnables(); return; }
  if (el.dataset.form) { ui.form[el.dataset.form] = el.checked; return; }
  if (el.dataset.meta === 'allowFriend') { store.setMetaField('allowFriend', el.checked); return; }
  if (el.dataset.file === 'import') { handleImport(el.files && el.files[0]); el.value = ''; return; }
  if (el.dataset.file === 'avatar') { loadAvatarPhoto(el.files && el.files[0]); el.value = ''; }
});

// Photo d'avatar : recadrée en carré 192 px et réencodée (les métadonnées, dont la position GPS, disparaissent).
async function loadAvatarPhoto(file) {
  if (!file || !/^image\//.test(file.type || 'image/')) { showToast(t('avPhotoBad')); return; }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const S = 192;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error('empty');
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, S, S);
    g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, S, S);
    const data = c.toDataURL('image/jpeg', 0.82);
    if (!safePhoto(data)) throw new Error('bad');
    if (ui.sheet !== 'alterForm') return;
    ui.form.photo = data;
    ui.form.symbol = '';
    render();
  } catch (e) {
    showToast(t('avPhotoBad'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') {
    if (ui.confirm) { ui.confirm = null; render(); return; }
    if (ui.sheet) { closeSheet(); return; }
  }
  const pinScreen = ui.screen === 'lock' || (ui.screen === 'setup' && (ui.setupStep === 'code' || ui.setupStep === 'confirm'));
  if (!pinScreen || ui.confirm) return;
  const tag = ev.target && ev.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (/^\d$/.test(ev.key)) { ev.preventDefault(); onKey(ev.key); }
  else if (ev.key === 'Backspace') { ev.preventDefault(); onKey('del'); }
  else if (ev.key === 'Enter') { ev.preventDefault(); onKey('ok'); }
});

// Dessin au doigt (SVG)
let cur = null;
function padPoint(pad, ev) {
  const h = Number(pad.dataset.h) || PAD_H_TRACE;
  const r = pad.getBoundingClientRect();
  const x = Math.round((ev.clientX - r.left) * PAD_W / Math.max(1, r.width));
  const y = Math.round((ev.clientY - r.top) * h / Math.max(1, r.height));
  return [Math.max(0, Math.min(PAD_W, x)), Math.max(0, Math.min(h, y))];
}
// all = true : redessine aussi les traits terminés (après « Annuler le trait » ou « Effacer »)
function updatePad(all) {
  const c = document.getElementById('padCur');
  if (c) {
    c.setAttribute('d', cur ? cur.d : '');
    if (cur) c.setAttribute('stroke', cur.c);
  }
  if (all) {
    const g = document.getElementById('padPaths');
    if (g) g.innerHTML = strokesSVG(ui.draftPaths);
  }
}
function currentPen() {
  const a = firstFront();
  return safeColor(ui.penColor || (a && !PEN_COLORS.includes(a.color) ? a.color : PEN_COLORS[0]));
}
document.addEventListener('pointerdown', (ev) => {
  const pad = ev.target.closest && ev.target.closest('#pad');
  if (!pad) return;
  ev.preventDefault();
  try { pad.setPointerCapture(ev.pointerId); } catch (e) { /* facultatif */ }
  const [x, y] = padPoint(pad, ev);
  cur = { d: 'M' + x + ' ' + y + ' l0.5 0', c: currentPen(), lx: x, ly: y };
  updatePad();
});
document.addEventListener('pointermove', (ev) => {
  if (!cur) return;
  const pad = document.getElementById('pad');
  if (!pad) { cur = null; return; }
  const [x, y] = padPoint(pad, ev);
  if (Math.abs(x - cur.lx) < 2 && Math.abs(y - cur.ly) < 2) return; // point trop proche : inutile, on économise de l'espace
  cur.d += ' L' + x + ' ' + y;
  cur.lx = x;
  cur.ly = y;
  updatePad();
});
function endStroke() {
  if (!cur) return;
  ui.draftPaths.push(cur);
  cur = null;
  updatePad(true);
  updateEnables();
}
document.addEventListener('pointerup', endStroke);
document.addEventListener('pointercancel', endStroke);

// Verrouillage automatique
let lastActivity = Date.now();
let hiddenAt = 0;
['pointerdown', 'keydown', 'input'].forEach((n) => document.addEventListener(n, () => { lastActivity = Date.now(); }, true));
setInterval(() => {
  if (ui.key && Date.now() - lastActivity > AUTOLOCK_MS) lockNow();
}, 10000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now();
    if (ui.key) document.body.classList.add('veiled'); // l'aperçu du multitâche ne montre pas le carnet
    captureDraft();
    flush().catch(() => {});
    return;
  }
  document.body.classList.remove('veiled');
  if (ui.key && hiddenAt && Date.now() - hiddenAt > HIDDEN_LOCK_MS) {
    lockNow().then(() => { faceAuto = true; autoFace(); });
  } else if (!ui.key && ui.screen === 'lock') {
    faceAuto = true; // retour dans l'appli : Face ID se relance tout seul
    autoFace();
  }
});
window.addEventListener('pagehide', () => { flush().catch(() => {}); });

// ---------- 7. deux fenêtres ouvertes : celle qui n'a pas enregistré se verrouille ----------
window.addEventListener('storage', (ev) => {
  if (ev.key !== 'entreNous.vault' && ev.key !== null) return;
  if (ui.key) {
    lockNow(true).then(() => showToast(t('otherWindow')));
  } else if (ui.screen === 'lock') {
    if (!store.hasVault()) {
      ui.screen = 'setup';
      ui.setupStep = 'welcome'; ui.setupConsent = false;
    }
    render();
  }
});

// ---------- thèmes ----------
// Préférence : { theme, mode } — mode « system » suit le réglage clair/sombre du téléphone.
let themePref = { theme: 'indigo', mode: 'system' };
const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function currentTheme() {
  const th = document.documentElement.dataset.theme;
  return THEMES.some((x) => x.id === th) ? th : 'indigo';
}
function currentMode() {
  return document.documentElement.dataset.mode === 'dark' ? 'dark' : 'light';
}
function applyTheme(pref, save) {
  const th = THEMES.find((x) => x.id === pref.theme) || THEMES[0];
  const mode = ['light', 'dark', 'system'].includes(pref.mode) ? pref.mode : 'system';
  themePref = { theme: th.id, mode };
  const resolved = mode === 'system' ? (darkQuery && darkQuery.matches ? 'dark' : 'light') : mode;
  document.documentElement.dataset.theme = th.id;
  document.documentElement.dataset.mode = resolved;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', th.meta[resolved]);
  if (save) store.setTheme(themePref);
}
// Le téléphone passe en mode sombre (ou clair) : on suit, si le mode est « Système ».
if (darkQuery && darkQuery.addEventListener) {
  darkQuery.addEventListener('change', () => {
    if (themePref.mode === 'system') {
      applyTheme(themePref, false);
      render();
    }
  });
}

function showUpdateBar() {
  if (document.getElementById('updbar')) return;
  const bar = document.createElement('div');
  bar.id = 'updbar';
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<span>${esc(t('updateReady'))}</span><button data-act="applyUpdate">${esc(t('updateNow'))}</button>`;
  document.body.appendChild(bar);
}

// ---------- démarrage ----------
function boot() {
  // Thème choisi sur ce téléphone (par défaut : Indigo, clair ou sombre selon le téléphone)
  applyTheme(store.getTheme(), false);
  // 13. Jamais à l'intérieur d'une autre page (protection contre les faux boutons par-dessus l'appli)
  if (window.top !== window.self) {
    $app.innerHTML = `<section class="screen night center safe"><p class="tagline">${esc(t('framed'))}</p></section>`;
    return;
  }
  const meta = store.getMeta();
  const nav = (navigator.language || 'fr').toLowerCase();
  ui.baseLang = meta && meta.lang ? (meta.lang === 'en' ? 'en' : 'fr') : nav.startsWith('en') ? 'en' : 'fr';
  if (!(window.crypto && crypto.subtle)) {
    ui.screen = 'fatal';
    return render();
  }
  if (store.hasVault() && store.getPending() && Date.now() >= store.getPending().at) {
    const p = store.getPending();
    store.clearPending();
    if (p.kind === 'wipe') store.wipe();
    else store.removePasskeys();
  }
  if (store.hasVault()) {
    ui.screen = 'lock';
    if (store.lockoutRemaining() > 0) { ui.err = 'tooMany'; startCountdown(); }
  } else {
    ui.screen = 'setup';
    ui.setupStep = 'welcome'; ui.setupConsent = false;
  }
  render();
  // Le téléphone a-t-il Face ID, Touch ID ou une empreinte ? (pour le proposer à l'installation)
  passkey.platformAvailable().then((v) => { ui.canFace = v; }).catch(() => {});
  // Face ID se lance tout seul à l'ouverture
  setTimeout(autoFace, 250);
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // 12. Une nouvelle version est prête : on le dit, et un toucher l'applique.
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) showUpdateBar(); });
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
boot();
