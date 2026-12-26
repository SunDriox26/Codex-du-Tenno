'use strict';
/* Compléments posés après l'export (même principe que tau-hotfix-data-v45.js) :
   le générateur peut recréer fiches-v41.js sans les effacer. Relevé wiki : 26/12/2026. */
(function (global) {
 const wiki='https://wiki.warframe.com/';
 // Copies locales : le wiki refuse l’affichage de ses images depuis un autre site.
 const icon=file=>({src:'images/mechanics/'+file+'.webp',kind:'art',source:'Wiki Warframe / Digital Extremes'});
 const AFFINITY='codex-1581324010493575329',MASTERY='codex-1581324013072949278';
 const patches={
  [AFFINITY]:{
   marker:'### Portée de partage',
   before:'💡 Pour faire progresser une arme',
   text:[
    '### Portée de partage',
    'L’affinité des coéquipiers n’est partagée que si tu es **à portée d’affinité : 50 m** en mission classique. Cette distance est plus grande dans certains modes :',
    '• Zones ouvertes (Plaines d’Eidolon, Vallée Orbis, Puy de Cambion) : 250 m.',
    '• Missions Archwing : 200 m.',
    '• Missions Railjack : portée illimitée.',
    '### Augmenter la portée',
    '• **Fosfor Blau ou Fosfor Rahd** (équipement consommable) : 200 m pendant 2 minutes, ou 800 m en Archwing. En utiliser un de chaque couleur porte la portée à 400 m. L’effet ne concerne que le joueur qui l’utilise. Une fabrication donne 20 unités.',
    '• **Unité Vivifiante** (nœud passif de l’école Vazarin, « Mending Unity » en anglais) : +10 / 15 / 20 / 25 m selon le rang. Il n’agit que si Vazarin est ton école principale.',
    'La Portée des pouvoirs de la Warframe ne change pas la portée d’affinité. En revanche, l’agrandir profite aussi aux effets qui s’en servent, comme Bénédiction de Trinity.'
   ].join('\n'),
   sources:['w/Affinity#Affinity_Range','w/Fosfor','w/Focus/Vazarin#Mending_Unity'],
   icons:{title:'Portée d’affinité en jeu',items:[
    {name:'À portée d’affinité',text:'50 m en mission classique',image:icon('portee-affinite')},
    {name:'Fosfor Blau',text:'200 m pendant 2 min',id:'item-1921'},
    {name:'Fosfor Rahd',text:'200 m pendant 2 min',id:'item-1923'},
    {name:'Unité Vivifiante',text:'Vazarin, jusqu’à +25 m',image:icon('mending-unity'),href:'codex-1581323399358193744'}
   ]}
  },
  [MASTERY]:{
   marker:'### Inhérences : Railjack et Duviri',
   before:'Reclasser le même objet',
   replace:['• Jonctions, missions et Inhérences contribuent également à la Maîtrise selon leurs règles.','• Jonctions, missions et Inhérences (Railjack et Duviri, voir plus bas) contribuent également à la Maîtrise.'],
   text:[
    '### Inhérences : Railjack et Duviri',
    'Deux modes de jeu ont leurs propres Inhérences. Chaque rang gagné donne **1 500 points de maîtrise**, dans les deux cas :',
    '• **Railjack** : 5 arbres de 10 rangs (Tactique, Pilotage, Engagement, Ingénierie, Commandement), soit 75 000 points au total. Les Points d’Inhérences viennent de l’affinité gagnée en mission Railjack. [Voir les cinq arbres](fiche.html?id=codex-1581323736206811280)',
    '• **Duviri** : 4 arbres de 10 rangs pour le Voyageur (combat, équitation, opportunités, endurance), soit 60 000 points au total. Les points viennent des étapes des spirales, de l’Orowyrm, des vagues du Circuit et d’activités annexes comme la pêche. Les boosters d’affinité ne les augmentent pas. [Voir les Inhérences de Duviri](fiche.html?id=codex-1581323742477549649)',
    'Les deux progressions sont séparées : les points de Railjack ne servent pas à Duviri, et inversement.',
    ''
   ].join('\n'),
   sources:['w/Railjack/Intrinsics','w/Drifter/Intrinsics'],
   icons:{title:'Où gagner des Inhérences',items:[
    {name:'Railjack',text:'5 arbres, 75 000 points de maîtrise',image:icon('inherence-railjack'),href:'codex-1581323736206811280'},
    {name:'Duviri',text:'4 arbres, 60 000 points de maîtrise',image:icon('inherence-duviri'),href:'codex-1581323742477549649'}
   ]}
  }
 };
 for(const r of global.FICHES||[]) {
  const p=patches[r.id];
  if(!p||!r.guideText||r.guideText.includes(p.marker)) continue;
  let text=p.replace?r.guideText.replace(p.replace[0],p.replace[1]):r.guideText;
  // Si l'export change de forme, le complément va à la fin plutôt que de disparaître.
  const at=text.indexOf(p.before);
  text=at<0?text+'\n\n'+p.text:text.slice(0,at)+p.text+'\n\n'+text.slice(at);
  r.guideText=text+'\n\nSources des compléments (26/12/2026) : '+p.sources.map(s=>'<'+wiki+s+'>').join(' • ');
  r.gameIcons=p.icons;
 }
})(window);
