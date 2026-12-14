# Entre nous — Dossier de présentation (v1.8.3)

Auteur : DIYu (© DIYu) · Appli web installable (PWA), gratuite, sans compte · Français et anglais · https://yufangdube-pixel.github.io/entre-nous/

## 1. En une phrase
Un carnet confidentiel, sur le téléphone de la personne, où les parties d'un système dissociatif (TDI/DID) se laissent des traces et des mots, chacune dans son espace, avec un ton qui accompagne sans juger. Le but n'est pas la fusion : il est d'aider l'hôte à accueillir ses parties.

## 2. À qui ça sert, et ce que ça ne fait pas
- **Sert à :** laisser une trace de son passage (texte, humeur, dessin), s'écrire entre parties, garder un espace par partie, recevoir un mot d'un proche, avoir sous la main des repères pour revenir au présent.
- **Ne fait pas :** aucun diagnostic, aucun traitement, aucune recommandation clinique, aucun suivi à distance, aucune alerte envoyée à quelqu'un. Il ne remplace ni un suivi ni les urgences. Les textes de l'appli ne prétendent pas soigner.

## 3. Parcours des données
| Donnée | Où | Qui y accède |
|---|---|---|
| Carnet (traces, mots, espaces, photos) | Stockage local du navigateur, chiffré | La personne, avec son code ou Face ID |
| Clé de chiffrement | Sur l'appareil, protégée par le code et/ou Face ID | Personne d'autre |
| Mots d'un proche | Chiffrés avec la clé publique du carnet, en attente (max. 30) | Seul le carnet peut les lire |
| Sauvegarde exportée | Fichier chiffré choisi par la personne | Selon où elle le range |
| Statistiques, comptes, serveur | N'existent pas | — |

Il n'y a aucune requête vers un service externe (CSP stricte, vérifiée par test). Seuls les fichiers de l'appli viennent de GitHub Pages ; l'hébergeur peut journaliser les visites au site.

## 4. Mesures de sécurité
- AES-GCM 256 ; code transformé par PBKDF2-SHA256 à 600 000 itérations ; code d'au moins 8 chiffres pour un nouveau carnet.
- Face ID / empreinte par WebAuthn (PRF) ; ouverture automatique à l'ouverture de l'appli, code ensuite.
- Verrouillage après 5 min d'inactivité ou 1 min en arrière-plan ; contenu masqué dans le sélecteur d'applications ; verrouillage de l'autre fenêtre si le carnet est modifié ailleurs.
- Délai croissant après 5 erreurs de code (Face ID n'est pas touché).
- Protection contre le blocage volontaire : effacer ou désactiver Face ID exige le code puis 24 h d'attente que n'importe quelle partie peut annuler ; une note dans le fil indique qui a fait quoi ; les espaces supprimés passent 30 jours en corbeille.
- Les brouillons sont gardés chiffrés ; les versions d'origine des textes modifiés sont conservées.
- Aucune dépendance externe ; pas de bibliothèque tierce chargée ; polices incluses.
- Réexamen de sécurité interne fait (v1.6 → v1.7) ; toutes les corrections appliquées.

## 5. Accessibilité et langue
- Français et anglais complets ; la langue peut changer selon la partie présente (parties fictives d'une autre langue).
- 6 thèmes, chacun en clair, sombre ou selon le système ; contraste texte d'au moins 4,5:1 vérifié par script.
- Police Atkinson Hyperlegible ; mode simple (grands boutons, dessin sans texte) pour les parties jeunes.
- Contrôle automatisé (axe-core, WCAG 2.0 à 2.2 AA) sur 8 écrans en clair et en sombre : 0 violation. Ce contrôle automatisé ne remplace pas un essai avec un lecteur d'écran.

## 6. Tests réalisés (navigateur réel, sans toucher à des données réelles)
Clés de traduction FR/EN identiques (284) · parcours complet (113 vérifications) · Face ID simulé et protections (30 + 8) · conversion des anciens carnets (14) · corrections de sécurité (17) · accessibilité (8 écrans × 2 modes) · installation à l'interne dans un sous-dossier (paquet d'hébergement) vérifiée.

## 7. Ce qui n'a pas été fait
- Pas d'essai de Face ID sur un vrai iPhone (appareil WebAuthn simulé seulement).
- Pas d'audit de sécurité externe.
- Pas d'évaluation des facteurs relatifs à la vie privée (EFVP) : elle revient à l'organisme qui adopterait l'appli, et ce dossier sert de base.
- Pas de détermination de Santé Canada sur le statut d'instrument médical : l'appli est présentée comme un carnet, sans fonction de diagnostic ni de traitement ; seul Santé Canada tranche.
- Pas d'évaluation clinique ni de test avec des utilisateurs.

## 8. Pour un projet pilote
À définir avec l'organisme : population visée, consentement, soutien clinique disponible, procédure en cas de crise (l'appli n'alerte personne), qui conserve les sauvegardes, durée et critères d'évaluation. Aucune donnée ne remonte à l'organisme : tout retour passe par ce que la personne choisit de montrer.

## 9. Documents et conditions
- Confidentialité et limites : `docs/confidentialite.md` (FR/EN), aussi dans l'appli.
- Guide d'utilisation (PDF) : `docs/guide-utilisation.pdf`.
- Page pour les professionnels : `docs/pour-professionnels.md` (et son PDF).
- Hébergement à l'interne : `docs/hebergement-interne.md` et `outils/empaqueter.sh`.
- Signalement d'un problème de sécurité : `SECURITY.md`. Historique des versions : `CHANGELOG.md`.
- Licence : tous droits réservés © DIYu. L'utilisation de l'appli publiée et son évaluation par un organisme sont permises ; le reste demande l'accord écrit de l'auteur (`LICENSE`).
- Public visé : 18 ans et plus.
- Identité visuelle neutre : l'icône (une porte entrouverte en plaques de verre douces, tons de terre) évite les couleurs de drapeaux et de rubans de sensibilisation, et ni le nom « Entre nous », ni l'icône, ni la description de l'appli n'indiquent un diagnostic à qui verrait l'écran du téléphone.
