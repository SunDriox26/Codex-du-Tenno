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
