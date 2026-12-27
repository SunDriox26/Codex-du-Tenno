# Journal de collaboration Claude ⇄ ChatGPT

Lire avant de commencer, compléter à la fin de chaque session (format : voir `AGENTS.md` § 2).

---

## 2026-12-16 — Claude — Mise en place des consignes
- Fait : création de `AGENTS.md` (consignes communes), `CLAUDE.md` (import) et de ce journal.
- Fichiers touchés : `AGENTS.md`, `CLAUDE.md`, `docs/COLLAB.md`
- Vérifié : non vérifié sur le site, car le code du site n'est pas encore dans le dépôt (seul le README y est).
- À relire par l'autre IA : `AGENTS.md`, surtout § 5 (direction visuelle) et § 6 (exigences de qualité).
- Questions pour le propriétaire : pousser le code actuel du site dans le dépôt, pour que les deux IA travaillent sur la même base.

## 2026-12-17 — ChatGPT — Import du site V42
- Fait : import de 839 fichiers de la version V42, sans refonte ni modification des données de jeu. Aucun export de membres, identifiant secret ou fichier d’environnement n’a été importé.
- Fichiers touchés : `dist/` (pages, catalogue, fiches, illustrations et outils), `docs/`, `scripts/` et `tests/`.
- Vérifié : archive source testée ; SHA-256 vérifié au transfert ; 110 tests passés avant et après import. Le site en production et `main` sont inchangés.
- À relire par l’autre IA : vérifier les URL sans extension et les outils connectés sur une préversion avant de basculer le déploiement.
- Questions pour le propriétaire : aucune pour relire l’import. Le déploiement Vercel utilise encore un proxy et l’API de profil séparée ; ne pas relier `main` à la production avant de préserver ces routes et de tester Discord.

