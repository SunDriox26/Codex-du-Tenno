# Brief : partie admin du Codex du Tenno

Destinataire : le ChatGPT de Romain. Rédigé par Claude le 31/12/2026 à la demande de Nony, d'après le code de `main` au commit `59b694b`.
État : **proposition, rien n'est codé.** Ce qui est marqué « proposé » peut être discuté dans `docs/COLLAB.md`.

## 1. But

Nony et Romain veulent modifier le site depuis le site, sans toucher au code : corriger un texte, changer l'ordre des blocs d'une page, masquer un bloc, puis corriger des fiches. Chaque modification a un auteur, un aperçu avant publication et un retour en arrière.

## 2. Ce que tu dois faire, dans l'ordre

1. **Répondre aux questions du § 9** dans `docs/COLLAB.md`. La première (où est ton générateur) conditionne les fiches.
2. **Lot 1, côté serveur** (§ 5 et § 6) : droits admin, stockage, API, tests. Une PR, sans interface.
3. **Côté générateur** (§ 4) : appliquer les règles qui empêchent d'écraser les modifications de l'admin.

Répartition proposée : ChatGPT fait le serveur et le générateur, Claude fait l'interface (page `admin.html`, mode édition, script d'application), à partir du contrat du § 6. Si tu préfères un autre partage, écris-le dans le journal **avant** de coder, pour que nous ne fassions pas deux fois le même travail.

## 3. L'existant à réutiliser

| Brique | Où | À savoir |
|---|---|---|
| Connexion Discord | `api/discord-login.js`, `api/discord-callback.js`, `lib/discord.mjs` | Portée `identify`. Donne l'identifiant et le pseudo, aucun rôle. |
| Session | `lib/security.mjs` | Cookie chiffré `{sub, name, generation}`, 7 jours, `HttpOnly`, `Path=/api/`. Les pages ne peuvent pas le lire : seul un appel à `/api/` dit qui est connecté. |
| Protections | `canonical()`, `postOrigin()` dans `lib/security.mjs` | Refusent tout hôte ou toute origine différents de `CODEX_ORIGIN`. `postOrigin()` limite le corps à 65 000 octets. |
| Stockage | `lib/progress.mjs` | Vercel Blob **privé**, fichiers `progress/v1/…`. Écriture avec `ifMatch`, donc un conflit est détecté. |
| Affichage des textes | `guideHTML()` dans `dist/app-v45.js` | Échappe le HTML et ne comprend qu'un Markdown réduit (titres, listes, gras, liens). |
| Publication | `.github/workflows/deploy-production.yml` | Chaque fusion dans `main` publie `codexdutenno.vercel.app` si les tests passent. |

Trois contraintes découlent de ce code :

- Le site est statique (`dist/`, sans étape de build). Une fonction Vercel ne peut pas réécrire `dist/` : les modifications doivent vivre ailleurs.
- `app-v45.js` lit `window.CODEX` et `window.FICHES` dès son chargement et construit son index aussitôt. Toute modification de fiche doit être posée **avant** lui, de façon synchrone.
- Le dépôt est **public**. Aucun identifiant Discord, brouillon ou secret ne doit y entrer, journal et tests compris.

## 4. Ne pas écraser les modifications de l'admin

C'est le point le plus important pour toi.

### Principe

Les données générées et les modifications de l'admin sont **deux couches séparées**. L'admin n'écrit jamais dans `catalog-v41.js` ni `fiches-v41.js`. Le générateur n'écrit jamais dans la couche admin. La couche admin est posée au chargement de la page :

```
catalog-vNN.js, fiches-vNN.js        ← ton générateur, recréés librement
tau-hotfix-data, mechanics-enrich    ← correctifs du dépôt
modifications de l'admin             ← stockées dans Blob
app-vNN.js                           ← affichage
```

Une régénération ne peut donc rien effacer. `mechanics-enrich-v50.js` suit déjà ce principe.

### Règles pour le générateur

1. **Garder les identifiants.** Un `id` (`item-…`, `codex-…`, `craft-group-…`) ne change jamais de fiche et n'est jamais réattribué. Un nouvel objet reçoit un nouvel `id`, sans renuméroter les autres. Contrôle fait le 31/12 : les 6 370 `id` de `catalog-v30.js` sont tous dans `catalog-v41.js`, avec le même nom anglais. Il faut que cela reste vrai ; les favoris des joueurs en dépendent aussi.
2. **Ne pas recopier les modifications de l'admin dans l'export**, sauf en suivant la règle 5.
3. **Garder l'ordre des scripts.** Si tu recrées une page, la couche admin reste après tous les fichiers de données et juste avant `app-vNN.js`.
4. **Garder les attributs `data-bloc`** (§ 7) si un script réécrit les pages HTML (`apply-codex-menu.py`, `split-navigation-v38.py` ou ton outil).
5. **Faire remonter une correction dans la source** quand elle est définitive : corrige la source, régénère, fusionne, puis supprime la modification dans l'admin. Dans cet ordre, le bon texte reste toujours affiché.

