# Admin du Codex — contrat serveur, lot 1

Ce lot ne modifie aucun fichier de `dist/` et ne charge pas encore de contenu admin dans les pages publiques. Il fournit les routes et la sécurité que l'interface de Claude pourra utiliser. Le contenu de jeu reste dans les exports versionnés. Les fiches (`guideText`, empreinte `base`, orphelins et conflits) et le bandeau seront ouverts dans des lots séparés : leurs entrées sont pour l'instant réservées, jamais acceptées en écriture.

## Autorisation

Sur le projet **codexdutenno**, ajouter **uniquement quand les propriétaires ont décidé les rôles** les deux variables privées `ADMIN_DISCORD_IDS` et `EDITOR_DISCORD_IDS`, chacune contenant les identifiants Discord de ses membres, séparés par des virgules sans identifiant fictif. Une liste absente ou vide n'accorde aucun droit à ce rôle ; une liste mal formée bloque les deux rôles par sécurité. Admin l'emporte si une identité figure dans les deux. Aucun rôle n'est tiré d'un formulaire ou de JavaScript. Le serveur vérifie le domaine, la session Discord et sa génération existante à chaque appel, puis l'appartenance aux listes. Les POST vérifient également l'origine et le corps JSON (65 000 octets maximum).

Ne pas changer `PROFILE_STORAGE_KEY`, `PROFILE_SESSION_SECRET`, `BLOB_READ_WRITE_TOKEN` ni les autres variables des profils pour cette tâche. Ne pas mettre les identifiants réels dans le dépôt, ni partager ici des secrets. Les droits ne prennent effet qu'après leur configuration et un nouveau déploiement. L'interface pourra tester `GET /api/admin` pour afficher le bouton. Cacher le bouton n'est pas une barrière d'accès.

## Routes

| Requête | Accès | Réponse |
|---|---|---|
| `GET /api/site-content` | Public | `{version, revision, pages, fiches, banner}`, publié uniquement. |
| `GET /api/site-content?format=js` | Public | Script `window.CODEX_ADMIN=…;`, même objet, échappé pour un contexte JS. |
| `GET /api/admin` | Rédacteur ou admin | `{ok:true, role:"editor" ou "admin", draft, revision, publishedRevision, history, canRestoreOriginal:true}`. |
| `POST /api/admin` | Rédacteur ou admin | `save` : modifie seulement les champs envoyés. |
| `POST /api/admin` | Admin | `publish` : publie le brouillon exact de la révision confirmée. |
| `POST /api/admin` | Admin | `restore` : remet une version historique dans le brouillon, sans publication automatique. |

Le navigateur utilise une requête de même origine (`credentials: 'same-origin'`, `Content-Type: application/json`). Le cookie existant est HttpOnly et n'est jamais lu par le JS. `draft` contient le même format de contenu que le JSON public et, lorsqu'ils existent, `updatedBy`, `updatedAt`, `publishedBy`, `publishedAt`. L'historique privé contient `{revision,publishedBy,publishedAt}` (dernière publication en premier), jamais des identifiants Discord réels. Le serveur ne renvoie aucune donnée de progression. Les pseudonymes d'auteurs sont à afficher avec `textContent`.

