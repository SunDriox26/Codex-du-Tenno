'use strict';
// Independently implemented calculation from the documented game coefficients,
// with the official 44.1.3 and 45.0 changes. No third-party website code used.
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CODEX_RIVEN=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
const families=['Fusil','Fusil à pompe','Pistolet / Kitgun','Arch-fusil','Mêlée / Zaw'];
const every=n=>[n,n,n,n,n], ranged=n=>[n,n,n,n,null], melee=n=>[null,null,null,null,n];
const stats=[];
function add(id,name,values,{unit='%',sign='both',group='Général',splice='',ips=false,note=''}={}) {stats.push({id,name,values,unit,sign,group,splice,ips,note})}
add('damage','Dégâts',[.0183333,.0183,.0244,.0111,.0183],{sign:'damage'});
add('crit','Chance de critique',[.016666,.01,.016666,.0111,.02],{note:'En mêlée : bonus doublé sur les attaques lourdes.'});
add('critd','Dégâts critiques',[.013333,.01,.01,.0089,.01]);
add('multi','Tir multiple',[.01,.0133,.0133,.0067,null]);
add('status','Chance de statut',[.01,.01,.01,.0067,.01]);
add('duration','Durée de statut',every(.01111));
add('rate','Cadence / vitesse d’attaque',[.00667,.01,.0083,.00667,.0061],{note:'Cadence doublée pour les arcs concernés.'});
for(const [id,n,b] of [['impact','Impact',.013333],['puncture','Perforation',.01333],['slash','Tranchant',.013333]])add(id,n,[b,b,b,.01,.0133],{group:'Dégâts physiques',ips:true,note:'Bonus ×1,5 depuis Tau. Présence du type physique sur l’arme requise ; exceptions possibles.'});
for(const [id,n] of [['heat','Feu'],['cold','Glace'],['electric','Électricité'],['toxin','Poison']])add(id,n,[.01,.01,.01,.0133,.01],{sign:'positive',group:'Éléments'});
for(const [id,n] of [['corpus','Corpus'],['grineer','Grineer'],['infested','Infestés']])add(id,'Dégâts contre '+n,every(.005),{unit:'×',group:'Factions'});
add('mag','Capacité du chargeur',[.005555,.005555,.005555,.0067,null],{group:'Maniement'});
add('reload','Vitesse de rechargement',[.005555,.005555,.005555,.0111,null],{group:'Maniement'});
add('ammo','Munitions maximales',[.00555,.01,.01,.0111,null],{group:'Maniement'});
add('projectile','Vitesse des projectiles',[.01,.01,.01,null,null],{group:'Maniement'});
add('punch','Pénétration',ranged(.03),{unit:'m',sign:'positive',group:'Maniement'});
add('zoom','Zoom',[.006666,.004666,.0089,.006666,null],{group:'Maniement'});
add('recoil','Recul',ranged(-.01),{group:'Maniement',note:'Un bonus réduit le recul ; un malus l’augmente.'});
add('range','Portée',melee(.02158),{unit:'m',group:'Mêlée'});
add('comboTime','Durée du combo',melee(.09),{unit:'s',group:'Mêlée'});
add('combo','Combo initial',melee(.27224),{unit:'pts',sign:'positive',group:'Mêlée'});
add('slide','Chance de critique en glissade',melee(.013334),{group:'Mêlée'});
add('finisher','Dégâts de Coup de grâce',melee(.0133),{group:'Mêlée'});
add('heavyEff','Efficacité d’attaque lourde',melee(.00816),{group:'Mêlée',note:'Le bénéfice effectif est plafonné par le jeu.'});
add('comboExtra','Chance de combo supplémentaire',melee(.00653),{sign:'positive',group:'Mêlée'});
add('comboGain','Chance de gagner du combo',melee(.01165),{sign:'negative',group:'Mêlée'});
function splice(id,name,b,combo,unit='%',note=''){add(id,name,b,{sign:'positive',group:'Traits connectés',splice:combo,unit,note})}
splice('viral','Viral',every(.01),'Poison + Glace');
splice('corrosive','Corrosif',every(.01),'Poison + Électricité');
splice('gas','Gaz',every(.01),'Poison + Feu');
splice('radiation','Radiations',every(.01),'Feu + Électricité');
splice('blast','Explosion',every(.01),'Feu + Glace');
splice('magnetic','Magnétique',every(.01),'Électricité + Glace');
splice('orokin','Dégâts contre Orokin',every(.005),'Corpus + Grineer','×');
splice('techrot','Dégâts contre Techrot',every(.005),'Corpus + Infestés','×');
splice('scaldra','Dégâts contre Scaldra',every(.005),'Infestés + Grineer','×');
splice('statusDmg','Dégâts d’effet de statut',every(.01),'Dégâts + Chance de statut');
splice('weak','Dégâts sur points faibles',ranged(.025),'Dégâts + Zoom ou Tir multiple');
splice('weakCrit','Chance de critique sur points faibles',ranged(.0275),'Chance critique + Zoom ou Tir multiple');
splice('ammoEff','Efficacité des munitions',ranged(.005),'Chargeur + Rechargement ou Recul + Munitions maximales','%','Plafond effectif de 75 % en jeu ; plage du trait affichée.');
splice('holster','Rechargement une fois rengainé',[.01,.01,.01,null,null],'Munitions maximales + Rechargement ou Chargeur');
splice('heavyDmg','Dégâts sur attaque lourde',melee(.0133),'Efficacité d’attaque lourde + Chance de combo supplémentaire');
splice('wind','Vitesse d’élan d’attaque lourde',melee(.0133),'Efficacité d’attaque lourde + Durée du combo');
splice('parry','Angle de parade',melee(.009),'Vitesse d’attaque + Portée');
splice('slam','Dégâts de frappe au sol',melee(.0133),'Dégâts de mêlée + Vitesse d’attaque');
const layouts=[{id:'20',label:'2 + / 0 −',pos:2,neg:0,p:.99,n:0},{id:'21',label:'2 + / 1 −',pos:2,neg:1,p:1.2375,n:.495},{id:'30',label:'3 + / 0 −',pos:3,neg:0,p:.75,n:0},{id:'31',label:'3 + / 1 −',pos:3,neg:1,p:.9375,n:.75}];
const get=(id)=>stats.find(s=>s.id===id);
function allowed(s,family,negative){return !!s&&s.values[family]!=null&&(negative?s.sign!=='positive'&&!(s.sign==='damage'&&family===4):s.sign!=='negative')}
function range(id,family,layout,rank,negative=false){
  const s=get(id),l=layouts.find(x=>x.id===layout);
  if(!allowed(s,family,negative)||!l||!Number.isInteger(rank)||rank<0||rank>8||(negative&&!l.neg))return null;
  let m=s.values[family]*10*(rank+1)*1.2*(negative?-l.n:l.p);
  if(s.ips&&!negative)m*=1.5;
  if(s.unit==='%')m*=100;
  const convert=x=>s.unit==='×'?1+x:x;
  const a=convert(m*.9),b=convert(m*1.1);
  // Best means the strongest bonus or the least severe drawback, including recoil.
  return {min:Math.min(a,b),max:Math.max(a,b),best:negative?a:b,worst:negative?b:a,unit:s.unit};
}
function assess(value,r){if(!r||!Number.isFinite(value))return null;const digits=r.unit==='×'||r.unit==='m'?2:1,precision=.5*10**(-digits)+1e-8;if(value<r.min-precision||value>r.max+precision)return {outside:true};const score=Math.max(0,Math.min(1,(value-r.worst)/(r.best-r.worst)))*100;return {outside:false,score}}
return {families,stats,layouts,get,allowed,range,assess}
});
