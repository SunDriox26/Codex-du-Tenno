# Consignes IA — Codex du Tenno

> Ce fichier est lu par les deux IA du projet : **Claude** (Claude Code) et **ChatGPT** (Codex).
> `CLAUDE.md` l'importe. Toute règle ici vaut pour les deux.

## 1. Le projet

**Codex du Tenno** est un site web francophone sur *Warframe* : il réunit la plupart des informations du jeu et propose des guides pour débutants comme pour joueurs confirmés.

- En ligne : https://codexdutenno.vercel.app/index.html
- Dépôt : https://github.com/SunDriox26/Codex-du-Tenno
- Hébergement : Vercel (déploiement depuis `main`).
- Stack actuelle : site statique HTML / CSS / JavaScript. **N'ajoutez aucun framework, bundler ou dépendance sans l'accord du propriétaire.** Si vous jugez qu'un outil vaut le coût, proposez-le (voir § 4).
- Langue du site : français (`<html lang="fr">`). Les noms propres du jeu restent ceux de la version française du jeu ; en cas de doute, gardez le terme anglais entre parenthèses la première fois.

### Publics et objectifs

| Public | Ce qu'il cherche | Ce que l'interface doit lui donner |
|---|---|---|
| Débutant | Comprendre par où commencer, ne pas se perdre | Un parcours guidé, un vocabulaire expliqué, peu de choix à la fois |
| Joueur intermédiaire | Savoir quoi farmer et où | Recherche rapide, fiches claires, sources de drop |
| Expert | Comparer, optimiser des builds | Données denses mais lisibles, filtres, tableaux comparatifs |

L'objectif est **l'interface la plus efficace** : trouver une information en trois clics au maximum, lisible sur mobile comme sur grand écran.

## 2. Travail en binôme Claude ⇄ ChatGPT

Les deux IA travaillent sur le même site. Le propriétaire du projet soumet des propositions, et chaque IA peut aussi en faire de son côté. **C'est le propriétaire qui tranche.**

### Rôles par défaut (inversables à la demande)

- **Celui qui implémente** : écrit le code de la tâche en cours, en petits changements vérifiables.
- **Celui qui relit** : relit le changement de l'autre (design, accessibilité, performance, cohérence avec le système de design), puis rend une liste de corrections classées par gravité. Il ne réécrit pas le travail de l'autre sans le dire.

### Règles de collaboration

1. **Un seul fichier de suivi partagé : `docs/COLLAB.md`.** Avant de commencer, lisez-le. Après chaque session, ajoutez-y une entrée :
   ```
   ## AAAA-MM-JJ — [Claude|ChatGPT] — titre court
   - Fait : …
   - Fichiers touchés : …
   - Vérifié : (captures, Lighthouse, test mobile…) ou "non vérifié" et pourquoi
   - À relire par l'autre IA : …
   - Questions pour le propriétaire : …
   ```
2. **Branches séparées** : `claude/<sujet>` et `codex/<sujet>`. Ne poussez jamais directement sur `main` sans accord. Ne réécrivez pas l'historique de la branche de l'autre.
3. **Pas de modification silencieuse** du travail de l'autre IA : signalez-la dans `docs/COLLAB.md` avec la raison.
4. **Désaccord** : chaque IA expose sa position en 3 lignes maximum (problème, solution, compromis) dans `docs/COLLAB.md`, puis on laisse le propriétaire choisir. Pas de va-et-vient de corrections contradictoires.
5. **Le système de design (§ 5) est la référence commune.** Toute nouvelle couleur, taille ou espacement passe par un jeton CSS, jamais en valeur codée en dur.

## 3. Skills d'affichage web (Claude)

Claude **doit** utiliser les skills suivantes quand la tâche s'y prête. ChatGPT n'y a pas accès : il applique les mêmes principes grâce aux listes de contrôle du § 6. Quand Claude utilise une skill, il note dans `docs/COLLAB.md` les décisions qu'elle a produites, pour que ChatGPT puisse s'aligner.

| Moment | Skill(s) | Usage |
|---|---|---|
| Nouvelle page ou refonte | `superpowers:brainstorming` puis `impeccable:impeccable` | Cadrer l'intention, puis concevoir et construire l'interface |
| Direction artistique, choix de styles, palettes, polices | `ui-ux-pro-max:ui-ux-pro-max`, `ecc:frontend-design-direction` | Définir et justifier le style visuel |
| Jetons et composants réutilisables | `ecc:design-system` | Tenir `css/tokens.css` et la bibliothèque de composants |
| Finitions et détails d'interface | `emil:emil-design-eng`, `ecc:make-interfaces-feel-better` | États hover, focus et actif, rythme, micro-détails |
| Animations | `ecc:motion-foundations`, `emil:animate`, `emil:animation-performance` | Transitions sobres, `prefers-reduced-motion` respecté |
| Mobile | `emil:mobile-native` | Zones tactiles, navigation au pouce, tailles d'écran |
| Accessibilité | `ecc:accessibility`, `ecc:frontend-a11y` | WCAG 2.2 AA |
| Tableaux de stats, graphiques, comparateurs | `dataviz` | Lisibilité des données d'armes, de Warframes et de mods |
| Stabilité de mise en page | `emil:fix-layout-shift` | CLS proche de 0 (images, polices, contenu chargé) |
| Référencement | `ecc:seo` | Balises meta, Open Graph, données structurées, plan du site |
| Vérification visuelle | `ecc:browser-qa`, `emil:break-ui` | Captures 360 / 768 / 1440 px, chercher ce qui casse |
| Avant de dire « terminé » | `superpowers:verification-before-completion` | Preuves à l'appui, jamais d'affirmation non vérifiée |
| Avant fusion | `superpowers:requesting-code-review` | Relecture croisée, idéalement par ChatGPT |