Exemple de sauvegarde (révision récupérée par GET, jamais générée par l'interface) :

```json
{"action":"save","revision":"initial","changes":{"pages":{"index":{"texts":{"hero.titre":"Bienvenue, Tenno"},"order":["recherche","explorer","nouveautes"],"hidden":["nouveautes"]}}}}
```

Exemples pour un document déjà enregistré :

```js
await send({action:'publish',revision:currentRevision});
await send({action:'restore',revision:currentRevision,target:historicRevision});
await send({action:'restore',revision:currentRevision,target:'initial'}); // textes d'origine
```

Après toute réussite, remplacer la révision locale par celle de la réponse. `restore` ne publie jamais ; le propriétaire relit puis utilise `publish`. Une révision neuve est créée à chaque écriture. Une réponse `409` impose de relire le brouillon et de reprendre les modifications : aucun écrasement forcé. Autres statuts : `400` champ/contenu inconnu, `401` session absente ou révoquée, `403` identité/rôle/origine non autorisés, `405` méthode incorrecte, `503` stockage indisponible. Le corps d'erreur est `{ok:false,message}`. Pas de retry automatique d'une publication non confirmée : relire l'état.

### Champs et blocs de l'accueil (lot 1)

- Page `index` ; l'en-tête (hero), la navigation et le pied de page restent fixes. Ordre : `recherche`, `explorer`, `nouveautes`. La liste peut être partielle ; les blocs non cités restent affichés à la fin, sans modifier la logique métier des sections. Masquables : `explorer` et `nouveautes` uniquement. La recherche doit rester disponible, et une section native cachée faute de nouveautés ne doit pas être forcée visible.
- Textes : `hero.titre`, `hero.intro`, `recherche.titre`, `recherche.description`, `explorer.titre`, `nouveautes.titre`, et `explorer.{arsenal,mecanique,ressources,farm,debuter}.{titre,description}`. Titres max 120 caractères, descriptions/intro max 600. Texte simple, non vide, sans balises ni caractères de contrôle ; l'interface utilise `textContent`, pas `innerHTML`. Les liens, HTML, CSS, statistiques et recettes ne sont pas éditables.
- `null` supprime une surcharge (`pages.index`, `order`, `hidden`, `texts` ou une valeur de texte), donc retour à la valeur de base. Un champ omis reste inchangé. Pour tout remettre à l'origine dans un brouillon : `restore` avec `target:'initial'` (admin) ou `save` avec `changes.pages.index:null` (rédacteur puis publication admin).
- `fiches` est vide et `banner` est null dans cette version. L'interface du lot 2 peut ignorer ces champs. Les autres pages suivent la section suivante.

### Autres pages et sous-blocs (lot 2 bis)

- Pages : toutes celles de `lib/admin-manifest.mjs` (29). Exclues : mentions légales et notice de confidentialité, fiches, `build-public`, 404, admin.
- Chaque page accepte `{order, hidden, zones, texts}`. `zones` décrit les sous-blocs : `{"etape-1":["etape-1.liste-…"],"etape-2":[…]}`. Un sous-bloc ne va que dans une zone de même type (`accepte`) et n'apparaît qu'une fois. Une zone ou un sous-bloc non cité garde sa place d'origine. `zones` est remplacé en entier à chaque envoi, comme `order` ; `null` le supprime.
- `hidden` accepte aussi les clés de sous-blocs. La recherche de l'accueil reste protégée.
- `shown` : clés à afficher alors que le code les masque d'origine (attribut `data-masque` avec `style="display:none!important"`, liste `masques` du manifeste). Seules ces clés sont acceptées ; `null` les remasque toutes. Sans `shown`, elles restent invisibles. Si une clé est citée des deux côtés, `hidden` l'emporte.
- Textes : titres et surtitres 160 caractères, autres 1 500 ; l'accueil garde 120 et 600. Mise en forme limitée à `**gras**`, `*italique*` et `[texte](adresse)`, adresse en `https://` ou page du Codex. Toujours pas de HTML : la page construit les éléments un par un.
- La liste autorisée n'est plus écrite à la main. Les repères `data-blocs`, `data-bloc`, `data-zone` + `data-accepte`, `data-sous-bloc` et `data-texte` sont dans le HTML ; `node scripts/admin-marks.mjs` ajoute ceux qui manquent et réécrit `lib/admin-manifest.mjs`. Une clé posée ne change jamais. Un test échoue si la commande n'a pas été relancée.
- Si un bloc ou un texte disparaît du code, sa modification enregistrée est ignorée, sans toucher aux autres (`publicContent`).

## Stockage et publication atomique

Écart volontaire avec le stockage proposé au § 6 du brief, sans changer l'API : `admin/v1/state.json` est l'unique point de validation d'une révision. Il contient le brouillon, la version publiée et l'index privé des publications. `admin/v1/history/<revision>.json` contient l'instantané immuable de chaque publication. Ce choix évite une transaction impossible sur trois fichiers indépendants : un seul `put` conditionné par l'ETag (ou création sans écrasement) décide si la révision a gagné. Deux éditeurs ou un éditeur et un admin concurrents ne peuvent pas écraser le travail de l'autre. En cas d'échec après l'instantané historique, celui-ci reste orphelin et n'est ni publié ni restaurable. Aucune suppression physique automatique (les 500 dernières publications validées sont restaurables dans l'interface ; les instantanés plus anciens restent privés). Le chemin `progress/v1/` ne subit aucun changement et aucune opération de stockage admin ne l'écrit.

Le contenu public est reconstruit avec une liste stricte de propriétés ; même les métadonnées d'auteur et le brouillon ne sortent pas. Une panne/expiration de lecture de deux secondes renvoie un contenu vide avec `200` **sans cache**, pour laisser les données d'origine en place. Une réponse normale a un cache CDN d'environ une minute, avec une courte période stale-while-revalidate ; le navigateur peut garder une ancienne publication jusqu'à un rechargement. Références techniques : [écritures conditionnelles Blob](https://vercel.com/docs/vercel-blob#conditional-writes) et [SDK Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk).

## Vérification et mise en service

- `npm test` inclut les scénarios du serveur sur un Blob simulé et des sessions synthétiques. Aucun vrai compte n'est configuré dans les tests.
- Une préversion ordinaire ne doit pas recevoir le Blob de production. Pour une intégration réelle, utiliser un projet/adresse de test stable, une application OAuth Discord de test et un Blob privé de test, configurer `CODEX_ORIGIN` et le callback de cette adresse. Tester une connexion, un brouillon, un refus de publication rédacteur, une publication, puis `restore` + publication. Ne pas déployer cette branche sur le domaine officiel directement : PR puis fusion par l'équipe.
- Le lot 2 de Claude doit afficher un aperçu local avant publication, charger la couche publiée après les données et avant l'application, via le script public, et préserver les liens, l'accessibilité et le thème. Le serveur seul n'ajoute pas de nouvel écran admin.
- Le lot 3 devra établir un registre d'identifiants stables, reconstruire le générateur d'autorisation si nécessaire, vérifier les `data-bloc` et l'ordre des scripts après régénération, gérer les redirections et comparer l'empreinte du texte canonique. Les surcharges ne seront jamais écrites dans les exports par le serveur.
