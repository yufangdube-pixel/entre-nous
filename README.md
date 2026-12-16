# Entre nous

Carnet partagé et confidentiel pour les systèmes TDI : les alters se laissent des messages quand ils sont au front, laissent une trace de leur passage et ont chacun leur espace. En français et en anglais.

**Essayer :** https://yufangdube-pixel.github.io/entre-nous/

> Prototype à tester. Ce n'est pas un outil médical : il complète la thérapie, il ne la remplace pas. En cas de crise au Canada : appelez ou textez le **9-8-8**. Danger immédiat : **911**.

## Ce que fait l'appli

- **Ton :** l'appli accompagne la personne au front, sans juger. Accueil doux en haut du fil, rien d'obligatoire, pas de « mauvaise réponse ».
- **Qui est là ?** À l'ouverture, on touche son nom, ou plusieurs noms en cas de blend, ou « je ne sais pas ». Chaque passage est noté dans le fil. Un crayon sur chaque alter permet de corriger son inscription.
- **Fil des passages :** traces écrites, humeur, dessin au doigt en couleurs, mention « pas sûr que ça vient de moi », et bouton « C'était moi » pour démêler plus tard.
- **Valider et modifier :** un bouton « Valider » reste visible en haut de chaque formulaire, même quand le clavier cache le bas. L'alter qui a écrit une trace ou un message peut le modifier ensuite (« modifié » s'affiche).
- **Messages** à tout le monde ou à un alter précis, avec « vu par ».
- **Espaces :** chaque alter crée le sien sans permission : nom, avatar (initiale, symbole ou photo), **type d'alter** (Enfant, Ado, Ageslider, Non-humain(e), Introject) et **rôle dans le système** (Hôte, Protecteur(ice), Gardien, Trauma Holder…) dans deux menus séparés, avec plusieurs choix possibles dans chacun, en français sur l'interface française et en anglais sur l'interface anglaise, âge, couleur, langue, ce qui l'aide, ce qui est difficile, mot de bienvenue.
- **Langue par alter :** l'interface passe au français ou à l'anglais selon qui est au front, et change tout de suite quand on choisit la langue dans l'inscription. On peut aussi forcer une langue dans les Réglages.
- **Mode simple** pour les alters enfants : gros boutons, humeur, et une page juste pour dessiner (grande zone, crayons de couleur, « Annuler le trait », sans champ texte).
- **Mot d'un proche :** depuis l'écran verrouillé, un proche écrit ce qu'il veut dire à la personne, sans pouvoir lire le carnet. Son prénom est obligatoire, pour que le système sache qui a écrit.
- **Face ID ou empreinte d'abord :** tous les alters partagent le même corps, donc le téléphone reconnaît le visage ou le doigt peu importe qui est au front. À la première ouverture, l'appli propose Face ID tout de suite, puis un code chiffré de secours. Ensuite, Face ID se lance tout seul quand on ouvre l'appli (ou qu'on y revient) ; le clavier du code apparaît seulement si on touche « Utiliser le code » ou si Face ID est annulé. On peut aussi l'activer plus tard dans les Réglages.
- **Protections contre les blocages volontaires :**
  - des codes faux tapés exprès déclenchent une pause de sécurité, mais Face ID / l'empreinte ouvre quand même ;
  - changer le code ne coupe pas Face ID, et une note dans le fil dit qui l'a changé ;
  - « Effacer toutes les données » et « Désactiver Face ID » demandent le code et se font **24 h plus tard** ; n'importe quel alter peut annuler (bannière en haut du fil) ;
  - un espace retiré va dans une **corbeille 30 jours**, récupérable dans les Réglages ;
  - on ne peut plus remplacer le carnet par une sauvegarde depuis l'intérieur de l'appli : la restauration se fait depuis l'écran d'accueil, après l'effacement.
- **6 thèmes, chacun en clair ou en sombre** (Réglages, roue dentée en haut) : Indigo, Nuage (blanc doux et sauge), Sarcelle (bleu-vert), Lavande, Argile (terracotta et sauge) et Verre (transparences). Choix *Clair*, *Sombre* ou *Système* (suit le téléphone, par défaut). Tous les textes ont un contraste d'au moins 4,5:1.
- **Contenu sensible** voilé jusqu'à ce qu'on choisisse de le lire.
- **Aide :** exercice d'ancrage et ligne 9-8-8.
- **Hors ligne** et installable sur l'écran d'accueil.

