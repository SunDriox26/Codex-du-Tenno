/* Simulateur de slam (frappe au sol lourde) : moteur pur, sans DOM. S'appuie sur CodexSimEngine pour lire les mods,
   les fragments et l'échelle des ennemis. Valeurs des effets : wiki.warframe.com, relevées le 26/12/2026.
   Contrôlé sur le tableur de slam fourni par Nony (voir tests/slam-v57.test.cjs). */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=factory(node?require('./simulateur-engine-v50.js'):root.CodexSimEngine);
 if(node)module.exports=api;else root.CodexSlamEngine=api;
})(typeof window==='object'?window:globalThis,function(E){
'use strict';
const EDGE=0.7,HIGH_DROP=1.5,AURA=18,THRAX_FACTOR=1.083;

/* Pouvoirs qui changent le dégât du slam. v : valeur au rang max à 100 % de puissance ; h : valeur par Helminth (null = non transférable).
   k : damage (additif aux mods), final (multiplicateur à part), faction (additif aux mods de faction), element, extraHit,
   critChance et critDamage (additifs aux mods), flatChance (points), flatDamage (×). fixed : ne dépend pas de la puissance. */
const POWERS={
 roar:{family:'Rhino',label:'Rugissement',en:'Roar',h:30,fx:[{k:'faction',v:50}]},
 eclipse:{family:'Mirage',label:'Éclipse',en:'Eclipse',h:30,fx:[{k:'final',v:200}]},
 xata:{family:'Xaku',label:'Murmure de Xata',en:'Xata’s Whisper',h:26,fx:[{k:'extraHit',t:'void',v:26}]},
 nourish:{family:'Grendel',label:'Ravitaillement',en:'Nourish',h:45,fx:[{k:'element',t:'viral',v:75}]},
 wrathful:{family:'Kullervo',label:'Progression Furieuse',en:'Wrathful Advance',h:100,fx:[{k:'flatChance',v:200}]},
 dynar:{family:'Voruna',label:'Furtivité de Dynar',en:'Shroud of Dynar',h:null,fx:[{k:'flatChance',v:100,fixed:true,id:'dynaChance'},{k:'flatDamage',v:2,id:'dynaDamage'}]},
 vex:{family:'Chroma',label:'Armure d’Épines',en:'Vex Armor',h:null,fx:[{k:'damage',v:275}]},
 grave:{family:'Dagath',label:'Esprit Sépulcral',en:'Grave Spirit',h:null,fx:[{k:'critDamage',v:50}]},
 cathode:{family:'Gyre',label:'Grâce Cathodique',en:'Cathode Grace',h:null,fx:[{k:'critChance',v:50}]},
 lash:{family:'Saryn',label:'Revers Toxique',en:'Toxic Lash',h:null,fx:[{k:'extraHit',t:'toxin',v:60}]}
};
// Sur ces Warframes, un de ces trois pouvoirs transféré ne peut remplacer que leur propre bonus : les deux ne se cumulent pas.
const EXCLUSIVE={helminth:['roar','eclipse','xata'],families:['Rhino','Mirage','Xaku','Chroma']};
const ownPower=family=>Object.keys(POWERS).find(id=>POWERS[id].family===family)||null;
const helminthPowers=family=>Object.keys(POWERS).filter(id=>POWERS[id].h!=null&&POWERS[id].family!==family);
const replacesOwn=(family,helminth)=>EXCLUSIVE.families.includes(family)&&EXCLUSIVE.helminth.includes(helminth);

/* Bonus à cocher, dans l'ordre de la liste de Nony. */
const BONUSES={
 phoenix:{label:'Phoenix Talons',where:'École Madurai',text:'+30 % de dégâts physiques',fx:[{k:'physical',v:30}]},
 dynaChance:{label:'Dyna’ : chance critique',where:'Voruna, Furtivité de Dynar',text:'+100 points de chance critique',power:'dynar'},
 dynaDamage:{label:'Dyna’ : dégâts critiques',where:'Voruna, Furtivité de Dynar',text:'+2 au multiplicateur critique final, × puissance',power:'dynar'},
 crescendo:{label:'Crescendo de Mêlée',en:'Melee Crescendo',where:'Arcane de mêlée',text:'combo gardé au maximum',group:'melee'},
 fury:{label:'Arcane Furie',en:'Arcane Fury',where:'Arcane de Warframe',text:'+180 % de dégâts de mêlée, additif aux mods',group:'warframe',fx:[{k:'damage',v:180}]},
 exposure:{label:'Exposition de Mêlée',en:'Melee Exposure',where:'Arcane de mêlée',text:'+240 % Corrosif, au maximum de cumuls',group:'melee',fx:[{k:'element',t:'corrosive',v:240}]},
 tenacious:{label:'Lien Tenace',en:'Tenacious Bond',where:'Mod de compagnon',text:'+1,2 au multiplicateur critique final, si le compagnon a au moins 50 % de chance critique',fx:[{k:'flatDamage',v:1.2}]},
 hatred:{label:'Haine de Nira',en:'Nira’s Hatred',where:'Mod de Warframe',text:'+150 % de dégâts de slam'},
 anguish:{label:'Angoisse de Nira',en:'Nira’s Anguish',where:'Mod de Warframe',text:'+150 % de dégâts de slam'},
 avenger:{label:'Arcane Vengeance',en:'Arcane Avenger',where:'Arcane de Warframe',text:'+45 points de chance critique, après les mods',group:'warframe',fx:[{k:'flatChance',v:45}]},
 crepuscular:{label:'Arcane Crépusculaire',en:'Arcane Crepuscular',where:'Arcane de Warframe',text:'invisible : +3 au multiplicateur critique final et +30 % de puissance',group:'warframe',fx:[{k:'flatDamage',v:3}],strength:30},
 magus:{label:'Magus Aggress',where:'Arcane d’Opérateur',text:'+300 % de dégâts critiques, armes lourdes et marteaux seulement',classes:['Heavy Blade','Hammer'],fx:[{k:'critDamage',v:300}]}
};
const GROUP_MAX={melee:1,warframe:2};

/* Mods d'augmentation qui changent le slam, par Warframe. Textes du jeu, cumul relevé sur le wiki le 26/12/2026.
   Mêmes effets que POWERS, plus : armor (points de retrait d'armure, additif aux Projections Corrosives), melee et vuln
   (multiplicateurs à part), strength (points de puissance). count : [question, maximum, valeur proposée] ; cap : plafond de l'effet. */
const imbue=(frame,label,t,power)=>({frame,label,when:power+' maintenu à l’incantation',fx:[{k:'element',t,v:100}]});
const AUGMENTS={
 'Smoke Shadow':{frame:'Ash',label:'Ombre de Fumée',when:'invisible grâce à Écran de Fumée',fx:[{k:'critChance',v:150,fixed:true}]},
 'Seeking Shuriken':{frame:'Ash',label:'Shuriken Chercheur',when:'cible touchée par Shuriken',fx:[{k:'armor',v:70}]},
 'Elusive Retribution':{frame:'Baruuk',label:'Rétribution Insaisissable',when:'attaques esquivées avec Esquive',count:['Cumuls',6,6],fx:[{k:'critDamage',v:5}]},
 'Fireball Frenzy':imbue('Ember','Feu Frénétique','heat','Boule de Feu'),
 'Peaceful Provocation':{frame:'Equinox',label:'Provocation Pacifique',when:'Provocation actif, bonus au maximum (plafond de 30 %)',fx:[{k:'strength',v:15,cap:30}]},
 'Furious Javelin':{frame:'Excalibur',label:'Javelot Furieux',when:'après Javelot Radial',count:['Ennemis touchés',50,1],fx:[{k:'melee',v:15}]},
 'Freeze Force':imbue('Frost','Force de Gel','cold','Gel'),
 'Biting Frost':{frame:'Frost',label:'Froid Mordant',when:'cible gelée ; sans effet tant qu’elle a de la Garde renforcée, donc sur les Thrax',noOverguard:true,fx:[{k:'critChance',v:200,fixed:true},{k:'critDamage',v:100,fixed:true}]},
 'Thermal Transfer':{frame:'Gauss',label:'Transfert Thermique',when:'Fracture Thermique : 1 pour le Feu ou la Glace, 2 pour les deux, réunis en Explosion',count:['Éléments actifs',2,2],fx:[{k:'element',t:['heat','blast'],v:75}]},
 'Rousing Plunder':{frame:'Hydroid',label:'Flibuste Passionnée',when:'Flibuste à son plafond, relevé de 100 points par l’augmentation',fx:[{k:'element',t:'corrosive',v:200,plus:100}]},
 'Undying Rampage':{frame:'Inaros',label:'Ravage Immortel',when:'2 % de santé max sacrifiés par élimination en mêlée',count:['Éliminations',40,40],fx:[{k:'damage',v:20,fixed:true}]},
 'Empowered Quiver':{frame:'Ivara',label:'Carquois Surchargé',when:'sur la Flèche Câblée',fx:[{k:'critDamage',v:100}]},
 'Blazing Glory':{frame:'Jade',label:'Gloire Flamboyante',when:'25 s après Gloire Céleste, plafond de 250 %',count:['Éliminations sous Gloire',50,10],fx:[{k:'element',t:'heat',v:10,cap:250}]},
 'Valence Formation':{frame:'Lavos',label:'Formation de Valence',when:'pouvoir imprégné d’un élément ; compté en Feu',fx:[{k:'element',t:'heat',v:200,fixed:true}]},
 'Rift Torrent':{frame:'Limbo',label:'Torrent Dimensionnel',when:'Limbo dans la Faille',count:['Ennemis sous Déferlement',50,1],fx:[{k:'damage',v:30}]},
 'Fracturing Crush':{frame:'Mag',label:'Écrasement Fracturant',when:'cible touchée par Écrasement',fx:[{k:'armor',v:75}]},
 'Smite Infusion':imbue('Oberon','Infusion de Châtiment','radiation','Châtiment'),
 'Temporal Erosion':{frame:'Protea',label:'Érosion Temporelle',when:'pendant Ancre Temporelle',count:['Frappes',10,1],fx:[{k:'armor',v:10}]},
 'Wrecking Wall':{frame:'Qorvex',label:'Mur Démolisseur',when:'cible écrasée par les deux murs',fx:[{k:'armor',v:50}]},
 'Venom Dose':imbue('Saryn','Dose de Venin','corrosive','Spores'),
 'Shadow Haze':{frame:'Sevagoth',label:'Ombre Fantôme',when:'cible sous Moisson Mortelle ; le wiki l’exclut des attaques de zone, à confirmer sur un slam',fx:[{k:'flatChance',v:50}]},
 'Tharros Lethality':{frame:'Styanax',label:'Létalité de Tharros',when:'cible touchée par Frappe de Tharros',fx:[{k:'critDamage',v:100}]},
 'Beguiling Lantern':{frame:'Titania',label:'Lanterne Séduisante',when:'cible attirée par Lanterne',fx:[{k:'vuln',v:100}]},
 'Abating Link':{frame:'Trinity',label:'Lien Dégradant',when:'cible reliée par Lien',fx:[{k:'armor',v:60}]},
 'Shock Trooper':imbue('Volt','Unité de Choc','electricity','Choc'),
 'Prey of Dynar':{frame:'Voruna',label:'Proie de Dynar',when:'cible marquée par Furtivité de Dynar',fx:[{k:'vuln',v:50}]}
};
// Augmentations qui parlent de dégâts ou de puissance mais ne changent pas ce calcul.
const AUGMENT_NOTES={
 Excalibur:'Repos du Guerrier (Umbra) : ses +15 % de puissance sont déjà dans ta puissance finale.',
 Nezha:'Glissade Contrôlée : ses +15 % de puissance sont déjà dans ta puissance finale.',
 Zephyr:'Planeur Ancré : ses +15 % de puissance sont déjà dans ta puissance finale.',
 Valkyr:'Enragée ne renforce que les griffes d’Hystérie, pas ton arme de mêlée.',
 Wukong:'Rage Primale ne renforce que le Bâton de Fer, pas ton arme de mêlée.'
};
const augmentsOf=frame=>Object.keys(AUGMENTS).filter(id=>AUGMENTS[id].frame===frame);
/** Effets d'une augmentation, puissance (en %) et cumuls compris. */
function augmentFx(id,strength,count){
 const a=AUGMENTS[id],n=a.count?Math.round(num(count,1,a.count[1],a.count[2])):1;
 return a.fx.map(f=>({k:f.k,t:Array.isArray(f.t)?f.t[n-1]:f.t,v:Math.min(f.cap??Infinity,f.v*n*(f.fixed?1:strength/100)+(f.plus||0)),source:a.label}));
}

/* Évolutions Incarnon qui changent la base critique ou les dégâts. evo : [id, nom, chance en points, multiplicateur].
   base : dégâts de base de l'évolution II (0 quand le wiki la dit sans effet sur l'arme). */
const V='Absolute Valor',S='Subtle Force',C='Versatile Creed';
const INCARNON={
 'Hate':{base:30,evo:[[V,10],[S,6]]},'Ack & Brunt':{base:150,evo:[[V,17],[C,9]]},'Anku':{base:50,evo:[[V,12],[S,6]]},
 'Bo':{base:110,evo:[[S,12]]},'Mk1-Bo':{base:90,evo:[[S,15]]},'Bo Prime':{base:34,evo:[[S,6]]},
 'Ceramic Dagger':{base:100,evo:[[V,30],['Red Right Hand',0,2]]},
 'Destreza':{base:50,evo:[['Critical Forte',0,1.2]]},'Destreza Prime':{base:40,evo:[['Critical Forte',0,.6]]},
 'Dual Ichor':{base:90,evo:[]},'Furax':{base:110,evo:[]},'Mk1-Furax':{base:100,evo:[]},'Furax Wraith':{base:65,evo:[]},
 'Magistar':{base:100,evo:[['Critical Parallel',16,1],[S,8]]},'Sancti Magistar':{base:20,evo:[['Critical Parallel',12,.2],[S,8]]},
 'Nami Solo':{base:80,evo:[[V,21],[C,14]]},
 'Obex':{base:0,evo:[[S,10],['Critical Coefficient',0,.6]]},'Prisma Obex':{base:0,evo:[[S,10],['Critical Coefficient',0,.6]]},
 'Okina':{base:0,evo:[['Commodore’s Fortune',12],['Survivor’s Edge',6]]},'Okina Prime':{base:0,evo:[['Commodore’s Fortune',6],['Survivor’s Edge',2]]},
 'Sibear':{base:20,evo:[[V,25],['Red Right Hand',0,2]]},
 'Skana':{base:100,evo:[[V,25],['Survivor’s Edge',12]]},'Prisma Skana':{base:100,evo:[[V,25],['Survivor’s Edge',12]]},'Skana Prime':{base:10,evo:[[V,4],['Survivor’s Edge',2]]}
};
function incarnon(en){
 const i=INCARNON[en];
 return i?{base:i.base,evo:i.evo.map(([label,chance,multiplier=0])=>({label,chance,multiplier}))}:null;
}

/* Cibles proposées : le Thrax d'abord, puis l'ennemi qui a le plus de santé de base dans chaque faction. Fiches du wiki
   (Module:Enemies/data) relevées le 27/12/2026, noms français du jeu. Écartés : boss, cibles à assassiner, ennemis d'événement ou de
   quête, véhicules, démolisseurs, et ceux dont une protection à part fausserait le calcul (Juggernaut, Raknoïdes, Chacal, Aérolyste). */
const foe=(id,label,faction,health,shield,armor,overguard=0,baseLevel=1)=>({id,label,faction,baseLevel,health,shield,armor,overguard});
const TARGETS=[...E.ENEMIES,
 foe('manic-bombard-drekar','Bombardier Maniaque Drekar','grineer',1750,0,500),
 foe('hyekka-kuva','Maître de Hyekka Kuva','kuva',650,0,200),
 foe('dedicant','Dédicateur Scaldra','scaldra',2000,0,500,22),
 foe('vertec-aurax','Vertec Aurax','corpus',1500,750,0),
 foe('arca-kucumatz','Arca Kucumatz Amalgame','amalgam',1500,400,0),
 foe('boiler','Éclabousseur','infested',1200,0,0,0,12),
 foe('jugulus-rex','Jugulus Rex Deimos','deimos',2000,0,300),
 foe('babau','Babau Techrot','techrot',10000,500,0),
 foe('artilleuse-corrompue','Artilleuse Lourde Corrompue','orokin',700,0,500,0,8),
 foe('conculyste','Conculyste','sentient',1150,0,150),
 foe('bonewidow-rebelle','Bonewidow Rebelle','murmur',7500,0,500),
 foe('diacre-narmer','Diacre Narmer','narmer',5000,0,50),
 foe('libritor','Anarque Libritor','anarch',325,0,150)
];
/** Cible proposée pour une faction ; rien pour une faction sans ennemi, comme « Neutre ». */
const targetOf=faction=>TARGETS.find(t=>t.faction===faction)||null;

const num=(v,min,max,def)=>{if(v==null||v==='')return def;const n=Number(String(v).replace(',','.').replace(/\s/g,''));return Number.isFinite(n)?Math.min(max,Math.max(min,n)):def};
const heavySlam=(id,damage,modes)=>E.attacksFor(id,damage,modes).find(a=>a.slam&&a.heavy)||null;

/** Effets actifs venus de la Warframe, de Helminth et des bonus cochés : [{k,t,v,source}], valeur déjà multipliée par la puissance. */
function effects(input){
 const on=input.bonus||{},given=num(input.strength,0,2000,100)+(on.crepuscular?BONUSES.crepuscular.strength:0),out=[];
 const active=augmentsOf(input.family).filter(id=>input.augments?.[id]&&!(AUGMENTS[id].noOverguard&&num(input.enemy?.overguard,0,1e9,0)>0)),fxOf=s=>active.flatMap(id=>augmentFx(id,s,input.augments[id]));
 const strength=given+fxOf(given).reduce((n,f)=>n+(f.k==='strength'?f.v:0),0),s=strength/100;
 const add=(source,f,v)=>out.push({k:f.k,t:f.t,v:f.fixed?v:v*s,source});
 const own=ownPower(input.family);
 if(own==='dynar'){for(const f of POWERS.dynar.fx)if(on[f.id])add(BONUSES[f.id].label,f,f.v)}
 else if(own&&input.ownActive&&!replacesOwn(input.family,input.helminth))for(const f of POWERS[own].fx)add(POWERS[own].label,f,f.v);
 const h=POWERS[input.helminth];
 if(h?.h!=null&&h.family!==input.family)for(const f of h.fx)add(h.label+' (Helminth)',f,h.h);
 for(const [id,b] of Object.entries(BONUSES))if(on[id]&&b.fx&&(!b.classes||b.classes.includes(input.weaponClass)))for(const f of b.fx)out.push({...f,source:b.label});
 out.push(...fxOf(strength).filter(f=>f.k!=='strength'));
 return {list:out,strength,given};
}

/**
 * input : {attack (frappe au sol lourde), weaponClass, slots, combo, comboMax, comboStep, statusCount, shards,
 *  family, ownActive, helminth, strength (%), bonus:{id:true},
 *  augments:{nom anglais:cumuls},
 *  evo:{chance,multiplier}, evoBase (dégâts), form (forme Incarnon active), enemy, auras (0 à 4), factor}
 */
function simulate(input={}){
 const a=input.attack||{},on=input.bonus||{},{list,strength}=effects(input);
 const sum=(k,t)=>list.reduce((n,f)=>n+(f.k===k&&(t==null||f.t===t)?f.v:0),0);
 const nira=(on.hatred?1:0)+(on.anguish?1:0);
 const t=E.aggregate(input.slots,{heavy:true,nira}),shards=E.shardCritDamage(input.shards);
 const enemy=E.enemyStats({...input.enemy,armorStrip:AURA*Math.round(num(input.auras,0,4,0))+sum('armor')});

 // Combo : le combo initial des mods fixe un plancher ; Crescendo de Mêlée est compté au maximum.
 const cMax=num(input.comboMax,1,13,12),cStep=num(input.comboStep,1,100,20);
 const initial=Math.max(0,t.initialCombo);
 const combo=on.crescendo?cMax:Math.max(Math.round(num(input.combo,1,cMax,1)),E.comboTier(initial,cMax,cStep));

 // Dégâts de base, puis éléments (en % de la base).
 const types={...a.damage},main=Object.keys(types).sort((x,y)=>types[y]-types[x])[0],evoBase=num(input.evoBase,0,1000,0);
 if(main&&evoBase)types[main]+=evoBase;
 const base=Object.values(types).reduce((n,v)=>n+v,0),typed={},pools={},order=[];
 const phys=['impact','puncture','slash'],physTotal=phys.reduce((n,k)=>n+(types[k]||0),0),physBonus=sum('physical');
 for(const [k,v] of Object.entries(types)){
  if(E.PRIMARY.includes(k))continue;
  typed[k]=v*Math.max(0,1+(t.phys[k]||0)/100)+(phys.includes(k)&&physTotal?base*physBonus/100*v/physTotal:0);
 }
 for(const [k,v] of t.elem){pools[k]=(pools[k]||0)+base*v/100;order.push(k)}
 for(const k of E.PRIMARY)if(types[k]){pools[k]=(pools[k]||0)+types[k];order.push(k)}
 for(const [k,v] of Object.entries(E.combineElements(order,pools)))typed[k]=(typed[k]||0)+v;
 for(const [k,v] of Object.entries(t.combined))typed[k]=(typed[k]||0)+base*v/100;
 for(const f of list)if(f.k==='element')typed[f.t]=(typed[f.t]||0)+base*f.v/100;
 const typedTotal=Object.values(typed).reduce((n,v)=>n+v,0);

 // Multiplicateurs séparés.
 const damageBonus=t.damage+t.perStatus*num(input.statusCount,0,20,0)+t.heavyDamage+sum('damage')+(input.form?100:0);
 let modFaction=1;for(const [w,m] of Object.entries(t.faction))if(E.FACTION_WORDS[w]?.includes(enemy.factionKey))modFaction*=m;
 const factor=enemy.factionKey==='zariman'?num(input.factor,0.01,100,1):1;
 const m={elements:base?typedTotal/base:1,damage:Math.max(0,1+damageBonus/100),slam:1+t.slam/100,combo,final:(1+sum('final')/100)*(1+sum('melee')/100)*(1+sum('vuln')/100),faction:modFaction+sum('faction')/100,factor};
 const k=m.damage*m.slam*m.combo*m.final*m.faction*m.factor;

 // Critique.
 const baseChance=num(a.chance,0,1000,0)+num(input.evo?.chance,0,1000,0),baseMultiplier=num(a.multiplier,1,1000,1)+num(input.evo?.multiplier,0,100,0);
 const bloodRush=t.bloodRush*(combo-1),relChance=t.critChance+sum('critChance')+bloodRush,flatChance=sum('flatChance');
 const chance=Math.max(0,baseChance*(1+relChance/100)+flatChance);
 const relDamage=t.critDamage+shards.total+sum('critDamage'),flatDamage=sum('flatDamage');
 const multiplier=Math.max(1,baseMultiplier*(1+relDamage/100)+flatDamage);
 const tiers=E.tiers(chance/100,multiplier);
 const crit={baseChance,baseMultiplier,chance,multiplier,relChance,relDamage,flatChance,flatDamage,bloodRush,tiers,
  minTier:tiers[0].tier,maxTier:tiers.at(-1).tier,min:tiers[0].multiplier,mean:1+chance/100*(multiplier-1),max:tiers.at(-1).multiplier,
  parts:{base:num(a.chance,0,1000,0),evo:num(input.evo?.chance,0,1000,0),mods:baseChance*(t.critChance-t.rivenCritChance+sum('critChance'))/100,riven:baseChance*t.rivenCritChance/100,combo:baseChance*bloodRush/100,flat:flatChance}};

 // Contre la cible. La Garde renforcée n'a ni armure ni faiblesse, sauf +50 % du Néant. Un coup supplémentaire subit deux fois le bonus de faction.
 const weak=type=>enemy.faction.weak.includes(type)?1.5:enemy.faction.resist.includes(type)?0.5:1,og=type=>type==='void'?1.5:1;
 const hits=Object.entries(typed).map(([type,v])=>({type,raw:v*k}));
 const extraHits=list.filter(f=>f.k==='extraHit').map(f=>({type:f.t,raw:typedTotal*k*m.faction*f.v/100,source:f.source,extra:true}));
 const all=[...hits,...extraHits],over=fn=>all.reduce((n,h)=>n+h.raw*fn(h.type),0);
 const raw=over(()=>1),body=over(weak),guard=over(og);
 const extraMult=typedTotal*k?body/(typedTotal*k):1;
 // Dégât avant armure : c'est lui qu'on compare à la santé effective (Garde renforcée + santé ÷ part qui passe l'armure).
 const at=fall=>{
  const need=c=>{
   if(enemy.health+enemy.shield+enemy.overguard<=0)return 0;
   if(!(body*c*fall>0))return Infinity;
   return enemy.overguard/(guard*c*fall)+enemy.shield/(body*c*fall)+enemy.health/(body*c*fall*(1-enemy.dr));
  };
  const one=c=>({damage:body*c*fall,health:body*c*fall*(1-enemy.dr),share:need(c),hits:Number.isFinite(need(c))?Math.max(1,Math.ceil(need(c)-1e-9)):null});
  return {min:one(crit.min),mean:one(crit.mean),max:one(crit.max)};
 };
 const center=at(1),edge=at(EDGE),radius=a.radius??null;
 return {base,types,typed,hits:all,strength,effects:list,totals:t,shards,damageBonus,multipliers:{...m,extra:extraMult},raw,body,guard,
  damageMultiplier:body,crit,combo:{effective:combo,initial},enemy,
  ehp:enemy.overguard+enemy.shield+enemy.health/(1-enemy.dr),center,edge,
  radius:radius==null?null:{base:radius,high:radius*HIGH_DROP},sure:center.min.hits===1,sureEdge:edge.min.hits===1};
}

/** Plus haut niveau tué en un coup à coup sûr (dégât minimum), au centre ou au bord. 0 : aucun. */
function maxLevel(input,edge=false){
 const ok=level=>{const r=simulate({...input,enemy:{...input.enemy,level}});return edge?r.sureEdge:r.sure};
 if(!ok(1))return 0;
 let lo=1,hi=9999;if(ok(hi))return hi;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(ok(mid))lo=mid;else hi=mid}
 return lo;
}

// Au choix dans le build (Nony, 30/12), mais pas dans la comparaison : il monte le multiplicateur critique, jamais le palier.
const NOT_COMPARED=['Organ Shatter'];
const CRIT_KINDS=['critChance','bloodRush','critDamage'];
/** Le même build avec chaque mod critique possible à la place de l'emplacement index, du plus fort dégât sûr au plus faible. */
function compareCrit(input,index,mods){
 const slots=(input.slots||[]).slice(),others=slots.filter((s,i)=>i!==index&&s?.mod);
 return mods.filter(mod=>!NOT_COMPARED.includes(mod.en)&&!others.some(s=>E.conflicts(s.mod,mod))).map(mod=>{
  const slot={mod,rank:mod.max,stacks:E.maxStacks(mod)};
  if(!E.slotEffects(slot).some(f=>CRIT_KINDS.includes(f.k)))return null;
  const next=slots.slice();next[index]=slot;
  return {mod,current:slots[index]?.mod?.en===mod.en,result:simulate({...input,slots:next})};
 }).filter(Boolean).sort((x,y)=>y.result.center.min.damage-x.result.center.min.damage||y.result.center.mean.damage-x.result.center.mean.damage);
}

// Les bonus par type de statut (Surcharge de Condition) sont écartés : la page ne demande pas les statuts de la cible.
/** Meilleur Riven possible à l'emplacement index : deux ou trois bonus au jet maximum et un malus de statut, sans effet sur un slam.
 *  Classé par dégât sûr, puis par dégât moyen. calc : CODEX_RIVEN. */
function bestRiven(input,index,calc){
 if(!calc)return null;
 const slots=(input.slots||[]).slice(),run=stats=>{const next=slots.slice();next[index]={riven:stats};return simulate({...input,slots:next})};
 const roll=keys=>{
  const lines=[...keys.map(stat=>({stat,value:1})),{stat:'status',value:-1}];
  return lines.map((l,i)=>{const g=E.rivenRange(lines,i,calc);return g?{stat:l.stat,value:Math.round(Math.max(g.min,g.max)*10)/10}:null}).filter(Boolean);
 };
 const base=run([]).center.mean.damage,pool=RIVEN_STATS.filter(k=>run([{stat:k,value:100}]).center.mean.damage>base*(1+1e-9));
 let best=null;
 const test=keys=>{
  const stats=roll(keys),result=run(stats),a=result.center,b=best?.result.center;
  if(!b||a.min.damage>b.min.damage*(1+1e-9)||(a.min.damage>=b.min.damage*(1-1e-9)&&a.mean.damage>b.mean.damage))best={stats,result};
 };
 for(let i=0;i<pool.length;i++)for(let j=i+1;j<pool.length;j++){test([pool[i],pool[j]]);for(let k=j+1;k<pool.length;k++)test([pool[i],pool[j],pool[k]])}
 return best;
}

const USEFUL=['damage','heavyDamage','critChance','bloodRush','critDamage','elem','combined','phys','slam','heavyEff','initialCombo','faction'];
// Jamais proposés (choix de Nony) : Acier Véritable est dépassé par ses autres versions, l'Amalgame de Fracas d'Organes échange du critique contre la charge lourde, sans effet sur un slam.
const NEVER=['True Steel','Amalgam Organ Shatter'];
/** Mods de mêlée compatibles dont au moins un effet sert au slam. */
const usefulMods=(mods,weapon)=>mods.filter(m=>!NEVER.includes(m.en)&&E.compatible(m,weapon)&&E.modLines(m,m.max).some(l=>USEFUL.includes(l.fx?.k==='stack'?l.fx.sk:l.fx?.k)));
// Portée et vitesse d'attaque retirées : elles ne changent pas un slam.
const RIVEN_STATS=Object.keys(E.RIVEN_STATS).filter(k=>!['range','speed','status'].includes(k));

return {TARGETS,targetOf,simulate,effects,maxLevel,compareCrit,bestRiven,usefulMods,heavySlam,incarnon,ownPower,helminthPowers,replacesOwn,augmentsOf,augmentFx,AUGMENTS,AUGMENT_NOTES,POWERS,BONUSES,GROUP_MAX,INCARNON,RIVEN_STATS,EDGE,HIGH_DROP,AURA,THRAX_FACTOR};
});
