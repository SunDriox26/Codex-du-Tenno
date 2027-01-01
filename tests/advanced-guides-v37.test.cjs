'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2]||path.resolve(__dirname,'..'),dist=path.basename(root)==='dist'?root:path.join(root,'dist');
const read=f=>fs.readFileSync(path.join(dist,f),'utf8'), index=read('index.html');
const sandbox={window:{},module:{}};
const indexAssets=[...index.matchAll(/<script[^>]+src="([^"]+)"/g)].map(x=>x[1]).filter(x=>/^(catalog-|fiches-|craft-groups-|guide-index-)/.test(x));
for(const file of [...indexAssets,'public-builds-v33.js','build-data-v27.js'])vm.runInNewContext(read(file),sandbox);
const {CODEX,FICHES,CRAFT_GROUP_ITEMS,PUBLIC_CODEX_BUILDS,CODEX_BUILD_DATA}=sandbox.window;
const byId=new Map([...CODEX,...FICHES,...(CRAFT_GROUP_ITEMS||[])].map(x=>[x.id,x]));
const pages=['arbitrages.html','shield-gate.html','progression-incarnon.html'];
for(const name of pages){
 const page=read(name);assert.match(page,/<meta name="viewport"/);
 for(const [,id] of page.matchAll(/fiche\.html\?id=([\w-]+)/g))assert.ok(byId.has(id),name+' missing '+id);
 for(const [,id,b] of page.matchAll(/build-public\.html\?guide=([\w-]+)&amp;build=([\w-]+)/g))assert.ok(PUBLIC_CODEX_BUILDS.guides[id]?.builds.some(x=>x.id===b),name+' missing build '+id+'/'+b);
 assert.equal(FICHES.filter(x=>x.guidePage===name).length,1);
}
assert.match(index,/guide-index-v37-a\.js[\s\S]*guide-index-v37-de\.js[\s\S]*app-v(?:38(?:-1)?|4[123456])\.js/);
const ids=['item-1413','item-1042','item-1949','item-3534','item-840','item-1905','item-1589','item-2425'];
const mods=Object.fromEntries(CODEX_BUILD_DATA.mods.filter(x=>ids.includes(x.fiche)).map(x=>[x.fiche,x]));
const base=CODEX_BUILD_DATA.equipment.find(x=>x.name==='Paris');assert.equal(base.max,30);assert.ok(base.polarities.includes('naramon'));
function capacity(build){return build.reduce((a,[id,r,p])=>{const m=mods[id];assert.ok(m);assert.ok(r<=m.max);const n=m.drain+r;return a+(m.pol===p?Math.ceil(n/2):n)},0);}
assert.equal(capacity([['item-1413',9],['item-1042',5],['item-1949',5],['item-3534',5],['item-840',3],['item-1905',3]]),60);
assert.equal(capacity([['item-1413',10],['item-1042',5,'madurai'],['item-1589',5,'naramon'],['item-3534',5],['item-840',3],['item-1905',3],['item-2425',5]]),59);
assert.equal(Math.round(900*(1+.6*(2.4-1))),1656);assert.equal(Math.round(900*(1+1.8*(2.4-1))),3168);
assert.match(byId.get('guide-v37-shield-gate').searchAliases,/shield gating/);
console.log('Guides V37 : liens vers fiches et builds, entrées de recherche et calculs OK.');
