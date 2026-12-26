/* Statistiques d'une Warframe au rang 30 avec ses mods et fragments. Calcul pur, sans DOM.
   Rang 30 : gains lus sur wiki.warframe.com/w/Warframes (table des exceptions), 26/12/2026.
   Les mods en % s'appliquent à la valeur de rang 30 ; les fragments s'ajoutent ensuite à plat. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CodexBuildStats=api})(typeof window==='object'?window:globalThis,function(){
'use strict';
const DEFAULT=[100,100,0,50]; // santé, boucliers, armure, énergie
const RANK={
 'Baruuk':[100,100,0,100],'Baruuk Prime':[100,100,0,100],'Chroma Prime':[100,100,0,100],'Garuda':[100,100,0,100],'Garuda Prime':[100,100,0,100],
 'Koumei':[100,100,0,100],'Narin':[100,100,0,100],'Saryn Prime':[100,100,0,100],'Volt Prime':[100,100,0,100],'Wisp':[100,100,0,100],'Wisp Prime':[100,100,0,100],
 'Yareli':[100,100,0,100],'Yareli Prime':[100,100,0,100],'Dante':[90,90,0,70],'Xaku':[90,90,0,70],'Xaku Prime':[90,90,0,70],
 'Grendel':[200,0,0,50],'Grendel Prime':[200,0,0,50],'Inaros':[200,0,0,50],'Inaros Prime':[200,0,0,50],'Hildryn':[100,500,0,0],'Hildryn Prime':[100,500,0,0],
 'Kullervo':[200,0,100,50],'Kullervo Prime':[200,0,100,50],'Lavos':[200,100,100,0],'Lavos Prime':[200,100,100,0],
 'Nezha':[100,50,0,50],'Nezha Prime':[100,50,0,50],'Nidus':[100,0,100,50],'Nidus Prime':[100,0,100,50],'Valkyr':[100,50,0,50],'Valkyr Prime':[100,50,0,50]
};
const ROWS=[['health','Santé','hp',0],['shield','Boucliers','shield',1],['armor','Armure','armor',2],['power','Énergie','energy',3]];
const LINES={health:/^(?:Squad (?:gains|receives) )?([+-]\d+(?:\.\d+)?)% (?:Maximum |Max )?Health$/i,shield:/^(?:Squad (?:gains|receives) )?([+-]\d+(?:\.\d+)?)% Shield Capacity$/i,armor:/^(?:Squad (?:gains|receives) )?([+-]\d+(?:\.\d+)?)% Armor$/i,power:/^([+-]\d+(?:\.\d+)?)% Energy Max$/i,sprintSpeed:/^(?:Squad receives )?([+-]\d+(?:\.\d+)?)% Sprint Speed$/i};
const SHIELD_X=/^x(\d+(?:\.\d+)?) Max Shield Capacity$/i;
function bonuses(slots){
 const out={health:0,shield:0,armor:0,power:0,sprintSpeed:0,shieldX:1};
 for(const s of slots||[])if(s.mod&&!s.mod.custom)for(const raw of s.mod.levelsEn?.[s.rank]||[])for(const line of String(raw).split('\n')){
  const x=line.trim().match(SHIELD_X);if(x){out.shieldX*=Number(x[1]);continue}
  for(const k in LINES){const m=line.trim().match(LINES[k]);if(m)out[k]+=Number(m[1])}
 }
 return out;
}
function frameStats(e,slots,shardTotals={}){
 const gain=e.type==='Compagnon'?[0,0,0,0]:RANK[e.en]||DEFAULT,b=bonuses(slots),out=[];
 for(const [k,label,shard,i] of ROWS){
  const zero=e.base?.[k];if(zero==null||zero===0&&k!=='armor')continue;
  const base=zero+gain[i],flat=shardTotals[shard]?.value||0;
  out.push({key:k,label,base,value:Math.max(0,Math.round(base*Math.max(0,1+b[k]/100)*(k==='shield'?b.shieldX:1)+flat))});
 }
 const speed=e.base?.sprintSpeed;
 if(speed!=null){const base=Math.round(speed*100)/100;out.push({key:'sprintSpeed',label:'Vitesse de sprint',base,value:Math.round(base*(1+b.sprintSpeed/100)*100)/100})}
 return out;
}
return {frameStats,bonuses,RANK};
});
