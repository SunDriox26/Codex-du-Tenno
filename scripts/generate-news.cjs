/* Derive recent guide revisions from the data tracked by the repository.
   The original Discord publication snowflake is a fallback, not an edit date. */
const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm');
const run=(args)=>{try{return cp.execFileSync('git',args,{encoding:'utf8',maxBuffer:80*1024*1024,stdio:['ignore','pipe','ignore']})}catch{return ''}};
const log=run(['log','-10','--format=%H|%aI']).trim().split('\n').filter(Boolean).map(s=>s.split('|'));
const assets=(html)=>[...html.matchAll(/src="([^"]+\.js)"/g)].map(m=>m[1]).filter(x=>/^(fiches|catalog|craft-groups|warframe-augments|element-atlas|advanced-guide-data|guide-index|consolidation)/.test(x));
const read=(commit,file)=>commit?run(['show',commit+':dist/'+file]):fs.existsSync('dist/'+file)?fs.readFileSync('dist/'+file,'utf8'):'';
function snapshot(commit){
 const ctx={window:{}},html=read(commit,'fiche.html');
 for(const f of assets(html))try{vm.runInNewContext(read(commit,f),ctx)}catch{}
 const w=ctx.window,all=[...(w.CODEX||[]),...(w.FICHES||[]),...(w.ADVANCED_GUIDES||[])], groups=w.CRAFT_GROUPS||[],atlas=w.CODEX_ELEMENT_ATLAS||{},augment=w.WARFRAME_AUGMENTS||{},hidden=new Set([...(augment.hiddenIds||[]),...Object.keys(atlas.redirects||{}),...(w.CODEX_CONSOLIDATIONS?.hide||[]),...Object.keys(w.CODEX_CONSOLIDATIONS?.redirects||{})]);
 const canon=new Map();for(const g of groups)for(const id of [g.id,...(g.guideIds||[]),...(g.variants||[]).flatMap(v=>[v.parentId,...v.partIds])])canon.set(id,g.id);
 const map=new Map();for(const r of all){if(hidden.has(r.id)||r.hiddenByGuide&&!canon.has(r.id))continue;const id=canon.get(r.id)||r.id;const old=map.get(id)||[];old.push(r);map.set(id,old);}
 const out={};for(const [id,rows] of map){
  if(!rows.some(r=>r.guide||r.body||r.arcaneDetail)||(!rows.some(r=>r.guide||r.body)&&!rows.some(r=>r.arcaneDetail)))continue;
  const r=rows.find(x=>x.id===id)||rows[0]; const g=atlas.groups?.[id];
  const fingerprint=JSON.stringify([rows,g,g?.keys.map(k=>atlas.items[k]),augment.groups?.[id]]);
  out[id]={name:g?.title||r.name,cat:r.cat,fingerprint};
 }
 return out;
}
const current=snapshot(null),seen=new Map(),history=log.map(([sha,date])=>({sha,date,rows:snapshot(sha)}));
const mark=(a,b,date,label)=>{for(const id of Object.keys(current))if(a[id]&&a[id].fingerprint!==b[id]?.fingerprint&&!seen.has(id))seen.set(id,{id,date,label:b[id]?'Modifiée':'Ajoutée'});};
if(history.length)mark(current,history[0].rows,new Date().toISOString());
for(let i=0;i<history.length-1;i++)mark(history[i].rows,history[i+1].rows,history[i].date);
const rec=[...seen.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||a.id.localeCompare(b.id)).slice(0,30);
if(rec.length<6)for(const id of Object.keys(current).filter(x=>/^codex-\d+$/.test(x)).sort((a,b)=>b.localeCompare(a))){if(rec.length>=6)break;if(seen.has(id))continue;rec.push({id,date:new Date(Number((BigInt(id.slice(6))>>22n)+1420070400000n)).toISOString(),label:'Publication originale'});}
fs.writeFileSync(process.argv[2]||'dist/codex-news-v38.js','window.CODEX_NEWS='+JSON.stringify(rec)+';\n');
console.log(rec.slice(0,8));
