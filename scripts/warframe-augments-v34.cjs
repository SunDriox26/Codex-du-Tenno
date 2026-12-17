const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const w={window:{}};
for(const f of ['catalog-v33','fiches-v30','craft-groups-v33','warframe-stats-v32','report-index-v30'])vm.runInNewContext(fs.readFileSync('dist/'+f+'.js','utf8'),w);
const {CODEX,FICHES,CRAFT_GROUPS,CRAFT_GROUP_ITEMS,WARFRAME_COMPARE_STATS,REPORT_INDEX}=w.window;
const by=new Map([...CODEX,...FICHES,...CRAFT_GROUP_ITEMS].map(x=>[x.id,x]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'–—-]/g,' ').replace(/\s+/g,' ').trim();
const frames=CRAFT_GROUPS.filter(g=>g.variants.every(v=>WARFRAME_COMPARE_STATS[by.get(v.parentId)?.en]));
const guides=FICHES.filter(x=>x.family==='Augmentations');
const index={groups:{},redirects:{},hiddenIds:[]};
const groupByCompat=new Map();
for(const g of frames){
 const parents=g.variants.map(v=>by.get(v.parentId));
 const base=parents.find(v=>!/ Prime$/i.test(v.en))?.en||parents[0].en.replace(/ Prime$/i,'');
 groupByCompat.set(norm(base),g.id);
 const shared=base==='Excalibur Umbra'?['Excalibur','Excalibur Umbra']:[base];
 const mods=CODEX.filter(x=>x.type==='Mod'&&x.modCard?.statsFr&&shared.some(n=>norm(x.modCard.compat)===norm(n)));
 const guideId=guides.find(x=>norm(x.name).startsWith(norm(base)+' mods d augmentation'))?.id||null;
 const sharedGuideId=base==='Excalibur Umbra'?guides.find(x=>norm(x.name).startsWith(norm('Excalibur')+' mods d augmentation'))?.id||null:null;
 index.groups[g.id]={name:base,modIds:mods.sort((a,b)=>a.name.localeCompare(b.name,'fr')).map(x=>x.id),guideId:guideId||sharedGuideId};
}
for(const [groupId,entry] of Object.entries(index.groups)){
 for(const modId of entry.modIds){
  const mod=by.get(modId);
  // Excalibur's general mods are shown on Umbra too, but have one canonical destination.
  const target=groupByCompat.get(norm(mod.modCard.compat));assert.ok(target,mod.name);
  index.redirects[modId]={pageId:target,anchor:'augmentation-'+mod.id};
 }
}
for(const guide of guides){
 const suffix=' mods d augmentation',k=norm(guide.name),entry=Object.entries(index.groups).find(([id,g])=>k===norm(g.name)+suffix);
 if(entry)index.redirects[guide.id]={pageId:entry[0],anchor:'mods-augmentation'};
 else if(/index/.test(k))index.redirects[guide.id]={listing:'arsenal.html?type=Warframe&family='+encodeURIComponent('Mods d’augmentation')+'#results'};
 else throw Error('Unmatched augmentation guide '+guide.name);
}
index.hiddenIds=Object.keys(index.redirects);
assert.equal(Object.keys(index.groups).length,68);
assert.equal(index.hiddenIds.length,287);assert.equal(Object.keys(index.redirects).filter(x=>by.get(x)?.type==='Mod').length,224);
const uniqueRows=new Set(Object.values(index.groups).flatMap(g=>g.modIds));assert.equal(uniqueRows.size,224);
for(const id of uniqueRows){const r=by.get(id);assert.ok(r.modCard.stats.length&&(r.image?.src||r.modCard.art),id);}
fs.writeFileSync('dist/warframe-augments-v34.js','window.WARFRAME_AUGMENTS='+JSON.stringify(index)+';\n');
const report=REPORT_INDEX.filter(row=>!index.redirects[row[0]]);fs.writeFileSync('dist/report-index-v34.js','window.REPORT_INDEX='+JSON.stringify(report)+';\n');
console.log({groups:Object.keys(index.groups).length,uniqueMods:uniqueRows.size,placements:Object.values(index.groups).reduce((a,g)=>a+g.modIds.length,0),removedGuides:guides.length,removedReportEntries:REPORT_INDEX.length-report.length,withoutMods:Object.values(index.groups).filter(g=>!g.modIds.length).map(g=>g.name)});
