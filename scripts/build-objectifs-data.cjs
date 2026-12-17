'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist');
const bot=require(process.argv[2]||path.join(root,'..','sebastian-codex','lib','craft'));
const scope={window:{}};
for(const name of ['profile-equipment','catalog','craft-groups'])vm.runInNewContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),scope);
const {PROFILE_EQUIPMENT:equipment,CODEX:catalog}=scope.window;
const db=bot.dataset();
const norm=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const index=(rows,keys)=>{const m=new Map();for(const row of rows)for(const k of new Set(keys(row).map(norm).filter(Boolean))){const a=m.get(k)||[];a.push(row);m.set(k,a);}return m;};
const recipes=index(db.filter(r=>r.recipe&&r.alternates===1),r=>[r.name]);
const links=index(catalog,r=>[r.name,r.en,r.alias]);
const byId=new Map(catalog.map(r=>[r.id,r]));
const target={}, used=new Set();
function mark(id){if(used.has(id))return;used.add(id);const r=db[id];if(r?.recipe&&r.alternates===1)for(const [child] of r.recipe[3])mark(child);}
for(const x of equipment){
 const hits=new Set([...recipes.get(norm(x.name))||[],...recipes.get(norm(x.en))||[]]);
 if(hits.size!==1)continue;
 const r=[...hits][0];target[x.key]=r.id;mark(r.id);
}
const rows={};
for(const id of used){
 const r=db[id],hits=links.get(norm(r.name))||[];
 const exact=hits.filter(x=>norm(x.name)===norm(r.name));
 const resolved=(exact.length===1?exact[0]:hits.length===1?hits[0]:null);
 rows[id]=[r.name,resolved?.id||null,Boolean(r.expand),r.alternates===1?r.recipe:null];
}
for(const [key,id] of Object.entries(target)){
 const eq=equipment.find(x=>x.key===key);
 if(!rows[id][1]&&byId.has(eq.id))rows[id][1]=eq.id;
}
const data={source:bot.SOURCE,date:bot.DATE,target,rows};
fs.writeFileSync(path.join(dist,'objectifs-recettes.js'),'window.OBJECTIFS_RECETTES='+JSON.stringify(data)+';\n');
console.log(Object.keys(target).length+' cibles avec recettes officielles ; '+Object.keys(rows).length+' postes de fabrication/ressource.');
