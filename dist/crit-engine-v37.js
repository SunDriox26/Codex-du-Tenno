/* Shared direct-hit model. Inputs: percentage points, multiplier factor, damage per impact. */
(function(root,factory){const E=factory();if(typeof module==='object')module.exports=E;else root.CodexCritEngine=E})(typeof window==='object'?window:globalThis,function(){
'use strict';
const stats=['critChance','critDamage','fireRate','damage','status','multishot','reload','magazine'];
const critTypes=['relative','flat','factor'];
const critTargets=['chance','multiplier'];
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const valid=(v,min,max)=>finite(v)&&v>=min&&v<=max;
const safe=(v,min,max)=>valid(v,min,max)?v:null;
const bonus=v=>safe(v,-10000,10000)??0;
const clamp=v=>Math.max(0,v);
const normalize=(obj={})=>Object.fromEntries(stats.map(k=>[k,bonus(obj?.[k])]));
function arc(a){
 if(!a||!critTargets.includes(a.target)||!critTypes.includes(a.type))return null;
 const v=safe(a.value,a.type==='factor'?.01:-10000,a.type==='factor'?100:10000);
 return v==null?null:{target:a.target,type:a.type,value:v};
}
function distribution(chance,multiplier){
 if(!finite(chance)||!finite(multiplier))return [];
 const c=clamp(chance)/100, tier=Math.floor(c), upper=c-tier, results=[];
 if(1-upper>1e-10)results.push({tier,probability:1-upper,multiplier:1+tier*(multiplier-1)});
 if(upper>1e-10)results.push({tier:tier+1,probability:upper,multiplier:1+(tier+1)*(multiplier-1)});
 return results;
}
function calculate(raw={},mods={},riven={},arcanes=[]){
 const base={
  chance:safe(raw.chance,0,10000), multiplier:safe(raw.multiplier,1,1000), damage:safe(raw.damage,0,1e9), cadence:safe(raw.cadence,0,1e5),
  status:safe(raw.status,0,10000), multishot:safe(raw.multishot,0,1e4), reload:safe(raw.reload,0,1e5), magazine:safe(raw.magazine,0,1e6)
 };
 const m=normalize(mods), rv=normalize(riven), b=Object.fromEntries(stats.map(k=>[k,m[k]+rv[k]]));
 const c={chance:{relative:b.critChance,flat:0,factor:1},multiplier:{relative:b.critDamage,flat:0,factor:1}};
 for(const entry of Array.isArray(arcanes)?arcanes.slice(0,8):[]){
  const a=arc(entry);if(!a)continue;
  if(a.type==='factor')c[a.target].factor*=a.value;else c[a.target][a.type]+=a.value;
 }
 const estimated=(x,percent)=>x==null?null:clamp(x*(1+percent/100));
 function crit(x,{relative,flat,factor},min){return x==null?null:Math.max(min,(x*(1+relative/100)+flat)*factor)}
 function measured(x){
  const mean=x.chance==null||x.multiplier==null?null:1+(x.chance/100)*(x.multiplier-1);
  const average=x.damage==null||mean==null?null:x.damage*mean;
  const dps=average==null||x.cadence==null?null:average*x.cadence;
  return {...x,tiers:distribution(x.chance,x.multiplier),mean,average,dps};
 }
 const final={chance:crit(base.chance,c.chance,0),multiplier:crit(base.multiplier,c.multiplier,1),
  damage:estimated(base.damage,b.damage),cadence:estimated(base.cadence,b.fireRate),status:estimated(base.status,b.status),
  multishot:estimated(base.multishot,b.multishot),reload:base.reload==null||b.reload<=-100?null:base.reload/(1+b.reload/100),
  magazine:base.magazine==null?null:Math.round(estimated(base.magazine,b.magazine))
 };
 return {before:measured(base),after:measured(final)};
}
function modeBase(e,mode){
 const b=e?.base||{};
 // Never substitute top-level numbers for a missing stat on a named attack.
 if(mode)return {chance:mode.chance??null,multiplier:mode.multiplier??null,damage:mode.damage??null,cadence:mode.cadence??null,status:mode.status??null,
   multishot:mode.multishot??null,reload:null,magazine:null};
 const pct=n=>Number.isFinite(n)?Number((n*100).toFixed(4)):null;
 const rounded=n=>Number.isFinite(n)?Number(n.toFixed(5)):null;
 return {chance:pct(b.criticalChance),multiplier:rounded(b.criticalMultiplier),damage:rounded(b.totalDamage),cadence:/Mêlée|mêlée/.test(e?.type||'')?null:rounded(b.fireRate),
   status:pct(b.procChance),multishot:rounded(b.multishot),reload:rounded(b.reloadTime),magazine:rounded(b.magazineSize)};
}
// Official general exports can mix or aggregate values across named attacks. For those weapons
// retain documented chance/multiplier, but do not use aggregate damage or cadence as an impact.
function baseFor(e,mode,modes){
 const b=modeBase(e,mode);
 return !mode&&modesFor(e,modes).length>1?{...b,damage:null,cadence:null}:b;
}
function modesFor(e,modes){
 const rows=modes?.[e?.id];
 return Array.isArray(rows)&&rows.length?rows:[];
}
function defaultMode(e,modes){const a=modesFor(e,modes);return a.find(x=>x.key==='perfect-shot')||a[0]||null;}
function inputsFromAtelier(engine,state,mode){
 const mods=engine.directBonuses(state.slots,{bow:state.e.class==='Bow',heavy:mode?.key==='heavy-attack'});
 return {v:1,key:state.e.id,mode:mode?.key||'',mods:normalize(mods),riven:{},arcanes:[],
  ignored:[...(state.slots.some(s=>s.mod?.custom)?['Riven non chiffré : saisis ses valeurs.']:[]),
    ...(state.arcs?.some(x=>x.arc)?['Arcanes équipées : saisis leurs effets actifs et leur type.']:[])]};
}
function decodeImport(raw){
 if(typeof raw!=='string'||raw.length>24000)return null;
 try{
  const x=JSON.parse(raw);
  if(!x||x.v!==1||!/^eq-[0-9a-f]{20}$/.test(x.key)||typeof x.mode!=='string'||!/^[a-z0-9-]{0,80}$/.test(x.mode))return null;
  return {v:1,key:x.key,mode:x.mode,mods:normalize(x.mods),riven:normalize(x.riven),arcanes:(Array.isArray(x.arcanes)?x.arcanes.slice(0,8):[]).map(arc).filter(Boolean),
    ignored:Array.isArray(x.ignored)?x.ignored.slice(0,2).filter(s=>typeof s==='string'&&s.length<=150):[]};
 }catch{return null;}
}
return {calculate,distribution,modeBase,baseFor,modesFor,defaultMode,inputsFromAtelier,decodeImport};
});