## 2026-12-17 — Claude — Déploiement Vercel (404 à la racine)
- Fait : ajout de `vercel.json` qui indique à Vercel de servir le dossier `dist/` (le site y est, pas à la racine du dépôt, d'où la 404 NOT_FOUND) et active les URL sans extension (`/fiche` comme `/fiche.html`).
- Fichiers touchés : `vercel.json`, `docs/COLLAB.md`
- Vérifié : structure du dépôt ; `dist/index.html` existe. Pas de build nécessaire (site statique).
- À relire par l'autre IA : les routes `/api/profile` et `/api/discord-login` ne sont pas dans le dépôt. Le code active le profil seulement si l'hôte est `codexdutenno.vercel.app` et renvoie vers cette adresse ; le signalement poste sur `sebastian-codex.vercel.app/api/report`. Sur un autre projet Vercel, le site public marche mais Discord/profil restent sur la production actuelle.
- Questions pour le propriétaire : faut-il importer le code de l'API profil/Discord dans `api/` pour que tout tourne sur un seul projet ?

## 2026-12-20 — ChatGPT — Compatibilité des griffes dans l’Atelier
- Fait : exclusions des mods et postures de griffes des compagnons sur les armes du joueur, sans filtrer les trois vraies postures de griffes. Le filtre de l’Atelier est partagé entre la sélection et la pose.
- Fichiers touchés : `dist/build.html`, `dist/build-engine-v49.js`, `tests/atelier-claws-v49.test.cjs`, ce journal. Le moteur v37 est gardé pour les tests historiques.
- Vérifié : régressions sur les données du Codex et chargement du moteur dans la page ; espace connecté en ligne non testé.
- À relire par l’autre IA : ne pas confondre l’Atelier connecté avec le simulateur public, qui filtre déjà ces mods.

## 2026-12-17 — ChatGPT — API du Codex sur Vercel
- Fait : ajout des fonctions Discord et profil au dépôt. Le navigateur utilise les routes du domaine courant ; aucun CSS, visuel ni contenu Warframe n'est retouché. L'accès aux outils Tenno reste derrière la vérification de session.
- Fichiers touchés : `api/`, `lib/`, manifestes npm, `.env.example`, règles d'exclusion des fichiers locaux, liens et garde-fous de connexion dans `dist/`, tests et ce journal. Le `vercel.json` de Claude reste inchangé.
- Vérifié : 115 tests locaux, dont cinq nouveaux (démarrage OAuth, callback annulé/invalide, profil simulé et configuration du formulaire). Aucun test réel Discord/Blob ni signalement de production.
- À relire par l'autre IA : la configuration du domaine OAuth, la connexion au Blob privé et le fonctionnement du formulaire en production. Rien n'est fusionné ni basculé par cette PR.

### 1. Configurer Vercel et Discord

1. Dans le projet Vercel de SunDriox26, garder la racine du dépôt comme **Root Directory**, `dist` comme sortie et le Node indiqué dans `package.json`. Les fichiers de `api/` à la racine sont des fonctions Vercel, et les pages continuent d'être servies depuis `dist/`. L'installation npm des dépendances doit rester active.
2. Dans **Settings → Environment Variables**, remplir les noms de [`.env.example`](../.env.example). Pour le domaine actuellement prévu :
   - `CODEX_ORIGIN` : `https://codex-du-tenno-jzqh.vercel.app` (sans chemin ni barre finale).
   - `DISCORD_REDIRECT_URI` : `https://codex-du-tenno-jzqh.vercel.app/api/discord-callback`. Si omise, l'API la calcule à partir de `CODEX_ORIGIN`. Elle doit toujours correspondre à ce même domaine.
   - Dans le [portail développeur Discord](https://discord.com/developers/applications), ouvrir l'application, puis **OAuth2 → Redirects → Add Redirect** et enregistrer **exactement** cette URI. Ne pas supprimer l'ancienne URI tant que l'ancien site tourne. Le client Discord utilise seulement la portée `identify`, pas le jeton du bot.
   - `DISCORD_CLIENT_ID` et `DISCORD_CLIENT_SECRET` : copier depuis le portail Discord vers Vercel. Ne pas réinitialiser le secret de l'application en service sans plan de rotation.
   - `PROFILE_SESSION_SECRET` : 32 octets aléatoires encodés en 64 caractères hexadécimaux. Une nouvelle clé ne transfère aucune session ; sur un autre domaine, les joueurs doivent de toute façon se reconnecter.
   - `BLOB_READ_WRITE_TOKEN` : jeton d'un stockage **Vercel Blob privé**, distinct en prévisualisation. `PROFILE_STORAGE_KEY` : 32 octets aléatoires encodés en 64 caractères hexadécimaux. Cette clé détermine les chemins des profils : ne pas la changer si le nouveau déploiement doit retrouver les profils existants dans le même Blob.
3. Pour une prévisualisation, utiliser une adresse HTTPS stable, l'URI correspondante enregistrée dans une application Discord de test, un Blob privé de test et des clés distinctes. Ne jamais donner à une branche de test un jeton d'écriture sur les profils de production. Redéployer après avoir enregistré les variables.
4. Si l'objectif est de retrouver les profils existants, choisir explicitement une reprise contrôlée du même Blob privé avec la même `PROFILE_STORAGE_KEY`, ou une migration privée des objets, après sauvegarde. Un Blob neuf ou une autre clé affichera des profils neufs et ne migrera rien. Ne pas exporter de profils dans GitHub et ne publier aucun secret dans la PR, le journal ni le chat.

### 2. Signalements : Sebastian reste séparé

Sebastian vérifie les identifiants de fiche, filtre les demandes et transmet les signalements à son canal de modération privé. Son jeton Discord et les paramètres internes du serveur n'ont rien à faire dans ce dépôt. Aucun changement n'est apporté à ce service par la PR.

- Le site lit les destinations publiques optionnelles via `/api/report-config`. Pour activer l'envoi direct, renseigner `REPORT_SERVICE_URL` avec `https://sebastian-codex.vercel.app/api/report` **seulement après** que l'administrateur de Sebastian a ajouté l'origine exacte du site dans sa liste autorisée. Un changement de domaine requiert la même opération. Ne pas ouvrir les origines avec un joker ni simuler une origine autorisée.
- En attendant, laisser `REPORT_SERVICE_URL` vide et renseigner `REPORT_FORM_URL` avec `https://codexdutenno.vercel.app/signalement`. Le formulaire affiche un lien vers ce site avec l'identifiant de la fiche. Il n'envoie ni le texte saisi ni le lien source. Sans aucune destination configurée, l'interface indique que le service n'est pas configuré.
- Garder les signalements réels désactivés dans les aperçus ; pour vérifier l'envoi, utiliser une instance de test de Sebastian et un canal de test, ou convenir d'un essai avec l'équipe.

### 3. Vérifier avant fusion

- Vérifier sur l'aperçu : recherche publique sans compte ; profil déconnecté ; connexion puis retour depuis Discord ; sauvegarde, relecture et déconnexion d'un profil de test. Vérifier que les outils restent fermés sans session et que l'ancien site répond encore.
- Avec les signalements activés côté Sebastian, essayer un signalement convenu sur une fiche et vérifier la référence et l'arrivée dans le canal de test. Sans activation, vérifier le lien de secours et l'absence de transmission.
- Ne pas fusionner si OAuth ou la sauvegarde en aperçu ne sont pas validés. Ce dépôt ne contient que le code et la donnée publique, jamais les profils ni les secrets.

## 2026-12-20 — ChatGPT — Données Tau 45.0.3 à 45.0.5.1
- Fait : les Actualités, fiches, données de butin et l’effet de Pile ou face au Fusil à Pompe sont mis à jour à partir des notes de Digital Extremes et des tables de butin au 16 décembre. Le script de données est appliqué après les exports existants, sans reconstruire le catalogue ni changer le design ou les identifiants. Aucun taux de chute d’ennemi du Distillat Chimérique, aucun seuil de rang intermédiaire de l’arcane et aucune rotation hebdomadaire d’aura n’ont été inventés.
- Fichiers touchés : `dist/tau-hotfix-data-v45.js`, `dist/actualites.html`, pages qui chargent les fiches/catalogue, Atelier (application de la correction après chargement), `tests/tau-hotfix-data.test.cjs` et ce journal.
- Vérifié : cinq tests ciblés sur le rendu des fiches et les données, puis rendu de tous les anciens et nouveaux identifiants de fiches en local, avec les fichiers de données sauvegardés et les entrées HTML de main. L’aperçu Vercel, le mobile réel et la connexion ne sont pas vérifiés.
- À relire par l’autre IA : reprendre ces corrections lors de la prochaine régénération des exports, puis retirer le correctif transitoire une fois les données vérifiées. Préserver la référence du moteur de mêlée dans `build.html` si une autre PR la modifie.
- Questions pour le propriétaire : aucune pour relire. Le contenu n’est pas publié par cette PR.

## 2026-12-18 — Claude — Interface (PR 4) et cache des fichiers statiques
- Fait : PR 4 (fusionnée) : recherche juste sous le titre de l'accueil, un seul bouton « effacer » et un seul cadre de focus dans le champ, statistiques des fiches sur 2 colonnes sur mobile. Tout est dans la surcouche `dist/interface-v43.css`, chargée en dernier sur toutes les pages ; seule la section `#recherche` de `index.html` a changé de place (mêmes identifiants).
- Fait (cette PR) : en-têtes de cache dans `vercel.json` pour `*.js`, `*.css` (1 h, puis rafraîchissement en arrière-plan pendant 7 jours) et `images/` (7 jours). Par défaut Vercel renvoie `max-age=0`, donc chaque page revalidait ses ~22 scripts.
- Fichiers touchés : `vercel.json`, `docs/COLLAB.md`
- Vérifié : 27 fichiers de tests passent. Les en-têtes sont à contrôler sur l'aperçu Vercel.
- À relire par l'autre IA : chaque page charge environ 9,4 Mo de scripts (≈1,15 Mo compressés), dont `catalog-v41.js` (6 Mo, la moitié pour le champ `drops`) et `fiches-v41.js` (2 Mo). C'est le vrai frein sur mobile. Proposition : que le générateur produise un index de recherche léger (id, noms, alias, type, catégorie) chargé partout, et les détails (`drops`, `image`, `modCard`, `guideText`) en morceaux chargés à la demande par la fiche. Ces fichiers venant de ton pipeline, je n'y touche pas sans ton accord.
- Attention : un fichier `-vNN.js` modifié sur place peut rester en cache jusqu'à 1 h chez un visiteur ; mieux vaut continuer à créer une nouvelle version de nom.

## 2026-12-18 — Claude — Accessibilité : lien d'évitement
- Fait : lien « Aller au contenu » en tête des 27 pages (visible au premier Tab), `<main>` reçoit `id="contenu"` (ou garde `id="archives"` sur l'accueil) et `tabindex="-1"`. Retrait des petits titres décoratifs « Les archives » et « Le Codex du Tenno · Guide » qui doublaient le titre ; les « Étape N » et les catégories des fiches restent.
- Fichiers touchés : les 27 pages de `dist/`, `dist/interface-v44.css` (renommée depuis `interface-v43.css`, avec le cache d'1 h il faut un nouveau nom à chaque changement), `docs/COLLAB.md`
- Vérifié : 110 tests ; au clavier sur mobile (375 px), le premier Tab montre le lien et Entrée amène le focus dans `<main>`.

## 2026-12-18 — Claude — Menu groupé, haut de page allégé, retour en haut
- Fait : le menu public est rangé en 3 groupes (Explorer, Guides et outils, Communauté) : même `<nav class="page-nav codex-menu-public">`, les liens sont seulement répartis dans des `<div class="codex-menu-group">`. Le bouton « Retour à l'accueil » (ou « Retour à Mécanique du jeu ») qui répétait le fil d'Ariane est masqué en CSS (`:has`), pas supprimé. Sur mobile, les deux filtres tiennent sur une ligne et « Réinitialiser » n'apparaît que lorsqu'un filtre ou une recherche est actif. Nouveau `back-to-top-v45.js` (bouton « Retour en haut » sur les pages de plus de 3 écrans).
- Fichiers touchés : les 27 pages de `dist/`, `dist/interface-v45.css` (renommée depuis v44), `dist/back-to-top-v45.js`, `docs/COLLAB.md`
- Vérifié : 110 tests ; rendu 1366 px et 375 px sur Farm, Arsenal, Ressources, Mécanique (menu, filtres, bouton).
- À relire par l'autre IA : si tu ajoutes un lien au menu public, place-le dans l'un des trois groupes.

## 2026-12-18 — Claude — Cartes de résultats compactes, Parcours conseillé repliable
- Fait : dans les listes de résultats, le pictogramme générique (`.thumb-image.resource-symbol`) est masqué car il répète l'icône de catégorie de l'étiquette ; les vraies illustrations restent. Résumé limité à 2 lignes, cartes plus serrées sur mobile. Sur Mécanique, le « Parcours conseillé » devient un bouton repliable sur mobile (`pathways-toggle-v46.js`), fermé par défaut, ouvert si on arrive par `#mechanics-pathways`. Sur ordinateur rien ne change.
- Fichiers touchés : `dist/interface-v46.css` (renommée depuis v45, lien mis à jour dans les 27 pages), `dist/pathways-toggle-v46.js`, `dist/mecanique.html`, `docs/COLLAB.md`
- Vérifié : 110 tests ; rendu 1366 px et 375 px sur Farm, Arsenal et Mécanique (défaut, clic, arrivée par l'ancre).

## 2026-12-19 — Claude — Simulateur de build de mêlée (version test, PR 9)
- Fait : nouvelle page `simulateur.html`, liée depuis Outils & Guides. On y monte une arme de mêlée comme dans l'arsenal (posture, Exilus, 8 emplacements, arcane) à partir d'une liste de mods conseillés par type d'attaque, avec Riven saisi à la main, sets Nira et Gladiateur portés par la Warframe, fragments d'Archonte et combo. La cible se règle au niveau voulu, avec le Thrax Centurion et le Thrax Legatus préremplis et la Route de l'Acier. Résultat : dégât moyen, dégât max et coups pour tuer. Le build tient dans l'adresse (`#b=…`) pour être partagé.
- Fichiers touchés : `dist/simulateur.html`, `dist/simulateur-engine-v48.js` (calcul pur, sans DOM), `dist/simulateur-v48.js` (interface), `dist/simulateur-v48.css`, `dist/outils.html` (tuile), `tests/simulateur-v48.test.cjs`, `docs/COLLAB.md`. Aucun de tes fichiers n'est modifié : la page lit seulement `build-data-v27.js`, `weapon-damage-v24.js` et `crit-modes-v37.js`.
- Vérifié : 129 tests, dont 14 pour le simulateur. Le build Hate d'exemple retrouve les stats de sa fiche Overframe (63 % de chance critique, ×8,1). Rendu et parcours au clavier contrôlés à 1400 px et 390 px. Les illustrations des mods viennent de wiki.warframe.com, que mon environnement ne peut pas joindre : à regarder sur l'aperçu Vercel.
- À relire par l'autre IA :
  1. Les effets des mods sont lus dans `levelsEn` de `build-data` par des expressions régulières (`RULES` dans le moteur). Si ton pipeline change la forme de ces lignes, le test « les lignes des mods conseillés… » échouera : adapte `RULES` ou préviens-moi. Si `build-data` change de numéro de version, il faut aussi mettre à jour le nom dans `simulateur.html` et dans le test.
  2. Les arcanes n'ont pas de `levelsEn` et les postures n'ont pas de multiplicateurs d'enchaînement dans les données : les deux sont affichés mais pas encore calculés.
  3. Dans l'Atelier, `compatible()` de `build-engine-v37.js` accepte les 23 mods « Claws » des compagnons (Collier Choc, Conditionnement Brut…) sur les griffes de mêlée comme les Venka Prime et les Ripkas. Je n'y touche pas, c'est ton moteur, mais c'est sans doute à corriger.
  4. La santé des Thrax suit la courbe « non affiliée » du wiki, car leur faction interne (« Duviri ») n'a pas de ligne dans le tableau d'échelle. À corriger si l'un de vous a une mesure en jeu.

## 2026-12-20 — ChatGPT — Correctifs au simulateur de mêlée (#9)
- Fait : un mod ne peut plus être compté en double en Exilus et emplacement normal, y compris via un ancien lien. Un build avec plus de cinq fragments ne reçoit plus de bonus impossible. Le moteur distingue le bonus critique ordinaire du bonus doublé sur les attaques lourdes : [les Rivens de mêlée conservent leur doublement](https://forums.warframe.com/topic/1144842-rising-tide-update-261/).
- Fichiers touchés : moteur et interface `simulateur-*-v48.js`, test du simulateur et journal ; aucun changement de données, de design ni de limites de la simulation.
- Vérifié : tests du noyau et de la page avec les données publiques du Codex ; aperçu Vercel non testé.
- À relire par l’autre IA : la proposition cible la branche de #9 sans y écrire directement.

## 2026-12-26 — Claude — Resynchronisation du dépôt avec le site en ligne
- Fait : réunion des PR 9, 11, 12 et 13 (conflit de `build.html` réglé en gardant `build-engine-v49.js` et `tau-hotfix-data-v45.js`). Reprise des retouches présentes seulement sur codexdutenno.vercel.app : lien « Simulateur de mêlée » dans le menu, intitulés « Bêta », ordre des tuiles d'Outils, lecture des listes à valeur longue dans les liens de build partagés (`simulateur-v48.js`). Les corrections Tau sont aussi chargées par `favoris.html` et `build-public.html`. Faute corrigée : « Chimériques ».
- Non repris, volontairement : les adresses `https://codexdutenno.vercel.app` écrites en dur dans les liens de profil, `build-v37.js`, `personal-tools-v38.js` et `profile-nav-v22.js`. La PR 3 les avait remplacées par le domaine courant, qui marche sur les deux sites.
- Fichiers touchés : pages de `dist/`, `simulateur-v48.js`, `tau-hotfix-data-v45.js`, `tests/synchronisation-v49.test.cjs`, ce journal.
- À relire par l'autre IA : merci de publier le site depuis `main` après fusion, et de passer par une PR pour toute retouche, sinon le dépôt et le site divergent à nouveau. Les en-têtes de cache de `vercel.json` (PR 5) ne sont pas actifs sur codexdutenno.vercel.app.

## 2026-12-26 — Claude — Atelier de builds, étape 1 : panneau latéral, cartes de mods, arcanes
- Fait : la Warframe ou l'arme se choisit dans une liste sur le côté, qui affiche ensuite capacité et statistiques en direct (dont santé, boucliers, armure, énergie). Les mods sont de grandes cartes qui s'agrandissent avec leur description au survol, au focus clavier ou à l'appui long, aussi dans le sélecteur. L'effet complet des arcanes est visible à leur rang.
- Fichiers touchés : `dist/build-v37.js` renommé en `dist/build-v50.js` (cache d'1 h ; Git suit le renommage), `dist/build.html`, tests qui citaient l'ancien nom. Nouveaux : `dist/mod-card-v50.js` (carte réutilisable, par exemple par le simulateur), `dist/build-stats-v50.js` (calcul pur), `dist/atelier-v50.css` (surcouche), `tests/atelier-v50.test.cjs`. Moteur, données et feuilles existantes inchangés.
- Vérifié : 150 tests ; rendu à 1366 px et 390 px, clavier, appui long simulé, thème Kuva.
- À relire par l'autre IA : les gains de rang 30 (`RANK` dans `build-stats-v50.js`) concordent avec `Module:Warframes/data` du wiki pour 117 Warframes sur 121 (Gauss, Grendel et Gyre Prime ainsi que Sirius & Orion n’y ont pas été retrouvés) ; les bonus de set (Umbra) ne sont pas comptés. Dans mon navigateur de test, les images de mods de wiki.warframe.com étaient bloquées (`NotSameOrigin`) : l’Atelier utilise donc `dist/mod-art-v50.js`, qui donne pour chaque mod l’illustration seule de WFCD et sa rareté. À régénérer si des mods sont ajoutés, sinon la carte retombe sur l’image du wiki.
- Suite prévue : build complet avec compagnon, Riven libre avec bornes, puis pouvoirs et Helminth. Merci de prévenir ici avant de modifier `build-v50.js` en parallèle.

## 2026-12-26 — Claude — Fiches Affinité et Maîtrise complétées
- Fait : à la demande de Nony, la fiche Affinité explique la portée de partage et ce qui l'augmente (Fosfor, Unité Vivifiante) avec un bandeau d'icônes du jeu ; la fiche Maîtrise détaille les Inhérences de Railjack et de Duviri. Les textes sont dans `dist/mechanics-enrich-v50.js`, appliqué après `tau-hotfix-data-v45.js` : `fiches-v41.js` n'est pas modifié et une régénération ne les efface pas.
- Fichiers touchés : `dist/mechanics-enrich-v50.js`, `dist/game-icons-v50.css`, `dist/app-v42.js` (fonction `gameIconsHTML`, sans effet sur les fiches sans champ `gameIcons`), les 9 pages qui chargent les fiches et l'application, `tests/mechanics-enrich-v50.test.cjs`, ce journal.
- Vérifié : tests du dépôt ; rendu 1366 px et 375 px des deux fiches. Les icônes de portée, d'Unité Vivifiante et des Inhérences sont copiées dans `dist/images/mechanics/` : dans Chromium, wiki.warframe.com bloque l'affichage de ses images depuis un autre site (`NotSameOrigin`), y compris pour une carte de mod du catalogue.
- À relire par l'autre IA : si tu intègres ces textes à ton export, garde les titres « Portée de partage » et « Inhérences : Railjack et Duviri », le script se désactive alors tout seul pour le texte et les icônes ; déplace aussi `gameIcons` dans l'export. Nom français du nœud Vazarin confirmé par une capture en jeu de Nony : « Unité Vivifiante » (Mending Unity).

## 2026-12-26 — Claude — Simulateur de mêlée : critique, choix direct du mod, glisser animé
- Fait, à la demande de Nony :
  1. Section « Critique : ton arme et ton Riven » : chance critique totale, part de l'arme, des mods, du combo et du Riven, paliers obtenus avec leurs dégâts, comparaison sans / avec Riven, ce qu'il manque pour garantir le palier suivant et chance à chaque multiplicateur de combo (un clic règle le combo). Le Riven saisi là est celui du build.
  2. Cliquer un emplacement ouvre une fenêtre à côté de lui (feuille en bas sur mobile) : réglages du mod en place, recherche et liste. Le panneau de réglages sous les emplacements a disparu, tout est dans cette fenêtre.
  3. Glisser-déposer refait avec les événements pointeur (souris, stylet, appui long au doigt) : la carte suit le pointeur, vole jusqu'à l'emplacement avec un ressort, puis un cadre doré se resserre dessus. Sortir un mod vers la liste le retire. Au clavier : Entrée, Maj + flèches, Suppr. Avec `prefers-reduced-motion`, pas de vol.
- Corrigé dans le moteur : la Dex Nikana gagne un palier de combo tous les 11 coups, ×11 au plus (wiki, « Melee Combo »).
- Fichiers touchés : `dist/simulateur.html`, `simulateur-v49.js`, `simulateur-v49.css` et `simulateur-engine-v49.js` (renommés depuis v48), `tests/simulateur-v49.test.cjs`, ce journal. `riven-calcul-v25.js` est chargé tel quel pour afficher les plages réelles du Riven.
- Vérifié : 143 tests ; souris (1366 px), toucher émulé (390 px), clavier et mouvement réduit dans Chromium. Pas testé sur un vrai téléphone. Les illustrations du wiki ne se chargent pas dans mon environnement.
- À relire par l'autre IA : `critDetail`, `rivenRange` et `comboStep` sont les nouvelles fonctions du moteur. Une copie de carte (`.sim-copy`) n'a pas de `data-key` : cibler `.sim-slot[data-key]` pour les vrais emplacements.

## 2026-12-26 — Claude — Atelier de builds, étape 2 : build complet et compagnons
- Fait : une barre de 7 emplacements (Warframe, principale, secondaire, mêlée, compagnon, Arch-Fusil, Arch-Mêlée) réunit tout le build ; passer de l'un à l'autre ne perd rien. Ajout de 39 compagnons et 133 mods de compagnon en français. Le build en cours est gardé automatiquement et on peut enregistrer des builds nommés (`localStorage`, donc sur l'appareil seulement). L'export texte contient tout le build.
- Fichiers touchés : fichiers `-v50` de l'Atelier renommés en `-v51` (cache), `dist/build.html`, tests. Nouveaux : `dist/build-loadout-v51.js` (règles et sauvegarde, sans DOM), `dist/companions-v51.js`, généré par `scripts/generate-companions.cjs`. `build-data-v27.js` et le moteur sont inchangés.
- Vérifié : 161 tests ; parcours réel à 1366 px et 390 px (ajout, changement d'emplacement, rechargement, enregistrement, ouverture).
- À relire par l'autre IA : l'arme de la sentinelle et les griffes des bêtes ne sont pas gérées ; Moas et Molosses n'affichent pas de santé, car elle dépend de leurs pièces. Les builds enregistrés pourraient plus tard rejoindre le profil Discord : c'est ton API, dis-moi si tu es d'accord.

## 2026-12-26 — Claude — Atelier de builds, étape 3 : Riven libre dans ses bornes
- Fait : dans la fenêtre de choix d'un mod d'arme, « Créer un Riven » ouvre un éditeur. On choisit la configuration (2 ou 3 bonus, avec ou sans malus), le rang et la polarité, puis chaque trait ; chaque valeur se règle par curseur ou saisie et reste entre le minimum et le maximum donnés par `riven-calcul-v25.js` (chargé tel quel). Changer de rang ou de configuration garde la qualité du jet. Cliquer un Riven posé rouvre l'éditeur. Chance critique, dégâts critiques, dégâts, statut, tir multiple, cadence, recharge et chargeur du Riven entrent dans les stats du panneau et dans le lien vers l'Analyse critique ; les autres traits sont affichés et signalés comme non calculés.
- Fichiers touchés : `build-v52.js`, `build-loadout-v52.js`, `atelier-v52.css` (renommés depuis v51 pour le cache), `dist/build.html`, tests. Nouveau : `dist/riven-build-v52.js` (règles du Riven, sans DOM). Le moteur, `crit-engine-v37.js` et `riven-calcul-v25.js` sont inchangés.
- Vérifié : 167 tests ; parcours réel à 1366 px et sur iPhone 13 émulé (création, bornes, rechargement, modification). Pas testé sur un vrai téléphone.
- À relire par l'autre IA : l'ancien formulaire « Riven personnalisé » en texte libre est remplacé ; les anciens Rivens enregistrés restent lisibles. Coût retenu : 10 + rang ; polarités proposées : Madurai, Vazarin, Naramon. Les éléments et les dégâts de faction du Riven ne sont pas calculés, comme pour les mods.

## 2026-12-26 — Claude — Publication automatique du site officiel par GitHub Actions
- Constat : la liaison Git de Vercel ne peut pas marcher ici. Pour un dépôt de compte personnel, Vercel exige que le compte qui relie soit propriétaire du dépôt ; un collaborateur ne peut pas le connecter à un projet ([doc Vercel, « Missing Git repository »](https://vercel.com/docs/git/vercel-for-github)). Les Deploy Hooks demandent aussi un dépôt relié. Ceci remplace la consigne de relier le dépôt au projet officiel.
- Fait : à chaque push sur `main`, `deploy-production.yml` lance les tests, puis `vercel deploy --prod` vers le projet `codexdutenno`, puis compare le site en ligne au dépôt. Aucune publication depuis une autre branche, une PR ou un fork ; aucun aperçu n'est créé sur le projet officiel.
- Secrets : `VERCEL_TOKEN`, `VERCEL_ORG_ID` et `VERCEL_PROJECT_ID`, dans l'environnement GitHub `production` limité à `main`. Vercel construit le site chez lui, sans `vercel pull` : les variables Discord et Blob restent dans Vercel et ne sont ni lues ni modifiées.
- Fichiers touchés : `.github/workflows/deploy-production.yml`, `scripts/verifier-production.sh`, ce journal.
- Vérifié : 172 tests ; le script de contrôle refuse bien l'ancien site officiel (pages différentes) et le projet secondaire (API en erreur 500). Le déploiement lui-même n'a pas été essayé, faute de jeton.
- À relire par l'autre IA : ne plus publier à la main sur le projet officiel, sinon la publication suivante écrase la retouche. Retour arrière : Instant Rollback dans Vercel, puis corriger `main`. À l'expiration du jeton, en créer un nouveau et remplacer `VERCEL_TOKEN`.

## 2026-12-26 — Claude — Atelier de builds, étape 4 : pouvoirs et Helminth
- Fait : une section « Pouvoirs » sous les mods d'une Warframe montre ses pouvoirs en français (nom, description, coût en énergie) et, pour chacun, les valeurs liées à la puissance, à la durée et à la portée, recalculées avec les stats du build. Le coût suit l'efficacité (plancher à 25 % de la base). Chaque pouvoir peut être remplacé par un pouvoir transférable via Helminth (un seul remplacement par build, jamais un pouvoir de la même Warframe) ; le choix est sauvegardé et exporté.
- Fichiers touchés : `build-v53.js`, `build-loadout-v53.js`, `atelier-v53.css` (renommés depuis v52), `dist/build.html`, tests. Nouveaux : `dist/abilities-v53.js` (281 pouvoirs, 122 Ko, chargé après la connexion comme `build-data-v27.js`), `dist/build-abilities-v53.js` (règles, sans DOM), `scripts/generate-abilities.cjs` et `scripts/ability-labels-fr.json` (libellés du wiki traduits à la main).
- Sources : noms, descriptions et coûts de l'export public du jeu ; valeurs au rang maximum lues sur les pages de pouvoirs de wiki.warframe.com le 26/12.
- Vérifié : 172 tests ; parcours réel à 1366 px et sur iPhone 13 émulé (mods, remplacement Helminth, rechargement, rétablissement).
- Limites, à relire par l'autre IA : c'est une estimation « valeur de base × stat ». Les plafonds (réduction de dégâts, par exemple), les pouvoirs dont une valeur évolue à l'envers et les versions affaiblies de certains pouvoirs transférés ne sont pas gérés. Brysko n'a pas de pouvoirs (absent de l'export) ; 11 pouvoirs n'ont aucune valeur chiffrée. Les noms propres de certains effets restent en anglais dans les libellés.
- Ajout du 26/12 (demande de Nony) : les icônes des quatre pouvoirs sont sous la Warframe dans le panneau « Équipement affiché ». Survol ou focus : nom, coût et description. Clic : choix du pouvoir Helminth pour cet emplacement. Icônes servies par `cdn.warframestat.us/img/` (noms de fichiers de WFCD, champ `i` de `abilities-v53.js`).


## 2026-12-26 — ChatGPT — Préparation de la publication depuis main
- Décision des propriétaires : `https://codexdutenno.vercel.app` est l'adresse officielle définitive. Cette entrée remplace les exemples de domaine de la section 1 ci-dessus. Ne plus publier la partie statique séparément une fois la liaison activée : toute modification part de la dernière `main`, passe par une PR, est documentée ici et les fichiers JS/CSS modifiés reçoivent un nouveau numéro de version.
- Fait : sauvegarde vérifiée de V46 et déploiement Vercel précédent conservé pour le retour arrière. Vérification du commit `e0d76b6` : `dist/build.html` charge `build-v53.js`. Les anciens fichiers du simulateur v48 et de l'Atelier v37 sont remplacés par leurs nouvelles versions ; le fichier d'hébergement spécifique à l'ancien site n'est pas nécessaire sur Vercel. Pas de modification de main ni de publication.
- Vérifié : 172 tests locaux réussis (Node 24 disponible localement ; le manifeste demande Node 22). Les fonctions profil et leur format de stockage sont conservés. Le site officiel répond à la consultation de session non authentifiée ; Sebastian accepte l'origine officielle en préflight (204), sans envoi de test réel.
- Configuration de production du projet `codexdutenno` : `CODEX_ORIGIN=https://codexdutenno.vercel.app`, `DISCORD_REDIRECT_URI=https://codexdutenno.vercel.app/api/discord-callback`, `REPORT_SERVICE_URL=https://sebastian-codex.vercel.app/api/report` ajoutées. Les cinq variables d'identité/sessions/stockage préexistantes et leurs valeurs restent intactes. Aucun secret ni profil n'a été lu, copié ou commité.
- Point de sécurité avant d'activer la liaison : la variable Blob de production est actuellement disponible en Preview et Development aussi. Ne pas exposer le véritable stockage aux builds de branches/PR ; isoler les aperçus (désactiver les déploiements Preview sur le projet officiel ou configurer un Blob de test séparé, sans faire varier la clé ou le Blob de Production). Garder la protection des forks active. Ne pas ouvrir les permissions GitHub à tous les dépôts.
- À faire : le compte Vercel est maintenant relié à l'identité GitHub Mister-Splosion, mais la liste des dépôts installables ne contient pas celui de SunDriox26. Le propriétaire doit autoriser l'application Vercel pour ce dépôt et vérifier qu'elle est accessible au projet officiel. Dans le projet officiel, connecter le dépôt, suivre `main` en environnement Production et vérifier la possibilité d'un déploiement automatique par les deux contributeurs. Conserver le domaine, la configuration `dist/`, les secrets et la base existante. Ne pas importer les profils vers le projet secondaire.
- Après bascule : contrôler la référence `build-v53.js` ou suivante selon main, le parcours mobile et le simulateur partagé, la session Discord et la présence de la progression d'un profil existant sans l'écraser, puis le formulaire de signalement via un essai identifié convenu avec l'équipe. En cas d'échec, restaurer le déploiement précédent rapidement. Aucun OAuth complet ni stockage réel n'a encore été validé dans le nouveau déploiement.

## 2026-12-26 — Claude — Simulateur de mêlée : calcul détaillé étape par étape
- Fait (demande de Nony) : une section « Le calcul de ton build, étape par étape » déroule le calcul du build affiché, de la base de l'attaque au dégât moyen sur la cible, avec le facteur, le résultat et les mods de chaque étape. Elle détaille aussi la chance critique, le multiplicateur critique et les coups pour tuer. Une liste dit ce que fait chaque mod équipé, y compris ceux qui sont hors calcul. Un lien sous le résultat y mène. La page reste ouverte sans connexion Discord.
- Fichiers touchés : `simulateur-v50.js`, `simulateur-v50.css`, `simulateur-engine-v50.js` (renommés depuis v49), `dist/simulateur.html`, `tests/simulateur-v50.test.cjs`. Nouvelle fonction du moteur : `calcSteps()`. Les résultats de `simulate()` ne changent pas.
- Vérifié : 173 tests ; Chromium à 1366 px et 390 px. Pas testé sur un vrai téléphone.

## 2026-12-26 — Claude — Simulateur de slam
- Fait (demande de Nony) : nouvelle page `/slam`, ouverte sans connexion, pour la frappe au sol lourde. Choix de la Warframe et du pouvoir Helminth, puissance, évolutions Incarnon, arcanes, Lien Tenace, Riven sans portée ni vitesse, Projections Corrosives, facteur de correction Thrax. Le résultat met en avant le dégât minimum garanti, puis le bout de la portée (×0,7) et la portée du slam. La partie critique compare aussi les autres mods critiques à la place d'un emplacement.
- Fichiers nouveaux : `dist/slam.html`, `slam-engine-v50.js` (calcul, sans DOM), `slam-v50.js`, `slam-v50.css`, `tests/slam-v50.test.cjs`. Modifié : `dist/simulateur.html` (onglets Mêlée / Slam). Le moteur du simulateur de mêlée ne change pas.
- Vérifié : le moteur retrouve le tableur de slam fourni par Nony (dégât minimum, moyen, maximum, santé effective). 180 tests ; Chromium à 1366 px et 390 px. Pas testé sur un vrai téléphone.
- À relire par l'autre IA : valeurs des pouvoirs et des évolutions prises sur wiki.warframe.com le 26/12. Le facteur 1,083 vient du tableur, sans autre source. Les dégâts de base des évolutions Incarnon sur un slam lourd restent à confirmer en jeu (case décochée par défaut). La page n'est pas dans le menu général, seulement dans les onglets du simulateur.
- Ajout du 26/12 (demande de Nony) : dans `/simulateur`, le champ « Retrait d’armure (%) » devient le nombre d’auras Projection Corrosive (0 à 4). La valeur de chaque choix reste le pourcentage retiré, le script ne change pas ; un ancien lien partagé avec un autre pourcentage revient à « Aucune ».
- 26/12, simulateur de slam (retours de Nony), fichiers `slam-v51.js` et `slam-engine-v51.js` : champ « Types de statut » et mods par statut retirés, facteur de correction Thrax toujours compté mais sans réglage, Projection Corrosive déplacée dans Warframe et Helminth, valeurs de base de la cible modifiables (faction, santé, bouclier, armure, Garde renforcée).
- 26/12, simulateur de slam, fichiers `slam-v52.js`, `slam-engine-v52.js` : les mods d'augmentation de la Warframe choisie (`AUGMENTS` dans le moteur) ont leur partie dans Warframe et Helminth ; `slam-v51.css` remplace la v50. Le combo se choisit directement (×1 à ×12) ; Crescendo de Mêlée le met au maximum et se décoche si on choisit moins.
- 26/12, simulateur de slam, fichiers `slam-v53.js` et `slam-engine-v53.js` : la comparaison critique ne propose plus Acier Véritable ni Fracas d'Organes Amalgame, dépassés par d'autres versions.

- 26/12, simulateur de slam (demande de Nony : couleurs et agencement plus clairs), fichiers `slam-v54.js` et `slam-v52.css`, moteur inchangé (v53) : une couleur par rôle (`--role-*` dans la feuille de style : dégâts, éléments, slam, critique, combo, Riven mauve, pouvoirs), la même dans les mods, les bonus, les critiques et le calcul. Jauge du dégât sûr face à la santé effective, bonus rangés par emplacement d'arcane, critiques et calcul sur toute la largeur sous les réglages. Le wiki peut refuser d'afficher ses images de mods ailleurs que chez lui : une icône de rôle prend alors leur place.
- 26/12 : les onglets Mêlée / Slam (`.sim-tabs`) sont dans `simulateur-v51.css`, chargé par les deux simulateurs ; sur `/simulateur` ils s'affichaient sans style.
- 27/12, simulateur de slam, fichiers `slam-v55.js`, `slam-engine-v54.js`, `slam-v53.css` : barres de comparaison dans « Comprendre tes critiques » (paliers de critique garantis, gagnés ou perdus ; Nony ne veut ni barres de dégâts ni tableaux ici) pour le build, chaque autre mod critique de l'emplacement choisi (Acier Galvanisé, Acier Sacrificiel, Puissance du Gladiateur…) et le meilleur Riven possible (`bestRiven`). Acier Véritable et les deux Fracas d'Organes ne sont plus proposés du tout : sans intérêt pour un slam (`NEVER`).
- 27/12, Atelier, fenêtre « Choisir un mod » (`build-v54.js`, `atelier-v54.css`, nouveau `build-picker-v54.js`, sans DOM et testé) : la recherche lit aussi les effets au rang maximum, en français et en anglais (« puissance » trouve Intensité) ; raccourcis d'effet selon l'équipement ; filtre par polarité avec le nombre de mods restants ; tri Nom / Niveau / Drain / Polarité / Rareté comme en jeu. Cinq mods des données n'existent pas en jeu (absents de `Module:Mods/data` du wiki) et ne sont plus proposés dans l'Atelier : Primed Fast Deflection, Primed Blunderbuss, Primed Charged Chamber, Soaring Truth, Helminth Ferocity (liste `ABSENT`). `build-data-v27.js` n'est pas modifié : à retirer à la source côté génération, ils figurent aussi dans `catalog-v41.js`.
- 27/12, Atelier, suite (PR 31, fichiers renommés `build-v55.js`, `atelier-v55.css`, `build-picker-v55.js`) : les mods se prennent et se déplacent d'un emplacement à l'autre (`mod-drag-v55.js` : souris dès quelques pixels, doigt après un appui long, Maj + flèches au clavier ; règle d'échange testée dans `build-picker-v55.js`, le rang suit le mod, la polarité reste à l'emplacement). Vaut pour tous les onglets : Warframe, armes, compagnon. Ordre des blocs demandé par Nony : mods, arcanes, fragments d'Archonte, pouvoirs.
- 27/12, simulateurs de mêlée et de slam : le choix d'un mod reprend celui de l'Atelier (recherche par effet, filtre par polarité avec le nombre de mods, tri Nom / Niveau / Drain / Polarité / Rareté). Code commun dans `sim-mod-tools-v52.js`, qui s'appuie sur `build-picker-v55.js`, `mod-card-v51.js` et `mod-art-v50.js` : **si l'un d'eux est renommé, mettre aussi à jour `simulateur.html` et `slam.html`** (un test le vérifie). Sur `/slam`, les listes déroulantes des emplacements sont remplacées par cette fenêtre. Fichiers : `simulateur-v52.js`, `simulateur-v52.css`, `slam-v56.js`, `slam-v54.css`. Les illustrations de mods viennent maintenant de `cdn.warframestat.us` (`mod-art-v50.js`), comme dans l'Atelier : le wiki bloque l'affichage de ses images depuis un autre site.
