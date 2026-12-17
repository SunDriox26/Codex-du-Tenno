const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.env.CODEX_CHECKOUT||path.join(__dirname,'..');
const appPath=process.env.CODEX_APP||path.join(root,'dist/app.js');
const ld=f=>fs.readFileSync(path.join(root,'dist',f),'utf8'), html=ld('fiche.html');
const loc={origin:'https://codexdutenno.vercel.app',pathname:'/index.html',search:'',hash:'',replace(){}};
const w=vm.createContext({window:{addEventListener(){}},document:{body:{dataset:{page:'detail',category:'-1'}},getElementById:()=>null,querySelectorAll:()=>[]},URL,URLSearchParams,location:loc});
const sources=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]).filter(x=>!/(kuva-theme|codex-menu|profile-nav|personal-tools|^app)/.test(x));
for(const f of sources)vm.runInContext(ld(f),w);
const raw=fs.readFileSync(appPath,'utf8');
vm.runInContext(raw.slice(0,raw.indexOf('if(isDetail){renderDetail();}')),w);
let idx=raw.indexOf('/* search-intent-v41 */');
assert(idx>=0);
const functions=raw.slice(idx,raw.indexOf('function setOptions(',idx)).replace('selected===5','category===5');
vm.runInContext(`function q(category,query,t=''){let base=groupedListing(category),search=window.CodexSearch;${functions};
 intent=parseUserSearch(query);return tightenNamedResults(rowsForType(t,true),intent).sort((a,b)=>betterSearchRank(a,intent)-betterSearchRank(b,intent)||norm(a.name).localeCompare(norm(b.name),'fr'));
};`,w);
const query=(q='',cat=-1,t='')=>Array.from(vm.runInContext('q('+cat+','+JSON.stringify(q)+','+JSON.stringify(t)+')',w));
test('exact compound title ranks clearly and suppresses generic prose noise',()=>{
 const x=query('Roulade Parade');
 assert(x.length>=1&&x.length<=3,x.map(r=>r.name).join(' | '));
 assert.equal(x[0].name,'Roulade Parade');
 assert(x.every(r=>/Roulade Parade/i.test(r.name)),x.map(r=>r.name).join(' | '));
});
test('Farm prefix and suffix search acquisition intent, retain canonical target',()=>{
 for(const term of ['farm wisp','Wisp farm','où farmer Wisp','Farm de Wisp']){
  const rows=query(term);
  assert(rows.some(r=>r.name.startsWith('Wisp')),term+': '+rows.map(r=>r.name).join(' | '));
 }
 assert.equal(query('farm nataruk')[0].name,'Nataruk');
 assert(query('farm cellule orokin').some(r=>/cellule orokin/i.test(r.name)));
});
test('preferred public guide names beat unrelated objects or weapon names',()=>{
 assert(query('mods riven')[0].name.includes('guide complet'));
 assert.equal(query('amp')[0].guidePage,'amplificateurs.html');
 assert(!query('amp').some(r=>r.name==='Amphis'));
 assert.equal(query('arcane énergie')[0].id,'item-361');
});
test('preserves expected search without exact name: prose, effects and type facets',()=>{
 assert(query('poison').some(r=>r.name==='Éléments et combinaisons'));
 assert(query('composants wisp').some(r=>/Prime — Neuroptiques/.test(r.name)));
 assert(query('Arcane de mêlée').length>5);
 assert(query('relique axi').length>100);
 assert.equal(query('statut gaz')[0].name,'Éléments et combinaisons');
 assert.equal(query('wisp prime neuroptiques')[0].name,'Wisp Prime — Neuroptiques');
 assert(query('wisp').length>0);
});
test('empty default collection and category counts remain stable',()=>{
 assert(query('',5).length>4000);
 const resources=query('',0);assert(resources.length>900);assert(!resources.some(r=>r.family==='Scènes Captura'||r.family==='Schémas d’apparence')); assert(query('',5).some(r=>r.family==='Scènes Captura'));
 assert(query('farm',6).length>1000);
 assert(query('famille fictive introuvable').length===0);
});
test('V42 English and French spellings open the same French canonical fiche',()=>{
 for(const [en,fr] of [['Bite','Morsure'],['Rolling Guard','Roulade Parade'],['Arcane Energize','Arcane Énergétique']]){
  const a=query(en),b=query(fr);assert(a.length>0&&b.length>0,en);assert.equal(a[0].name,fr);assert.equal(a[0].id,b[0].id);assert.equal(a.filter(r=>r.name===fr).length,1);
 }
 assert.equal(query('Bite').length,1);assert.equal(query('Mod Bite')[0].name,'Morsure');assert.equal(query('Bite',3)[0].name,'Morsure');
});
vm.runInContext(`function suggest(category,query,t=''){let base=groupedListing(category),search=window.CodexSearch;${functions}; intent=parseUserSearch(query);return suggestionMatches(rowsForType(t,false),intent);};`,w);
const suggestions=(q,cat=-1,t='')=>Array.from(vm.runInContext('suggest('+cat+','+JSON.stringify(q)+','+JSON.stringify(t)+')',w));
test('V42 suggestions use names, canonical IDs, translations and bounded typo correction',()=>{
 assert.equal(suggestions('Bite')[0].row.name,'Morsure');assert.equal(suggestions('Rollin')[0].row.name,'Roulade Parade');
 assert.equal(suggestions('Morsurre')[0].row.name,'Morsure');assert(suggestions('Morsurre')[0].score>=5);
 assert.equal(suggestions('Roulade Prade')[0].row.name,'Roulade Parade');
 assert(suggestions('Arcane Energzie').some(x=>x.row.name==='Arcane Énergétique'));
 assert.equal(suggestions('xzkqvpmfuw').length,0);assert.equal(suggestions('Bite',3,'Mod')[0].row.name,'Morsure');
 assert(!suggestions('Bite',4).some(x=>x.row.name==='Morsure'));
 assert.equal(suggestions('Arcane').length,0);
});
