/* Simulateur de build (mêlée) : moteur de calcul pur, sans DOM. Données publiques uniquement. */
(function(root,factory){const E=factory();if(typeof module==='object'&&module.exports)module.exports=E;else root.CodexSimEngine=E})(typeof window==='object'?window:globalThis,function(){
'use strict';

const PRIMARY=['heat','cold','electricity','toxin'];
const COMBOS={'heat+cold':'blast','heat+electricity':'radiation','heat+toxin':'gas','cold+electricity':'magnetic','cold+toxin':'viral','electricity+toxin':'corrosive'};
const TYPE_LABELS={impact:'Impact',puncture:'Perforation',slash:'Tranchant',heat:'Feu',cold:'Glace',electricity:'Électricité',toxin:'Poison',blast:'Explosion',radiation:'Radiations',gas:'Gaz',magnetic:'Magnétique',viral:'Viral',corrosive:'Corrosif',void:'Néant',tau:'Tau',true:'Dégâts purs'};
const EN_TYPES={Impact:'impact',Puncture:'puncture',Slash:'slash',Heat:'heat',Cold:'cold',Electricity:'electricity',Toxin:'toxin',Blast:'blast',Radiation:'radiation',Gas:'gas',Magnetic:'magnetic',Viral:'viral',Corrosive:'corrosive',Tau:'tau'};
const MAX_MODS=8;
const ARCANE_TYPE='Melee Arcane';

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
 sentient:{label:'Sentient',weak:['cold','radiation'],resist:['corrosive'],health:'unaffiliated',shield:'grineer'},
 murmur:{label:'Murmure',weak:['electricity','radiation'],resist:['viral'],health:'unaffiliated',shield:'grineer'},
 narmer:{label:'Narmer',weak:['slash','toxin'],resist:['magnetic'],health:'grineer',shield:'grineer'},
 anarch:{label:'Anarques',weak:['impact','electricity'],resist:['radiation'],health:'corrupted',shield:'corrupted'},
 zariman:{label:'Zariman (Thrax)',weak:['void'],resist:[],health:'unaffiliated',shield:'grineer'},
 neutral:{label:'Neutre (aucune faiblesse)',weak:[],resist:[],health:'unaffiliated',shield:'grineer'}
};
// Mods de faction (Châtie-…) : mot du texte officiel → factions concernées.
const FACTION_WORDS={Grineer:['grineer','kuva'],Corpus:['corpus','amalgam'],Infested:['infested','deimos'],Murmur:['murmur'],Orokin:['orokin'],Sentients:['sentient']};

// Échelle des ennemis (wiki Warframe, « Enemy Level Scaling ») : q = niveau − niveau de base,
// courbe basse f1 et haute f2, raccord progressif entre q = 70 et q = 80 (45 à 50 pour la Garde renforcée).
const HEALTH={
 grineer:[q=>0.015*q**2.12,q=>10.7332*q**0.72],
 corpus:[q=>0.015*q**2.12,q=>13.4165*q**0.55],
 infested:[q=>0.0225*q**2.12,q=>16.0998*q**0.72],
 corrupted:[q=>0.015*q**2.1,q=>10.7332*q**0.685],
 unaffiliated:[q=>0.015*q**2,q=>10.7332*q**0.5],
 techrot:[q=>0.02*q**2.12,q=>15.0998*q**0.7]
};
const SHIELD={
 grineer:[q=>0.02*q**1.75,q=>1.6*q**0.75],
 corpus:[q=>0.02*q**1.76,q=>2*q**0.76],
 corrupted:[q=>0.02*q**1.75,q=>2*q**0.75],
 techrot:[q=>0.02*q**1.76,q=>3.5*q**0.76]
};
const ARMOR=[q=>0.005*q**1.75,q=>0.4*q**0.75];
const OVERGUARD=[q=>0.0015*q**4,q=>260*q**0.9];
const ARMOR_CAP=2700;

// Cibles préremplies : valeurs de base des fiches du wiki officiel (wiki.warframe.com), relevées le 19/12/2026.
const SPECTRAL='Forme physique. La forme spectrale (40 % de la santé) ne se blesse qu’aux dégâts de Néant : elle n’est pas simulée.';
const ENEMIES=[
 {id:'thrax-centurion',label:'Thrax Centurion',faction:'zariman',baseLevel:1,health:3600,shield:0,armor:200,overguard:15,note:SPECTRAL},
 {id:'thrax-legatus',label:'Thrax Legatus',faction:'zariman',baseLevel:1,health:3200,shield:0,armor:200,overguard:10,note:SPECTRAL}
];

const num=(v,min,max,def)=>{if(v==null||v==='')return def;const n=typeof v==='number'?v:Number(String(v).replace(',','.').replace(/\s/g,''));return Number.isFinite(n)?Math.min(max,Math.max(min,n)):def};
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

function curve(pair,q,lo=70,hi=80){
 if(q<=0)return 1;
 const a=pair[0](q),b=pair[1](q),t=Math.min(1,Math.max(0,(q-lo)/(hi-lo))),s=t*t*(3-2*t);
 return 1+a+(b-a)*s;
}
function armorDR(armor){
 if(!(armor>0))return 0;
 return armor<=ARMOR_CAP?0.9*Math.sqrt(armor/ARMOR_CAP):armor/(armor+300);
}
/** Statistiques de l'ennemi au niveau demandé. La Route de l'Acier multiplie santé et boucliers par 2,5 (pas l'armure). */
function enemyStats(e={}){
 const key=FACTIONS[e.faction]?e.faction:'grineer',f=FACTIONS[key];
 const baseLevel=num(e.baseLevel,1,9999,1),level=num(e.level,1,9999,baseLevel),q=Math.max(0,level-baseLevel);
 const sp=!!e.steelPath;
 const baseHealth=num(e.health,0,1e9,0),baseShield=num(e.shield,0,1e9,0),baseArmor=num(e.armor,0,1e6,0),baseOverguard=num(e.overguard,0,1e9,0);
 const health=baseHealth*curve(HEALTH[f.health]||HEALTH.grineer,q)*(sp?2.5:1);
 const shield=baseShield*curve(SHIELD[f.shield]||SHIELD.grineer,q)*(sp?2.5:1);
 const overguard=baseOverguard*curve(OVERGUARD,level-1,45,50);
 let armor=baseArmor>0?Math.min(ARMOR_CAP,Math.max(200,baseArmor*curve(ARMOR,q))):0;
 armor*=1-num(e.armorStrip,0,100,0)/100;
 return {factionKey:key,faction:f,level,q,health,shield,overguard,armor,dr:armorDR(armor),steelPath:sp};
}

/* ── Mods : lecture du texte officiel (levelsEn) de build-data ─────────────────────────────── */
const N='([+-]?\\d+(?:\\.\\d+)?)';
const rule=(src,fn)=>[new RegExp('^'+src+'$'),fn];
const stack=sk=>(v,n)=>({k:'stack',sk,v:+v,max:+n});
const RULES=[
 rule(N+'% Melee Damage',v=>({k:'damage',v:+v})),
 rule(N+'% Melee Damage per Status Type affecting the target',v=>({k:'perStatus',v:+v})),
 rule(N+'% Melee Damage on Heavy Attack',v=>({k:'heavyDamage',v:+v})),
 rule(N+'% Critical Chance \\(x2 for Heavy Attacks\\)',v=>({k:'critChance',v:+v,heavyDouble:true})),
 rule(N+'% Critical Chance',v=>({k:'critChance',v:+v})),
 rule(N+'% Critical Chance stacks with Combo Multiplier',v=>({k:'bloodRush',v:+v})),
 rule(N+'% Critical Damage',v=>({k:'critDamage',v:+v})),
 rule(N+'% Status Chance',v=>({k:'status',v:+v})),
 rule(N+'% Status Chance per Combo Multiplier',v=>({k:'weeping',v:+v})),
 rule(N+'% Attack Speed',v=>({k:'speed',v:+v})),
 rule(N+'% Slam Attack Damage',v=>({k:'slam',v:+v})),
 rule(N+'% Heavy Attack Efficiency',v=>({k:'heavyEff',v:+v})),
 rule(N+' Initial Combo',v=>({k:'initialCombo',v:+v})),
 rule(N+' Range',v=>({k:'range',v:+v})),
 rule(N+'% (Impact|Puncture|Slash)',(v,t)=>({k:'phys',t:EN_TYPES[t],v:+v})),
 rule(N+'% (Heat|Cold|Electricity|Toxin)',(v,t)=>({k:'elem',t:EN_TYPES[t],v:+v})),
 rule(N+'% (Blast|Radiation|Gas|Magnetic|Viral|Corrosive|Tau)(?: Damage)?',(v,t)=>({k:'combined',t:EN_TYPES[t],v:+v})),
 rule('x(\\d+(?:\\.\\d+)?) Damage to (Grineer|Corpus|Infested|Murmur|Orokin|Sentients)',(v,t)=>({k:'faction',t,v:+v})),
 rule('On Melee Kill:\\n'+N+'% Critical Damage for \\d+s\\. Stacks up to (\\d+)x\\.',stack('critDamage')),
 rule('On Melee Kill:\\n'+N+'% Status Chance for \\d+s\\. Stacks up to (\\d+)x\\.',stack('status')),
 rule('On Melee Kill:\\n'+N+'% Attack Speed for \\d+s\\. Stacks up to (\\d+)x\\.',stack('speed')),
 rule('On Melee Kill:\\n'+N+' Initial Combo for \\d+s\\. Stacks up to (\\d+)x\\.',stack('initialCombo'))
];
function parseLine(line){
 const s=String(line??'').trim();
 for(const [re,fn] of RULES){const m=re.exec(s);if(m)return fn(...m.slice(1))}
 return null;
}
const clampRank=(mod,rank)=>Math.round(num(rank,0,mod.max??0,mod.max??0));
/** Lignes d'un mod à un rang : texte français affiché, effet reconnu (ou null si la ligne n'entre pas dans le calcul). */
function modLines(mod,rank){
 if(!mod)return [];
 const r=clampRank(mod,rank),en=mod.levelsEn?.[r]||[],fr=mod.levels?.[r]||[];
 if(!en.length)return fr.map(line=>({en:'',fr:line,fx:null}));
 return en.map((line,i)=>({en:line,fr:fr.length===en.length?fr[i]:line,fx:parseLine(line)}));
}
function maxStacks(mod){
 let n=0;for(const l of modLines(mod,mod?.max))if(l.fx?.k==='stack')n=Math.max(n,l.fx.max);
 return n;
}

// Riven : statistiques saisies à la main. Le pourcentage de faction se lit comme en jeu (45 → ×1,45).
const RIVEN_STATS={
 damage:{label:'Dégâts de mêlée',unit:'%',fx:v=>({k:'damage',v})},
 // DE Rising Tide 26.1: melee Riven critical chance is doubled on heavy attacks.
 critChance:{label:'Chance critique (×2 en attaque lourde)',unit:'%',fx:v=>({k:'critChance',v,heavyDouble:true})},
 critDamage:{label:'Dégâts critiques',unit:'%',fx:v=>({k:'critDamage',v})},
 speed:{label:'Vitesse d’attaque',unit:'%',fx:v=>({k:'speed',v})},
 status:{label:'Chance de statut',unit:'%',fx:v=>({k:'status',v})},
 heat:{label:'Feu',unit:'%',fx:v=>({k:'elem',t:'heat',v})},
 cold:{label:'Glace',unit:'%',fx:v=>({k:'elem',t:'cold',v})},
 electricity:{label:'Électricité',unit:'%',fx:v=>({k:'elem',t:'electricity',v})},
 toxin:{label:'Poison',unit:'%',fx:v=>({k:'elem',t:'toxin',v})},
 impact:{label:'Impact',unit:'%',fx:v=>({k:'phys',t:'impact',v})},
 puncture:{label:'Perforation',unit:'%',fx:v=>({k:'phys',t:'puncture',v})},
 slash:{label:'Tranchant',unit:'%',fx:v=>({k:'phys',t:'slash',v})},
 slam:{label:'Dégâts de frappe au sol',unit:'%',fx:v=>({k:'slam',v})},
 heavyEff:{label:'Efficacité d’attaque lourde',unit:'%',fx:v=>({k:'heavyEff',v})},
 initialCombo:{label:'Combo initial',unit:'',fx:v=>({k:'initialCombo',v})},
 range:{label:'Portée',unit:'m',fx:v=>({k:'range',v})},
 grineer:{label:'Dégâts aux Grineer',unit:'%',fx:v=>({k:'faction',t:'Grineer',v:Math.max(0,1+v/100)})},
 corpus:{label:'Dégâts aux Corpus',unit:'%',fx:v=>({k:'faction',t:'Corpus',v:Math.max(0,1+v/100)})},
 infested:{label:'Dégâts aux Infestés',unit:'%',fx:v=>({k:'faction',t:'Infested',v:Math.max(0,1+v/100)})}
};
const RIVEN_MAX_LINES=4;
function rivenEffects(stats){
 const out=[];
 for(const s of (Array.isArray(stats)?stats:[]).slice(0,RIVEN_MAX_LINES)){
  const def=RIVEN_STATS[s?.stat],v=num(s?.value,-10000,10000,null);
  if(def&&v!=null&&v!==0)out.push(def.fx(v));
 }
 return out;
}

/** Effets d'un emplacement : {mod, rank, stacks} ou {riven:[{stat,value}]}. Les cumuls « sur élimination » sont déjà multipliés. */
function slotEffects(slot){
 if(!slot)return [];
 if(slot.riven)return rivenEffects(slot.riven);
 if(!slot.mod)return [];
 const out=[];
 for(const l of modLines(slot.mod,slot.rank)){
  if(!l.fx)continue;
  if(l.fx.k==='stack'){const n=Math.round(num(slot.stacks,0,l.fx.max,l.fx.max));if(n>0)out.push({k:l.fx.sk,v:l.fx.v*n})}
  else out.push(l.fx);
 }
 return out;
}

const CATEGORY_ORDER=['slam','damage','crit','element','physical','status','speed','combo','faction'];
const CATEGORY_OF={slam:'slam',damage:'damage',perStatus:'damage',heavyDamage:'damage',critChance:'crit',bloodRush:'crit',critDamage:'crit',elem:'element',combined:'element',phys:'physical',status:'status',weeping:'status',speed:'speed',heavyEff:'combo',initialCombo:'combo',faction:'faction'};
const CATEGORY_LABELS={slam:'Frappe au sol',damage:'Dégâts',crit:'Critique',element:'Éléments',physical:'Physique',status:'Statut',speed:'Vitesse',combo:'Combo',faction:'Faction',utility:'Autres'};
function category(mod){
 const found=new Set();
 for(const l of modLines(mod,mod?.max)){const k=l.fx?.k==='stack'?l.fx.sk:l.fx?.k;if(k&&CATEGORY_OF[k])found.add(CATEGORY_OF[k])}
 return CATEGORY_ORDER.find(c=>found.has(c))||'utility';
}

// Compatibilité : mods de mêlée généraux, de famille d'armes ou propres à une arme, postures de la bonne famille.
// Les mods de griffes et les postures des compagnons (texte « Claws ») sont exclus.
const COMPANION_COMPAT=['claws','kavat claws','kubrow claws','helminth claws'];
const CLASS_PLURAL={sword:'swords',polearm:'polearms',nikana:'nikanas',fist:'fists',dagger:'daggers',whip:'whips',tonfa:'tonfas',scythe:'scythes',machete:'machetes',hammer:'hammers',glaive:'glaives',warfan:'warfans',staff:'staves',rapier:'rapiers'};
function compatible(mod,weapon,kind='mod'){
 if(!mod||!weapon)return false;
 const c=norm(mod.compat),cl=norm(weapon.class),sameClass=c===cl||c===CLASS_PLURAL[cl];
 if(kind==='stance')return mod.type==='STANCE'&&!/ Posture$/.test(mod.en||'')&&sameClass;
 if(mod.type!=='MELEE'||mod.bonus)return false;
 if(kind==='exilus'&&!mod.exilus)return false;
 if(c==='melee')return true;
 if(COMPANION_COMPAT.includes(c))return false;
 if(c==='thrown melee')return cl==='glaive';
 return sameClass||c===norm(weapon.en)||c===norm(weapon.family);
}
// Deux mods d'une même famille ne se cumulent pas (champ « group » des données, plus les variantes galvanisées).
const EXTRA_GROUPS=[['Galvanized Reflex','Reflex Coil'],['Galvanized Elementalist','Melee Elementalist']];
function conflicts(a,b){
 if(!a||!b)return false;
 if(a.en===b.en)return true;
 if(a.group&&a.group===b.group)return true;
 return EXTRA_GROUPS.some(g=>g.includes(a.en)&&g.includes(b.en));
}

// Sets : bonus qui dépendent du nombre de mods du set, y compris ceux portés par la Warframe.
const SACRIFICIAL=['Sacrificial Pressure','Sacrificial Steel'];
const GLADIATOR_MELEE=['Gladiator Might','Gladiator Rush','Gladiator Vice'];
const NIRA_MELEE=["Nira's Contempt"];
const SETS={
 gladiator:{perMod:10,warframeMax:3,warframe:['Gladiator Aegis','Gladiator Finesse','Gladiator Resolve']},
 nira:{perMod:150,warframeMax:2,warframe:["Nira's Anguish","Nira's Hatred"]},
 sacrificial:{factor:1.25}
};

function aggregate(slots,opt={}){
 // Reject duplicate mods/families before applying damage or counting sets.
 // Main slots have priority when importing a legacy configuration.
 const main=[],seen=[];
 const keep=s=>{
  if(!s||(!s.mod&&!s.riven))return false;
  if(seen.some(other=>s.riven?!!other.riven:conflicts(s.mod,other.mod)))return false;
  seen.push(s);return true;
 };
 for(const slot of (Array.isArray(slots)?slots:[]).slice(0,MAX_MODS))if(keep(slot))main.push(slot);
 const used=keep(opt.exilus)?main.concat([opt.exilus]):main;
 const names=used.map(s=>s?.mod?.en||'');
 const sacrificial=SACRIFICIAL.every(n=>names.includes(n));
 const gladiator=names.filter(n=>GLADIATOR_MELEE.includes(n)).length+Math.round(num(opt.gladiator,0,SETS.gladiator.warframeMax,0));
 const nira=names.filter(n=>NIRA_MELEE.includes(n)).length+Math.round(num(opt.nira,0,SETS.nira.warframeMax,0));
 const t={damage:0,perStatus:0,heavyDamage:0,critChance:0,rivenCritChance:0,bloodRush:0,critDamage:0,status:0,weeping:0,speed:0,slam:0,heavyEff:0,initialCombo:0,range:0,
  phys:{},elem:[],combined:{},faction:{},sets:{sacrificial,gladiator,nira},count:main.filter(Boolean).length};
 for(const s of used){
  const boost=sacrificial&&SACRIFICIAL.includes(s?.mod?.en)?SETS.sacrificial.factor:1;
  for(const f of slotEffects(s)){
   if(f.k==='phys')t.phys[f.t]=(t.phys[f.t]||0)+f.v;
   else if(f.k==='elem')t.elem.push([f.t,f.v]);
   else if(f.k==='combined')t.combined[f.t]=(t.combined[f.t]||0)+f.v;
   else if(f.k==='faction')t.faction[f.t]=(t.faction[f.t]||1)*(1+(f.v-1)*boost);
   else if(f.k==='critChance'){
    const v=f.v*boost*(opt.heavy&&f.heavyDouble?2:1);
    t.critChance+=v;if(s.riven)t.rivenCritChance+=v;
   }
   else if(f.k==='damage')t.damage+=f.v*boost;
   else if(typeof t[f.k]==='number')t[f.k]+=f.v;
  }
 }
 t.bloodRush+=SETS.gladiator.perMod*gladiator;
 t.slam+=SETS.nira.perMod*nira;
 return t;
}

// Fragments d'Archonte : dégâts critiques de mêlée (Écarlate ; Violet doublé au-delà de 500 d'énergie max).
const SHARD_CRIT={red:[25,37.5],violet:[25,37.5]};
function shardCritDamage(s={}){
 const n=k=>Math.trunc(num(s[k],0,5,0));
 const count=n('red')+n('redTau')+n('violet')+n('violetTau');
 // Do not guess which shards the player meant to keep in an invalid build.
 if(count>5)return {red:0,violet:0,total:0,count};
 const red=n('red')*SHARD_CRIT.red[0]+n('redTau')*SHARD_CRIT.red[1];
 let violet=n('violet')*SHARD_CRIT.violet[0]+n('violetTau')*SHARD_CRIT.violet[1];
 if(s.energyOver500)violet*=2;
 return {red,violet,total:red+violet,count};
}

function combineElements(order,pools){
 // order : éléments primaires dans l'ordre des emplacements, puis éléments innés de l'arme.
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
// Combo : +1 au multiplicateur tous les 20 coups, ×12 à 220 coups. Exceptions (wiki, « Melee Combo ») :
// Venka Prime ×13 à 240 coups ; Dex Nikana un palier tous les 11 coups, ×11 à 110 coups.
const COMBO_STEP=20;
const comboMax=weapon=>weapon?.en==='Venka Prime'?13:weapon?.en==='Dex Nikana'?11:12;
const comboStep=weapon=>weapon?.en==='Dex Nikana'?11:COMBO_STEP;
const comboTier=(count,max=12,step=COMBO_STEP)=>Math.min(max,1+Math.floor(Math.max(0,count)/step));
const HEAVY_EFF_CAP=90;

/**
 * input = {
 *  attack:{damage:{impact:..}, chance(%), multiplier(×), status(%), slam:bool, heavy:bool},
 *  cadence (coups/s, facultatif), range (m, facultatif),
 *  slots:[{mod,rank,stacks}|{riven:[…]}|null] dans l'ordre des emplacements, exilus:{mod,rank} (facultatif),
 *  combo (1..12), comboMax, comboStep (coups par palier), statusCount, nira et gladiator (mods du set portés par la Warframe),
 *  slamBonus (%), external (%, buffs multiplicatifs), falloff (0 centre … 1 bord),
 *  shards:{red,redTau,violet,violetTau,energyOver500}, enemy:{faction,level,baseLevel,health,shield,armor,overguard,armorStrip,steelPath}
 * }
 */
function simulate(input={}){
 const a=input.attack||{};
 const heavy=!!a.heavy,slam=!!a.slam;
 const statusCount=num(input.statusCount,0,20,0);
 const t=aggregate(input.slots,{heavy,gladiator:input.gladiator,nira:input.nira,exilus:input.exilus});
 const shards=shardCritDamage(input.shards);
 const enemy=enemyStats(input.enemy);

 // Combo : le combo initial des mods fixe un plancher.
 const cMax=Math.round(num(input.comboMax,1,13,12)),cStep=num(input.comboStep,1,100,COMBO_STEP);
 const comboInput=Math.round(num(input.combo,1,cMax,1));
 const initialCombo=Math.max(0,t.initialCombo);
 const comboMin=comboTier(initialCombo,cMax,cStep);
 const combo=Math.max(comboInput,comboMin);
 const heavyEff=Math.min(HEAVY_EFF_CAP,Math.max(0,t.heavyEff));
 const retainedCount=Math.max(initialCombo,Math.floor((combo-1)*cStep*heavyEff/100));
 const retained=comboTier(retainedCount,cMax,cStep);

 // 1. Dégâts de base de l'attaque, par type.
 const base={};let total=0;
 for(const [k,v] of Object.entries(a.damage||{})){const n=num(v,0,1e9,0);if(n>0){base[k]=n;total+=n}}

 // 2. Bonus de dégâts de base (Point de Pression, Surcharge d'État…), plus Coup Mortel sur attaque lourde.
 const damageBonus=t.damage+t.perStatus*statusCount+(heavy?t.heavyDamage:0);
 const baseMult=Math.max(0,1+damageBonus/100);

 // 3. Physique : multiplie le type déjà présent. Éléments : % du total de base, combinés dans l'ordre des emplacements.
 const typed={};
 for(const [k,v] of Object.entries(base)){
  if(PRIMARY.includes(k))continue;
  typed[k]=(typed[k]||0)+v*Math.max(0,1+(t.phys[k]||0)/100);
 }
 const pools={},order=[];
 for(const [k,v] of t.elem){pools[k]=(pools[k]||0)+total*v/100;order.push(k)}
 for(const k of PRIMARY)if(base[k]){pools[k]=(pools[k]||0)+base[k];order.push(k)}
 for(const [k,v] of Object.entries(combineElements(order,pools)))typed[k]=(typed[k]||0)+v;
 for(const [k,v] of Object.entries(t.combined))typed[k]=(typed[k]||0)+total*v/100;
 for(const k of Object.keys(typed)){typed[k]*=baseMult;if(!(typed[k]>0))delete typed[k]}

 // 4. Multiplicateurs séparés : frappe au sol, combo (attaques lourdes), atténuation de zone, buffs, mods de faction.
 const slamBonus=slam?t.slam+num(input.slamBonus,0,100000,0):0;
 const slamMult=1+slamBonus/100;
 const comboMult=heavy?combo:1;
 const fall=num(input.falloff,0,1,0),edge=heavy?0.7:0.5;
 const falloffMult=slam?1-fall*(1-edge):1;
 const external=1+num(input.external,0,100000,0)/100;
 let factionMult=1;
 for(const [word,mult] of Object.entries(t.faction))if(FACTION_WORDS[word]?.includes(enemy.factionKey))factionMult*=mult;
 const extra=slamMult*comboMult*falloffMult*external*factionMult;

 // 5. Critique et statut.
 const baseChance=num(a.chance,0,10000,0),baseMultiplier=num(a.multiplier,1,1000,1),baseStatus=num(a.status,0,10000,0);
 const chance=Math.max(0,baseChance*(1+(t.critChance+t.bloodRush*(combo-1))/100));
 const multiplier=Math.max(1,baseMultiplier*(1+(t.critDamage+shards.total)/100));
 const status=Math.max(0,baseStatus*(1+(t.status+t.weeping*(combo-1))/100));
 const dist=tiers(chance/100,multiplier);
 const meanCrit=1+(chance/100)*(multiplier-1);
 const minTier=dist.length?dist[0].tier:0,maxTier=dist.length?dist[dist.length-1].tier:0;
 const minCrit=1+minTier*(multiplier-1),maxCrit=1+maxTier*(multiplier-1);

 // 6. Contre l'ennemi : faiblesse de faction puis armure sur la santé ; la Garde renforcée ignore les deux.
 const f=enemy.faction;
 const rows=Object.entries(typed).map(([k,v])=>{
  const factor=f.weak.includes(k)?1.5:f.resist.includes(k)?0.5:1;
  const raw=v*extra;
  return {type:k,label:TYPE_LABELS[k]||k,raw,faction:factor,shield:raw*factor,health:raw*factor*(1-enemy.dr)};
 }).sort((x,y)=>y.raw-x.raw);
 const sum=key=>rows.reduce((s,r)=>s+r[key],0);
 const hit=sum('raw'),toShield=sum('shield'),toHealth=sum('health');

 const hitsFor=crit=>{
  if(enemy.health+enemy.shield+enemy.overguard<=0)return 0;
  if(!(toHealth*crit>0))return null;
  if(enemy.shield>0&&!(toShield*crit>0))return null;
  const n=(enemy.overguard>0?enemy.overguard/(hit*crit):0)+(enemy.shield>0?enemy.shield/(toShield*crit):0)+enemy.health/(toHealth*crit);
  return Math.max(1,Math.ceil(n-1e-9));
 };
 const hits=hitsFor(meanCrit);
 const hitsRange=hits==null?null:[hitsFor(maxCrit),hitsFor(minCrit)];
 const cadence=num(input.cadence,0,100,null);
 const speed=cadence==null?null:Math.max(0,cadence*(1+t.speed/100));
 const baseRange=num(input.range,0,100,null);
 const steady=!slam&&!heavy;
 const dps=speed&&steady?hit*meanCrit*speed:null;
 const ttk=hits!=null&&speed&&steady?hits/speed:null;

 return {
  base:{total,types:base,chance:baseChance,multiplier:baseMultiplier,status:baseStatus,cadence,range:baseRange},
  totals:t,damageBonus,slamBonus,elementsOrder:order,
  combo:{input:comboInput,effective:combo,min:comboMin,max:cMax,initial:initialCombo,heavyEff,retained},
  multipliers:{base:baseMult,slam:slamMult,combo:comboMult,falloff:falloffMult,external,faction:factionMult},
  crit:{chance,multiplier,tiers:dist,mean:meanCrit,minTier,maxTier,min:minCrit,max:maxCrit},status,shards,
  range:baseRange==null?null:Math.max(0,baseRange+t.range),
  hit:{nonCrit:hit,average:hit*meanCrit,max:hit*maxCrit},
  vsEnemy:{nonCrit:toHealth,average:toHealth*meanCrit,max:toHealth*maxCrit,shieldAverage:toShield*meanCrit,overguardAverage:hit*meanCrit},
  rows,enemy,hits,hitsRange,speed,dps,ttk
 };
}

/**
 * Détail de la chance critique, en points de pourcentage : base de l'arme, mods, bonus liés au combo, Riven.
 * without : même build, emplacement du Riven laissé vide. byCombo : la chance à chaque palier de combo.
 * next : palier suivant à garantir, avec ce qu'il faudrait ajouter à la ligne « Chance critique » du Riven.
 */
function critDetail(input={}){
 const r=simulate(input),t=r.totals,base=r.base.chance,heavy=!!input.attack?.heavy;
 const slots=Array.isArray(input.slots)?input.slots:[],hasRiven=slots.some(s=>s?.riven);
 const parts={base,mods:base*(t.critChance-t.rivenCritChance)/100,combo:base*t.bloodRush*(r.combo.effective-1)/100,riven:base*t.rivenCritChance/100};
 const tier=Math.floor(r.crit.chance/100+1e-9)+1,missing=tier*100-r.crit.chance;
 const byCombo=[];
 for(let c=1;c<=r.combo.max;c++){
  const x=simulate({...input,combo:c});
  byCombo.push({combo:c,chance:x.crit.chance,effective:x.combo.effective});
 }
 return {result:r,parts,hasRiven,without:hasRiven?simulate({...input,slots:slots.map(s=>s?.riven?null:s)}):null,
  byCombo,comboMatters:t.bloodRush!==0&&base>0,
  next:{tier,missing,rivenStat:base>0?missing/base*100/(heavy?2:1):null}};
}

/**
 * Le même calcul que simulate(), déroulé : chaque étape multiplie le résultat de la précédente.
 * {key, factor, value} ; la dernière valeur est le dégât moyen sur la santé de la cible.
 */
function calcSteps(input={}){
 const r=simulate(input),m=r.multipliers,out=[{key:'base',factor:null,value:r.base.total}];
 const rest=m.base*m.slam*m.combo*m.falloff*m.external*m.faction;
 let value=r.base.total;
 const step=(key,factor)=>{value*=factor;out.push({key,factor,value})};
 step('types',value>0&&rest>0?r.hit.nonCrit/rest/value:1);
 step('damage',m.base);
 if(input.attack?.slam){step('slam',m.slam);if(m.falloff!==1)step('falloff',m.falloff)}
 if(input.attack?.heavy)step('combo',m.combo);
 if(m.external!==1)step('external',m.external);
 if(m.faction!==1)step('faction',m.faction);
 step('crit',r.crit.mean);
 const weak=r.hit.average>0?r.vsEnemy.shieldAverage/r.hit.average:1;
 if(Math.abs(weak-1)>1e-9)step('weakness',weak);
 step('armor',1-r.enemy.dr);
 return {result:r,steps:out};
}

// Plages d'un Riven de mêlée au rang 8 : correspondance avec les traits de riven-calcul (famille « Mêlée / Zaw »).
const RIVEN_CALC={damage:'damage',critChance:'crit',critDamage:'critd',speed:'rate',status:'status',heat:'heat',cold:'cold',electricity:'electric',toxin:'toxin',impact:'impact',puncture:'puncture',slash:'slash',slam:'slam',heavyEff:'heavyEff',initialCombo:'combo',range:'range',grineer:'grineer',corpus:'corpus',infested:'infested'};
const RIVEN_MELEE=4,RIVEN_RANK=8;
/** Configuration déduite des signes saisis : {id, pos, neg}, ou null si aucun Riven ne peut avoir ces lignes. */
function rivenLayout(stats){
 const values=(Array.isArray(stats)?stats:[]).map(s=>num(s?.value,-10000,10000,0));
 const neg=values.filter(v=>v<0).length,pos=values.length-neg;
 if(neg>1||pos>3)return null;
 const p=Math.max(2,pos);
 return {id:''+p+neg,pos:p,neg};
}
/** Plage en jeu d'une ligne du Riven, dans l'unité de RIVEN_STATS (les factions passent de ×1,45 à 45 %). */
function rivenRange(stats,index,calc){
 const layout=rivenLayout(stats),s=stats?.[index],id=RIVEN_CALC[s?.stat];
 if(!calc||!layout||!id)return null;
 const r=calc.range(id,RIVEN_MELEE,layout.id,RIVEN_RANK,num(s.value,-10000,10000,0)<0);
 if(!r)return null;
 const conv=x=>r.unit==='×'?(x-1)*100:x;
 return {min:conv(r.min),max:conv(r.max)};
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

// Mods conseillés par type d'attaque (noms officiels anglais des données), du plus au moins prioritaire.
const RECOMMENDED={
 normal:['Primed Pressure Point','Condition Overload','Galvanized Steel','Blood Rush','Weeping Wounds','Organ Shatter','Sacrificial Steel','Primed Fever Strike','Vicious Frost','Voltaic Strike','Virulent Scourge','Volcanic Edge','Primed Fury','Berserker Fury','Gladiator Might','Primed Reach'],
 slam:['Seismic Wave','Primed Pressure Point','Galvanized Steel','Blood Rush','Galvanized Reflex','Focus Energy','Primed Fever Strike','North Wind','Organ Shatter','Sacrificial Steel','Shocking Touch','Vicious Frost','Voltaic Strike','Virulent Scourge','Condition Overload','Gladiator Might','Primed Heavy Trauma'],
 heavy:['Primed Pressure Point','Killing Blow','Galvanized Steel','Sacrificial Steel','Blood Rush','Organ Shatter','Amalgam Organ Shatter','Galvanized Reflex','Focus Energy','Reflex Coil','Corrupt Charge','Focus Radon','Primed Fever Strike','Condition Overload','Gladiator Might'],
 heavySlam:['Seismic Wave','Primed Pressure Point','Galvanized Steel','Blood Rush','Galvanized Reflex','Focus Energy','Primed Fever Strike','North Wind','Killing Blow','Sacrificial Steel','Organ Shatter','Corrupt Charge','Reflex Coil','Focus Radon','Shocking Touch','Condition Overload']
};
const attackKind=a=>a?.slam?(a.heavy?'heavySlam':'slam'):a?.heavy?'heavy':'normal';
const recommended=a=>RECOMMENDED[attackKind(a)];

// Builds d'exemple (noms officiels anglais). Le premier reprend un build de frappe au sol lourde partagé sur Overframe.
const EXAMPLES=[
 {id:'revenant-slam',label:'Revenant SLAM (Hate)',weapon:'Hate',attack:'heavySlam',
  mods:['Galvanized Steel','Primed Pressure Point','Blood Rush','Seismic Wave','Galvanized Reflex','Focus Energy','Primed Fever Strike','North Wind'],
  stance:'Reaping Spiral',exilus:'Dispatch Overdrive',arcane:'Melee Crescendo',
  nira:2,shards:{violetTau:3,energyOver500:true},combo:12,
  enemy:{preset:'thrax-centurion',level:155,steelPath:true}},
 {id:'combo',label:'Critique au combo',attack:'normal',
  mods:['Primed Pressure Point','Condition Overload','Galvanized Steel','Blood Rush','Organ Shatter','Weeping Wounds','Vicious Frost','Primed Fever Strike'],
  combo:12,statusCount:3}
];

return {simulate,critDetail,calcSteps,rivenRange,rivenLayout,aggregate,enemyStats,armorDR,curve,combineElements,shardCritDamage,attacksFor,tiers,
 parseLine,modLines,maxStacks,slotEffects,rivenEffects,category,compatible,conflicts,recommended,attackKind,comboMax,comboStep,comboTier,
 MAX_MODS,ARCANE_TYPE,FACTIONS,FACTION_WORDS,TYPE_LABELS,PRIMARY,COMBOS,ENEMIES,RIVEN_STATS,RIVEN_MAX_LINES,CATEGORY_ORDER,CATEGORY_LABELS,RECOMMENDED,EXAMPLES,SETS,HEAVY_EFF_CAP,COMBO_STEP};
});
