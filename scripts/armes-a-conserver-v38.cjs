'use strict';
// Generate a public handoff graph from the same official-export-derived recipes as Objectifs.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');

function createGraph(recipes,catalog,equipment) {
  const types=new Set(['Arme principale','Arme secondaire','Arme de mêlée','Arch-Fusil','Arch-Mêlée','Arme de sentinelle']);
  const catalogueMap=new Map(catalog.filter(x=>types.has(x.type)).map(x=>[x.id,x]));
  const eqById=new Map(equipment.map(x=>[x.id,x]));
  const rows=new Map(Object.entries(recipes.rows).filter(([,row])=>catalogueMap.has(row[1])));
  const edges=new Map();
  for(const [target,row] of rows){
    for(const [source,qty] of row[3]?.[3]||[]){
      const from=String(source);
      if(!rows.has(from)||!Number.isInteger(qty)||qty<1)continue;
      if(!edges.has(target))edges.set(target,new Map());
      const group=edges.get(target);
      group.set(from,(group.get(from)||0)+qty);
    }
  }
  const adjacent=new Map(),outputs=new Map();
  for(const [target,ingredients] of edges)for(const from of ingredients.keys()){
    if(!adjacent.has(from))adjacent.set(from,new Set());
    if(!adjacent.has(target))adjacent.set(target,new Set());
    adjacent.get(from).add(target);adjacent.get(target).add(from);
    if(!outputs.has(from))outputs.set(from,new Set());
    outputs.get(from).add(target);
  }
  const nodes={};
  for(const n of adjacent.keys()){
    const item=catalogueMap.get(rows.get(n)[1]),eq=eqById.get(item.id);
    nodes[n]={name:item.name,en:item.en,type:item.type,id:eq?.urlId||item.id,image:item.image?.src||eq?.image||null};
  }
  const done=new Set(),chains=[];
  const collator=new Intl.Collator('fr',{sensitivity:'base',numeric:true});
  const byName=(a,b)=>collator.compare(nodes[a].name,nodes[b].name);
  const preferred=ids=>{
    for(const [rank,en] of ['Lato','Cernos'].entries())if(ids.some(id=>nodes[id].en===en))return rank;
    return Infinity;
  };
  const branchLevel=(n,visited=new Set())=>{
    if(visited.has(n))throw Error('Cycle dans les armes : '+nodes[n].name);
    if(!edges.has(n))return 0;
    return 1+Math.max(...[...edges.get(n).keys()].map(v=>branchLevel(v,new Set([...visited,n]))));
  };
  for(const start of adjacent.keys()){
    if(done.has(start))continue;
    const queue=[start],ids=[];
    while(queue.length){
      const n=queue.pop();
      if(done.has(n))continue;
      done.add(n);ids.push(n);
      for(const other of adjacent.get(n))queue.push(other);
    }
    const leaves=ids.filter(n=>!edges.has(n)).sort(byName);
    const finals=ids.filter(n=>!outputs.has(n)).sort(byName);
    const steps=ids.filter(n=>edges.has(n)).sort((a,b)=>branchLevel(a)-branchLevel(b)||byName(a,b)).map(target=>({
      target,
      ingredients:[...edges.get(target)].map(([source,qty])=>({source,qty})),
      yield:rows.get(target)[3][0]
    }));
    assert(leaves.length&&finals.length);
    chains.push({leaves,finals,ids,steps});
  }
  chains.sort((a,b)=>preferred(a.ids)-preferred(b.ids)||byName(a.leaves[0],b.leaves[0]));
  const entries=Object.fromEntries(chains.flatMap(c=>c.steps.map(s=>[s.target,s])));
  function startingItems(target){
    const leaves=new Map();
    const feed=(node,total)=>{
      const s=entries[node];
      if(!s){leaves.set(node,(leaves.get(node)||0)+total);return;}
      assert.equal(s.yield,1,'Pour un rendement différent de 1, calculer les surplus partagés.');
      for(const {source,qty} of s.ingredients)feed(source,qty*total);
    };
    feed(target,1);
    return [...leaves].sort(([a],[b])=>byName(a,b)).map(([id,qty])=>({id,qty}));
  }
  // Focus the examples requested in the brief, without hard-coding any quantities.
  const examples=['Akjagara','Proboscis Cernos'].map(en=>{
    const target=Object.keys(nodes).find(k=>nodes[k].en===en);
    assert(target,'Exemple introuvable : '+en);
    return {target,leaves:startingItems(target),chain:chains.findIndex(c=>c.ids.includes(target))};
  });
  return {source:recipes.source,date:recipes.date,nodes,chains,examples};
}
if(require.main===module){
  const dist=path.resolve(process.argv[2]||path.join(__dirname,'../dist'));
  global.window={};
  for(const f of ['objectifs-recettes','catalog-v33','profile-equipment'])require(path.join(dist,f+'.js'));
  const d=createGraph(window.OBJECTIFS_RECETTES,window.CODEX,window.PROFILE_EQUIPMENT);
  fs.writeFileSync(path.join(dist,'armes-a-conserver-data-v38.js'),'window.WEAPON_KEEP_GUIDE='+JSON.stringify(d)+';\n');
  console.log(d.chains.length+' familles, '+Object.keys(d.nodes).length+' armes et '+d.chains.flatMap(c=>c.steps).length+' recettes.');
}
module.exports={createGraph};
