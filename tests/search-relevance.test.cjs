const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const search=require('../dist/search-engine-v31.js');
const w={window:{}};
for(const name of ['catalog-v31','fiches-v30'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const rows=[...w.window.CODEX,...w.window.FICHES].map(r=>({...r,key:search.normalize(r.name),enKey:search.normalize(r.en),search:search.normalize([r.name,r.en,r.type,r.family,r.searchAliases,r.guideText,r.arcaneEffect?.stats].join(' '))}));
function hits(term,family='',type=''){const q=search.parse(term);return rows.filter(r=>search.queryMatches(r,q)&&search.familyMatches(r,family)&&search.typeMatches(r,type));}
test('exact type dominates body mentions, even with selected subcategory',()=>{
 const results=hits('Arcane','Armes de mêlée');assert.equal(results.length,13);assert.ok(results.every(x=>x.type==='Arcane'));assert.ok(!results.some(x=>x.name==='Arca Titron'));
 assert.equal(hits('Arcanes').length,174);
});
test('shotgun exclusive arcanes include both Vendetta and Chipflip',()=>{
 const r=hits('Arcane','Fusils à pompe');assert.equal(r.length,2);assert.deepEqual(r.map(x=>x.en).sort(),['Shotgun Chipflip','Shotgun Vendetta']);
 assert.equal(hits('Arcane de fusil à pompe').length,2);
});
test('secondary filters and keyword combine without introducing other types',()=>{
 const r=hits('Arcane','Pistolet');assert.equal(r.length,20);
 assert.equal(hits('Arcane Cascadia','Pistolet').length,4);
 assert.equal(hits('Arcane Énergétique','Pistolet').length,0);
 assert.equal(hits('Arcane Énergétique')[0].name,'Arcane Énergétique');
});
test('predefined categories and ranking preserve useful ordinary keyword queries',()=>{
 assert.ok(hits('mods poison').every(x=>x.type==='Mod'));
 assert.ok(hits('Armes').every(x=>search.typeMembers('Armes').includes(x.type)));
 const q=search.parse('Wisp');
 const byRank=rows.filter(r=>search.queryMatches(r,q)).sort((a,b)=>search.rank(a,q)-search.rank(b,q));
 assert.equal(byRank[0].name,'Wisp');
 assert.ok(search.rank({key:'poison',type:'Mécanique'},search.parse('Poison'))<search.rank({key:'arme',type:'Arme principale'},search.parse('Poison')));
});
test('all 181 arcane effects accounted for: 174 playable, seven retired',()=>{
 const a=w.window.CODEX.filter(x=>x.type==='Arcane');
 assert.equal(a.length,174);
 assert.equal(new Set(a.map(x=>x.en)).size,174);
 assert.ok(a.every(x=>x.arcaneEffect.levels.length===x.arcaneEffect.rank+1&&x.image&&(x.drops.length||x.arcanePaths.length||x.arcaneVendors.length)));
});
