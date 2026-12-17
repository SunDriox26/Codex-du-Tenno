(function(root,factory){const x=factory();if(typeof module==='object')module.exports=x;else root.CodexBuildExamples=x})(typeof window==='object'?window:globalThis,function(){
'use strict';
const list=[
 {key:'nataruk-dps',label:'Nataruk · DPS',name:'Nataruk',description:'Tir parfait et critiques. Les effets de Saignement ne sont pas inclus dans le DPS affiché.',mode:'perfect-shot',mods:['Critical Delay','Vital Sense','Serration','Split Chamber','Hunter Munitions','Vigilante Armaments','Malignant Force','Rime Rounds']},
 {key:'rhino-survie',label:'Rhino · Survie',name:'Rhino',description:'Santé, armure et puissance pour préparer Peau de Fer. La garde n’est pas calculée.',special:'Steel Charge',mods:['Vitality','Steel Fiber','Intensify','Streamline','Continuity','Stretch','Flow','Augur Secrets']},
 {key:'nikana-critique',label:'Nikana Prime · Critiques',name:'Nikana Prime',description:'Coups directs avec posture. Pas de simulation des combos ou des procs.',special:'Blind Justice',mods:['Pressure Point','True Steel','Organ Shatter','Fury','Reach','Fever Strike','North Wind','Drifting Contact']}
];
function prepare(engine,data,key){
 const ex=list.find(x=>x.key===key),e=ex&&data.equipment.find(x=>x.en===ex.name);
 if(!e)return null;
 const slots=engine.slotsFor(e);
 const desired=ex.mods.map((en,i)=>[slots.find(z=>z.key==='m'+i),en]);
 if(ex.special)desired.unshift([slots.find(z=>['aura','stance'].includes(z.kind)),ex.special]);
 for(const [slot,en] of desired){
  const mod=data.mods.find(x=>x.en===en);
  if(!slot||!engine.compatible(mod,e,slot.kind,e.class)||engine.conflict(mod,slots,slot.key))return null;
  slot.mod=mod;slot.rank=mod.max;
 }
 // Only polarize where necessary, choosing the largest gain first.
 if(engine.totals(e,slots,true,30).left<0){
  const savings=slots.filter(z=>z.mod?.pol&&z.pol!==z.mod.pol&&engine.canUsePol(e,z.kind,z.mod.pol)).map(z=>({z,gain:engine.drain(z.mod,z.rank,z.pol)-engine.drain(z.mod,z.rank,z.mod.pol)})).sort((a,b)=>b.gain-a.gain);
  for(const {z,gain} of savings)if(gain>0){
   z.pol=z.mod.pol;
   if(engine.totals(e,slots,true,30).left>=0)break;
  }
 }
 if(engine.totals(e,slots,true,30).left<0)return null;
 return {e,slots,example:ex};
}
return {list,prepare};
});
