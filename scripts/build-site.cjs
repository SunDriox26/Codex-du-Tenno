// Prépare le site publié : copie dist/ dans site/, puis
//  - écrit d'avance les premières cartes des pages de liste ;
//  - ajoute à chaque script et style l'empreinte de son contenu (plus d'ancienne version en cache) ;
//  - laisse de côté les anciens scripts et styles qu'aucune page n'utilise plus ;
//  - remplit le plan du site avec les pages et les fiches.
// Lancé par Vercel à chaque publication (buildCommand). dist/ n'est jamais modifié.
// Usage : node scripts/build-site.cjs [dossier de sortie]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {SITE,renderList,withSearchHelp,createFiches,versioner}=require('../lib/codex-render.cjs');
const LISTS=['arsenal','modifications','ressources','farm','univers','mecanique','collections'];
// Un script ou style est utile si une page le charge, ou si un script utile le nomme (chargement à la demande).
function usedAssets(dist){
 const names=fs.readdirSync(dist).filter(f=>/\.(?:js|css)$/.test(f)),used=new Set();
 const visit=text=>{for(const m of text.matchAll(/[\w.-]+\.(?:js|css)\b/g))if(!used.has(m[0])&&names.includes(m[0])){used.add(m[0]);visit(fs.readFileSync(path.join(dist,m[0]),'utf8'));}};
 for(const f of fs.readdirSync(dist).filter(f=>f.endsWith('.html')))visit(fs.readFileSync(path.join(dist,f),'utf8'));
 return {used,unused:names.filter(f=>!used.has(f))};
}
function build(out=path.join(__dirname,'..','site')){
 const dist=path.join(__dirname,'..','dist');
 // prerendu-v62.js est ajouté par renderList, aucune page de dist/ ne le nomme.
 const unused=usedAssets(dist).unused.filter(f=>f!=='prerendu-v62.js'),skip=new Set(unused.map(f=>path.join(dist,f)));
 fs.cpSync(dist,out,{recursive:true,filter:f=>!skip.has(f)});
 const stamp=versioner(dist);
 for(const file of fs.readdirSync(dist).filter(f=>f.endsWith('.html'))){
  const page=file.slice(0,-5);
  // /fiche est servie par api/fiche.js, qui lit dist/fiche.html.
  if(page==='fiche'){fs.rmSync(path.join(out,file),{force:true});continue;}
  const source=fs.readFileSync(path.join(dist,file),'utf8');
  const html=LISTS.includes(page)?renderList(dist,page):page==='index'?withSearchHelp(source):source;
  fs.writeFileSync(path.join(out,file),stamp(html));
 }
 const ids=createFiches(dist).publicIds();
 const map=fs.readFileSync(path.join(dist,'sitemap.xml'),'utf8');
 fs.writeFileSync(path.join(out,'sitemap.xml'),map.replace('</urlset>',()=>ids.map(id=>'  <url><loc>'+SITE+'/fiche?id='+id+'</loc></url>\n').join('')+'</urlset>'));
 return {lists:LISTS.length,fiches:ids.length,unused};
}
module.exports={build,usedAssets,LISTS};
if(require.main===module){const r=build(process.argv[2]&&path.resolve(process.argv[2]));console.log(r.lists+' listes préparées, '+r.fiches+' fiches dans le plan du site, '+r.unused.length+' anciens fichiers laissés de côté.');}
