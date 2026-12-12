// Entre nous — application (JavaScript simple, sans dépendance)
// © DIYu. Tout reste sur le téléphone, chiffré avec le code du système.
import { T } from './i18n.js';
import * as store from './store.js';
import { demoData } from './demo.js';

const VERSION = '1.0.0';
const MIN_CODE = 6;
const MAX_CODE = 12;
const AUTOLOCK_MS = 5 * 60 * 1000; // verrouillage après 5 min sans activité
const HIDDEN_LOCK_MS = 60 * 1000; // ou après 1 min dans une autre appli
const GREY = '#8A90A6';
const COLORS = ['#3F5BD8', '#C4502A', '#1F7F73', '#7B45C9', '#A15C00', '#B83280', '#2B6E9B', '#5B6B2E'];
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
  msgTo: 'all',
  msgDifficult: false,
  claimFor: null,
  profileId: null,
  editId: null,
  form: { color: COLORS[0], lang: 'fr', simple: false },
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

function alters() {
  return ui.data ? ui.data.alters : [];
}
function alter(id) {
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
function subOf(a) {
  return [a.role || '', a.lang.toUpperCase(), a.simple ? t('simpleBadge') : ''].filter(Boolean).join(' · ');
}
function nextColor() {
  const used = alters().map((a) => a.color);
  return COLORS.find((c) => !used.includes(c)) || COLORS[alters().length % COLORS.length];
}
function migrate(d) {
  d.alters = Array.isArray(d.alters) ? d.alters : [];
  d.feed = Array.isArray(d.feed) ? d.feed : [];
  d.messages = Array.isArray(d.messages) ? d.messages : [];
  d.settings = d.settings || {};
  d.alters.forEach((a) => {
    a.color = safeColor(a.color);
    a.lang = a.lang === 'en' ? 'en' : 'fr';
    a.name = String(a.name || '?');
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
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>'
};
function icon(name, size = 20, sw = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[name]}</svg>`;
}
const LOGO = '<svg class="logo" width="76" height="48" viewBox="0 0 76 48" aria-hidden="true"><circle cx="27" cy="24" r="21" fill="#7D93FF" fill-opacity="0.9"/><circle cx="49" cy="24" r="21" fill="#FF8A65" fill-opacity="0.85"/></svg>';

function avatar(a, size = 36) {
  return `<span class="av" style="--c:${a ? safeColor(a.color) : GREY};--s:${size}px">${esc(initial(a))}</span>`;
}
function avatars(ids, size = 36) {
  if (!ids || !ids.length) return `<span class="avs">${avatar(null, size)}</span>`;
  return `<span class="avs">${ids.map((id) => avatar(alter(id), size)).join('')}</span>`;
}
function drawing(paths, authorId) {
  const a = alter(authorId);
  return `<svg class="drawing" viewBox="0 0 320 140" role="img" aria-label="${esc(t('drawAria'))}"><path d="${esc(safePath(paths.join(' ')))}" fill="none" stroke="${a ? a.color : '#1A2150'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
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
function dots() {
  const n = Math.max(MIN_CODE, ui.pin.length);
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
  return `<section class="screen night lock safe scroll">
    <div class="row end">${langSwitch(true)}</div>
    ${LOGO}
    <h1 class="brand">Entre nous</h1>
    <p class="tagline">${esc(t('tagline'))}</p>
    ${dots()}
    <p class="pinmsg ${ui.err ? 'err' : ''}" role="status">${esc(msg)}</p>
    ${keypad(ui.busy || wait > 0)}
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
      ${LOGO}
      <h1 class="brand">Entre nous</h1>
      <p class="tagline">${esc(t('tagline'))}</p>
      <div class="card-dark"><h2>${esc(t('welcomeTitle'))}</h2><p>${esc(t('welcomeBody'))}</p></div>
      <div class="card-dark"><h2>${icon('lock', 18)}<span>${esc(t('privacyTitle'))}</span></h2><p>${esc(t('privacyBody'))}</p></div>
      <button class="btn light big" data-act="setupStart">${esc(t('start'))}</button>
      <label class="linkbtn light filebtn center">${icon('upload', 18)}<span>${esc(t('restore'))}</span><input type="file" accept=".json,application/json" data-file="import" class="sr"></label>
      <p class="foot">${esc(t('footer'))}</p>
    </section>`;
  }
  if (s === 'code' || s === 'confirm') {
    return `<section class="screen night lock safe scroll">
      <div class="row"><button class="linkbtn light" data-act="setupBack">${icon('back', 18)}<span>${esc(t('back'))}</span></button></div>
      <h1 class="h1 light">${esc(t(s === 'code' ? 'createCode' : 'confirmCode'))}</h1>
      <p class="tagline">${esc(t(s === 'code' ? 'createCodeSub' : 'confirmCodeSub'))}</p>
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
  return `<label class="field"><span>${esc(t('name'))}</span><input type="text" maxlength="40" autocomplete="off" data-draft="fName" value="${esc(d.fName || '')}"></label>
    ${full ? `<label class="field"><span>${esc(t('role'))}</span><input type="text" maxlength="40" autocomplete="off" data-draft="fRole" value="${esc(d.fRole || '')}"></label>` : ''}
    <div class="field"><span>${esc(t('color'))}</span><div class="swatches">${COLORS.map((c, i) => `<button class="swatch" style="--c:${c}" data-act="formColor" data-c="${c}" aria-label="${esc(t('color'))} ${i + 1}" aria-pressed="${f.color === c}"></button>`).join('')}</div></div>
    <div class="field"><span>${esc(t('language'))}</span><div class="chips"><button class="chip" data-act="formLang" data-l="fr" aria-pressed="${f.lang === 'fr'}">Français</button><button class="chip" data-act="formLang" data-l="en" aria-pressed="${f.lang === 'en'}">English</button></div></div>
    <label class="check"><input type="checkbox" data-form="simple" ${f.simple ? 'checked' : ''}><span>${esc(t('simpleMode'))}</span></label>
    ${full ? `<label class="field"><span>${esc(t('helps'))}</span><textarea rows="2" maxlength="300" data-draft="fHelps" placeholder="${esc(t('helpsPh'))}">${esc(d.fHelps || '')}</textarea></label>
    <label class="field"><span>${esc(t('bothers'))}</span><textarea rows="2" maxlength="300" data-draft="fBothers" placeholder="${esc(t('bothersPh'))}">${esc(d.fBothers || '')}</textarea></label>
    <label class="field"><span>${esc(t('welcome'))}</span><textarea rows="2" maxlength="300" data-draft="fWelcome" placeholder="${esc(t('welcomePh'))}">${esc(d.fWelcome || '')}</textarea></label>` : ''}`;
}

function renderFriend() {
  const d = ui.drafts;
  return `<section class="screen safe scroll friendscreen">
    <div class="row"><button class="linkbtn" data-act="goLock">${icon('back', 18)}<span>${esc(t('back'))}</span></button></div>
    <span class="friendicon big">${icon('user', 28)}</span>
    <h1 class="h1">${esc(t('friendTitle'))}</h1>
    <p class="muted">${esc(t('friendIntro'))}</p>
    <label class="field"><span>${esc(t('friendNoticed'))}</span><textarea rows="5" maxlength="2000" data-draft="friendText" placeholder="${esc(t('friendNoticedPh'))}">${esc(d.friendText || '')}</textarea></label>
    <label class="field"><span>${esc(t('friendLike'))}</span><input type="text" maxlength="60" autocomplete="off" data-draft="friendWho" value="${esc(d.friendWho || '')}"></label>
    <label class="field"><span>${esc(t('friendName'))}</span><input type="text" maxlength="40" autocomplete="off" data-draft="friendName" value="${esc(d.friendName || '')}"></label>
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
        return `<button class="tile ${on ? 'on' : ''}" data-act="pick" data-id="${esc(a.id)}" aria-pressed="${on}">${avatar(a, 56)}<span class="tname">${esc(a.name)}</span><span class="tsub">${esc(subOf(a))}</span>${on ? `<span class="tick">${icon('check', 16, 3)}</span>` : ''}</button>`;
      }).join('')}
      <button class="tile add" data-act="newAlter">${icon('plus', 26)}<span>${esc(t('createSpace'))}</span></button>
    </div>
    <button class="btn outline ${ui.pickUnknown ? 'on' : ''}" data-act="pickUnknown" aria-pressed="${ui.pickUnknown}">${esc(t('dontKnow'))}</button>
    <button class="btn primary big" data-act="confirmWho" ${!ui.pickUnknown && !ui.pickFront.length ? 'disabled' : ''}>${esc(t('continue'))}</button>
    <button class="linkbtn small center" data-act="lockNow">${icon('lock', 16)}<span>${esc(t('lock'))}</span></button>
  </section>`;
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
      <button class="frontchip" data-act="goWho" aria-label="${esc(t('atFront') + ' : ' + frontLabel() + '. ' + t('change'))}">${avatars(ui.front, 34)}<span class="fc-text"><span class="fc-label">${esc(t('atFront'))}</span><span class="fc-name">${esc(frontLabel())}</span></span></button>
      <span class="grow"></span>
      <button class="iconbtn" data-act="toggleLang" aria-label="${esc(t('langAria'))}">${lang() === 'fr' ? 'EN' : 'FR'}</button>
      <button class="iconbtn" data-act="lockNow" aria-label="${esc(t('lock'))}">${icon('lock', 20)}</button>
      <button class="helpbtn" data-act="openHelp">${icon('buoy', 18)}<span>${esc(t('help'))}</span></button>
    </header>
    <div class="content scroll" data-keep="tab-${tab}">${content}</div>
    ${fab}
    <nav class="tabbar" aria-label="Navigation">${tabBtn('feed', 'book', t('tabFeed'))}${tabBtn('messages', 'msg', t('tabMsg'))}${tabBtn('spaces', 'users', t('tabSpaces'))}${tabBtn('know', 'heart', t('tabKnow'))}</nav>
  </section>`;
}

