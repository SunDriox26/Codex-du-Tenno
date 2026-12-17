'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {test}=require('node:test');
const {createGraph}=require('../scripts/armes-a-conserver-v38.cjs');
const dist=path.resolve(__dirname,'../dist');

global.window={};
for(const file of ['objectifs-recettes','catalog-v33','profile-equipment','fiches-v30','armes-a-conserver-data-v38']){
  require(path.join(dist,file+'.js'));
}
const {OBJECTIFS_RECETTES,CODEX,PROFILE_EQUIPMENT,FICHES,WEAPON_KEEP_GUIDE:d}=window;
const match=(en)=>Object.keys(d.nodes).find(id=>d.nodes[id].en===en);
const has=(from,to,n)=>d.chains.flatMap(c=>c.steps).some(s=>s.target===match(to)&&s.ingredients.some(i=>i.source===match(from)&&i.qty===n));

test('graph generated deterministically and all fiches remain resolvable',()=>{
  assert.deepEqual(d,createGraph(OBJECTIFS_RECETTES,CODEX,PROFILE_EQUIPMENT));
  assert.equal(d.chains.length,31);
  assert.equal(Object.keys(d.nodes).length,83);
  assert.equal(d.chains.flatMap(c=>c.steps).length,44);
  assert(d.chains.flatMap(c=>c.steps).every(x=>x.yield===1));
  assert.equal(new Set(d.chains.flatMap(c=>c.ids)).size,83);
  const links=new Set([...CODEX,...FICHES].map(r=>r.id));
  for(const node of Object.values(d.nodes)) assert(links.has(node.id),node.name);
});

test('both featured chains, branches and convergences use official quantities',()=>{
  for(const [a,b,n] of [['Lato','Bolto',1],['Bolto','Akbolto',2],['Akbolto','Akjagara',1],['Dual Skana','Akjagara',1],['Cernos','Mutalist Cernos',1],['Mutalist Cernos','Proboscis Cernos',1],['Bolto','Hystrix',1],['Viper','Hystrix',1],['Viper','Twin Vipers',2],['Lex Prime','Aklex Prime',2]])assert(has(a,b,n),[a,b,n].join(' → '));
  assert.equal(d.examples[0].leaves.find(r=>r.id===match('Lato')).qty,2);
  assert.equal(d.examples[0].leaves.find(r=>r.id===match('Dual Skana')).qty,1);
  assert.equal(d.examples[1].leaves.find(r=>r.id===match('Cernos')).qty,1);
});

test('document and interactive rendering: labels, fallbacks and filter',()=>{
  const html=fs.readFileSync(path.join(dist,'armes-a-conserver.html'),'utf8');
  assert.match(html,/<html lang="fr"/);
  assert.match(html,/<label for="keep-search"/);
  for(const href of [...html.matchAll(/(?:href|src)="(armes-a-conserver[^"]+\.(?:js|css))"/g)].map(m=>m[1]))assert(fs.existsSync(path.join(dist,href)));
  const els={};
  const get=id=>els[id]||=( {hidden:false,value:'',listeners:{},addEventListener(e,fn){this.listeners[e]=fn;},focus(){this.focused=true;}} );
  const box=get('keep-chains');
  box.children=d.chains.map(()=>({hidden:false,open:false}));
  let onhash;
  const loc={hash:''};
  vm.runInNewContext(fs.readFileSync(path.join(dist,'armes-a-conserver-v38.js'),'utf8'),{window:{WEAPON_KEEP_GUIDE:d,addEventListener:(_,cb)=>{onhash=cb;}},document:{getElementById:get,querySelectorAll:()=>[]},URLSearchParams,location:loc});
  assert.match(box.innerHTML,/Voir les branches complètes/);
  assert.match(box.innerHTML,/×2/);
  assert.match(box.innerHTML,/Cernos Proboscis/);
  assert.match(get('keep-count').textContent,/83 armes.*44 recettes.*31 familles/);
  const field=get('keep-search');
  field.value='proboscis cernos';field.listeners.input();
  assert.equal(box.children.filter(p=>!p.hidden).length,1);
  field.value='échec inimaginable';field.listeners.input();
  assert.equal(box.children.filter(p=>!p.hidden).length,0);
  assert.match(get('keep-count').textContent,/Aucune/);
  loc.hash='#chaine-2';onhash();
  assert(box.children[1].open);assert(!box.children[1].hidden);
  assert.equal(field.value,'');
  assert.match(fs.readFileSync(path.join(dist,'armes-a-conserver-v38.css'),'utf8'),/@media\(max-width:620px\)/);
});
