/* Correctifs d'affichage appliqués aux données, sans modifier catalog/fiches (pipeline de Romain).
   1. Retire les lignes de butin dont le nom contient « undefined » (relique Requiem sans numéro dans l'export).
   2. Encode les parenthèses des adresses, que le rendu des liens coupait : …/Vox_Solaris_(Quest) */
(function(){
  'use strict';
  const fixUrl=s=>s.replace(/https?:\/\/[^\s<>\]]+/g,u=>u.replace(/\(([^\s()]*)\)/g,'%28$1%29'));
  const fixText=v=>typeof v==='string'&&v.includes('(')&&v.includes('http')?fixUrl(v):v;
  const isBroken=row=>Array.isArray(row)&&row.some(c=>typeof c==='string'&&/\bundefined\b/.test(c));
  for(const list of [window.CODEX,window.FICHES,window.CRAFT_GROUP_ITEMS]){
    if(!Array.isArray(list))continue;
    for(const r of list){
      if(!r||typeof r!=='object')continue;
      if(Array.isArray(r.drops)&&r.drops.some(isBroken))r.drops=r.drops.filter(row=>!isBroken(row));
      for(const k of Object.keys(r)){
        const v=r[k];
        if(typeof v==='string')r[k]=fixText(v);
        else if(Array.isArray(v)&&v.length&&typeof v[0]==='string')r[k]=v.map(fixText);
      }
    }
  }
})();
