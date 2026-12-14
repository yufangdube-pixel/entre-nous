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
- **4 thèmes** (Réglages, icône d'engrenage en haut) : Indigo, Nuage (blanc doux), Verre (transparences) et Sombre. Le mode sombre du téléphone est suivi par défaut.
- **Contenu sensible** voilé jusqu'à ce qu'on choisisse de le lire.
- **Aide :** exercice d'ancrage et ligne 9-8-8.
- **Hors ligne** et installable sur l'écran d'accueil.

## Confidentialité

- Tout reste **sur le téléphone**. Aucun serveur, aucune requête vers l'extérieur, aucune statistique. La police de caractères est hébergée avec l'appli.
- Les **photos d'avatar** sont recadrées et réencodées sur le téléphone (la position GPS et les autres métadonnées disparaissent), puis gardées dans le carnet chiffré.
- Seul le **thème** est gardé en clair : il ne dit rien de personnel.
- Le carnet est chiffré avec **AES-GCM 256 bits**. La clé vient du code (6 chiffres ou plus) par **PBKDF2-SHA256, 310 000 itérations**. Le code n'est jamais enregistré.
- Les **mots des proches** sont chiffrés avec la clé publique du carnet (RSA-OAEP 2048 + AES-GCM). Le proche ne peut rien lire. Le mot n'apparaît qu'au déverrouillage.
- **Verrouillage automatique** après 5 minutes sans activité, ou après 1 minute dans une autre appli. Délai croissant après 5 codes faux.

### Limites (à dire clairement aux testeurs)

- **Code oublié = données perdues.** Personne ne peut les récupérer. Exportez une sauvegarde (elle reste chiffrée).
- Un code court peut être deviné par quelqu'un qui copie les données avec des outils spécialisés. Plus le code est long, plus c'est sûr.
- **iPhone :** Safari peut effacer les données d'un site qu'on n'a pas ouvert depuis 7 jours. Installez l'appli sur l'écran d'accueil (Partager → Sur l'écran d'accueil) et faites des sauvegardes.
- Changer de téléphone ou de navigateur : exportez une sauvegarde, puis restaurez-la sur le nouvel appareil.

## Installer sur le téléphone

- **Android (Chrome) :** menu ⋮ → *Installer l'application* ou *Ajouter à l'écran d'accueil*.
- **iPhone (Safari) :** bouton Partager → *Sur l'écran d'accueil*.

## Structure du code

```
index.html            page unique
css/styles.css        styles
js/app.js             écrans, actions, verrouillage automatique
js/theme.js           applique le thème avant l'affichage
js/i18n.js            textes français et anglais
js/store.js           stockage local chiffré, sauvegarde, mots des proches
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

## Droits

© DIYu. Tous droits réservés.
Police Atkinson Hyperlegible © Braille Institute of America, sous licence SIL Open Font License 1.1.
Icônes inspirées de Feather (licence MIT) et Lucide (licence ISC).
