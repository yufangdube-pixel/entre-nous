// Entre nous — applique le thème avant le premier affichage (évite un éclair de couleurs).
// Préférence enregistrée : { theme, mode } ; mode = light, dark ou system (suit le téléphone).
(function () {
  try {
    var THEMES = ['indigo', 'cloud', 'teal', 'lavender', 'clay', 'glass'];
    var p = JSON.parse(localStorage.getItem('entreNous.theme') || 'null');
    if (typeof p === 'string') p = p === 'dark' ? { theme: 'indigo', mode: 'dark' } : { theme: p, mode: 'light' }; // ancien format
    var theme = p && THEMES.indexOf(p.theme) >= 0 ? p.theme : 'indigo';
    var mode = p && (p.mode === 'light' || p.mode === 'dark') ? p.mode : 'system';
    if (mode === 'system') mode = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-mode', mode);
  } catch (e) {
    // rien : le thème par défaut s'applique
  }
})();
