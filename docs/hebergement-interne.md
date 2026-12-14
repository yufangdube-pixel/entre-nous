# Héberger Entre nous à l'interne

Entre nous est fait de fichiers statiques : pas de serveur applicatif, pas de base de données, pas de bibliothèque tierce. Un organisme peut donc le servir depuis son propre serveur web, sans passer par GitHub.

## Obtenir le paquet
Depuis le dépôt : `./outils/empaqueter.sh` crée `entre-nous-hebergement.zip` (25 fichiers, environ 300 Ko, sans les documents ni les outils).

## Installer
1. Décompresser le paquet dans un dossier du serveur web (à la racine du site ou dans un sous-dossier : tous les chemins sont relatifs).
2. Servir en **HTTPS**. C'est obligatoire : le chiffrement du navigateur, Face ID (WebAuthn) et l'installation sur l'écran d'accueil n'existent que sur un site sécurisé (seul `localhost` fait exception, pour les essais).
3. Servir `sw.js` et `manifest.webmanifest` avec les bons types (`text/javascript` et `application/manifest+json`). Les polices `.woff2` en `font/woff2`.

## Réglages conseillés au serveur
- En-têtes : `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` (l'appli refuse déjà de s'afficher dans un cadre) et `Strict-Transport-Security`.
- La politique de sécurité du contenu est déjà dans `index.html` (aucune requête vers un autre site). Ne pas la desserrer.
- Pas de statistiques ni de journalisation du contenu : l'appli n'envoie aucune donnée du carnet, mais le serveur verra, comme tout serveur, les adresses IP des visites.

## À savoir
- Les données restent sur chaque appareil. Rien ne remonte au serveur : l'organisme n'a donc accès à aucun carnet.
- **Le carnet est lié à l'adresse du site.** Changer le nom de domaine fait repartir de zéro (autre stockage, autre Face ID). Choisir l'adresse définitive avant de la remettre aux personnes. Une sauvegarde exportée peut être restaurée à la nouvelle adresse.
- Mettre à jour = remplacer les fichiers. L'appli affiche « Nouvelle version, touche pour mettre à jour ».
- Vérifier après installation : le parcours complet (création du carnet, verrouillage, Face ID sur un vrai téléphone, sauvegarde et restauration).

Licence : voir `LICENSE`. L'hébergement pour d'autres que soi demande l'accord écrit de DIYu (un organisme qui évalue l'appli en vue d'un projet pilote peut le faire pour l'évaluation).