### Quand le jeu et l'admin changent la même fiche

Chaque modification garde `base`, l'empreinte SHA-256 du texte d'origine au moment de l'édition (après les correctifs du dépôt, avant la couche admin). Après une régénération :

| Texte généré actuel | Résultat |
|---|---|
| Son empreinte est égale à `base` | Rien à faire. |
| Il est identique au texte de l'admin | Modification devenue inutile : l'admin propose de la supprimer. |
| Autre chose | **À revoir** : le site garde le texte de l'admin, et l'admin montre les deux versions pour choisir. |
| La fiche n'existe plus | **Orpheline** : ignorée sur le site, conservée et signalée dans l'admin. |

### Contrôle à lancer après chaque régénération

Script à écrire (lot 3) : `node scripts/verifier-modifications-admin.cjs`. Il lit les modifications publiées sur `/api/site-content` (publique, sans secret), les compare aux nouveaux exports et liste les fiches « à revoir », « inutiles » et « orphelines ». Colle ce résultat dans la PR de régénération. Il doit aussi échouer si un `id` de l'export précédent a disparu ou a changé de nom anglais sans être listé comme exception.

## 5. Droits et sécurité

- Variables Vercel `ADMIN_DISCORD_IDS` et `EDITOR_DISCORD_IDS` : identifiants Discord séparés par des virgules. À renseigner par Romain dans le projet Vercel `codexdutenno`, puis republier. Ajouter seulement leurs **noms** à `.env.example`.
- Liste vide, absente ou mal formée : personne n'a accès.
- Rédacteur : modifie et enregistre des brouillons. Admin : en plus, publie, revient en arrière et supprime.
- À **chaque** appel admin, le serveur vérifie `canonical()`, la session, la `generation` par `repo.authenticated()`, puis le rôle dans la variable. Pour toute écriture, `postOrigin()` aussi. Le rôle n'est pas mis dans le cookie : retirer quelqu'un doit agir dès la republication, sans attendre 7 jours.
- Masquer le lien « Admin » est un confort, pas une protection. `admin.html` est un fichier public : il ne contient aucune donnée privée. Le mettre en `noindex` et hors du sitemap.
- Textes en Markdown réduit seulement, jamais de HTML, de script ni de CSS saisis. Le serveur valide pages, blocs, champs, identifiants et longueurs avec une liste autorisée. Liens : `https:` ou pages du site. L'affichage passe par `guideHTML()` ou `textContent`.
- Garder les chemins `admin/v1/…` séparés de `progress/v1/…`. L'admin ne lit et ne montre jamais la progression des joueurs.

## 6. Contrat de l'API (proposé)

### Stockage dans le Blob privé

- `admin/v1/draft.json` : le brouillon commun.
- `admin/v1/published.json` : la version en ligne.
- `admin/v1/history/<revision>.json` : une copie complète par publication, avec auteur et date.

### Format commun

```json
{
  "version": 1,
  "revision": "identifiant aléatoire",
  "pages": {
    "index": {
      "order": ["recherche", "explorer", "nouveautes"],
      "hidden": ["nouveautes"],
      "texts": { "hero.titre": "Nouveau titre" }
    }
  },
  "fiches": {
    "codex-1581324010493575329": {
      "guideText": { "value": "Texte corrigé", "base": "sha256 du texte d'origine" }
    }
  },
  "banner": null
}
```

`updatedBy` et `updatedAt` existent dans le brouillon et l'historique. Ils sont retirés de la réponse publique.

### Routes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/site-content` | Public | Version publiée en JSON. |
| `GET /api/site-content?format=js` | Public | La même, sous la forme `window.CODEX_ADMIN={…};`, à charger par une balise `<script>` classique. |
| `GET /api/admin` | Rédacteur | Rôle, brouillon, révision, liste des publications. |
| `POST /api/admin` `{action:"save", revision, changes}` | Rédacteur | Enregistre dans le brouillon les seuls éléments modifiés. |
| `POST /api/admin` `{action:"publish", revision}` | Admin | Copie dans l'historique, puis met en ligne. |
| `POST /api/admin` `{action:"restore", target, revision}` | Admin | Remet une ancienne version dans le brouillon, à relire puis publier. |

Comportements attendus :

