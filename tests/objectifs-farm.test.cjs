'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {calculate}=require('../dist/objectifs-v38.js');
const ctx={window:{}};
for(const file of ['objectifs-farm-v23','objectifs-recettes','profile-equipment','catalog','fiches'])vm.runInNewContext(fs.readFileSync(require.resolve('../dist/'+file+'.js'),'utf8'),ctx);
const {OBJECTIFS_FARM:farm,OBJECTIFS_RECETTES:recipes,PROFILE_EQUIPMENT:equipment,CODEX,FICHES}=ctx.window;
const calculateOne=name=>calculate(recipes,{[equipment.find(r=>r.name===name).key]:1});
test('Aegrit: tous les postes ont un lieu et le schéma s’achète',()=>{
 const calc=calculateOne('Aegrit');
 assert.equal(calc.resources.length,4);
 for(const r of calc.resources)assert.ok(farm.resource[r.link]?.sources.length,r.name);
 const blueprint=farm.blueprint[calc.blueprints[0].link];assert.equal(blueprint.link,'item-44');assert.equal(blueprint.sources[0].kind,'Achat');assert.equal(blueprint.sources[0].rate,undefined);
 const local=farm.resource['item-3131'].sources[0];assert.match(local.where,/Wahiba/);assert.equal(local.rate,undefined);
 const fixed=farm.resource['item-2699'].sources;assert.match(fixed[0].reward,/500/);assert.equal(fixed[0].rate,undefined);assert.equal(fixed[1].rate,95);
});
test('les méthodes, les récompenses et les liens restent liés à la bonne donnée',()=>{
 const ids=new Set([...CODEX,...FICHES].map(x=>x.id));
 assert.ok(Object.values(farm.resource).some(r=>r.sources.some(s=>s.rate===100)));
 for(const group of Object.values(farm))for(const item of Object.values(group)){
  assert.ok(ids.has(item.link),item.link);assert.ok(item.sources.length<=2);
  for(const s of item.sources)assert.ok(s.rate==null||(s.rate>0&&s.rate<=100));
 }
 assert.equal(farm.resource['item-0-missing'],undefined);
 const wisp=calculateOne('Wisp Prime');assert.equal(wisp.credits,70000);
 assert.equal(farm.blueprint[wisp.blueprints.find(x=>x.name==='Wisp Prime').link].link,'item-6179');
});
test('le rendu des objectifs enregistrés garde les schémas et lieux, sans liste de ressources',async()=>{
 class Node {
  constructor(tag=''){this.tag=tag;this.children=[];this.value='';this.dataset={};this.textContent='';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(){}
  addEventListener(){}
  text(){return this.textContent+this.children.map(c=>typeof c==='string'?c:c.text()).join(' ');}
 }
 const byId=new Map(),getElementById=id=>{if(!byId.has(id))byId.set(id,new Node());return byId.get(id);};
 const ids=Object.fromEntries(['Aegrit','Wisp Prime','Sirocco'].map(name=>[name,equipment.find(x=>x.name===name).key]));
 const result={ok:true,authenticated:true,goals:{[ids.Aegrit]:1,[ids['Wisp Prime']]:1,[ids.Sirocco]:1}};
 const html=fs.readFileSync(require.resolve('../dist/objectifs.html'),'utf8');
 assert.match(html,/src="objectifs-v38\.js"/);
 vm.runInNewContext(fs.readFileSync(require.resolve('../dist/objectifs-v38.js'),'utf8'),{
  document:{getElementById,createElement:t=>new Node(t),createTextNode:s=>s},
  window:{OBJECTIFS_FARM:farm,OBJECTIFS_RECETTES:recipes,PROFILE_EQUIPMENT:equipment},
  location:{origin:'https://codexdutenno.vercel.app',search:''},URL,URLSearchParams,
  fetch:async()=>({ok:true,json:async()=>result}),
 });
 await new Promise(resolve=>setImmediate(resolve));
 const totals=getElementById('goal-totals').text(),goals=getElementById('goal-current').text();
 assert.match(goals,/Aegrit/);assert.match(goals,/Wisp Prime/);assert.match(goals,/Sirocco/);
 assert.match(totals,/Schéma — Aegrit/);assert.match(totals,/Chipper/);assert.match(totals,/Schéma — Wisp Prime/);assert.match(totals,/À obtenir séparément/);
 assert.doesNotMatch(totals,/Ferrite|Morphics|Plaque d'Alliage|Ressources et pièces à réunir|Sous-composants à fabriquer/);
});
