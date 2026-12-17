const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const w={window:{}};
for(const name of ['catalog-v31','fiches-v30','craft-groups-v32','warframe-stats-v32'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const {CODEX,FICHES,CRAFT_GROUPS,CRAFT_GROUP_ITEMS,WARFRAME_COMPARE_STATS}=w.window;
const byId=new Map([...CODEX,...FICHES,...CRAFT_GROUP_ITEMS].map(x=>[x.id,x]));
const frames=CRAFT_GROUPS.filter(g=>g.variants.every(v=>WARFRAME_COMPARE_STATS[byId.get(v.parentId)?.en]));
test('all build-data Warframes are represented exactly once, with paired versions',()=>{
 const ids=frames.flatMap(g=>g.variants.map(v=>v.parentId));
 assert.equal(ids.length,121);
 assert.equal(new Set(ids).size,121);
 assert.equal(frames.filter(g=>g.variants.length===2).length,53);
 for(const g of frames.filter(g=>g.variants.length===2)){
  const names=g.variants.map(v=>byId.get(v.parentId).en);
  assert.ok(names.includes(names.find(n=>n.endsWith(' Prime')).replace(/ Prime$/,'')));
 }
});
test('Kullervo normal and Prime use a single dossier with both older guides preserved',()=>{
 const g=frames.find(g=>g.variants.some(v=>v.parentId==='item-2685'));
 assert.ok(g.variants.some(v=>v.parentId==='item-2686'));
 assert.ok(g.guideIds.includes('codex-1581244588746874900'));
 assert.ok(g.guideIds.includes('codex-1581229819905970197'));
});
test('all variant component and guide links resolve',()=>{
 for(const g of frames){
  for(const id of [...g.guideIds,...g.variants.flatMap(v=>v.partIds)])assert.ok(byId.get(id),id);
 }
});
test('Ash and Ash Prime retain original official statistics and crafting ingredients',()=>{
 assert.equal(WARFRAME_COMPARE_STATS.Ash.health,455);
 assert.equal(WARFRAME_COMPARE_STATS.Ash.shield,270);
 assert.equal(WARFRAME_COMPARE_STATS['Ash Prime'].shield,365);
 assert.equal(byId.get('item-396').official.credits,25000);
 assert.ok(byId.get('item-396').official.ingredients.some(([name])=>name==='Ash - Systèmes'));
});