function feedHTML() {
  const items = ui.data.feed;
  return `<h2 class="h2">${esc(t('feedTitle'))}</h2><p class="muted small">${esc(t('feedSub'))}</p>
    ${items.length ? `<div class="list">${items.map(feedItem).join('')}</div>` : `<p class="empty">${esc(t('feedEmpty'))}</p>`}`;
}

function feedItem(e) {
  const authors = e.authors || [];
  const time = fmt(e.ts);
  if (e.type === 'arrival') {
    return `<div class="arrival">${avatars(authors, 24)}<span class="grow minw"><b>${esc(authors.length ? namesOf(authors) : t('unknownFront'))}</b>${authors.length > 1 ? ' (' + esc(t('blend')) + ')' : ''} · ${esc(t('arrivalLabel'))}</span><span class="time">${esc(time)}</span></div>`;
  }
  const hidden = !!e.difficult && !ui.revealed[e.id];
  const claimer = e.claimedBy ? alter(e.claimedBy) : null;
  const md = e.mood ? MOODS.find((x) => x.id === e.mood) : null;
  let cls = 'card';
  let head = avatars(authors, 36);
  let title = (authors.length ? namesOf(authors) : t('someone')) + (authors.length > 1 ? ' (' + t('blend') + ')' : '');
  let sub = time;
  let extra = '';
  let unsure = '';
  if (e.type === 'friend') {
    cls += ' friend';
    head = `<span class="friendicon">${icon('user', 18)}</span>`;
    title = t('friendNote') + (e.friendName ? ' · ' + e.friendName : '');
    if (e.like) extra = `<p class="like"><b>${esc(t('lookedLike'))}</b> ${esc(e.like)}</p>`;
    if (!claimer) unsure = t('whose');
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
    : `${e.text ? `<p class="text">${esc(e.text)}</p>` : ''}${e.paths && e.paths.length ? drawing(e.paths, authors[0]) : ''}`;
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
        <div class="cardhead">${avatar(fa, 36)}<div class="grow minw"><div class="ctitle">${esc(from.length ? namesOf(from) : t('someone'))} <span class="muted normal">→ ${esc(m.to === 'all' ? t('everyone') : to ? to.name : '?')}</span></div><div class="csub">${esc(fmt(m.ts))}</div></div>${forMe ? `<span class="badge blue">${esc(t('forYou'))}</span>` : ''}</div>
        ${hidden ? `<button class="hidden-box" data-act="reveal" data-id="${esc(m.id)}">${icon('eye', 20)}<span><b>${esc(t('difficult'))}</b> · ${esc(t('tapToRead'))}</span></button>` : `<p class="text">${esc(m.text)}</p>`}
        <div class="seen"><span>${esc(m.seenBy.length ? t('seenBy') : t('notSeen'))}</span>${m.seenBy.map((id) => avatar(alter(id), 22)).join('')}</div>
      </article>`;
    }).join('')}</div>` : `<p class="empty">${esc(t('msgEmpty'))}</p>`}`;
}

function spacesHTML() {
  return `<h2 class="h2">${esc(t('spacesTitle'))}</h2><p class="muted small">${esc(t('spacesSub'))}</p>
    <div class="grid2">${alters().map((a) => `<button class="tile" data-act="openProfile" data-id="${esc(a.id)}">${avatar(a, 56)}<span class="tname">${esc(a.name)}</span><span class="tsub">${esc(a.role || '')}</span><span class="tags"><span class="tag">${a.lang.toUpperCase()}</span>${a.simple ? `<span class="tag green">${esc(t('simpleBadge'))}</span>` : ''}</span></button>`).join('')}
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
  return `<section class="screen simple safe scroll" style="--bg:${tint(a.color, 0.88)};--c:${a.color}" data-keep="simple">
    <div class="row gap">${avatar(a, 64)}<h1 class="h1 big">${esc(t('simpleHello'))} ${esc(a.name)}${esc(t('bang'))}</h1></div>
    <p class="bigq">${esc(t('simpleFeelQ'))}</p>
    <div class="grid2 tight">${MOODS.map((m) => { const l = t('moods')[m.id]; return `<button class="moodbig" data-act="simpleMood" data-m="${m.id}" aria-pressed="${ui.simpleSavedMood === m.id}"><span class="dotc big" style="--c:${m.color}"></span>${esc(l.charAt(0).toUpperCase() + l.slice(1))}</button>`; }).join('')}</div>
    ${ui.simpleSavedMood ? `<p class="noted" role="status">${esc(t('simpleNoted'))}</p>` : ''}
    <button class="btn huge colored" data-act="openTrace">${icon('pen', 26)}<span>${esc(t('simpleDraw'))}</span></button>
    <section class="box white"><span class="label big">${esc(t('simpleRead'))}</span>${mine.length ? mine.map((m) => `<p class="bigtext"><b>${esc(m.from && m.from.length ? namesOf(m.from) : t('someone'))}</b>${esc(t('sep'))}${esc(m.text)}</p>`).join('') : `<p class="muted">${esc(t('noMessages'))}</p>`}</section>
    <button class="btn huge helpbig" data-act="openHelp">${icon('buoy', 24)}<span>${esc(t('help'))}</span></button>
    <div class="row between"><button class="linkbtn" data-act="goWho">${esc(t('notMe'))}</button><button class="linkbtn" data-act="goFull">${esc(t('fullMode'))}</button></div>
  </section>`;
}

