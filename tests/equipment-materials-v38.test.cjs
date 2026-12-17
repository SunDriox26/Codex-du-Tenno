const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const nodes=new Map();
const element=id=>{if(!nodes.has(id))nodes.set(id,{style:{},querySelectorAll:()=>[]});return nodes.get(id)};
const w=vm.createContext({window:{addEventListener(){}},document:{body:{dataset:{page:'detail'}},getElementById:element,querySelectorAll:()=>[]},URL,URLSearchParams,location:{origin:'https://codexdutenno.vercel.app',pathname:'/fiche.html',search:'',hash:''}});
for(const name of ['catalog-v33','ingredients-v33','fiches-v30','craft-groups-v33','warframe-stats-v32','warframe-editorial-v33','public-builds-v33','warframe-augments-v34','element-atlas-v35','discovery-cards-v37','weapon-stats','weapon-damage-v24','weapon-fiche-v37'])vm.runInContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const raw=fs.readFileSync('dist/app.js','utf8');const app=raw.slice(0,raw.indexOf('if(isDetail){renderDetail();}'));
assert(app.length>5000);
vm.runInContext(app,w);
const item=en=>w.window.CODEX.find(r=>r.en===en);
const render=id=>{w.location.search='?id='+id;vm.runInContext('renderDetail()',w);return element('detail').innerHTML;};
test('Acceltra and Prime keep drops/schematic/pieces, never materials in recipe rows',()=>{
 let page=render(item('Acceltra').id);
 for(const name of ['Hexenon','Nano Spores','Plastides','Neurodes'])assert(!page.includes('>'+name+'<'),name);
 assert.match(page,/Ur, Uranus/i);
 assert.match(page,/Schéma et pièces à obtenir/);
 page=render(item('Acceltra Prime').id);
 assert(!page.includes('>Cellule Orokin<'));
 for(const name of ['Canon','Culasse','Crosse'])assert.match(page,new RegExp(name,'i'));
 assert.match(page,/source\(s\) de butin/);
});
test('Wisp & Prime drop details and linked cross-frame parts survive',()=>{
 const page=render(item('Wisp').id);
 assert.match(page,/ropalolyst/i); assert.match(page,/schéma principal/i); assert.match(page,/neuroptiques/i);
 assert.doesNotMatch(page,/Hexenon est requis|>Cellule Orokin<|>Hexenon</i);
 assert.match(render(item('Chroma').id),/Volt.{0,6}Neuroptiques/i);
});
test('a prerequisite weapon survives while Orokin Cells do not; raw recipe unchanged',()=>{
 const a=item('Afuris'),before=JSON.stringify(a.official.ingredients);
 const page=render(a.id);
 assert.match(page,/>Furis</); assert.doesNotMatch(page,/>Cellule Orokin</);
 assert.equal(JSON.stringify(a.official.ingredients),before);
 assert.match(before,/Cellule Orokin/);
});
test('companion fiches and directly opened component recipes retain materials',()=>{
 const c=w.window.CODEX.find(r=>r.name.includes('Échasse Gauth'));
 assert.match(render(c.id),/>Nodule Tepa</);
 const component=w.window.CODEX.find(r=>r.name==='Wisp — Châssis');
 assert.match(render(component.id),/>Hexenon</);
});
