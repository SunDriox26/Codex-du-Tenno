/* Fenêtre « Choisir un mod » de l'Atelier : recherche par nom ou par effet, filtre par polarité, tri comme en jeu. Sans DOM. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.CodexModPicker=factory()})(typeof window==='object'?window:globalThis,function(){
'use strict';
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9%+]+/g,' ').trim();
// Ordre des polarités repris de la barre de filtres du jeu.
const POLS=['madurai','vazarin','naramon','zenurik','unairu','penjaga','umbra','omni'];
const SORTS=[['name','Nom'],['rank','Niveau'],['drain','Drain'],['pol','Polarité'],['rarity','Rareté']];
const RARITY={l:0,r:1,u:2,c:3};
// Raccourcis d'effet proposés selon l'équipement : [libellé, texte cherché].
const QUICK={
 Warframe:[['Puissance','puissance de pouvoir'],['Durée','durée de pouvoir'],['Portée','portée de pouvoir'],['Efficacité','efficacité de pouvoir'],['Santé','santé'],['Boucliers','bouclier'],['Armure','armure'],['Énergie','énergie']],
 arme:[['Dégâts','dégâts'],['Chance critique','chance critique'],['Dégâts critiques','dégâts critiques'],['Statut','chance de statut'],['Multitir','multitir'],['Cadence','cadence de tir'],['Rechargement','rechargement']],
 melee:[['Dégâts','dégâts de mêlée'],['Chance critique','chance critique'],['Dégâts critiques','dégâts critiques'],['Statut','chance de statut'],['Vitesse','vitesse d\'attaque'],['Portée','portée'],['Combo','combo']],
 Compagnon:[['Santé','santé'],['Boucliers','bouclier'],['Armure','armure'],['Dégâts','dégâts']]
};
// Mods présents dans les données mais absents du jeu : jamais sortis, ou retirés (Helminth Ferocity, remplacé par Proboscis).
// Vérifié le 27/12/2026 contre Module:Mods/data du wiki officiel, où aucun des cinq n'existe.
const ABSENT=new Set(['Primed Fast Deflection','Primed Blunderbuss','Primed Charged Chamber','Soaring Truth','Helminth Ferocity']);
function released(mods){return mods.filter(m=>!ABSENT.has(m.en))}
function quick(type){if(type==='Warframe'||type==='Compagnon')return QUICK[type];if(/mêlée/i.test(type||''))return QUICK.melee;return type?QUICK.arme:[]}
// Texte des effets au rang maximum, en français puis en anglais.
function effects(m){const last=l=>Array.isArray(l)&&l.length?[].concat(l[Math.min(l.length-1,m.max??l.length-1)]||[]).join(' '):'';return [last(m.levels),last(m.levelsEn),m.effect||''].join(' ')}
function polarities(items){const seen=new Set(items.map(m=>m.pol||''));return POLS.filter(p=>seen.has(p))}
/* Renvoie les éléments gardés, dans l'ordre d'affichage.
   q : texte tapé ; chaque mot doit se trouver dans le nom ou dans les effets.
   pol : polarité voulue ('' = toutes). sort : clé de SORTS. rarity : fonction mod -> 'l','r','u','c' ou ''. */
function filter(items,{q='',pol='',sort='name',rarity=()=>'',text=effects}={}){
 const terms=norm(q).split(' ').filter(Boolean),full=norm(q),out=[];
 for(const m of items){
  if(pol&&(m.pol||'')!==pol)continue;
  let score=0;
  if(terms.length){const name=norm(m.name+' '+(m.en||''));
   if(terms.every(t=>name.includes(t)))score=norm(m.name).startsWith(full)?0:1;
   else{const all=name+' '+norm(text(m));if(!terms.every(t=>all.includes(t)))continue;score=2}}
  out.push({m,score});
 }
 const byName=(a,b)=>a.m.name.localeCompare(b.m.name,'fr'),n=v=>Number(v)||0;
 const key={
  name:()=>0,
  rank:(a,b)=>n(b.m.max)-n(a.m.max),
  drain:(a,b)=>(n(b.m.drain)+n(b.m.max))-(n(a.m.drain)+n(a.m.max)),
  pol:(a,b)=>order(a.m.pol)-order(b.m.pol),
  rarity:(a,b)=>rank(rarity(a.m))-rank(rarity(b.m))
 }[sort]||(()=>0);
 // Avec le tri par nom, un nom qui correspond passe avant un simple effet ; les autres tris gardent leur ordre propre.
 out.sort((a,b)=>(sort==='name'?a.score-b.score:0)||key(a,b)||byName(a,b));
 return out.map(x=>x.m);
}
function order(p){const i=POLS.indexOf(p||'');return i<0?POLS.length:i}
function rank(r){return r in RARITY?RARITY[r]:4}
// Nombre de résultats dont seul l'effet correspond (pour l'annoncer à l'écran).
function byEffect(items,q,text=effects){const terms=norm(q).split(' ').filter(Boolean);if(!terms.length)return 0;return items.filter(m=>{const name=norm(m.name+' '+(m.en||''));return !terms.every(t=>name.includes(t))&&terms.every(t=>(name+' '+norm(text(m))).includes(t))}).length}
/* Déplacer un mod d'un emplacement à un autre. fits(mod,slot) dit si le mod peut aller dans cet emplacement.
   Possible si le mod pris y entre et si celui qui s'y trouve peut prendre sa place : les deux s'échangent alors.
   Le rang suit le mod, la polarité reste à l'emplacement, comme en jeu. */
function canMove(slots,from,to,fits){const a=slots.find(s=>s.key===from),b=slots.find(s=>s.key===to);return !!(a&&b&&a!==b&&a.mod&&fits(a.mod,b)&&(!b.mod||fits(b.mod,a)))}
function moveMod(slots,from,to,fits){if(!canMove(slots,from,to,fits))return false;const a=slots.find(s=>s.key===from),b=slots.find(s=>s.key===to);[a.mod,b.mod]=[b.mod||null,a.mod];[a.rank,b.rank]=[b.rank,a.rank];return true}
return {POLS,SORTS,ABSENT,released,canMove,moveMod,norm,quick,effects,polarities,filter,byEffect};
});
