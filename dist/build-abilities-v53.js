/* Pouvoirs de la Warframe dans l'Atelier : valeurs recalculées avec les stats de pouvoir,
   coût en énergie, remplacement d'un pouvoir par Helminth. Sans DOM. Données : abilities-v53.js. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CodexAbilities=api})(typeof window==='object'?window:globalThis,function(){
'use strict';
const STATS=[['s','strength','Puissance'],['t','duration','Durée'],['r','range','Portée']];
const nf=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
const round=v=>Math.round(v*100)/100;
/* Un seul pouvoir remplacé par configuration : {slot: 0 à 3, key: identifiant du pouvoir transféré}. */
function clean(data,e,h){
 const own=data?.frames?.[e?.sourceId];if(!own||!h||typeof h!=='object')return null;
 const slot=Number(h.slot),a=data.abilities[h.key];
 return Number.isInteger(slot)&&slot>=0&&slot<own.length&&a?.h&&a.f!==e.family&&!own.includes(h.key)?{slot,key:String(h.key)}:null;
}
/* Les pouvoirs affichés, dans l'ordre des touches. `replaced` : le pouvoir d'origine cédé à Helminth. */
function forFrame(data,e,helminth){
 const own=data?.frames?.[e?.sourceId];if(!own)return [];const h=clean(data,e,helminth);
 return own.map((key,slot)=>{const infused=h?.slot===slot,k=infused?h.key:key;return {slot,key:k,ability:data.abilities[k],infused,replaced:infused?data.abilities[key]:null}}).filter(x=>x.ability);
}
/* Pouvoirs transférables sur cette Warframe : ceux des autres Warframes et ceux de Helminth. */
function options(data,e){
 const own=new Set(data?.frames?.[e?.sourceId]||[]);
 return Object.entries(data?.abilities||{}).filter(([k,a])=>a.h&&a.f!==e.family&&!own.has(k)).map(([k,a])=>({id:k,name:a.n,en:a.f,ability:a})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
}
// Coût = base × (2 − efficacité), jamais sous 25 % de la base (efficacité plafonnée à 175 %).
const cost=(base,efficiency)=>round(base*Math.max(.25,2-efficiency/100));
function text(line,factor=1){const [prefix,values,unit]=line,gap=unit==='%'||unit==='%/s'?'\u00a0':unit==='°'||!unit?'':'\u00a0';return prefix+values.map(v=>nf.format(round(v*factor))).join(' à ')+(unit?gap+unit:'')}
/* power : {strength, duration, range, efficiency} en pourcentage. */
function view(ability,power){
 const groups=[];
 for(const [k,stat,label] of STATS){
  const lines=ability[k];if(!lines?.length)continue;const pct=power[stat]??100;
  groups.push({stat,label,pct,dir:Math.sign(pct-100),lines:lines.map(line=>({base:text(line),value:text(line,pct/100),label:line[3]}))});
 }
 const value=cost(ability.c,power.efficiency??100);
 return {cost:{base:ability.c,value,dir:Math.sign(ability.c-value)},groups};
}
return {STATS,clean,forFrame,options,cost,text,view};
});