// ---------- feuilles (panneaux du bas) ----------
function renderSheet() {
  const titles = { trace: t('traceTitle'), message: t('write'), help: t('helpTitle'), claim: t('claimTitle'), profile: t('profileTitle'), alterForm: ui.editId ? t('editSpace') : t('createSpace'), settings: t('settingsTitle') };
  const bodies = { trace: sheetTrace, message: sheetMessage, help: sheetHelp, claim: sheetClaim, profile: sheetProfile, alterForm: sheetAlterForm, settings: sheetSettings };
  const body = bodies[ui.sheet] ? bodies[ui.sheet]() : '';
  return `<div class="overlay" data-act="closeSheet"></div>
    <div class="sheet scroll" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" data-keep="sheet-${ui.sheet}">
      <div class="sheethead"><h2 id="sheetTitle">${esc(titles[ui.sheet] || '')}</h2><button class="iconbtn round" data-act="closeSheet" aria-label="${esc(t('close'))}">${icon('x', 20)}</button></div>
      ${body}
    </div>`;
}

function sheetTrace() {
  return `<p class="muted small">${esc(t('signedBy'))} <b class="ink">${esc(frontLabel())}</b></p>
    <textarea rows="4" maxlength="4000" data-draft="trace" aria-label="${esc(t('traceTitle'))}" placeholder="${esc(t('tracePh'))}">${esc(ui.drafts.trace || '')}</textarea>
    <div class="field"><span>${esc(t('moodLabel'))}</span><div class="chips">${MOODS.map((m) => `<button class="chip" data-act="mood" data-m="${m.id}" aria-pressed="${ui.draftMood === m.id}"><span class="dotc" style="--c:${m.color}"></span>${esc(t('moods')[m.id])}</button>`).join('')}</div></div>
    <div class="field"><div class="row between"><span>${esc(t('drawLabel'))}</span><button class="linkbtn small" data-act="clearDrawing">${esc(t('clear'))}</button></div>
      <svg id="pad" class="pad" viewBox="0 0 320 140" role="img" aria-label="${esc(t('drawLabel'))}"><path id="padPath" d="${esc(safePath(ui.draftPaths.join(' ')))}" fill="none" stroke="${inkColor()}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <label class="check"><input type="checkbox" data-toggle="draftUnsure" ${ui.draftUnsure ? 'checked' : ''}><span>${esc(t('unsureToggle'))}</span></label>
    <label class="check"><input type="checkbox" data-toggle="draftDifficult" ${ui.draftDifficult ? 'checked' : ''}><span>${esc(t('difficultToggle'))}</span></label>
    <div class="row gap"><button class="btn secondary grow" data-act="closeSheet">${esc(t('cancel'))}</button><button class="btn primary grow" data-act="saveTrace" data-enable="trace">${esc(t('saveTrace'))}</button></div>`;
}

