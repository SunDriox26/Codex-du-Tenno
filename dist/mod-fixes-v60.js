'use strict';
/* Corrections du catalogue de mods, posées après l'export (catalog-v41.js n'est pas modifié).
   - RANKS : le catalogue mélangeait les versions Débutant ou Défectueuse avec le mod normal.
     Rang maximal et effet repris de l'export du jeu (build-data-v27.js), recoupés avec le wiki le 01/01/2027.
   - ADDED : mods présents en jeu mais absents du catalogue.
   - UNCONFIRMED : entrées introuvables dans la liste des mods du jeu et du wiki ; conservées, mais signalées. */
(function(global){
 const RANKS={
  "Rifle Aptitude":[5,"+90% de Chances de Statut"],
  "Reach":[3,"+1.5 Portée"],
  "Reflex Coil":[5,"+60% d'Efficacité des Attaques Lourdes"],
  "Energy Channel":[3,"Convertit 200% de l'Énergie utilisée jusqu'à 200 points de Dégâts en bonus sur la prochaine attaque de Mêlée."],
  "Charged Chamber":[3,"+40% de Dégâts lors du premier tir suivant le rechargement"],
  "Split Chamber":[5,"+90% de Tir Multiple"],
  "Sawtooth Clip":[5,"+150% Tranchant"],
  "Infected Clip":[5,"+90% Poison"],
  "Finishing Touch":[3,"+60% de Dégâts de Coup de Grâce"],
  "Piercing Hit":[5,"+150% Perforation"],
  "Serration":[10,"+165% de Dégâts"],
  "Speed Trigger":[5,"+60% de Cadence de Tir (x2 pour les Arcs)"],
  "Hellfire":[5,"+90% Feu"],
  "Sundering Strike":[5,"+150% Perforation"],
  "Point Strike":[5,"+150% de Chances de Critique"],
  "Steady Hands":[3,"-60% de Recul de l'Arme"],
  "Arrow Mutation":[5,"Convertit les ramassages de munitions des armes Secondaires à hauteur de 50% en munitions pour l'arme actuelle."],
  "Hornet Strike":[10,"+220% de Dégâts"],
  "Vital Sense":[5,"+120% de Dégâts Critiques"],
  "Metal Auger":[5,"+2.1 Pénétration"],
  "Stormbringer":[5,"+90% Électrique"],
  "Cleanse Corpus":[5,"x1.3 points de Dégâts aux Corpus"],
  "Cleanse Grineer":[5,"x1.3 points de Dégâts aux Grineers"],
  "Cleanse Infested":[5,"x1.3 points de Dégâts aux Infestés"],
  "Rupture":[5,"+150% Impact"],
  "Stabilizer":[3,"-60% de Recul de l'Arme"],
  "Ammo Drum":[5,"+90% de Munitions Max"],
  "Sure Shot":[5,"+90% de Chances de Statut"],
  "Lightning Dash":[10,"+24.2% à la Vitesse de Parkour","+24.2% de Durée de la Visée Planée/Prise Murale","+275% Électricité sur Saut Propulsé"],
  "Chilling Grasp":[5,"+90% Glace"],
  "Eagle Eye":[3,"+40% de Zoom"],
  "Hawk Eye":[3,"+80% de Zoom"],
  "Maglev":[5,"+30% de Glissade","-30% de Friction"],
  "Quick Thinking":[5,"Draine l'Énergie pour éviter une blessure mortelle avec +240% d'Efficacité."]
 };
 const IMAGES='images/mods/';
 const ADDED=[
  {id:'mod-combat-reload',name:'Rechargement de Combat',en:'Combat Reload',file:'CombatReloadMod.png',compat:'Tigris',family:'Augmentations d’armes',rank:5,stats:['Si 5 plombs touchent la tête : +120 % de vitesse de rechargement pendant 3 s.']},
  {id:'mod-range-advantage',name:'Avantage de Portée',en:'Range Advantage',file:'RangeAdvantageMod.png',compat:'Akjagara',family:'Augmentations d’armes',rank:5,stats:['+300 % de dégâts si aucun ennemi ne se trouve à moins de 10 m.']},
  {id:'mod-metamorphic-magazine',name:'Chargeur Métamorphique',en:'Metamorphic Magazine',file:'MetamorphicMagazineMod.png',compat:'Gorgon',family:'Augmentations d’armes',rank:5,stats:['+90 % de capacité du chargeur','+90 % de munitions max','20 attaques cumulées sur un ennemi le pétrifient pendant 5 s.']},
  {id:'mod-eximus-advantage',name:'Avantage Eximus',en:'Eximus Advantage',file:'EximusAdvantageMod.png',compat:'Zylok',family:'Augmentations d’armes',rank:5,stats:['Les tirs à la tête sur les ennemis Eximus augmentent les dégâts de l’arme secondaire de +600 % pendant 10 s.']},
  {id:'mod-scan-aquatic-lifeforms',name:'Détecteur Formes de vie Aquatiques',en:'Scan Aquatic Lifeforms',file:'ScanAquaticLifeformsMod.png',compat:'Oxylus',family:'Mods de compagnons',rank:3,rarity:'Common',stats:['Révèle les points de pêche à moins de 100 m et marque de colorant lumineux les poissons à moins de 40 m.']}
 ];
 const UNCONFIRMED=new Set(['Primed Electrified Barrel','Primed Charged Chamber','Transmute Core','Primed Fast Deflection','Helminth Ferocity','Resilient Focus','Primed Streamline','Soaring Truth']);
 const COMPAT={'Lightning Dash':'Warframe','Arrow Mutation':'Arc'};
 const RIVEN=/ Riven Mod$/;
 function fixCard(r){
  const card=r.modCard,fix=RANKS[r.en];if(!card)return;
  if(COMPAT[r.en])card.compat=COMPAT[r.en];
  if(fix&&card.rank!==fix[0]){card.rank=fix[0];card.stats=fix.slice(1);card.statsFr=true;card.statsSource='Export officiel FR';}
  else if(RIVEN.test(r.en)&&card.rank===5)card.rank=8;
 }
 function apply(catalog,guides){
  const have=new Set(catalog.filter(r=>r.type==='Mod').map(r=>r.en));
  for(const m of ADDED)if(!have.has(m.en)){
   const src=IMAGES+m.file,rarity=m.rarity||'Rare';
   catalog.push({id:m.id,name:m.name,en:m.en,type:'Mod',cat:3,drops:[],recipe:[],mr:null,vaulted:null,official:null,family:m.family,searchAliases:[m.compat],
    image:{src,kind:'card',source:'Wiki Warframe',width:248,height:364},
    modCard:{art:src,stats:m.stats,rank:m.rank,rarity,rarityFr:rarity==='Common'?'Commun':'Rare',compat:m.compat,statsFr:false,statsSource:'Nom officiel FR ; effet traduit par le Codex depuis le wiki'}});
  }
  for(const r of catalog)if(r.type==='Mod'){fixCard(r);if(UNCONFIRMED.has(r.en))r.modUnconfirmed=true;}
  for(const r of guides||[])if(r.type==='Mod')fixCard(r);
 }
 apply(global.CODEX||[],global.FICHES);
 global.CodexModFixes={ranks:RANKS,added:ADDED,unconfirmed:UNCONFIRMED};
})(window);
