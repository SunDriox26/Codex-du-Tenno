/* Capacity planning engine; public game data only. */
(function(root,factory){const E=factory();if(typeof module==='object')module.exports=E;else root.CodexBuildEngine=E})(typeof window==='object'?window:globalThis,function(){
'use strict';
const POL={'':'Sans polarité',madurai:'Madurai (V)',vazarin:'Vazarin (D)',naramon:'Naramon (—)',zenurik:'Zenurik (=)',unairu:'Unairu',penjaga:'Penjaga',umbra:'Umbra',omni:'Omni / universelle'};
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const TYPE={'Warframe':'WARFRAME','Arme principale':'PRIMARY','Arme secondaire':'SECONDARY','Arme de mêlée':'MELEE','Arch-Fusil':'ARCH-GUN','Arch-Mêlée':'ARCH-MELEE'};
const meleeClass={'sword':'swords','polearm':'polearms','nikana':'nikanas','fist':'fists','dagger':'daggers','whip':'whips','tonfa':'tonfas','scythe':'scythes','machete':'machetes','hammer':'hammers','glaive':'glaives','warfan':'warfans','staff':'staves','rapier':'rapiers','claws':'claws','nunchaku':'nunchaku'};
// The generated DE export labels both companion weapon mods and player stances "Claws".
const companionClaws=new Set(['claws','kavat claws','kubrow claws','helminth claws']);
function companionOnly(m,c){
 if(!companionClaws.has(c))return false;
 // In the current export the six animal stances use the English `… Posture` family;
 // player claw stances (e.g. Four Riders) use the same compat tag but not that suffix.
 return m.type==='MELEE'||(m.type==='STANCE'&&(c!=='claws'||norm(m.en).endsWith(' posture')));
}
function compatible(m,e,slot,meleeOverride=''){
 if(!m||!e)return false;const t=TYPE[e.type], c=norm(m.compat), w=norm(e.en), family=norm(e.family), cl=norm(e.class), mc=meleeOverride?norm(meleeOverride):cl, mcset=new Set([mc,meleeClass[mc]||mc]);
 if(t==='MELEE'&&companionOnly(m,c))return false;
 if(slot==='aura')return t==='WARFRAME'&&m.type==='AURA';
 if(slot==='stance')return t==='MELEE'&&m.type==='STANCE'&&(mcset.has(c)||(mc==='melee'&&c===norm(meleeOverride)));
 if(m.type!==t||m.bonus||m.type==='STANCE'||m.type==='AURA'||(slot==='exilus'&&!m.exilus))return false;
 if(m.custom)return slot==='mod'&&t!=='WARFRAME'&&t!=='ARCH-MELEE';
 if(t==='WARFRAME')return c==='warframe'||c===w||c===family;
 if(t==='PRIMARY'){
  if(c==='primary')return true;
  if(c==='shotgun')return cl==='shotgun';
  if(c==='rifle')return cl!=='shotgun';
  if(c==='assault rifle')return cl==='rifle';
  if(c==='rifle no aoe')return cl==='rifle';
  if(c==='sniper')return cl==='sniper rifle'||cl==='sniper';
  if(c==='bow')return cl==='bow'&&!/bramma|lenz|proboscis cernos|kuva bramma/.test(w);
 }
 if(t==='SECONDARY'){
  if(c==='pistol'||c==='secondary')return true;
  if(c==='tome')return cl==='tome'||w==='grimoire';
  if(c==='thrown')return cl==='thrown';
  if(c==='pistol no aoe')return !['shotgun sidearm','dual shotguns'].includes(cl);
 }
 if(t==='MELEE'){
  if(c==='melee')return true;
  if(c==='thrown melee')return mc==='glaive';
  if(mcset.has(c))return true;
 }
 if(t==='ARCH-GUN')return c==='archgun';
 if(t==='ARCH-MELEE')return c==='archmelee';
 return c===w||c===family;
}
function slotsFor(e){const a=[];if(e.aura)e.aura.forEach((p,i)=>a.push({key:'aura'+i,kind:'aura',label:e.aura.length>1?'Aura '+(i+1):'Aura',initial:p,pol:p,mod:null,rank:0}));if('stance'in e)a.push({key:'stance',kind:'stance',label:'Posture',initial:e.stance,pol:e.stance,mod:null,rank:0});for(let i=0;i<8;i++){const p=e.polarities[i]||'';a.push({key:'m'+i,kind:'mod',label:'Mod '+(i+1),initial:p,pol:p,mod:null,rank:0})}if('exilus'in e)a.push({key:'exilus',kind:'exilus',label:'Exilus',initial:e.exilus,pol:e.exilus,mod:null,rank:0});return a}
function match(mod,slot){return !!slot&&(slot===mod||((mod==='omni'||slot==='omni')&&slot!=='umbra'&&mod!=='umbra'&&!!mod))}
function drain(m,r,p){if(!m)return 0;let d=m.custom?m.drain:m.drain+Math.max(0,Math.min(m.max,r));if(!p||!m.pol)return m.bonus?-d:d;let good=match(m.pol,p);if(m.bonus)return -(good?d*2:Math.floor(d*.8));return good?Math.ceil(d/2):Math.round(d*1.25)}
function totals(e,slots,reactor,rank){let base=(Math.max(0,Math.min(e.max,rank)))*(reactor?2:1),used=0,bonus=0,forms={normal:0,omni:0,umbra:0};for(const s of slots){let cost=drain(s.mod,s.rank,s.pol);if(cost<0)bonus-=cost;else used+=cost;if(s.pol!==s.initial) forms[s.pol==='omni'?'omni':s.pol==='umbra'?'umbra':'normal']++}const changed=forms.normal+forms.omni+forms.umbra,required=e.max>30?Math.max(0,Math.ceil((rank-30)/2)):0,extra=Math.max(0,required-changed);return {base,bonus,used,total:base+bonus,left:base+bonus-used,forms,changed,extra,formTotal:changed+extra}}
function conflict(m,slots,ignore){if(!m)return null;return slots.find(s=>s.key!==ignore&&s.mod&&(s.mod.id===m.id||(m.group&&s.mod.group===m.group)))||null}
function canUmbra(e,kind){return ['Warframe','Arme secondaire','Arme de mêlée'].includes(e.type)&&kind==='mod'}
function canUsePol(e,kind,p){if(p==='umbra')return canUmbra(e,kind);return p in POL&&p!=='penjaga'}
function arcSlots(e){if(e.type==='Warframe')return [{label:'Arcane 1',type:'Warframe Arcane'},{label:'Arcane 2',type:'Warframe Arcane'}];if(e.type==='Arme principale')return [{label:'Arcane principale',type:'Primary Arcane'}];if(e.type==='Arme secondaire')return [{label:'Arcane secondaire',type:'Secondary Arcane'}];if(e.type==='Arme de mêlée')return [{label:'Arcane de mêlée',type:'Melee Arcane'}];if(e.type==='Arch-Fusil')return [{label:'Arcane principale',type:'Primary Arcane'},{label:'Arcane secondaire',type:'Secondary Arcane'}];return []}
function arcCompatible(a,e,slot){return a.type===slot.type||(e.type==='Arme principale'&&slot.type==='Primary Arcane'&&((a.type==='Bow Arcane'&&norm(e.class)==='bow')||(a.type==='Shotgun Arcane'&&norm(e.class)==='shotgun')))}
const SHARDS={
 red:{name:'Écarlate',color:'#e77377',effects:[['meleecrit','Dégâts critiques de mêlée',25,37.5,'%'],['primstatus','Chance de statut (armes principales)',25,37.5,'%'],['seccrit','Chance critique (armes secondaires)',25,37.5,'%'],['strength','Puissance de pouvoir',10,15,'%'],['duration','Durée de pouvoir',10,15,'%']]},
 amber:{name:'Ambre',color:'#efa643',effects:[['spawn','Énergie max. remplie à l’apparition',30,45,'%'],['healthorb','Efficacité des orbes de santé',100,150,'%'],['energyorb','Efficacité des orbes d’énergie',50,75,'%'],['cast','Vitesse d’incantation',25,37.5,'%'],['parkour','Vitesse de parkour',15,22.5,'%']]},
 blue:{name:'Azur',color:'#75b6f7',effects:[['hp','Santé max.',150,225,''],['shield','Boucliers max.',150,225,''],['energy','Énergie max.',50,75,''],['armor','Armure',150,225,''],['regen','Régénération de santé / s',5,7.5,'']]},
 violet:{name:'Violet',color:'#b286e8',effects:[['elecAbility','Dégâts de pouvoir contre cible sous Électricité',10,15,'%'],['elecPrimary','Dégâts électriques (armes principales)',30,45,'%','+10 % / +15 % par fragment écarlate, azur ou violet équipé.'],['violetcrit','Dégâts critiques de mêlée',25,37.5,'%','Doublé si l’énergie max. dépasse 500.'],['orbConvert','Conversion réciproque des orbes santé/énergie',20,30,'%']]},
 topaz:{name:'Topaze',color:'#f78447',effects:[['blastHealth','Santé max. par élimination avec dégâts Explosifs',1,2,'','Maximum : 300 / 450 de santé.'],['blastShield','Boucliers par élimination avec dégâts Explosifs',5,7.5,''],['heatcrit','Chance critique secondaire par élimination sous Feu',1,1.5,'%','Maximum : +50 % / +75 %.'],['radAbility','Dégâts de pouvoir contre cible sous Radiation',10,15,'%']]},
 emerald:{name:'Émeraude',color:'#72c6a0',effects:[['toxin','Dégâts de statut Poison',30,45,'%'],['toxinHP','Santé récupérée par tick de Poison',2,3,''],['corroAbility','Dégâts de pouvoir contre cible sous Corrosif',10,15,'%'],['corroMax','Cumuls max. de Corrosif supplémentaires',2,3,'']]}
};
function shardEffects(e,color){return (SHARDS[color]?.effects||[]).filter(f=>!((f[0]==='shield'&&e.base?.shield===0)||(f[0]==='energy'&&e.base?.power===0)))}
function shardTotals(shards){let out={};let linked=shards.filter(s=>['red','blue','violet'].includes(s.color)&&s.effect).length;for(let s of shards){let eff=SHARDS[s.color]?.effects.find(x=>x[0]===s.effect);if(!eff)continue;let v=eff[s.tau?3:2];if(eff[0]==='elecPrimary')v+=linked*(s.tau?15:10);let prev=out[eff[0]];out[eff[0]]={name:eff[1],unit:eff[4],value:(prev?.value||0)+v,note:eff[5]||''}}return out}
// Deliberately only parse exact, unconditional, documented scalar effects. Conditional triggers and auras are shown separately.
const simple={'ability strength':'strength','ability duration':'duration','ability range':'range','ability efficiency':'efficiency','critical chance':'critChance','critical damage':'critDamage','status chance':'status','multishot':'multishot','damage':'damage','melee damage':'damage','fire rate':'fireRate','attack speed':'fireRate','reload speed':'reload','magazine capacity':'magazine'};
function directBonuses(slots,context={}){let b={};for(const s of slots){if(!s.mod||s.mod.custom||s.mod.bonus)continue;for(let line of (s.mod.levelsEn?.[s.rank]||[])){const m=String(line).trim().match(/^([+-])\s*(\d+(?:[.,]\d+)?)%\s+([A-Za-z ]+?)(?:\s+\(x2 for (Bows|Heavy Attacks)\))?$/i);if(!m)continue;let k=simple[m[3].trim().toLowerCase()],trigger=m[4]?.toLowerCase();if(trigger&&!((trigger==='bows'&&k==='fireRate')||(trigger==='heavy attacks'&&k==='critChance')))continue;let factor=trigger==='bows'&&context.bow||trigger==='heavy attacks'&&context.heavy?2:1;if(k)b[k]=(b[k]||0)+factor*(m[1]==='-'?-1:1)*Number(m[2].replace(',','.'))}}return b}
function powerStats(slots,shards){let b=directBonuses(slots),s=shardTotals(shards);return {strength:100+(b.strength||0)+(s.strength?.value||0),duration:100+(b.duration||0)+(s.duration?.value||0),range:100+(b.range||0),efficiency:Math.min(175,100+(b.efficiency||0))}}
return {POL,TYPE,norm,compatible,slotsFor,drain,totals,conflict,canUsePol,arcSlots,arcCompatible,SHARDS,shardEffects,shardTotals,powerStats,directBonuses};
});