function sheetMessage() {
  const opts = [{ id: 'all', label: t('everyone') }].concat(alters().map((a) => ({ id: a.id, label: a.name })));
  return `<p class="muted small">${esc(t('from'))} <b class="ink">${esc(frontLabel())}</b></p>
    <div class="field"><span>${esc(t('to'))}</span><div class="chips">${opts.map((o) => `<button class="chip" data-act="msgTo" data-to="${esc(o.id)}" aria-pressed="${ui.msgTo === o.id}">${esc(o.label)}</button>`).join('')}</div></div>
    <textarea rows="4" maxlength="4000" data-draft="msg" aria-label="${esc(t('write'))}" placeholder="${esc(t('msgPh'))}">${esc(ui.drafts.msg || '')}</textarea>
    <label class="check"><input type="checkbox" data-toggle="msgDifficult" ${ui.msgDifficult ? 'checked' : ''}><span>${esc(t('difficultToggle'))}</span></label>
    <div class="row gap"><button class="btn secondary grow" data-act="closeSheet">${esc(t('cancel'))}</button><button class="btn primary grow" data-act="sendMsg" data-enable="msg">${esc(t('send'))}</button></div>`;
}

function sheetHelp() {
  return `<section class="box green"><span class="label">${esc(t('groundTitle'))}</span><p>${esc(t('groundBody'))}</p><p>${esc(t('breathe'))}</p></section>
    <section class="box rose"><span class="label">${esc(t('crisisTitle'))}</span><p>${esc(t('crisisBody'))}</p>
      <div class="row gap wrap"><a class="btn primary grow" href="tel:988">${icon('phone', 18)}<span>${esc(t('call988'))}</span></a><a class="btn secondary grow" href="sms:988">${icon('msg', 18)}<span>${esc(t('text988'))}</span></a></div>
      <p><b>${esc(t('emergency'))}</b></p></section>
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
    <button class="btn primary big" data-act="saveAlter" data-enable="fName">${esc(t('save'))}</button>
    ${ui.editId ? `<button class="btn danger-outline" data-act="deleteAlter" data-id="${esc(ui.editId)}">${esc(t('deleteSpace'))}</button>` : ''}`;
}

