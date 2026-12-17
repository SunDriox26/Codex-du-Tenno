# V41 — Nettoyage structurel du Codex (15 décembre 2026)

Backup de la V40 réalisé avant modifications. Les identifiants historiques sont conservés dans le catalogue ; `consolidation-v41.js` fournit la relation entre anciens et nouveaux points d’entrée et les compléments à afficher. Les liens directs, les favoris existants et les données de fabrication restent utilisables. Aucune opération sur le serveur Discord ou les profils personnels.

- 56 cas d’audit traités selon leur nature : regroupement, fiche complémentaire, distinction d’objet ou lien connexe. 601 anciens identifiants sont rapprochés d’une fiche de référence, dont 544 doublons de présentation dans Collections et l’entrée Helminth. Deux entrées techniques ambiguës sont masquées des résultats sans supprimer les anciennes URL.
- 655 mods reclassés à partir des compatibilités confirmées ; un cas ambigu (`item-6341`) reste signalé. Familles de 817 entrées brutes de l’Arsenal complétées d’après leurs types (pas de sous-types d’armes inventés). Necramechs, Sirocco, composants modulaires Zaw, dégâts spéciaux et arcanes reclassés.
- 372 objets purement visuels (164 Captura, 208 schémas d’apparence) rangés dans Collections. Les 27 casques Arcane, cinq accessoires à valider et quatre vaisseaux de débarquement restent à leur place jusqu’à vérification : ils peuvent avoir une autre utilité.
- 79 textes Univers et guides revus, liens et renvois conservés. Les deux appâts Fass restent distincts ; l’entrée technique ambiguë conserve son identité historique.
- Recherche orientée vers le titre exact avant les mentions du texte, requêtes de farm comprises, filtres cohérents. Anciennes fiches de composants et historique accessibles.

Validation : `node --test tests/*.test.cjs` ; 108 tests réussis, dont rendu des 7 871 identifiants actuels et anciens, absence de cycles, absence de doublons d’identifiants visibles, recherche, contenu associé et navigation. Vérification navigateur de la recherche et de la fiche Roulade Parade, farm Wisp et arcanes de fusil à pompe. Les chiffres de jeu non recontrôlés lors de cet audit structurel n’ont pas été inventés.