## Confidentialité

- Tout reste **sur le téléphone**. Aucun serveur, aucune requête vers l'extérieur, aucune statistique. La police de caractères est hébergée avec l'appli.
- Les **photos d'avatar** sont recadrées et réencodées sur le téléphone (la position GPS et les autres métadonnées disparaissent), puis gardées dans le carnet chiffré.
- Seul le **thème** est gardé en clair : il ne dit rien de personnel.
- Le carnet est chiffré avec **AES-GCM 256 bits** par une clé aléatoire. Cette clé est rangée chiffrée par le code (**8 chiffres ou plus** pour un nouveau code, **PBKDF2-SHA256, 600 000 itérations** ; un ancien code de 6 chiffres ouvre encore le carnet, et l'appli propose de l'allonger) et, si c'est activé, par Face ID / l'empreinte (passkey avec l'extension **WebAuthn PRF**, puis HKDF). Le code n'est jamais enregistré.
- **Face ID / empreinte :** l'appli ne voit jamais le visage ni l'empreinte, c'est le téléphone qui les vérifie. La passkey « Entre nous » est gardée dans le gestionnaire de mots de passe du téléphone (trousseau iCloud ou Google) et peut se synchroniser avec les autres appareils du même compte.
- Les **mots des proches** sont chiffrés avec la clé publique du carnet (RSA-OAEP 2048 + AES-GCM). Le proche ne peut rien lire. Le mot n'apparaît qu'au déverrouillage.
- **Brouillons :** si l'appli se verrouille pendant qu'on écrit ou dessine, le brouillon est gardé (chiffré). Au retour, une bannière propose « Reprendre » ou « Jeter », avec le nom de l'alter qui écrivait.
- **Aperçu du multitâche :** le contenu est caché quand l'appli passe en arrière-plan.
- **Traces et messages modifiés :** la version d'origine reste lisible (« Voir l'original »). Si un alter modifie l'espace d'un autre, une note le dit dans le fil.
- **Après un verrouillage**, personne n'est coché dans « Qui est là ? » : chacun se choisit, pour éviter d'écrire sous le mauvais nom.
- **Deux fenêtres ouvertes en même temps :** dès que l'une enregistre, l'autre se verrouille, pour ne rien écraser.
- **Mots des proches :** 30 au maximum en attente, pour que personne ne remplisse le téléphone.
- **Espace :** les dessins sont allégés, l'espace utilisé est affiché dans les Réglages, et une bannière avertit à partir de 70 %.
- **Jamais dans une autre page :** l'appli refuse de s'afficher à l'intérieur d'un cadre (protection contre les faux boutons par-dessus).
- **Mises à jour :** un bandeau « Nouvelle version prête » permet de l'appliquer tout de suite.
- **Verrouillage automatique** après 5 minutes sans activité, ou après 1 minute dans une autre appli. Délai croissant après 5 codes faux (Face ID n'est pas touché par ce délai).

### Limites (à dire clairement aux testeurs)

- **Code oublié = données perdues**, sauf si Face ID / l'empreinte est activé. Personne d'autre ne peut les récupérer. Exportez une sauvegarde (elle reste chiffrée).
- **Face ID / empreinte :** toute personne qui connaît le code du téléphone, ou dont le visage ou l'empreinte y est enregistré, peut aussi ouvrir le carnet. Il faut un iPhone avec iOS 18.4 ou plus récent, ou un Android avec le gestionnaire de mots de passe de Google. Pour couper l'accès tout de suite, on peut supprimer la passkey « Entre nous » dans les réglages de mots de passe du téléphone.
- L'appli ne peut pas empêcher quelqu'un d'effacer les données du site depuis les réglages du téléphone. Seules les **sauvegardes** protègent contre ça.
- Un code court peut être deviné par quelqu'un qui copie les données (ou une sauvegarde) avec des outils spécialisés : c'est pourquoi un nouveau code doit avoir au moins 8 chiffres. Plus il est long, plus c'est sûr.
- **iPhone :** Safari et l'icône de l'écran d'accueil ne partagent pas les données. Créez le carnet dans l'appli installée (l'icône), pas dans Safari. Supprimer l'icône efface aussi le carnet.
- Le choix « Qui est là ? » est déclaré, pas vérifié : tous les alters peuvent lire tout le carnet. Il n'y a pas encore d'espace privé par alter.
- **iPhone :** Safari peut effacer les données d'un site qu'on n'a pas ouvert depuis 7 jours. Installez l'appli sur l'écran d'accueil (Partager → Sur l'écran d'accueil) et faites des sauvegardes.
- Changer de téléphone ou de navigateur : exportez une sauvegarde, puis restaurez-la sur le nouvel appareil.

## Installer sur le téléphone

- **Android (Chrome) :** menu ⋮ → *Installer l'application* ou *Ajouter à l'écran d'accueil*.
- **iPhone (Safari) :** bouton Partager → *Sur l'écran d'accueil*.

## Structure du code

```
index.html            page unique
maintenance.json      interrupteur de la page de maintenance (voir plus bas)
js/gate.js            porte d'entrée : affiche la maintenance ou lance l'appli
css/styles.css        styles
js/app.js             écrans, actions, verrouillage automatique
js/theme.js           applique le thème (et clair/sombre) avant l'affichage
css/themes.css        couleurs des 6 thèmes × clair/sombre (fichier généré)
outils/themes.mjs     génère css/themes.css et vérifie les contrastes : node outils/themes.mjs
js/i18n.js            textes français et anglais
js/store.js           stockage local chiffré, sauvegarde, mots des proches, actions prévues
js/passkey.js         ouvrir avec Face ID ou l'empreinte (WebAuthn PRF)
js/crypto.js          chiffrement (Web Crypto)
js/demo.js            données d'exemple (fictives)
sw.js                 fonctionnement hors ligne
manifest.webmanifest  installation sur l'écran d'accueil
fonts/                police Atkinson Hyperlegible (licence OFL, voir fonts/OFL.txt)
icons/                icônes
```

Aucune dépendance, aucune étape de compilation : on modifie les fichiers et on publie.

## Modifier et publier

1. Modifiez les fichiers.
2. Dans `sw.js`, augmentez le numéro de `CACHE` (`entre-nous-v2` → `entre-nous-v3`, etc.). Sans ça, les téléphones gardent l'ancienne version en cache.
3. Poussez sur la branche `main` : GitHub Pages republie le site en une minute ou deux.

Pour tester sur l'ordinateur : `python3 -m http.server 8080` dans le dossier, puis ouvrez http://localhost:8080.

## Mettre l'appli en maintenance

L'interrupteur est le fichier `maintenance.json`.

- `"actif": true` : les gens voient « Entre nous est en maintenance ». Leur carnet ne s'ouvre pas, mais rien n'est effacé.
- `"actif": false` : l'appli s'ouvre normalement.
- `"ouvrir_quand_meme": true` : ajoute un bouton « Ouvrir mon carnet quand même » sur la page de maintenance.
- `"message_fr"` / `"message_en"` : petite phrase de plus (ex. « Retour prévu lundi »). Laisser `""` pour rien.

Ce fichier n'est jamais mis en cache : le changement compte dès la prochaine ouverture de l'appli, sans changer le numéro de `CACHE`.
Hors ligne, l'appli s'ouvre normalement (le téléphone ne peut pas savoir s'il y a une maintenance).

Pour voir l'appli pendant la maintenance (tests) : ajoutez `?apercu` à la fin de l'adresse. Ça vaut pour cet onglet seulement.

## Droits

© DIYu. Tous droits réservés.
Police Atkinson Hyperlegible © Braille Institute of America, sous licence SIL Open Font License 1.1.
Icônes inspirées de Feather (licence MIT) et Lucide (licence ISC).


## Confidentialité et dossier de présentation (v1.8)

L'appli affiche ce qu'elle est et n'est pas, avec une page « Confidentialité et limites » (accueil et Réglages), et les ressources de crise 9-8-8, Info-Social 811 et 911 dans l'aide. Les documents `docs/confidentialite.md` (FR/EN), `docs/dossier-presentation.md` (et son PDF imprimable) et `docs/guide-utilisation.pdf` (guide pour les utilisateurs) décrivent le parcours des données, la sécurité, l'accessibilité, les tests et ce qui n'a pas été fait.

Signalement d'un problème de sécurité : `SECURITY.md`. Historique : `CHANGELOG.md`. Hébergement à l'interne : `docs/hebergement-interne.md`. Page pour les professionnels : `docs/pour-professionnels.md`. Licence : `LICENSE` (tous droits réservés © DIYu).