function sheetSettings() {
  const meta = store.getMeta() || {};
  const d = ui.drafts;
  return `<label class="check big"><input type="checkbox" data-meta="allowFriend" ${meta.allowFriend !== false ? 'checked' : ''}><span><b>${esc(t('allowFriend'))}</b><br><span class="muted small">${esc(t('allowFriendSub'))}</span></span></label>
    <section class="box"><h3>${esc(t('changeCode'))}</h3>
      <label class="field"><span>${esc(t('currentCode'))}</span><input type="password" inputmode="numeric" autocomplete="off" maxlength="${MAX_CODE}" data-draft="cOld" value="${esc(d.cOld || '')}"></label>
      <label class="field"><span>${esc(t('newCode'))}</span><input type="password" inputmode="numeric" autocomplete="new-password" maxlength="${MAX_CODE}" data-draft="cNew" value="${esc(d.cNew || '')}"></label>
      <label class="field"><span>${esc(t('newCode2'))}</span><input type="password" inputmode="numeric" autocomplete="new-password" maxlength="${MAX_CODE}" data-draft="cNew2" value="${esc(d.cNew2 || '')}"></label>
      <button class="btn primary" data-act="changeCode" data-enable="code">${esc(t('changeCode'))}</button>
    </section>
    <section class="box"><h3>${esc(t('exportBackup'))}</h3><p class="muted small">${esc(t('exportSub'))}</p>
      <button class="btn secondary" data-act="exportBackup">${icon('download', 18)}<span>${esc(t('exportBackup'))}</span></button>
      <label class="btn secondary filebtn">${icon('upload', 18)}<span>${esc(t('importBackup'))}</span><input type="file" accept=".json,application/json" data-file="import" class="sr"></label>
    </section>
    <button class="btn danger" data-act="wipe">${esc(t('wipe'))}</button>
    <section class="box"><h3>${esc(t('about'))}</h3><p class="muted small">${esc(t('aboutBody', { v: VERSION }))}</p><p class="muted small">© DIYu</p></section>`;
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
      return ui.pin.length >= MIN_CODE && !ui.busy && !(ui.screen === 'lock' && store.lockoutRemaining() > 0);
    case 'fName': return !!d('fName');
    case 'friendText': return !!d('friendText') && !ui.busy;
    case 'trace': return !!d('trace') || !!ui.draftMood || ui.draftPaths.length > 0;
    case 'msg': return !!d('msg');
    case 'answer': return !!d('answer');
    case 'thanks': return !!ui.thanksTo && !!d('thanks');
    case 'code': {
      const n1 = d('cNew');
      return d('cOld').length >= MIN_CODE && n1.length >= MIN_CODE && /^\d+$/.test(n1) && n1 === d('cNew2') && !ui.busy;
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
  saving = saving.then(() => store.saveVault(key, data)).catch(() => showToast(t('saveError')));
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
  if (ui.pin.length < MIN_CODE) return;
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
  try {
    const { key, data } = await store.unlock(pin);
    migrate(data);
    const notes = await store.readOutbox(data.priv);
    if (notes.length) {
      notes.forEach((n) => {
        data.feed.push({ id: uid(), type: 'friend', ts: Number(n.ts) || Date.now(), friendName: String(n.name || '').slice(0, 40), text: String(n.text || '').slice(0, 2000), like: String(n.like || '').slice(0, 60), claimedBy: null });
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
    lastActivity = Date.now();
    goWho();
  } catch (e) {
    store.registerFail();
    ui.busy = false;
    ui.pin = '';
    ui.err = store.lockoutRemaining() > 0 ? 'tooMany' : 'wrongCode';
    render();
    if (ui.err === 'tooMany') startCountdown();
  }
}

async function finishSetup(useDemo) {
  let data;
  if (useDemo) {
    data = demoData(Date.now());
  } else {
    const name = (ui.drafts.fName || '').trim();
    if (!name) return;
    data = { v: 1, settings: {}, feed: [], messages: [], alters: [{ id: uid(), name: name.slice(0, 40), color: safeColor(ui.form.color), lang: ui.form.lang, simple: !!ui.form.simple, role: '', helps: '', bothers: '', welcome: '', created: Date.now() }] };
  }
  ui.setupStep = 'creating';
  render();
  try {
    const key = await store.createVault(ui.pin1, data, { lang: ui.baseLang });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    ui.key = key;
    ui.data = migrate(data);
    ui.pin1 = '';
    ui.drafts = {};
    ui.front = [];
    lastActivity = Date.now();
    goWho();
  } catch (e) {
    ui.setupStep = 'first';
    render();
    showToast(t('saveError'));
  }
}

// ---------- navigation ----------
function goWho() {
  ui.screen = 'who';
  ui.pickFront = ui.front.filter((id) => alter(id));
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
  const front = ui.pickUnknown ? [] : ui.pickFront.filter((id) => alter(id));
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

async function lockNow() {
  try { await flush(); } catch (e) { /* déjà signalé */ }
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
  ui.langOverride = null;
  ui.screen = 'lock';
  render();
}

function closeSheet() {
  cur = null;
  ui.sheet = null;
  ui.editId = null;
  ['cOld', 'cNew', 'cNew2'].forEach((k) => { delete ui.drafts[k]; });
  render();
}

// ---------- actions ----------
function openTrace() {
  ui.drafts.trace = '';
  ui.draftMood = null;
  ui.draftUnsure = false;
  ui.draftDifficult = false;
  ui.draftPaths = [];
  cur = null;
  ui.sheet = 'trace';
  render();
}
function saveTrace() {
  if (!canDo('trace')) return;
  ui.data.feed.unshift({ id: uid(), type: 'trace', ts: Date.now(), authors: ui.front.slice(), mood: ui.draftMood, text: (ui.drafts.trace || '').trim(), unsure: ui.draftUnsure, difficult: ui.draftDifficult, paths: ui.draftPaths.slice(), claimedBy: null });
  if (isSimple()) ui.simpleSavedMood = ui.simpleSavedMood || 'drawing';
  ui.drafts.trace = '';
  ui.draftPaths = [];
  ui.sheet = null;
  ui.tab = 'feed';
  persist();
  render();
}
function openMessage() {
  ui.msgTo = 'all';
  ui.msgDifficult = false;
  ui.drafts.msg = '';
  ui.sheet = 'message';
  render();
}
function sendMsg() {
  const text = (ui.drafts.msg || '').trim();
  if (!text) return;
  ui.data.messages.unshift({ id: uid(), ts: Date.now(), from: ui.front.slice(), to: ui.msgTo, text, seenBy: ui.front.slice(), difficult: ui.msgDifficult });
  ui.drafts.msg = '';
  ui.sheet = null;
  ui.tab = 'messages';
  persist();
  render();
}
function claim(alterId) {
  const e = ui.data.feed.find((x) => x.id === ui.claimFor);
  if (e && alter(alterId)) e.claimedBy = alterId;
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
  ui.form = { color: a ? a.color : nextColor(), lang: a ? a.lang : lang(), simple: a ? !!a.simple : false };
  Object.assign(ui.drafts, { fName: a ? a.name : '', fRole: a ? a.role || '' : '', fHelps: a ? a.helps || '' : '', fBothers: a ? a.bothers || '' : '', fWelcome: a ? a.welcome || '' : '' });
  ui.sheet = 'alterForm';
  render();
}
function saveAlter() {
  const d = (k) => (ui.drafts[k] || '').trim();
  const name = d('fName');
  if (!name) return;
  const fields = { name: name.slice(0, 40), role: d('fRole').slice(0, 40), helps: d('fHelps').slice(0, 300), bothers: d('fBothers').slice(0, 300), welcome: d('fWelcome').slice(0, 300), color: safeColor(ui.form.color), lang: ui.form.lang === 'en' ? 'en' : 'fr', simple: !!ui.form.simple };
  const editing = ui.editId;
  if (editing) {
    Object.assign(alter(editing), fields);
    ui.profileId = editing;
    ui.sheet = 'profile';
  } else {
    ui.data.alters.push(Object.assign({ id: uid(), created: Date.now() }, fields));
    ui.sheet = null;
  }
  ui.editId = null;
  persist();
  render();
  showToast(t('saved'));
}
function deleteAlter(id) {
  ui.data.alters = ui.data.alters.filter((a) => a.id !== id);
  ui.front = ui.front.filter((x) => x !== id);
  ui.pickFront = ui.pickFront.filter((x) => x !== id);
  ui.sheet = null;
  ui.editId = null;
  persist();
  render();
}
async function changeCode() {
  if (!canDo('code')) return;
  ui.busy = true;
  render();
  try {
    await flush();
    ui.key = await store.changeCode(ui.drafts.cOld.trim(), ui.drafts.cNew.trim(), ui.data);
    ['cOld', 'cNew', 'cNew2'].forEach((k) => { delete ui.drafts[k]; });
    showToast(t('codeChanged'));
  } catch (e) {
    showToast(t('wrongCode'));
  }
  ui.busy = false;
  render();
}
async function exportBackup() {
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
  Object.assign(ui, { key: null, data: null, sheet: null, confirm: null, front: [], pin: '', pin1: '', err: '', drafts: {}, screen: 'setup', setupStep: 'welcome' });
  render();
}
async function sendFriend() {
  const text = (ui.drafts.friendText || '').trim();
  if (!text) return;
  ui.busy = true;
  render();
  try {
    await store.addFriendNote({ ts: Date.now(), text: text.slice(0, 2000), like: (ui.drafts.friendWho || '').trim().slice(0, 60), name: (ui.drafts.friendName || '').trim().slice(0, 40) });
    ui.drafts = {};
    ui.screen = 'friendSent';
  } catch (e) {
    showToast(t('saveError'));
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
  setupStart: () => { ui.setupStep = 'code'; ui.pin = ''; ui.pin1 = ''; ui.err = ''; render(); },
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
  toggleLang: () => { ui.langOverride = lang() === 'fr' ? 'en' : 'fr'; render(); },
  openHelp: () => { ui.sheet = 'help'; render(); },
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
  openSettings: () => { ui.sheet = 'settings'; render(); },
  closeSheet: () => closeSheet(),
  mood: (d) => { ui.draftMood = ui.draftMood === d.m ? null : d.m; render(); },
  clearDrawing: () => { ui.draftPaths = []; cur = null; updatePad(); updateEnables(); },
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
  wipe: () => askConfirm(t('wipeConfirm'), () => wipeAll()),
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
  if (el.dataset.toggle) { ui[el.dataset.toggle] = el.checked; updateEnables(); return; }
  if (el.dataset.form) { ui.form[el.dataset.form] = el.checked; return; }
  if (el.dataset.meta === 'allowFriend') { store.setMetaField('allowFriend', el.checked); return; }
  if (el.dataset.file === 'import') { handleImport(el.files && el.files[0]); el.value = ''; }
});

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
  const r = pad.getBoundingClientRect();
  const x = Math.round((ev.clientX - r.left) * 320 / Math.max(1, r.width));
  const y = Math.round((ev.clientY - r.top) * 140 / Math.max(1, r.height));
  return [Math.max(0, Math.min(320, x)), Math.max(0, Math.min(140, y))];
}
function updatePad() {
  const p = document.getElementById('padPath');
  if (p) p.setAttribute('d', ui.draftPaths.concat(cur ? [cur] : []).join(' '));
}
document.addEventListener('pointerdown', (ev) => {
  const pad = ev.target.closest && ev.target.closest('#pad');
  if (!pad) return;
  ev.preventDefault();
  try { pad.setPointerCapture(ev.pointerId); } catch (e) { /* facultatif */ }
  const [x, y] = padPoint(pad, ev);
  cur = 'M' + x + ' ' + y + ' l0.5 0';
  updatePad();
});
document.addEventListener('pointermove', (ev) => {
  if (!cur) return;
  const pad = document.getElementById('pad');
  if (!pad) { cur = null; return; }
  const [x, y] = padPoint(pad, ev);
  cur += ' L' + x + ' ' + y;
  updatePad();
});
function endStroke() {
  if (!cur) return;
  ui.draftPaths.push(cur);
  cur = null;
  updatePad();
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
    flush().catch(() => {});
  } else if (ui.key && hiddenAt && Date.now() - hiddenAt > HIDDEN_LOCK_MS) {
    lockNow();
  }
});
window.addEventListener('pagehide', () => { flush().catch(() => {}); });

// ---------- démarrage ----------
function boot() {
  const meta = store.getMeta();
  const nav = (navigator.language || 'fr').toLowerCase();
  ui.baseLang = meta && meta.lang ? (meta.lang === 'en' ? 'en' : 'fr') : nav.startsWith('en') ? 'en' : 'fr';
  if (!(window.crypto && crypto.subtle)) {
    ui.screen = 'fatal';
    return render();
  }
  if (store.hasVault()) {
    ui.screen = 'lock';
    if (store.lockoutRemaining() > 0) { ui.err = 'tooMany'; startCountdown(); }
  } else {
    ui.screen = 'setup';
    ui.setupStep = 'welcome';
  }
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
boot();
