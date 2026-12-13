// Entre nous — applique le thème choisi avant le premier affichage (évite un éclair de couleurs).
(function () {
  try {
    var th = JSON.parse(localStorage.getItem('entreNous.theme') || 'null');
    if (!th && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) th = 'dark';
    if (th === 'indigo' || th === 'cloud' || th === 'glass' || th === 'dark') document.documentElement.setAttribute('data-theme', th);
  } catch (e) {
    // rien : le thème par défaut s'applique
  }
})();
