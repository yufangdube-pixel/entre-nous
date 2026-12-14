// Entre nous — génère css/themes.css : 6 thèmes, chacun en clair et en sombre.
// Utilisation : node outils/themes.mjs   (affiche les contrastes ; s'arrête si un texte est trop pâle)
// Règle : tout texte doit avoir un contraste d'au moins 4,5:1 avec son fond (WCAG AA).
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';

// ---------- outils de couleur ----------
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (base, color, share) => hex(rgb(base).map((v, i) => v + (rgb(color)[i] - v) * share)); // share = part de « color »
const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r}, ${g}, ${b}, ${a})`; };
const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// assombrit (ou éclaircit) une couleur de texte jusqu'à un contraste suffisant
function ensure(fg, bg, toward, min = 4.6) {
  let c = fg;
  for (let i = 0; i < 40 && ratio(c, bg) < min; i++) c = mix(c, toward, 0.08);
  return c;
}

// ---------- couleurs d'état, communes à tous les thèmes ----------
const STATES = {
  light: { 'warm-bg': '#FFF8EC', 'warm-line': '#F2E2C2', 'warm-ink': '#6A4E00', 'hidden-bg': '#F1EDF7', 'hidden-line': '#9C8BC4', 'hidden-ink': '#4A3B6B', 'badge-bg': '#FFF4D6', 'badge-ink': '#6A4E00', 'help-bg': '#FDE8E4', 'help-ink': '#8A1C0F', 'green-bg': '#EAF6F3', 'green-line': '#CFE7E0', 'green-ink': '#17594F', 'rose-bg': '#FDF1EE', 'rose-line': '#F6D5CD', danger: '#B42318', 'danger-ink': '#B42318', 'danger-line': '#F1B8B2' },
  dark: { 'warm-bg': '#282215', 'warm-line': '#4A3D22', 'warm-ink': '#F2D68A', 'hidden-bg': '#231D33', 'hidden-line': '#6E5E99', 'hidden-ink': '#DCD2F2', 'badge-bg': '#3B3014', 'badge-ink': '#F2D68A', 'help-bg': '#3A1C18', 'help-ink': '#FFB4A3', 'green-bg': '#132E28', 'green-line': '#23493F', 'green-ink': '#8FD9C2', 'rose-bg': '#2E1B19', 'rose-line': '#4D2B26', danger: '#C2362A', 'danger-ink': '#FF8A80', 'danger-line': '#5C2622' }
};

// ---------- les thèmes (graines ; le reste est calculé) ----------
// page : autour de l'appli sur un grand écran · night : écran verrouillé
const THEMES = {
  indigo: {
    light: { page: '#E7E9F2', bg: '#FFFFFF', surface: '#FFFFFF', surface2: '#F1F2F7', ink: '#1A2150', muted: '#5A6078', line: '#E3E6EF', accent: '#2D3A8C', onAccent: '#FFFFFF', night: '#1F2A6B', nightInk: '#FFFFFF', nightSoft: '#C9CEEA' },
    dark: { page: '#05060B', bg: '#0F1220', surface: '#181C2E', surface2: '#23283D', ink: '#E8EAF6', muted: '#A7ADC8', line: '#2C3249', accent: '#9DB0FF', onAccent: '#10142A', night: '#0B0D18', nightInk: '#E8EAF6', nightSoft: '#A7ADC8' }
  },
  cloud: { // blanc doux (couleur de l'année 2026 de Pantone) et sauge
    light: { page: '#E4E1DA', bg: '#F0EEE9', surface: '#FBFAF7', surface2: '#E8E5DE', ink: '#2B2A28', muted: '#5F5B53', line: '#DDD8CE', accent: '#3D5A50', onAccent: '#FFFFFF', night: '#F0EEE9', nightInk: '#2B2A28', nightSoft: '#5F5B53' },
    dark: { page: '#0B0A09', bg: '#171614', surface: '#211F1C', surface2: '#2C2A26', ink: '#EDE9E1', muted: '#B3AC9F', line: '#38352F', accent: '#A9C7B8', onAccent: '#16211C', night: '#12110F', nightInk: '#EDE9E1', nightSoft: '#B3AC9F' }
  },
  teal: { // bleu-vert (couleur de l'année 2026 de WGSN)
    light: { page: '#D9E8E7', bg: '#F2F8F7', surface: '#FFFFFF', surface2: '#E1EEED', ink: '#0F2A2E', muted: '#48616A', line: '#D0E2E0', accent: '#0B6B6B', onAccent: '#FFFFFF', night: '#0B4A50', nightInk: '#FFFFFF', nightSoft: '#BFE3E0' },
    dark: { page: '#020D0F', bg: '#06181B', surface: '#0C2427', surface2: '#133035', ink: '#E0F2F0', muted: '#9BBCB9', line: '#1C3B3F', accent: '#5ED1C9', onAccent: '#03201E', night: '#041417', nightInk: '#E0F2F0', nightSoft: '#9BBCB9' }
  },
  lavender: {
    light: { page: '#E8E3F3', bg: '#F7F4FC', surface: '#FFFFFF', surface2: '#EEE8F8', ink: '#271F3D', muted: '#5F5776', line: '#E2DAF0', accent: '#6447B0', onAccent: '#FFFFFF', night: '#45367C', nightInk: '#FFFFFF', nightSoft: '#DCD2F5' },
    dark: { page: '#0A0812', bg: '#141020', surface: '#1D172C', surface2: '#28203B', ink: '#EDE7FA', muted: '#B2A8CB', line: '#332A48', accent: '#C4B2FF', onAccent: '#1D1433', night: '#100C1B', nightInk: '#EDE7FA', nightSoft: '#B2A8CB' }
  },
  clay: { // terracotta et sauge
    light: { page: '#EBDFD5', bg: '#FBF6F1', surface: '#FFFFFF', surface2: '#F3E8DE', ink: '#3A231A', muted: '#6B5247', line: '#EADBCF', accent: '#A0482A', onAccent: '#FFFFFF', night: '#6A2D1A', nightInk: '#FFF6F0', nightSoft: '#F0CDBD', green: '#5E7D6A' },
    dark: { page: '#0E0806', bg: '#1A110D', surface: '#241813', surface2: '#2F211A', ink: '#F3E6DE', muted: '#C2A99B', line: '#3C2A21', accent: '#F0A07A', onAccent: '#2A140B', night: '#130B08', nightInk: '#F3E6DE', nightSoft: '#C2A99B', green: '#9CC3AA' }
  }
};

function build(s, mode) {
  const dark = mode === 'dark';
  const nightDark = lum(rgb(s.night)) < 0.3;
  const fieldBg = dark ? mix(s.surface, s.bg, 0.5) : s.surface;
  const toward = dark ? '#FFFFFF' : '#000000';
  const v = {
    page: s.page, bg: s.bg, surface: s.surface, 'surface-2': s.surface2, ring: s.surface, 'field-bg': fieldBg, 'sheet-bg': s.surface,
    ink: s.ink, muted: ensure(s.muted, s.surface2, toward), line: s.line, 'field-line': mix(s.surface, s.ink, dark ? 0.24 : 0.2),
    placeholder: ensure(mix(s.surface, s.ink, 0.55), fieldBg, toward),
    accent: s.accent, 'on-accent': s.onAccent,
    night: s.night, 'night-ink': s.nightInk, 'night-soft': ensure(s.nightSoft, s.night, nightDark ? '#FFFFFF' : '#000000'),
    'night-err': nightDark ? '#FFB4A3' : '#9B2C1A',
    key: nightDark ? 'rgba(255, 255, 255, .10)' : rgba(s.ink, '.07'),
    'key-press': nightDark ? 'rgba(255, 255, 255, .22)' : rgba(s.ink, '.15'),
    'key-ok-bg': nightDark ? s.nightInk : s.accent, 'key-ok-ink': nightDark ? s.night : s.onAccent,
    'friend-bg': mix(s.surface, s.accent, dark ? 0.12 : 0.08), 'friend-line': mix(s.surface, s.accent, dark ? 0.28 : 0.22),
    ...STATES[mode],
    'blue-bg': mix(s.surface, s.accent, dark ? 0.14 : 0.1), 'blue-line': mix(s.surface, s.accent, dark ? 0.3 : 0.22),
    shadow: dark ? 'rgba(0, 0, 0, .55)' : rgba(s.ink, '.25'), overlay: dark ? 'rgba(0, 0, 0, .6)' : rgba(s.ink, '.42'),
    focus: s.accent, glass: 'none', paper: dark ? '#ECE9E2' : '#FFFDF8',
    'toast-bg': s.ink, 'toast-ink': dark ? s.bg : s.surface
  };
  v['blue-ink'] = ensure(s.accent, v['blue-bg'], toward);
  if (s.green) { // Argile : la sauge remplace le vert
    v['green-bg'] = mix(s.surface, s.green, dark ? 0.16 : 0.12);
    v['green-line'] = mix(s.surface, s.green, dark ? 0.32 : 0.26);
    v['green-ink'] = ensure(s.green, v['green-bg'], toward);
  }
  return v;
}

// Verre : surfaces translucides sur un dégradé (valeurs écrites à la main)
const GLASS = {
  light: { page: '#D9DFF2', bg: 'linear-gradient(165deg, #DCE4FF 0%, #F3E1F3 48%, #DDF1EA 100%)', surface: 'rgba(255, 255, 255, .58)', 'surface-2': 'rgba(255, 255, 255, .62)', ring: '#FFFFFF', 'field-bg': 'rgba(255, 255, 255, .88)', 'sheet-bg': 'rgba(255, 255, 255, .86)', ink: '#1B1F3B', muted: '#4A5070', line: 'rgba(255, 255, 255, .85)', 'field-line': 'rgba(27, 31, 59, .22)', placeholder: '#5E6380', accent: '#4338CA', 'on-accent': '#FFFFFF', night: 'linear-gradient(165deg, #2A2F78 0%, #50307A 52%, #1F5462 100%)', 'night-ink': '#FFFFFF', 'night-soft': '#DCDAF5', 'night-err': '#FFD2C7', key: 'rgba(255, 255, 255, .14)', 'key-press': 'rgba(255, 255, 255, .26)', 'key-ok-bg': '#FFFFFF', 'key-ok-ink': '#2A2F78', 'friend-bg': 'rgba(229, 233, 255, .75)', 'friend-line': 'rgba(255, 255, 255, .9)', ...STATES.light, 'warm-bg': 'rgba(255, 244, 226, .78)', 'warm-line': 'rgba(255, 255, 255, .9)', 'green-bg': 'rgba(226, 245, 238, .82)', 'green-line': 'rgba(255, 255, 255, .9)', 'rose-bg': 'rgba(255, 236, 231, .82)', 'rose-line': 'rgba(255, 255, 255, .9)', 'blue-bg': 'rgba(229, 233, 255, .82)', 'blue-line': 'rgba(255, 255, 255, .9)', 'blue-ink': '#3730A3', shadow: 'rgba(40, 40, 100, .2)', overlay: 'rgba(25, 22, 60, .35)', focus: '#4338CA', glass: 'blur(18px) saturate(160%)', paper: '#FFFDF8', 'toast-bg': '#1B1F3B', 'toast-ink': '#FFFFFF' },
  dark: { page: '#05060E', bg: 'linear-gradient(165deg, #151B3D 0%, #2B1739 50%, #0E2B30 100%)', surface: 'rgba(255, 255, 255, .08)', 'surface-2': 'rgba(255, 255, 255, .12)', ring: '#25284A', 'field-bg': 'rgba(10, 12, 30, .55)', 'sheet-bg': 'rgba(24, 26, 52, .9)', ink: '#ECEEFF', muted: '#B9BDDD', line: 'rgba(255, 255, 255, .14)', 'field-line': 'rgba(255, 255, 255, .24)', placeholder: '#A3A8CC', accent: '#A5B4FC', 'on-accent': '#14163A', night: 'linear-gradient(165deg, #0E1233 0%, #261238 52%, #08272C 100%)', 'night-ink': '#ECEEFF', 'night-soft': '#C3C6E6', 'night-err': '#FFB4A3', key: 'rgba(255, 255, 255, .09)', 'key-press': 'rgba(255, 255, 255, .18)', 'key-ok-bg': '#A5B4FC', 'key-ok-ink': '#14163A', 'friend-bg': 'rgba(165, 180, 252, .14)', 'friend-line': 'rgba(165, 180, 252, .3)', ...STATES.dark, 'blue-bg': 'rgba(165, 180, 252, .14)', 'blue-line': 'rgba(165, 180, 252, .3)', 'blue-ink': '#C7D0FF', shadow: 'rgba(0, 0, 0, .55)', overlay: 'rgba(0, 0, 0, .55)', focus: '#A5B4FC', glass: 'blur(18px) saturate(140%)', paper: '#ECE9E2', 'toast-bg': '#ECEEFF', 'toast-ink': '#14163A' }
};
// couleur moyenne du dégradé, pour vérifier les contrastes du thème Verre
const GLASS_BASE = { light: '#E6E8F7', dark: '#1B1A36' };
const GLASS_NIGHT = { light: '#3A3378', dark: '#160F2C' };

// ---------- vérification des contrastes ----------
function solid(value, base) {
  const m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(value);
  if (!m) return value.startsWith('#') ? value : base;
  const a = Number(m[4]);
  return hex([1, 2, 3].map((i, k) => Number(m[i]) * a + rgb(base)[k] * (1 - a)));
}
const PAIRS = [['ink', 'bg'], ['ink', 'surface'], ['ink', 'surface-2'], ['muted', 'surface'], ['muted', 'surface-2'], ['muted', 'bg'], ['accent', 'surface'], ['on-accent', 'accent'], ['placeholder', 'field-bg'], ['night-ink', 'night'], ['night-soft', 'night'], ['night-err', 'night'], ['key-ok-ink', 'key-ok-bg'], ['ink', 'friend-bg'], ['blue-ink', 'blue-bg'], ['warm-ink', 'warm-bg'], ['green-ink', 'green-bg'], ['help-ink', 'help-bg'], ['badge-ink', 'badge-bg'], ['hidden-ink', 'hidden-bg'], ['danger-ink', 'surface'], ['toast-ink', 'toast-bg']];
function check(name, v, base, nightBase) {
  const bad = [];
  let low = 99;
  for (const [f, b] of PAIRS) {
    const back = solid(v[b].startsWith('linear') ? (b === 'night' ? nightBase : base) : v[b], b.startsWith('night') ? nightBase : base);
    const front = solid(v[f], back);
    const r = ratio(front, back);
    low = Math.min(low, r);
    if (r < 4.5) bad.push(`${f} sur ${b} : ${r.toFixed(2)}`);
  }
  console.log(`${name.padEnd(16)} contraste le plus bas ${low.toFixed(2)}:1 ${bad.length ? '  À CORRIGER → ' + bad.join(' | ') : 'OK'}`);
  return bad.length;
}

// ---------- écriture du CSS ----------
const block = (sel, v) => `${sel} {\n${Object.entries(v).map(([k, x]) => `  --${k}: ${x};`).join('\n')}\n}\n`;
let css = '/* Entre nous — thèmes. Fichier GÉNÉRÉ par outils/themes.mjs : modifier les couleurs là-bas, puis relancer. */\n';
let problems = 0;
for (const [id, t] of Object.entries(THEMES)) {
  for (const mode of ['light', 'dark']) {
    const v = build(t[mode], mode);
    problems += check(`${id} ${mode}`, v, v.surface, v.night);
    const sel = id === 'indigo' && mode === 'light' ? ':root,\nhtml[data-theme="indigo"][data-mode="light"]' : `html[data-theme="${id}"][data-mode="${mode}"]`;
    css += block(sel, v);
  }
}
for (const mode of ['light', 'dark']) {
  problems += check(`glass ${mode}`, GLASS[mode], GLASS_BASE[mode], GLASS_NIGHT[mode]);
  css += block(`html[data-theme="glass"][data-mode="${mode}"]`, GLASS[mode]);
}
css += 'html { color-scheme: light; }\nhtml[data-mode="dark"] { color-scheme: dark; }\n';
const out = fileURLToPath(new URL('../css/themes.css', import.meta.url));
writeFileSync(out, css);
console.log(problems ? `\n${problems} contraste(s) trop faible(s).` : '\nTous les textes ont un contraste d’au moins 4,5:1.');
console.log('Écrit :', out);
process.exit(problems ? 1 : 0);
