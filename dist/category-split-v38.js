/* Separate physical resources from acquisition guides, without changing record IDs. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else{root.CodexCategories=api;api.apply(root.CODEX||[],root.FICHES||[]);api.legacyFarmLink(root.location);}})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const FARM=6,RESOURCE=0;
 const farmFamilies=new Set(['Reliques du Néant','Syndicats et marchands','Farm des Warframes','Farm des armes et équipements','Drops des boss','Tables de drop']);
 // The resource-family records below describe collection methods rather than an individual material.
 const farmMethods=new Set(['codex-1581238525347496016','codex-1581238526597398640','codex-1581238528845815848','codex-1581238529902772224','codex-1581238531269853205','codex-1581269834551918642','codex-1581287798307299369','codex-1581289380180656149','codex-1581289381073789038','codex-1581289382009380938','codex-1581289383443824671','codex-1581289384668569711']);
 const materialFamilies={Composant:'Composants et schémas',Ressource:'Matériaux',Poisson:'Poissons',Objet:'Objets et monnaies',Équipement:'Équipements utilitaires'};
 function classify(row){if(row.cat!==RESOURCE)return {cat:row.cat,family:row.family};
  if(row.type==='Relique'||farmFamilies.has(row.family))return {cat:FARM,family:row.family||'Reliques du Néant'};
  if(farmMethods.has(row.id))return {cat:FARM,family:'Collecte et activités'};
  return {cat:RESOURCE,family:row.family||materialFamilies[row.type]||'Ressources diverses'};
 }
 function apply(...lists){for(const list of lists)for(const r of list){const next=classify(r);Object.assign(r,next);}}
 function legacyFarmLink(location){if(!location||!/\/ressources(?:\.html)?$/.test(location.pathname))return;const params=new URLSearchParams(location.search);if(params.get('type')==='Relique'||farmFamilies.has(params.get('family'))){location.replace('farm.html'+location.search+location.hash);}}
 return {classify,apply,legacyFarmLink,FARM,RESOURCE};
});