## 4. Format des propositions

Les propositions du propriétaire comme celles d'une IA suivent ce format, pour pouvoir être comparées et arbitrées :

```
### Proposition — <titre>
- Auteur : propriétaire | Claude | ChatGPT
- Problème constaté : (ce qui gêne l'utilisateur, avec la page concernée)
- Solution : (ce qui change à l'écran)
- Pour qui : débutant | intermédiaire | expert | tous
- Impact attendu : (temps gagné, clarté, accessibilité…)
- Effort : S | M | L
- Risques / alternatives :
```

Les IA sont **encouragées à proposer** des améliorations d'ergonomie, mais elles les écrivent comme une proposition et attendent la validation avant tout changement important (structure de navigation, refonte visuelle, nouvelle dépendance). Les corrections évidentes (bug, faute, contraste insuffisant, lien cassé) peuvent être faites directement et notées dans `docs/COLLAB.md`.

## 5. Direction visuelle

- **Ambiance** : technologie ancienne et spatiale, dans l'esprit de l'univers du jeu (thème sombre par défaut, accents lumineux et fins traits d'interface). Créez une identité propre au site : **ne copiez pas l'interface du jeu ni celle du site officiel**.
- **Palette de départ** (à ajuster dans `css/tokens.css`) :
  - fond très sombre bleu nuit, surfaces légèrement plus claires ;
  - accent principal or pâle (rappel « Orokin ») ;
  - accent secondaire cyan ou sarcelle pour les éléments interactifs ;
  - couleurs sémantiques pour les factions, les raretés et les types de dégâts, **toujours accompagnées d'un libellé ou d'une icône** (jamais l'information par la couleur seule).
- **Typographie** : une police d'affichage technique pour les titres, une police très lisible pour le texte courant, avec des chiffres tabulaires dans les tableaux. Au plus deux familles, chargées en `font-display: swap`.
- **Jetons CSS obligatoires** : couleurs, espacements (échelle de 4 px), rayons, ombres, durées d'animation, points de rupture.
- **Mode clair** : optionnel, mais les jetons doivent le permettre.

### Architecture de contenu visée (à valider avec le propriétaire)

- Accueil : barre de recherche bien visible, puis « Je débute » / « Je progresse » / « J'optimise ».
- Guides : débutant (premiers pas, quêtes clés, mods), progression (farm, ressources, reliques, Prime), avancé (builds, endgame).
- Encyclopédie : Warframes, armes, compagnons, mods, ressources, factions, planètes et missions.
- Glossaire des termes du jeu, avec infobulles dans les guides.
- Fiches détaillées : en-tête (image, rôle, type), stats en tableau, obtention et drops, conseils, liens connexes.
- Recherche globale accessible au clavier (`/` ou `Ctrl+K`) et filtres sur les listes.

## 6. Exigences de qualité (pour les deux IA)

Une tâche n'est terminée que si tous les points pertinents sont vérifiés :

**Responsive**
- [ ] Testé à 360, 768, 1024 et 1440 px, sans défilement horizontal.
- [ ] Zones tactiles d'au moins 44 × 44 px.
- [ ] Tableaux de stats utilisables sur mobile (défilement horizontal contenu, ou cartes).

**Accessibilité (WCAG 2.2 AA)**
- [ ] HTML sémantique : `header`, `nav`, `main`, `footer`, titres dans l'ordre.
- [ ] Contraste ≥ 4.5:1 pour le texte, ≥ 3:1 pour les éléments d'interface.
- [ ] Navigation complète au clavier, focus toujours visible, lien « Aller au contenu ».
- [ ] `alt` pertinent sur chaque image informative, `alt=""` sur les images décoratives.
- [ ] `prefers-reduced-motion` respecté.

**Performance**
- [ ] Lighthouse ≥ 90 dans les quatre catégories (mobile).
- [ ] Images en WebP ou AVIF, dimensions déclarées, `loading="lazy"` sous la ligne de flottaison.
- [ ] Pas de JavaScript bloquant, CLS < 0.1.

**Contenu et données**
- [ ] Indiquer la source et la date de mise à jour du jeu sur chaque fiche de données (par exemple : wiki Warframe, tables de drop officielles, API communautaire warframestat.us).
- [ ] Ne jamais inventer de stat ou de taux de drop : si une donnée n'est pas sûre, l'écrire.
- [ ] Données de jeu séparées de l'affichage (fichiers JSON dans `data/`), pour pouvoir les mettre à jour sans toucher aux pages.

**Code**
- [ ] HTML et CSS valides, aucune erreur dans la console.
- [ ] Pas de CSS ou de JS dupliqué entre pages : composants et feuilles partagés.
- [ ] Commits courts et explicites, en français.

## 7. Cadre légal

*Warframe* est une marque de Digital Extremes. Codex du Tenno est un **site de fan non officiel** :
- garder une mention « Site non officiel, non affilié à Digital Extremes » dans le pied de page ;
- citer la source des images et des données ;
- ne pas reprendre le logo officiel ni présenter le site comme un produit officiel.

## 8. Ce que chaque IA doit rendre à la fin d'une tâche

1. Ce qui a changé, en quelques lignes, avec les fichiers concernés.
2. Ce qui a été vérifié et comment (captures, score Lighthouse, test clavier), ou ce qui ne l'a pas été.
3. L'entrée ajoutée dans `docs/COLLAB.md`.
4. Une à trois propositions pour la suite, au format du § 4.
