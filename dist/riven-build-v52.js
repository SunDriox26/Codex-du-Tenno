/* Riven libre de l'Atelier : traits choisis, valeurs tenues dans les bornes de riven-calcul-v25.js,
   puis traduits en mod et en bonus pour le calcul des stats. Sans DOM. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./riven-calcul-v25.js'));else root.CodexRivenBuild=factory(root.CODEX_RIVEN)})(typeof window==='object'?window:globalThis,function(R){
'use strict';
const POLS=['madurai','vazarin','naramon'];
// Familles de plages possibles pour un équipement ; la première est proposée par défaut.
function familiesFor(e){
 switch(e?.type){
  case 'Arme principale':return e.class==='Shotgun'?[1,0]:[0,1];
  case 'Arme secondaire':return [2];
  case 'Arch-Fusil':return [3];
  case 'Arme de mêlée':return [4];
  default:return [];
 }
}
const drain=rank=>10+rank;
const digits=unit=>unit==='×'||unit==='m'?2:1;
const round=(v,d)=>Number(v.toFixed(d));
const layout=id=>R.layouts.find(l=>l.id===id);
const negative=(spec,i)=>i>=(layout(spec.layout)?.pos??99);
/* Bornes affichables d'une ligne, arrondies comme sur la carte du jeu. */
function bounds(spec,i){
 const r=R.range(spec.lines[i]?.id,spec.family,spec.layout,spec.rank,negative(spec,i));if(!r)return null;
 const d=digits(r.unit);return {min:round(r.min,d),max:round(r.max,d),best:round(r.best,d),worst:round(r.worst,d),unit:r.unit,digits:d,step:10**-d};
}
const clamp=(v,b)=>round(Math.max(b.min,Math.min(b.max,Number.isFinite(v)?v:(b.min+b.max)/2)),b.digits);
// Garde la même qualité de jet quand le rang ou la configuration change.
function rescale(v,from,to){if(!to)return null;if(!from||from.max===from.min||!Number.isFinite(v))return clamp(NaN,to);return clamp(to.worst+(v-from.worst)/(from.best-from.worst)*(to.best-to.worst),to)}
const quality=(v,b)=>b.best===b.worst?100:Math.round(Math.max(0,Math.min(1,(v-b.worst)/(b.best-b.worst)))*100);
/* Traits proposables sur la ligne i : autorisés pour la famille, pas déjà pris, un seul trait connecté. */
function options(spec,i){
 const neg=negative(spec,i),taken=new Set(spec.lines.filter((_,k)=>k!==i).map(x=>x.id)),spliced=spec.lines.some((x,k)=>k!==i&&R.get(x.id)?.splice);
 return R.stats.filter(s=>R.allowed(s,spec.family,neg)&&!taken.has(s.id)&&!(s.splice&&spliced));
}
/* Remet une saisie (ou une sauvegarde) dans les règles. `complete` : chaque ligne a un trait. */
function normalize(raw,e){
 const fams=familiesFor(e);if(!fams.length||!raw||typeof raw!=='object')return null;
 const spec={name:String(raw.name||'').trim().slice(0,100)||'Riven '+e.name,family:fams.includes(raw.family)?raw.family:fams[0],layout:layout(raw.layout)?raw.layout:'21',
  rank:Number.isInteger(raw.rank)&&raw.rank>=0&&raw.rank<=8?raw.rank:8,pol:POLS.includes(raw.pol)?raw.pol:POLS[0],lines:[]};
 const l=layout(spec.layout),src=Array.isArray(raw.lines)?raw.lines:[];
 for(let i=0;i<l.pos+l.neg;i++)spec.lines.push({id:'',value:null});
 for(let i=0;i<spec.lines.length;i++){
  const id=String(src[i]?.id||'');if(!options(spec,i).some(s=>s.id===id))continue;
  spec.lines[i].id=id;spec.lines[i].value=clamp(Number(src[i].value),bounds(spec,i));
 }
 return {spec,complete:spec.lines.every(x=>x.id)};
}
function format(v,unit){
 const d=digits(unit),t=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:d,maximumFractionDigits:d}).format(Math.abs(v));
 return unit==='×'?'×'+t:(v<0?'−':'+')+t+(unit==='%'?' %':unit==='pts'?'':' '+unit);
}
const text=line=>{const s=R.get(line.id);return s?format(line.value,s.unit)+' '+s.name:''};
/* Le mod posé dans un emplacement. Son rang est celui du Riven : pas de réglage séparé. */
function toMod(spec,e,type){
 const lines=spec.lines.filter(x=>x.id).map(text);
 return {id:'custom-riven',group:'custom-riven',custom:true,name:spec.name,type,compat:e.en,compatFr:e.name,pol:spec.pol,max:spec.rank,drain:drain(spec.rank),
  levels:Array.from({length:spec.rank+1},()=>lines),riven:{family:spec.family,layout:spec.layout,rank:spec.rank,lines:spec.lines.map(x=>({id:x.id,value:x.value}))}};
}
/* Change la famille, la configuration ou le rang en gardant les traits encore permis et leur qualité de jet. */
function reshape(spec,change){
 const ol=layout(spec.layout),from=spec.lines.map((x,i)=>x.id?bounds(spec,i):null),next={...spec,...change},nl=layout(next.layout);
 const keep=j=>({id:spec.lines[j].id,value:spec.lines[j].value,from:from[j]});
 const lines=Array.from({length:nl.pos},(_,j)=>j<ol.pos?keep(j):{id:'',value:null});
 if(nl.neg)lines.push(ol.neg?keep(ol.pos):{id:'',value:null});
 next.lines=lines.map(()=>({id:'',value:null}));
 lines.forEach((x,i)=>{if(!x.id||!options(next,i).some(s=>s.id===x.id))return;next.lines[i].id=x.id;next.lines[i].value=rescale(x.value,x.from,bounds(next,i))});
 return next;
}
const KEYS={damage:'damage',crit:'critChance',critd:'critDamage',multi:'multishot',status:'status',rate:'fireRate',reload:'reload',mag:'magazine'};
/* Bonus du Riven pour CodexCritEngine.calculate. `skipped` : traits affichés mais non calculés. */
function bonuses(mod,context={}){
 const out={},skipped=[];
 for(const line of mod?.riven?.lines||[]){
  const k=KEYS[line.id],s=R.get(line.id);if(!s||!Number.isFinite(line.value))continue;
  if(!k){skipped.push(s.name);continue}
  const twice=(line.id==='rate'&&context.bow)||(line.id==='crit'&&context.heavy&&mod.riven.family===4);
  out[k]=(out[k]||0)+line.value*(twice?2:1);
 }
 return {bonuses:out,skipped};
}
const pack=mod=>({custom:true,name:mod.name,pol:mod.pol,riven:{f:mod.riven.family,l:mod.riven.layout,r:mod.riven.rank,t:mod.riven.lines.map(x=>[x.id,x.value])}});
function unpack(ref,e,type){
 const v=ref?.riven;if(!v||typeof v!=='object')return null;
 const n=normalize({name:ref.name,pol:ref.pol,family:v.f,layout:v.l,rank:v.r,lines:(Array.isArray(v.t)?v.t:[]).map(t=>({id:t?.[0],value:t?.[1]}))},e);
 return n?toMod(n.spec,e,type):null;
}
return {R,POLS,familiesFor,drain,bounds,clamp,rescale,quality,options,normalize,reshape,format,text,toMod,bonuses,pack,unpack,negative};
});
