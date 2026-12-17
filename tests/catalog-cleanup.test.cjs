const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const data={window:{}};
for(const name of ['catalog-v30','fiches-v30','report-index-v30','retired-v30'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),data);
const {CODEX,FICHES,REPORT_INDEX,CODEX_RETIRED}=data.window;
const arc=CODEX.filter(a=>a.type==='Arcane');
test('technical placeholder and obsolete group removal',()=>{
 assert.equal(CODEX.length,6370);assert.equal(FICHES.length,1472);
 const ids=new Set([...CODEX,...FICHES].map(x=>x.id));
 assert.equal(Object.keys(CODEX_RETIRED).length,50);
 for(const id of Object.keys(CODEX_RETIRED)){assert.ok(!ids.has(id));assert.ok(!REPORT_INDEX.some(x=>x.id===id));}
 assert.ok(!CODEX.some(x=>x.technicalName));assert.ok(!FICHES.some(x=>x.cat===3&&x.family==='Arcanes'));
});
test('all 174 individual arcane cards retain effect, image and acquisition',()=>{
 assert.equal(arc.length,174);
 assert.equal(arc.filter(x=>x.family==='Pistolet').length,20);assert.equal(arc.filter(x=>x.family==='Armes de mêlée').length,13);
 assert.equal(new Set(arc.map(x=>x.id)).size,174);
 for(const a of arc){assert.ok(a.arcaneDetail&&a.image&&a.arcaneEffect.stats.length&&a.arcaneEffect.levels.length===a.arcaneEffect.rank+1,a.name);assert.ok(a.drops.length||a.arcaneVendors.length||a.arcanePaths.length,a.name);}
});
