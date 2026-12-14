# Entre nous — Confidentialité et limites / Privacy and limits

Version 1.8.3 · © DIYu · Ce document décrit ce que fait l'appli aujourd'hui. Il n'est pas un avis juridique.

## Français

**Ce qu'est l'appli.** Un carnet et un outil de communication entre les parties d'un même système (TDI/DID). Ce n'est pas un traitement, elle ne pose aucun diagnostic et ne remplace ni un suivi avec un professionnel ni les services d'urgence.

**Où sont les données.** Seulement sur l'appareil de la personne, dans le stockage local du navigateur. Il n'y a ni serveur applicatif, ni compte, ni outil de statistiques, ni témoin (cookie) de suivi. L'appli ne contacte aucun service externe : une politique de sécurité de contenu (CSP) l'empêche, et les tests vérifient qu'aucune requête ne sort de l'appareil pendant l'utilisation. Les polices sont incluses dans l'appli.

**Hébergement.** Les fichiers de l'appli (code, images, polices) sont servis par GitHub Pages. Aucune donnée du carnet n'y passe. Comme pour tout site, l'hébergeur peut journaliser les visites au site (adresse IP, date) lors du chargement des fichiers.

**Chiffrement.**
- Le carnet est chiffré avec AES-GCM 256 bits. La clé est protégée par le code (PBKDF2-SHA256, 600 000 itérations).
- Face ID ou l'empreinte (WebAuthn, extension PRF) peut aussi protéger la clé. Elle reste sur l'appareil.
- Un nouveau code compte au moins 8 chiffres. Après 5 erreurs, un délai croissant s'applique (jusqu'à 15 minutes).
- Le carnet se verrouille après 5 minutes d'inactivité ou 1 minute en arrière-plan, et le contenu est caché dans le sélecteur d'applications.
- Si le code est oublié et qu'il n'existe aucune sauvegarde, personne ne peut récupérer les données.

**Qui peut lire le carnet.** Les personnes qui ont le code, ou qui peuvent ouvrir l'appareil avec le visage ou l'empreinte enregistrés si Face ID est activé. Ni l'auteur de l'appli, ni un professionnel, ni un proche ne peut le lire autrement.

**Ce qui peut sortir de l'appareil.** Seulement ce que la personne décide :
- une sauvegarde exportée (fichier chiffré, rangé où elle le choisit) ;
- les mots laissés par un proche : le proche écrit un message chiffré avec la clé publique du carnet, que seul le carnet peut lire (30 mots en attente au maximum).

**Photos.** Les photos d'avatar sont recadrées et réencodées dans l'appli : les métadonnées, dont la position GPS, sont retirées.

**Effacement.** Réglages → « Effacer toutes les données » (code requis, puis 24 h d'attente pendant lesquelles n'importe quelle partie peut annuler). Les espaces supprimés vont dans une corbeille pendant 30 jours. Effacer les données du site dans le navigateur supprime tout immédiatement.

**Limites connues.**
- Les parties du système se déclarent elles-mêmes : l'appli ne vérifie pas qui est là, et il n'y a pas d'espace privé par partie.
- Quelqu'un qui connaît le code, ou qui peut ouvrir l'appareil avec un visage ou une empreinte enregistrés, peut ouvrir le carnet.
- L'appli ne peut pas empêcher l'effacement des données du site dans les réglages du navigateur : seule une sauvegarde protège.
- L'appli n'envoie rien à personne : elle ne prévient aucun proche ni aucun service en cas de crise. Elle affiche le 9-8-8, Info-Social 811 et le 911.
- Sur iPhone, Safari et l'icône ajoutée à l'écran d'accueil ne partagent pas leurs données.

## English

**What the app is.** A journal and a communication tool between the parts of one system (DID). It is not a treatment, makes no diagnosis, and does not replace follow-up with a professional or emergency services.

**Where data lives.** Only on the person's device, in the browser's local storage. There is no application server, no account, no analytics and no tracking cookie. The app contacts no outside service: a Content Security Policy prevents it, and tests check that no request leaves the device during use. Fonts are bundled.

**Hosting.** The app's files (code, images, fonts) are served by GitHub Pages. No journal data goes through it. As with any website, the host may log visits (IP address, date) when files are loaded.

**Encryption.**
- The journal is encrypted with AES-GCM 256-bit. The key is protected by the code (PBKDF2-SHA256, 600,000 iterations).
- Face ID or fingerprint (WebAuthn, PRF extension) can also protect the key. It stays on the device.
- A new code has at least 8 digits. After 5 errors, a growing delay applies (up to 15 minutes).
- The journal locks after 5 minutes of inactivity or 1 minute in the background, and content is hidden in the app switcher.
- If the code is forgotten and there is no backup, no one can recover the data.

**Who can read the journal.** People who have the code, or who can unlock the device with the registered face or fingerprint when Face ID is on. Neither the app's author, a professional nor a loved one can read it otherwise.

**What can leave the device.** Only what the person decides:
- an exported backup (encrypted file, stored where they choose);
- notes left by a loved one: the loved one writes a message encrypted with the journal's public key that only the journal can read (30 pending notes at most).

**Photos.** Avatar photos are cropped and re-encoded inside the app: metadata, including GPS location, is removed.

**Erasure.** Settings → “Erase all data” (code required, then a 24-hour wait during which any part can cancel). Deleted spaces go to a trash for 30 days. Clearing the site data in the browser deletes everything immediately.

**Known limits.**
- The parts of the system identify themselves: the app does not verify who is there, and there is no private space per part.
- Anyone who knows the code, or who can unlock the device with a registered face or fingerprint, can open the journal.
- The app cannot prevent site data from being cleared in browser settings: only a backup protects against that.
- The app sends nothing to anyone: it does not alert a loved one or a service in a crisis. It shows 9-8-8, Info-Social 811 and 911.
- On iPhone, Safari and the home-screen icon do not share data.
