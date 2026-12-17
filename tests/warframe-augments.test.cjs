const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const w={window:{}};
for(const name of ['catalog-v33','fiches-v30','craft-groups-v33','warframe-stats-v32','warframe-augments-v34','report-index-v34'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const {CODEX,FICHES,CRAFT_GROUPS,WARFRAME_AUGMENTS,REPORT_INDEX}=w.window;
const by=new Map([...CODEX,...FICHES].map(r=>[r.id,r]));
const {groups,redirects,hiddenIds}=WARFRAME_AUGMENTS;
test('68 family pages include all 224 unique Warframe augments with their French effects and visuals',()=>{
 assert.equal(Object.keys(groups).length,68);
 const ids=new Set(Object.values(groups).flatMap(g=>g.modIds));assert.equal(ids.size,224);
 for(const id of ids){const mod=by.get(id),destination=redirects[id];assert.ok(mod.modCard.statsFr&&mod.modCard.stats.length&&(mod.image?.src||mod.modCard.art),id);assert.ok(groups[destination.pageId].modIds.includes(id));}
 assert.equal(groups['codex-1581499655580287188'].modIds.length,5);
 assert.equal(groups['codex-1581248409954951252'].modIds.length,7);
 assert.equal(groups['codex-1581500360365969421'].modIds.length,6);
});
test('all old individual and grouped augment pages merge into the family or index',()=>{
 assert.equal(hiddenIds.length,287);
 for(const id of hiddenIds){assert.ok(redirects[id]&&(redirects[id].pageId?groups[redirects[id].pageId]:redirects[id].listing));assert.ok(!REPORT_INDEX.some(r=>r[0]===id));}
 // Weapons retain their normal independent augment pages.
 assert.ok(CODEX.some(r=>r.weaponAugment&&!redirects[r.id]));
 assert.ok(redirects['item-5255'].pageId==='codex-1581499655580287188');
});
test('no invented augments for the five Warframes with no localized augment data',()=>{
 assert.deepEqual(Object.values(groups).filter(g=>!g.modIds.length).map(g=>g.name).sort(),['Brysko','Cyte-09','Follie','Narin','Sirius & Orion']);
});
