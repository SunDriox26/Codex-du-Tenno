'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.resolve(__dirname,'../dist'),scope={window:{}};
for(const name of ['catalog','fiches','objectifs-recettes'])vm.runInNewContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),scope);
const {CODEX:catalog,FICHES:fiches,OBJECTIFS_RECETTES:recipes}=scope.window;
const byId=new Map(catalog.map(x=>[x.id,x]));
const norm=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const byName=new Map();
for(const x of catalog){for(const k of new Set([x.name,x.en].map(norm).filter(Boolean))){const a=byName.get(k)||[];a.push(x);byName.set(k,a);}}
const ASSET={resource:{},blueprint:{}};
const source=(x,blueprint=false)=>{
 const names=new Set([x.name,x.en].map(norm));
 function matches(s){
  const n=norm(s.replace(/^\s*[\d\s,.'’]+\s*[×x]\s*/u,''));
  return names.has(n)||(blueprint&&[...names].some(k=>n===k.replace(/^schema (de |d )?/,'').replace(/ schema$/,'')+' blueprint'||n==='schema de '+k||n==='schema d '+k||n==='schema '+k));
 }
 const options=(x.drops||[]).filter(d=>d[0]&&typeof d[1]==='number'&&d[1]>0&&d[1]<=100&&[d[2],d[4]].some(s=>s&&matches(s)));
 options.sort((a,b)=>Number(/conclave|lunaro/i.test(a[0]))-Number(/conclave|lunaro/i.test(b[0]))||Number(!a[0].includes('/'))-Number(!b[0].includes('/'))||b[1]-a[1]);
 const sources=[];
 for(const [where,rate,reward] of options){
  if(sources.some(r=>r.where===where))continue;
  const market=/^march[eé]$|chipper|offre de la semaine|achat chez/i.test(where);
  sources.push({where:where.replace(/^([^/]+)\/(.+)$/,'$1 · $2'),rate:market?null:rate,...(market?{kind:'Achat'}:{}),...(/^\s*[\d\s,.]+\s*×/u.test(reward||'')?{reward}:{})});
  if(sources.length>=2)break;
 }
 return sources;
};
const exact=(s)=>{const a=byName.get(norm(s));return a?.length===1?a[0]:null};
for(const [name,id,,recipe] of Object.values(recipes.rows)){
 const r=byId.get(id);
 if(!r)continue;
 const primary=source(r);
 if(primary.length)ASSET.resource[id]={link:id,sources:primary};
 if(!recipe)continue;
 const names=[r.name,name,r.en].filter(Boolean);
 const keys=names.flatMap(n=>[n+' — Schéma',n+' Blueprint','Schéma de '+n,'Schéma d’'+n]);
 const join=[...new Set(keys.map(exact).filter(Boolean))].filter(x=>x.type==='Composant');
 if(join.length>1)continue;
 const blueprint=join[0];
 const output=blueprint?source(blueprint,true):[];
 if(output.length)ASSET.blueprint[id]={link:blueprint.id,sources:output};
}
const manual=[
 ['resource','item-1799','codex-1581228553582940180',[{where:'Mercure · Apollodorus (Survie)',kind:'Butin local'}]],
 ['resource','item-3131','codex-1581232115956064276',[{where:'Mars · Wahiba (Survie)',kind:'Butin local'},{where:'Mercure · Apollodorus (Survie)',kind:'Butin local'}]],
 ['resource','item-3607','codex-1581229136549118136',[{where:'Cérès · Gabii (Survie infestée)',kind:'Butin local'},{where:'Vénus · Malva (Survie)',kind:'Butin local'}]],
 ['resource','item-2699','codex-1581232285569654864',[{where:'Forteresse Kuva · Taveuni (Survie Kuva)',kind:'Récompense fixe',reward:'500 × Kuva par capsule convertie défendue'},{where:'Forteresse Kuva · Tamu (Perturbation), Rotation C',rate:95,reward:'350 × Kuva'}]],
 ['blueprint','item-43','item-44',[{where:'Camp du Voyageur · Chipper, Garnison de Kahl (rang 4 : Colonie)',kind:'Achat'}]],
];
for(const [mode,id,link,sources] of manual){
 if(!byId.has(link)&&!fiches.some(x=>x.id===link))throw Error('Fiche manquante: '+link);
 ASSET[mode][id]={link,sources};
}
fs.writeFileSync(path.join(dist,'objectifs-farm-v23.js'),'window.OBJECTIFS_FARM='+JSON.stringify(ASSET)+';\n');
console.log(Object.fromEntries(Object.entries(ASSET).map(([k,v])=>[k,Object.keys(v).length])));
