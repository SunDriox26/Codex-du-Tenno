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
