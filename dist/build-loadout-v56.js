/* Build complet : un emplacement par catégorie, règles des compagnons, sauvegarde. Sans DOM. */
(function(root,factory){const f=factory();if(typeof module==='object'&&module.exports)module.exports=f;else root.CodexLoadout=f(root.CodexBuildEngine,root.CodexRivenBuild,root.CodexAbilities)})(typeof window==='object'?window:globalThis,function(){return function(E,RB,AB){
'use strict';
const TABS=[['Warframe','Warframe'],['Arme principale','Principale'],['Arme secondaire','Secondaire'],['Arme de mêlée','Mêlée'],['Compagnon','Compagnon'],['Arch-Fusil','Arch-Fusil'],['Arch-Mêlée','Arch-Mêlée'],['Arme exaltée','Exaltée'],['Arme exaltée 2','Exaltée 2']];
// Une arme exaltée garde son type de mods (principale, secondaire, mêlée) mais se range dans les onglets « Exaltée ».
const EXALTED=['Arme exaltée','Arme exaltée 2'],tabsOf=e=>e?.exalted?EXALTED:[e?.type];
// Armes exaltées de la Warframe choisie, dans l'ordre des données.
const exaltedOf=(equipment,frame)=>frame?equipment.filter(e=>e.exalted&&e.owner===frame.en):[];
const ROBOTIC=['Sentinel','Moa','Hound'];
function companionCompatible(m,e){
 if(m.type!=='COMPANION')return false;const c=E.norm(m.compat);
 return c==='companion'||c===(ROBOTIC.includes(e.class)?'robotic':'beast')||c===E.norm(e.class)||c===E.norm(e.family);
}
const compatible=(m,e,kind,melee)=>!m||!e?false:e.exalted&&m.custom?false:e.type==='Compagnon'?kind==='mod'&&companionCompatible(m,e):m.type!=='COMPANION'&&E.compatible(m,e,kind,melee);
// 10 emplacements généraux pour un compagnon (wiki.warframe.com/w/Mod).
const slotsFor=e=>e.type==='Compagnon'?Array.from({length:10},(_,i)=>{const p=e.polarities[i]||'';return {key:'m'+i,kind:'mod',label:'Mod '+(i+1),initial:p,pol:p,mod:null,rank:0}}):E.slotsFor(e);
const blank=(e,melee='')=>({e,slots:slotsFor(e),arcs:E.arcSlots(e).map(s=>({...s,arc:null,rank:0})),shards:Array.from({length:5},()=>({color:'',effect:'',tau:false})),rank:30,reactor:true,exilus:true,melee,critMode:'',helminth:null});
const touched=s=>!!s?.e&&(!!s.helminth||s.slots.some(x=>x.mod||x.pol!==x.initial)||s.arcs.some(a=>a.arc)||s.shards.some(x=>x.color));
const int=(v,min,max)=>Math.max(min,Math.min(max,Math.trunc(Number(v))||0));
function pack(loadout){
 const out={};
 for(const [type] of TABS){const s=loadout[type];if(!s?.e)continue;
  out[type]={e:s.e.id,r:s.rank,c:s.reactor,x:s.exilus,m:s.melee,k:s.critMode||'',s:s.slots.filter(x=>x.mod||x.pol!==x.initial).map(x=>[x.key,x.pol,x.mod?(x.mod.custom?(x.mod.riven&&RB?RB.pack(x.mod):x.mod):x.mod.id):null,x.rank]),a:s.arcs.map(a=>a.arc?[a.arc.id,a.rank]:null),h:s.shards.map(h=>h.color?[h.color,h.effect,h.tau]:null),...(s.helminth?{p:[s.helminth.slot,s.helminth.key]}:{})};
 }
 return out;
}
/* Relit une sauvegarde. Tout ce qui n'existe plus ou n'est plus compatible est ignoré et compté. */
function unpack(saved,data){
 const loadout={};let dropped=0;
 for(const [type] of TABS){
  const v=saved?.[type];if(!v||typeof v!=='object')continue;
  const e=data.equipment.find(x=>x.id===v.e&&tabsOf(x).includes(type));if(!e){dropped++;continue}
  const s=blank(e,typeof v.m==='string'?v.m:'');s.rank=e.max===40&&[30,32,34,36,38,40].includes(v.r)?v.r:30;s.reactor=v.c!==false||!!e.exalted;s.exilus=v.x!==false;s.critMode=String(v.k||'');
  for(const row of Array.isArray(v.s)?v.s:[]){
   if(!Array.isArray(row))continue;const [key,pol,ref,rank]=row,slot=s.slots.find(x=>x.key===key);if(!slot){dropped++;continue}
   if(pol===slot.initial||E.canUsePol(e,slot.kind,pol))slot.pol=pol;
   if(!ref)continue;
   let mod=null;
   if(typeof ref==='string')mod=data.mods.find(m=>m.id===ref);
   else if(ref.custom&&ref.riven&&RB)mod=RB.unpack(ref,e,E.TYPE[e.type]);
   // Ancien Riven « texte libre » : toujours lisible.
   else if(ref.custom)mod={id:'custom-riven',group:'custom-riven',custom:true,name:String(ref.name||'Riven personnalisé').slice(0,100),type:E.TYPE[e.type],compat:e.en,pol:ref.pol in E.POL?ref.pol:'madurai',max:int(ref.max,0,8),drain:int(ref.drain,0,30),levels:Array.from({length:int(ref.max,0,8)+1},(_,i)=>[String(ref.levels?.[i]?.[0]||'').slice(0,300)])};
   if(mod&&compatible(mod,e,slot.kind,s.melee)&&!E.conflict(mod,s.slots,slot.key)&&(slot.kind!=='exilus'||s.exilus)){slot.mod=mod;slot.rank=mod.custom?mod.max:int(rank,0,mod.max)}else dropped++;
  }
  (Array.isArray(v.a)?v.a:[]).forEach((row,i)=>{if(!row||!s.arcs[i])return;const arc=data.arcanes.find(a=>a.id===row[0]);if(arc&&E.arcCompatible(arc,e,s.arcs[i])&&!s.arcs.some(x=>x.arc?.id===arc.id)){s.arcs[i].arc=arc;s.arcs[i].rank=int(row[1],0,arc.max)}else dropped++});
  if(type==='Warframe')(Array.isArray(v.h)?v.h:[]).slice(0,5).forEach((row,i)=>{if(row&&E.shardEffects(e,row[0]).some(f=>f[0]===row[1]))s.shards[i]={color:row[0],effect:row[1],tau:!!row[2]}});
  if(type==='Warframe'&&AB&&Array.isArray(v.p)){s.helminth=AB.clean(data.abilities,e,{slot:v.p[0],key:v.p[1]});if(!s.helminth)dropped++}
  loadout[type]=s;
 }
 return {loadout,dropped};
}
return {TABS,EXALTED,tabsOf,exaltedOf,compatible,slotsFor,blank,touched,pack,unpack};
}});
