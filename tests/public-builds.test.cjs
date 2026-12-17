const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const editorial=require('../dist/warframe-editorial-v33.js');
const w={window:{}};
for(const name of ['catalog-v31','fiches-v30','public-builds-v33','craft-groups-v32'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const g=w.window.PUBLIC_CODEX_BUILDS.guides;
const by=new Map([...w.window.CODEX,...w.window.FICHES,...w.window.CRAFT_GROUP_ITEMS].map(r=>[r.id,r]));
test('384 complete public builds with exact original line ranges and all images',()=>{
 assert.equal(Object.keys(g).length,128);
 let count=0;
 for(const [id,guide] of Object.entries(g)){
  assert.equal(guide.builds.length,3);assert.ok(by.get(guide.ficheId));
  const lines=by.get(id).guideText.split('\n');
  for(const b of guide.builds){
   count++;assert.equal(b.mods.length,8);assert.equal(new Set(b.mods.map(x=>x.catalogId)).size,8);assert.equal(lines[b.startLine].trim(),b.heading.trim());
   assert.equal(lines.slice(b.startLine,b.endLineExclusive).join('\n').trim(),b.raw.trim());
   for(const a of [...b.mods,...b.arcanes,...b.auras,...b.fragments,...[b.posture,b.exilus].filter(Boolean)]){
    const r=by.get(a.catalogId);assert.ok(r,a.name);assert.ok(r.image?.src||r.modCard?.art||a.image,a.name);
   }
   assert.equal(b.fragments.length,0); // original guides supply no shard builds; do not fabricate them.
  }
 }
 assert.equal(count,384);
});
test('Ash redundant stats and acquisition header removed, unique kit remains',()=>{
 let ash=by.get('codex-1581499655580287188');const lines=editorial.suppress(ash);
 assert.equal(lines.length,ash.guideText.split('\n').length);assert.ok(!lines.some(l=>editorial.stats.test(l)||editorial.acquisition.test(l)));assert.ok(lines.some(l=>l.includes('Kit :')));
 assert.equal(editorial.extract(ash).normal,'');
 const rhino=w.window.FICHES.find(x=>x.name==='Rhino — normal et Prime');
 assert.match(editorial.extract(rhino).normal,/Fossa/);
 const ex=w.window.FICHES.find(x=>x.name==='Excalibur — normal, Prime et Umbra');
 assert.match(editorial.extract(ex).prime,/Fondateurs/);assert.match(editorial.extract(ex).umbra,/Sacrifice/);
});
test('public view contains no editing form or connected-only controls',()=>{
 const html=fs.readFileSync('dist/build-public.html','utf8'),js=fs.readFileSync('dist/public-build-view-v34.js','utf8');
 assert.ok(!/<(input|textarea|form)\b/i.test(html));assert.ok(!/<(input|textarea|form)\b/i.test(js));assert.ok(!/localStorage|sessionStorage|fetch\(/.test(js));assert.ok(html.includes('public-build-view-v34.js'));assert.ok(!html.includes('personal-tools.js'));
});
