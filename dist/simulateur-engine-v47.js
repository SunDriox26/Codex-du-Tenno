/* Simulateur de build (mêlée) : moteur de calcul pur, sans DOM. Données publiques uniquement. */
(function(root,factory){const E=factory();if(typeof module==='object'&&module.exports)module.exports=E;else root.CodexSimEngine=E})(typeof window==='object'?window:globalThis,function(){
'use strict';

const PRIMARY=['heat','cold','electricity','toxin'];
const COMBOS={'heat+cold':'blast','heat+electricity':'radiation','heat+toxin':'gas','cold+electricity':'magnetic','cold+toxin':'viral','electricity+toxin':'corrosive'};
const TYPE_LABELS={impact:'Impact',puncture:'Perforation',slash:'Tranchant',heat:'Feu',cold:'Glace',electricity:'Électricité',toxin:'Poison',blast:'Explosion',radiation:'Radiations',gas:'Gaz',magnetic:'Magnétique',viral:'Viral',corrosive:'Corrosif',void:'Néant',tau:'Tau',true:'Dégâts purs'};

// Vulnérabilités ×1,5 et résistances ×0,5 depuis la refonte Jade (MAJ 36), reprises des fiches « Factions et faiblesses » du Codex.
const FACTIONS={
 grineer:{label:'Grineer',weak:['impact','corrosive'],resist:[],health:'grineer',shield:'grineer'},
 kuva:{label:'Grineer Kuva',weak:['impact','corrosive'],resist:['heat'],health:'grineer',shield:'grineer'},
 scaldra:{label:'Scaldra',weak:['impact','corrosive'],resist:['gas'],health:'grineer',shield:'grineer'},
 corpus:{label:'Corpus',weak:['puncture','magnetic'],resist:[],health:'corpus',shield:'corpus'},
 amalgam:{label:'Amalgame Corpus',weak:['electricity','magnetic'],resist:['blast'],health:'corpus',shield:'corpus'},
 infested:{label:'Infesté',weak:['slash','heat'],resist:[],health:'infested',shield:'grineer'},
 deimos:{label:'Infesté de Deimos',weak:['blast','gas'],resist:['viral'],health:'infested',shield:'grineer'},
 techrot:{label:'Techrot',weak:['gas','magnetic'],resist:['cold'],health:'techrot',shield:'techrot'},
 orokin:{label:'Orokin (Corrompus)',weak:['puncture','viral'],resist:['radiation'],health:'corrupted',shield:'corrupted'},
 sentient:{label:'Sentient',weak:['cold','radiation'],resist:['corrosive'],health:'sentient',shield:'grineer'},
 murmur:{label:'Murmure',weak:['electricity','radiation'],resist:['viral'],health:'sentient',shield:'grineer'},
 narmer:{label:'Narmer',weak:['slash','toxin'],resist:['magnetic'],health:'grineer',shield:'grineer'},
 anarch:{label:'Anarques',weak:['impact','electricity'],resist:['radiation'],health:'corrupted',shield:'corrupted'},
 neutral:{label:'Neutre (aucune faiblesse)',weak:[],resist:[],health:'sentient',shield:'grineer'}
};

// Échelle des ennemis (wiki Warframe, « Enemy Level Scaling ») : q = niveau − niveau de base,
// courbe basse f1 et haute f2, raccord progressif entre q = 70 et q = 80.
const HEALTH={
 grineer:[q=>0.015*q**2.12,q=>10.7332*q**0.72],
 corpus:[q=>0.015*q**2.12,q=>13.4165*q**0.55],
 infested:[q=>0.0225*q**2.12,q=>16.0998*q**0.72],
 corrupted:[q=>0.015*q**2.1,q=>10.7332*q**0.685],
 sentient:[q=>0.015*q**2,q=>10.7332*q**0.5],
 techrot:[q=>0.02*q**2.12,q=>15.0998*q**0.7]
};
const SHIELD={
 grineer:[q=>0.02*q**1.75,q=>1.6*q**0.75],
 corpus:[q=>0.02*q**1.76,q=>2*q**0.76],
 corrupted:[q=>0.02*q**1.75,q=>2*q**0.75],
 techrot:[q=>0.02*q**1.76,q=>3.5*q**0.76]
};
const ARMOR=[q=>0.005*q**1.75,q=>0.4*q**0.75];
const ARMOR_CAP=2700;

const num=(v,min,max,def)=>{if(v==null||v==='')return def;const n=typeof v==='number'?v:Number(String(v).replace(',','.').replace(/\s/g,''));return Number.isFinite(n)?Math.min(max,Math.max(min,n)):def};

function curve(pair,q){
 if(q<=0)return 1;
 const [f1,f2]=pair,a=f1(q),b=f2(q),t=Math.min(1,Math.max(0,(q-70)/10)),s=t*t*(3-2*t);
 return 1+a+(b-a)*s;
}

function armorDR(armor){
 if(!(armor>0))return 0;
 return armor<=ARMOR_CAP?0.9*Math.sqrt(armor/ARMOR_CAP):armor/(armor+300);
}

function enemyStats(e={}){
 const f=FACTIONS[e.faction]||FACTIONS.grineer;
 const baseLevel=num(e.baseLevel,1,9999,1), level=num(e.level,1,9999,baseLevel), q=Math.max(0,level-baseLevel);
 const sp=!!e.steelPath;
 const baseHealth=num(e.health,0,1e9,0), baseShield=num(e.shield,0,1e9,0), baseArmor=num(e.armor,0,1e6,0);
 const health=baseHealth*curve(HEALTH[f.health]||HEALTH.grineer,q)*(sp?2.5:1);
 const shield=baseShield*curve(SHIELD[f.shield]||SHIELD.grineer,q)*(sp?2.5:1);
 let armor=baseArmor>0?Math.min(ARMOR_CAP,Math.max(200,baseArmor*curve(ARMOR,q))):0;
 const strip=num(e.armorStrip,0,100,0);
 armor=armor*(1-strip/100);
 return {faction:f,level,q,health,shield,armor,dr:armorDR(armor),steelPath:sp};
}

// Valeurs au rang max, vérifiées contre build-data-v27.js (textes officiels en français).
const MODS=[
 {id:'primed-pressure-point',fr:'Point de Pression Accru',en:'Primed Pressure Point',group:'Dégâts',damage:165},
 {id:'pressure-point',fr:'Point de Pression',en:'Pressure Point',group:'Dégâts',damage:120},
 {id:'sacrificial-pressure',fr:'Pression Sacrificielle',en:'Sacrificial Pressure',group:'Dégâts',damage:110},
 {id:'spoiled-strike',fr:'Frappe Corrompue',en:'Spoiled Strike',group:'Dégâts',damage:100,speed:-20},
 {id:'condition-overload',fr:'Surcharge d’État',en:'Condition Overload',group:'Dégâts',perStatus:80},
 {id:'killing-blow',fr:'Coup Mortel',en:'Killing Blow',group:'Dégâts',heavyDamage:120},
 {id:'organ-shatter',fr:'Fracas d’Organes',en:'Organ Shatter',group:'Critique',critDamage:90},
 {id:'amalgam-organ-shatter',fr:'Fracas d’Organes Amalgame',en:'Amalgam Organ Shatter',group:'Critique',critDamage:85},
 {id:'gladiator-might',fr:'Puissance du Gladiateur',en:'Gladiator Might',group:'Critique',critDamage:60},
 {id:'sacrificial-steel',fr:'Acier Sacrificiel',en:'Sacrificial Steel',group:'Critique',critChance:220,heavyDouble:true},
 {id:'true-steel',fr:'Acier Véritable',en:'True Steel',group:'Critique',critChance:120,heavyDouble:true},
 {id:'galvanized-steel',fr:'Acier Galvanisé',en:'Galvanized Steel',group:'Critique',critChance:110,heavyDouble:true},
 {id:'blood-rush',fr:'Coup de Sang',en:'Blood Rush',group:'Critique',bloodRush:40},
 {id:'weeping-wounds',fr:'Blessures Suintantes',en:'Weeping Wounds',group:'Statut',weeping:40},
 {id:'melee-prowess',fr:'Prouesse de Mêlée',en:'Melee Prowess',group:'Statut',status:90},
 {id:'drifting-contact',fr:'Contact Errant',en:'Drifting Contact',group:'Statut',status:40},
 {id:'north-wind',fr:'Vent du Nord',en:'North Wind',group:'Éléments',elem:{cold:90}},
 {id:'molten-impact',fr:'Impact Brûlant',en:'Molten Impact',group:'Éléments',elem:{heat:90}},
 {id:'shocking-touch',fr:'Toucher Choquant',en:'Shocking Touch',group:'Éléments',elem:{electricity:90}},
 {id:'primed-fever-strike',fr:'Frappe de Fièvre Accrue',en:'Primed Fever Strike',group:'Éléments',elem:{toxin:165}},
 {id:'fever-strike',fr:'Frappe de Fièvre',en:'Fever Strike',group:'Éléments',elem:{toxin:90}},
 {id:'vicious-frost',fr:'Gel Vicieux',en:'Vicious Frost',group:'Éléments',elem:{cold:60},status:60},
 {id:'volcanic-edge',fr:'Fil Volcanique',en:'Volcanic Edge',group:'Éléments',elem:{heat:60},status:60},
 {id:'voltaic-strike',fr:'Coup Voltaïque',en:'Voltaic Strike',group:'Éléments',elem:{electricity:60},status:60},
 {id:'virulent-scourge',fr:'Fléau Virulent',en:'Virulent Scourge',group:'Éléments',elem:{toxin:60},status:60},
 {id:'jagged-edge',fr:'Bord Dentelé',en:'Jagged Edge',group:'Physique',phys:{slash:150}},
 {id:'buzz-kill',fr:'Rabat-Joie',en:'Buzz Kill',group:'Physique',phys:{slash:180}},
 {id:'primed-heavy-trauma',fr:'Traumatisme Lourd Accru',en:'Primed Heavy Trauma',group:'Physique',phys:{impact:275}},
 {id:'collision-force',fr:'Force de Choc',en:'Collision Force',group:'Physique',phys:{impact:180},damage:60},
 {id:'sundering-strike',fr:'Frappe Fracassante',en:'Sundering Strike',group:'Physique',phys:{puncture:150}},
 {id:'rending-strike',fr:'Frappe Déchirante',en:'Rending Strike',group:'Physique',phys:{slash:90,puncture:110}},
 {id:'primed-fury',fr:'Furie Accrue',en:'Primed Fury',group:'Vitesse',speed:55},
 {id:'quickening',fr:'Accélération',en:'Quickening',group:'Vitesse',speed:40},
 {id:'fury',fr:'Furie',en:'Fury',group:'Vitesse',speed:30},
 {id:'gladiator-vice',fr:'Vice du Gladiateur',en:'Gladiator Vice',group:'Vitesse',speed:30},
 {id:'seismic-wave',fr:'Onde Sismique',en:'Seismic Wave',group:'Frappe au sol',slam:200}
];
const MOD_INDEX=Object.fromEntries(MODS.map(m=>[m.id,m]));
const MAX_MODS=8;

// Fragments d'Archonte : dégâts critiques de mêlée (Écarlate ; Violet doublé au-delà de 500 d'énergie max).
const SHARD_CRIT={red:[25,37.5],violet:[25,37.5]};
function shardCritDamage(s={}){
 const n=k=>num(s[k],0,5,0);
 const red=n('red')*SHARD_CRIT.red[0]+n('redTau')*SHARD_CRIT.red[1];
 let violet=n('violet')*SHARD_CRIT.violet[0]+n('violetTau')*SHARD_CRIT.violet[1];
 if(s.energyOver500)violet*=2;
 return {red,violet,total:red+violet,count:n('red')+n('redTau')+n('violet')+n('violetTau')};
}

function combineElements(order,pools){
 // order : éléments primaires dans l'ordre des mods, puis éléments innés de l'arme.
 const out={};const list=order.filter((k,i)=>order.indexOf(k)===i&&pools[k]>0);
 for(let i=0;i<list.length;i+=2){
  const a=list[i],b=list[i+1];
  if(!b){out[a]=(out[a]||0)+pools[a];break}
  const key=COMBOS[a+'+'+b]||COMBOS[b+'+'+a];
  out[key]=(out[key]||0)+pools[a]+pools[b];
 }
 return out;
}

function tiers(chance,mult){
 const c=Math.max(0,chance),t=Math.floor(c),up=c-t,res=[];
 if(1-up>1e-9)res.push({tier:t,probability:1-up,multiplier:1+t*(mult-1)});
 if(up>1e-9)res.push({tier:t+1,probability:up,multiplier:1+(t+1)*(mult-1)});
 return res;
}

function sumMods(ids,ctx){
 const t={damage:0,critChance:0,critDamage:0,bloodRush:0,weeping:0,status:0,speed:0,slam:0,heavyDamage:0,perStatus:0,phys:{},elemOrder:[],elem:{}};
 for(const id of ids.slice(0,MAX_MODS)){
  const m=MOD_INDEX[id];if(!m)continue;
  t.damage+=m.damage||0;t.critDamage+=m.critDamage||0;t.bloodRush+=m.bloodRush||0;t.weeping+=m.weeping||0;
  t.status+=m.status||0;t.speed+=m.speed||0;t.slam+=m.slam||0;t.heavyDamage+=m.heavyDamage||0;t.perStatus+=m.perStatus||0;
  t.critChance+=(m.critChance||0)*(m.heavyDouble&&ctx.heavy?2:1);
  for(const [k,v] of Object.entries(m.phys||{}))t.phys[k]=(t.phys[k]||0)+v;
  for(const [k,v] of Object.entries(m.elem||{})){t.elem[k]=(t.elem[k]||0)+v;t.elemOrder.push(k)}
 }
 return t;
}

/**
 * input = {
 *  attack:{damage:{impact:..}, chance(%), multiplier(×), status(%), slam:bool, heavy:bool},
 *  cadence (coups/s, facultatif), mods:[ids dans l'ordre], combo (1..12), statusCount,
 *  slamBonus (%, mods de Warframe ou autres), external (%, buffs multiplicatifs), falloff (0 centre … 1 bord),
 *  shards:{red,redTau,violet,violetTau,energyOver500}, enemy:{…}
 * }
 */
function simulate(input={}){
 const a=input.attack||{};
 const heavy=!!a.heavy, slam=!!a.slam;
 const combo=num(input.combo,1,12,1), statusCount=num(input.statusCount,0,20,0);
 const ids=Array.isArray(input.mods)?input.mods:[];
 const m=sumMods(ids,{heavy});
 const shards=shardCritDamage(input.shards);
 const enemy=enemyStats(input.enemy);

 // 1. Dégâts de base de l'attaque, par type.
 const base={};let total=0;
 for(const [k,v] of Object.entries(a.damage||{})){const n=num(v,0,1e9,0);if(n>0){base[k]=n;total+=n}}

 // 2. Bonus de dégâts de base (Point de Pression, Surcharge d'État…), plus Coup Mortel sur attaque lourde.
 const damageBonus=m.damage+m.perStatus*statusCount+(heavy?m.heavyDamage:0);
 const baseMult=1+damageBonus/100;

 // 3. Physique : multiplie le type déjà présent. Éléments : % du total de base, combinés dans l'ordre des mods.
 const typed={};
 for(const [k,v] of Object.entries(base)){
  if(PRIMARY.includes(k))continue;
  typed[k]=(typed[k]||0)+v*(1+(m.phys[k]||0)/100);
 }
 const pools={},order=[...m.elemOrder];
 for(const [k,v] of Object.entries(m.elem))pools[k]=(pools[k]||0)+total*v/100;
 for(const k of PRIMARY)if(base[k]){pools[k]=(pools[k]||0)+base[k];order.push(k)}
 for(const [k,v] of Object.entries(combineElements(order,pools)))typed[k]=(typed[k]||0)+v;
 for(const k of Object.keys(typed))typed[k]*=baseMult;

 // 4. Multiplicateurs séparés : frappe au sol, combo (attaques lourdes), atténuation de zone, buffs extérieurs.
 const slamBonus=slam?m.slam+num(input.slamBonus,0,100000,0):0;
 const slamMult=1+slamBonus/100;
 const comboMult=heavy?combo:1;
 const fall=num(input.falloff,0,1,0), edge=heavy?0.7:0.5;
 const falloffMult=slam?1-fall*(1-edge):1;
 const external=1+num(input.external,0,100000,0)/100;
 const extra=slamMult*comboMult*falloffMult*external;

 // 5. Critique et statut.
 const chance=num(a.chance,0,10000,0)*(1+(m.critChance+m.bloodRush*(combo-1))/100);
 const multiplier=num(a.multiplier,1,1000,1)*(1+(m.critDamage+shards.total)/100);
 const status=num(a.status,0,10000,0)*(1+(m.status+m.weeping*(combo-1))/100);
 const dist=tiers(chance/100,multiplier);
 const meanCrit=1+(chance/100)*(multiplier-1);
 const maxTier=dist.length?dist[dist.length-1].tier:0;
 const maxCrit=1+maxTier*(multiplier-1);

 // 6. Contre l'ennemi : faction, puis armure (santé uniquement).
 const f=enemy.faction;
 const rows=Object.entries(typed).map(([k,v])=>{
  const factor=f.weak.includes(k)?1.5:f.resist.includes(k)?0.5:1;
  const raw=v*extra;
  return {type:k,label:TYPE_LABELS[k]||k,raw,faction:factor,shield:raw*factor,health:raw*factor*(1-enemy.dr)};
 }).sort((x,y)=>y.raw-x.raw);
 const sum=key=>rows.reduce((s,r)=>s+r[key],0);
 const hit=sum('raw'),toShield=sum('shield'),toHealth=sum('health');

 const avgShield=toShield*meanCrit, avgHealth=toHealth*meanCrit;
 let hits=null;
 if(enemy.health+enemy.shield<=0)hits=0;
 else if(avgHealth>0&&(enemy.shield===0||avgShield>0))
  hits=Math.max(1,Math.ceil((enemy.shield>0?enemy.shield/avgShield:0)+enemy.health/avgHealth-1e-9));
 const cadence=num(input.cadence,0,100,null);
 const speed=cadence==null?null:cadence*(1+m.speed/100);
 const dps=speed&&!slam&&!heavy?hit*meanCrit*speed:null;
 const ttk=hits!=null&&speed&&!slam&&!heavy?hits/speed:null;

 return {
  base:{total,types:base},damageBonus,elementsOrder:order,
  multipliers:{base:baseMult,slam:slamMult,combo:comboMult,falloff:falloffMult,external},
  crit:{chance,multiplier,tiers:dist,mean:meanCrit,maxTier,max:maxCrit},status,shards,
  hit:{nonCrit:hit,average:hit*meanCrit,max:hit*maxCrit},
  vsEnemy:{nonCrit:toHealth,average:avgHealth,max:toHealth*maxCrit,shieldAverage:avgShield},
  rows,enemy,hits,speed,dps,ttk,modsCount:Math.min(MAX_MODS,ids.length),modsIgnored:Math.max(0,ids.length-MAX_MODS)
 };
}

function attacksFor(id,damageData,modesData){
 const d=damageData?.[id];if(!d?.attacks?.length)return [];
 const modes=modesData?.[id]||[];
 return d.attacks.map((at,i)=>{
  const mode=modes.find(x=>x.raw===at.raw);
  const raw=String(at.raw||'');
  return {key:'a'+i,label:at.name||raw,raw,damage:at.damage||{},kind:at.kind||'',radius:at.radius??null,
   chance:mode?.chance??null,multiplier:mode?.multiplier??null,status:mode?.status??null,
   slam:/slam/i.test(raw),heavy:/heavy/i.test(raw)};
 });
}

return {simulate,enemyStats,armorDR,curve,combineElements,shardCritDamage,attacksFor,tiers,MODS,MOD_INDEX,MAX_MODS,FACTIONS,TYPE_LABELS,PRIMARY,COMBOS};
});
