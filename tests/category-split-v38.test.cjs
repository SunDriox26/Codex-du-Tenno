'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),vm=require('node:vm');
const {classify,apply,legacyFarmLink}=require('../dist/category-split-v38.js');
const data=vm.createContext({window:{}});
for(const f of ['catalog-v33.js','fiches-v30.js'])vm.runInContext(fs.readFileSync('dist/'+f,'utf8'),data);
const {CODEX,FICHES}=data.window;
test('Resources and Farm assign all formerly combined rows, preserving record IDs',()=>{
 const old=[...CODEX,...FICHES].filter(r=>r.cat===0);const mapped=old.map(r=>({...r,...classify(r)}));
 assert.ok(mapped.filter(r=>r.cat===6).length>1000);assert.ok(mapped.filter(r=>r.cat===0).length>2000);
 assert.equal(mapped.length,old.length);assert.equal(new Set(mapped.map(r=>r.id)).size,mapped.length);
 assert.ok(mapped.filter(r=>r.type==='Relique').every(r=>r.cat===6));
 assert.ok(mapped.filter(r=>['Ressource','Composant','Poisson'].includes(r.type)).every(r=>r.cat===0));
 assert.ok(mapped.filter(r=>['Tables de drop','Drops des boss','Farm des Warframes','Farm des armes et équipements'].includes(r.family)).every(r=>r.cat===6));
 assert.equal(classify(old.find(r=>r.id==='codex-1581238525347496016')).cat,6);
 assert.equal(classify(old.find(r=>r.name==='Cellule Orokin')).cat,0);
});
test('legacy resource farm filter links survive with unchanged query and anchor',()=>{
 let next;legacyFarmLink({pathname:'/ressources.html',search:'?q=ash&family=Farm+des+Warframes&page=2',hash:'#results',replace:x=>next=x});assert.equal(next,'farm.html?q=ash&family=Farm+des+Warframes&page=2#results');
 next=null;legacyFarmLink({pathname:'/ressources.html',search:'?q=plastides',hash:'',replace:x=>next=x});assert.equal(next,null);
});
test('old category page remains and new Farm page has separate navigation',()=>{
 for(const [file,cat] of [['ressources.html',0],['farm.html',6]]){const s=fs.readFileSync('dist/'+file,'utf8');assert.match(s,new RegExp('data-category="'+cat+'"'));assert.match(s,/href="farm.html"/);assert.match(s,/href="ressources.html"/);}
});
test('new guides rank first even when their name starts with an existing type filter',()=>{
 const s=require('../dist/search-engine-v38.js');const context=vm.createContext({window:{FICHES:[]}});vm.runInContext(fs.readFileSync('dist/guide-index-v38.js','utf8'),context);
 const guides=context.window.FICHES.map(r=>({...r,key:s.normalize(r.name),search:s.normalize([r.name,r.en,r.searchAliases,r.guideText].join(' '))}));
 for(const [query,id] of [['armes à conserver','guide-v38-armes-a-conserver'],['armes à garder','guide-v38-armes-a-conserver'],['amplificateurs','guide-v38-amplificateurs'],['amp','guide-v38-amplificateurs']]){
  const intent=s.parse(query),hits=guides.filter(r=>s.queryMatches(r,intent));assert.equal(intent.types.length,0);assert.ok(hits.some(r=>r.id===id));assert.equal(s.rank(hits.find(r=>r.id===id),intent),-1);
 }
 assert.equal(s.parse('Armes').label,'Armes');assert.equal(s.parse('Arcane de fusil à pompe').label,'Arcane');
});
test('clean Vercel paths retain search, filter and pagination when returning to the list',()=>{
 const s=fs.readFileSync('dist/app.js','utf8');const header=s.slice(0,s.indexOf('let listingAddress=null;'));
 const context=vm.createContext({window:{},document:{},URL,location:{origin:'https://codexdutenno.vercel.app'}});
 vm.runInContext(header,context);for(const path of ['/farm?q=Axi+B13&page=2#results','/ressources.html?type=Ressource#results','/arsenal?q=ash','/armes-a-conserver.html','/amplificateurs.html'])assert.equal(vm.runInContext('safeBack('+JSON.stringify(path)+')',context),path);
 assert.equal(vm.runInContext("safeBack('https://another-site.example/farm')",context),null);
});