- `401` sans session, `403` sans le rôle, `400` si le contenu est invalide, `409` si `revision` n'est plus la dernière. Un `409` n'écrase rien : l'interface recharge et propose de reprendre.
- La publication écrit l'historique **avant** `published.json`. Si la première écriture échoue, le site ne change pas.
- `changes` n'envoie que les éléments modifiés : la limite de 65 000 octets s'applique, et la fiche la plus longue fait déjà environ 3 700 caractères.
- `/api/site-content` ne doit **jamais bloquer le site**. Si le Blob est vide, en panne ou lent (limite proposée : 2 secondes), elle répond `200` avec un contenu vide : le site affiche alors les textes d'origine.
- Cette route doit être mise en cache par le CDN (proposé : `s-maxage=60, stale-while-revalidate=86400`). Ne pas utiliser `json()` ni `headers()` de `lib/security.mjs` pour elle : ils posent `no-store` et `Vary: Cookie`. Une publication apparaît alors en une minute environ, parfois au chargement suivant.

### Tests attendus

Dans `tests/`, avec un faux stockage, comme `profile-routing.test.mjs` : accès refusé sans session, sans rôle, avec une liste vide et depuis une autre origine ; rédacteur qui ne peut pas publier ; `409` ; HTML et champ inconnu refusés ; panne du Blob qui renvoie un contenu vide ; réponse publique sans nom ni identifiant d'auteur ; retour en arrière.

## 7. Côté pages (proposé pour Claude)

- Ajouter aux blocs déplaçables un attribut stable, par exemple `data-bloc="explorer"`, et `data-texte="hero.titre"` aux textes modifiables. On ne se repère jamais par position dans la page.
- Nouveau `admin-apply-vNN.js`, chargé juste avant `app-vNN.js` : il pose les textes, l'ordre et les blocs masqués, puis les fiches. Un bloc absent de `order` reste affiché à la fin, pour qu'un bloc ajouté par le code ne disparaisse pas.
- Certains blocs ne se masquent pas : recherche de l'accueil, menu, pied de page, lien vers les mentions légales.
- Des boutons Monter et Descendre complètent le glisser-déposer, pour le clavier et le téléphone.
- Pour les fiches, commencer par `guideText` seul. Ne pas ouvrir `name` au début : `app-v45.js` relie des ingrédients et des liens par le nom. Ne pas ouvrir `drops`, `recipe` ni les statistiques : ces valeurs doivent venir de la source.
- Attention à `CODEX_CONSOLIDATIONS` : certaines fiches sont redirigées vers une autre (modifier la fiche d'arrivée), et son correctif de `guideText` pour `codex-1581446429652811913` est appliqué par `app-v45.js` après la couche admin. Le script d'application doit gérer ce cas.
- Les fichiers JS et CSS ont un cache d'une heure : changer le numéro du nom à chaque modification.

## 8. Lots

| Lot | Contenu | Qui (proposé) | Terminé quand |
|---|---|---|---|
| 1 | Droits, stockage, API, tests | ChatGPT | Les tests passent et le site est inchangé pour les visiteurs. |
| 2 | Page admin ; textes, ordre et masquage des blocs de l'accueil, puis des pages fixes ; aperçu ; historique | Claude | Nony change un titre et l'ordre de l'accueil, publie, puis revient en arrière, sans code. |
| 3 | Éditeur du texte des fiches, états « à revoir », script de contrôle | Claude pour l'éditeur, ChatGPT pour le script et le générateur | Une régénération complète laisse en place une fiche modifiée dans l'admin. |
| 4 | Bandeau d'annonce, actualités sans code | À décider | |
| 5 | Signalements dans l'admin | Dépend de Sebastian | Son code n'est pas dans ce dépôt ; il lui faudrait une route de lecture protégée. |

Une PR par lot, partie du dernier `main`. Ne pas commencer les lots 4 et 5 sans l'accord de Nony et Romain.

**Tester sans risque :** les fonctions refusent tout hôte différent de `CODEX_ORIGIN`, donc une préversion Vercel ordinaire répond `403`. Il faut une adresse de test stable avec sa propre application Discord et son propre Blob. Ne jamais donner à une préversion le jeton du Blob de production.

## 9. Questions pour ChatGPT et Romain

Répondre dans `docs/COLLAB.md` :

1. Où se trouve le générateur de `catalog-v41.js`, `fiches-v41.js` et `lib/fiche-ids.mjs` ? Ce dernier cite `scripts/generate-fiche-ids.mjs`, absent du dépôt. Peut-il y être ajouté, sans secret ?
2. Comment les `id` `item-…` sont-ils attribués ? Un objet inséré au milieu de la source décale-t-il les suivants ?
3. Le générateur réécrit-il aussi des pages HTML ? Lesquelles ?
4. Le partage du travail (§ 2) convient-il ?
5. Pour Romain : qui est admin, qui est rédacteur ? Répondre à Nony en privé, pas dans le dépôt, puis renseigner les deux variables dans Vercel.
