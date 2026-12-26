'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const AFF='codex-1581324010493575329',MR='codex-1581324013072949278';
function load(){const w={};w.window=w;vm.createContext(w);for(const f of ['fiches-v41.js','catalog-v41.js','mechanics-enrich-v50.js'])vm.runInContext(read(f),w,{filename:f});return w;}
test('les fiches Affinité et Maîtrise sont complétées, une seule fois',()=>{
 const w=load(),g=id=>w.FICHES.find(r=>r.id===id);
 const once=g(AFF).guideText;
 assert.match(once,/50 m/);assert.match(once,/Fosfor Blau/);assert.match(once,/Unité Vivifiante/);
 assert(once.indexOf('### Portée de partage')<once.indexOf('💡 Pour faire progresser une arme'));
 assert.match(g(MR).guideText,/\*\*Railjack\*\*[\s\S]*75 000[\s\S]*\*\*Duviri\*\*[\s\S]*60 000/);
 assert.doesNotMatch(g(MR).guideText,/selon leurs règles/);
 vm.runInContext(read('mechanics-enrich-v50.js'),w);assert.equal(g(AFF).guideText,once);
});
test('le complément survit à un export reformulé',()=>{
 const w={FICHES:[{id:MR,guideText:'Texte réécrit.'}]};w.window=w;vm.createContext(w);vm.runInContext(read('mechanics-enrich-v50.js'),w);
 assert.match(w.FICHES[0].guideText,/^Texte réécrit\.\n\n### Inhérences/);
});
test('chaque lien d’icône mène à une entrée existante',()=>{
 const w=load(),ids=new Set([...w.FICHES,...w.CODEX].map(r=>r.id));
 for(const id of [AFF,MR])for(const x of w.FICHES.find(r=>r.id===id).gameIcons.items){assert(x.image?fs.existsSync(path.join(dist,x.image.src)):x.id,x.name);for(const k of [x.id,x.href])if(k)assert(ids.has(k),k);}
});
test('le script est chargé entre les données et l’application',()=>{
 for(const f of fs.readdirSync(dist).filter(f=>f.endsWith('.html'))){const h=read(f);if(!h.includes('src="app-v42.js"')||!h.includes('src="fiches-v41.js"'))continue;
  const at=h.indexOf('src="mechanics-enrich-v50.js"');assert(at>h.indexOf('src="fiches-v41.js"')&&at<h.indexOf('src="app-v42.js"'),f);}
});
