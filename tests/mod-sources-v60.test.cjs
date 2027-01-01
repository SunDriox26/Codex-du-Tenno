'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8');
const w={};w.window=w;vm.createContext(w);
for(const f of ['catalog-v41.js','fiches-v41.js','mod-fixes-v60.js','mod-sources-data.js','mod-sources-v60.js'])vm.runInContext(read(f),w,{filename:f});
const S=w.CODEX_MOD_SOURCES,mods=Object.entries(S.mods),render=(en,view)=>w.CodexModSources.render(S,en,view);
const text=html=>html.replace(/<[^>]+>/g,' ').replace(/[\s\u00a0\u202f]+/g,' ');
const rows=en=>S.mods[en].r.map(([i,...v])=>[S.places[i],...v]);

test('chaque mod du Codex a une entrée, et chaque source pointe vers un lieu et des planètes connus',()=>{
 for(const r of w.CODEX)if(r.type==='Mod')assert(S.mods[r.en],r.en);
 for(const p of S.places){assert(p[0]==='m'||p[0]==='e');assert(p[1]);for(const i of p[2])assert(S.planets[i]);}
 for(const [en,m] of mods)for(const r of m.r||[])assert(S.places[r[0]],en);
});
test('aucun taux hors bornes ni ligne en double, et le tri place les meilleurs en premier',()=>{
 for(const [en,m] of mods){
  const seen=new Set(),chances={m:[],e:[]};
  for(const [i,v] of m.r||[]){
   assert(!seen.has(i),en);seen.add(i);const p=S.places[i];assert(v>=0&&v<=100,en);
   if(p[0]==='e'){assert(p[5]>=0&&p[5]<=100,en);chances.e.push(p[5]*v/100);}else if(p[4]!==2)chances.m.push(v);
  }
  for(const list of Object.values(chances))assert.deepEqual(list,[...list].sort((a,b)=>b-a),en);
 }
});
test('un taux absent s’affiche « Taux inconnu », jamais 0 %',()=>{
 assert.equal(w.CodexModSources.percent(0),'Taux inconnu');
 for(const [en] of mods)for(const view of ['full','compact']){
  const t=text(render(en,view));
  assert.doesNotMatch(t,/(?<![\d,])0 %/,en);assert.doesNotMatch(t,/undefined|NaN|null|\[object/,en);
 }
 assert.match(text(render('Energy Field')),/Taux inconnu/);assert.match(text(render('Mod inexistant')),/Taux inconnu/);
});
test('chance par élimination = chance de mod × part du mod, avec le détail du calcul',()=>{
 const dog=rows('Condition Overload').find(([p])=>p[1]==='Diploïde Commun');
 assert.equal(dog[0][5],3.5);assert.equal(dog[1],0.67);
 assert.match(text(render('Condition Overload')),/Diploïde Commun .*?0,0235 % 3,5 % × 0,67 %/);
});
test('un objet inscrit deux fois dans une table cumule ses deux taux',()=>{
 assert.equal(rows('Shell Rush').find(([p])=>p[1]==='Montes')[1],11.28);
});
test('un mod ne reçoit plus les butins d’un autre mod dont le nom contient le sien',()=>{
 assert(!JSON.stringify(rows('Serration')).includes('Eradicator'));
 assert(S.mods['Primed Vigor'].w.some(x=>/Tribut/.test(x[1])));
});
test('le farm recommandé vise une source existante, permanente et chiffrée',()=>{
 let n=0;
 for(const [en,m] of mods){
  if(!m.f)continue;n++;const [kind,i,min,other]=m.f;
  if(kind==='v'){assert.equal(m.w[i][0],'v',en);assert.doesNotMatch(m.w[i][5],/temporaire/i,en);}
  else{const p=S.places[m.r[i][0]];assert.equal(p[0],kind,en);assert(m.r[i][1]>0,en);if(kind==='m'){assert.notEqual(p[4],2,en);assert(min>0,en);}else assert(p[2].length&&!/seulement pendant|absent/.test(p[4]),en);}
  if(other>=0)assert(m.r[other],en);
  assert.match(text(render(en)),/Farm recommandé .*Pourquoi/,en);
 }
 assert(n>1000);
});
test('rangs et effets corrigés, fiches ajoutées sans doublon, entrées douteuses signalées',()=>{
 const mod=en=>w.CODEX.filter(r=>r.type==='Mod'&&r.en===en);
 assert.equal(mod('Serration')[0].modCard.rank,10);assert.match(mod('Serration')[0].modCard.stats[0],/165/);
 assert.equal(mod('Split Chamber')[0].modCard.rank,5);assert.equal(mod('Rifle Riven Mod')[0].modCard.rank,8);
 const ids=w.CODEX.map(r=>r.id);assert.equal(new Set(ids).size,ids.length);
 for(const m of w.CodexModFixes.added){assert.equal(mod(m.en).length,1,m.en);assert(fs.existsSync(path.join(__dirname,'../dist/images/mods',m.file)),m.file);}
 for(const en of w.CodexModFixes.unconfirmed)assert.equal(mod(en)[0]?.modUnconfirmed,true,en);
});
test('les corrections sont chargées partout avec le catalogue, les tableaux seulement sur les fiches',()=>{
 for(const f of fs.readdirSync(path.join(__dirname,'../dist')).filter(f=>f.endsWith('.html'))){
  const h=read(f);if(!h.includes('src="catalog-v41.js"'))continue;
  assert(h.indexOf('src="mod-fixes-v60.js"')>h.indexOf('src="fiches-v41.js"'),f);
  if(h.includes('src="app-v46.js"'))assert(h.indexOf('src="mod-fixes-v60.js"')<h.indexOf('src="app-v46.js"'),f);
  assert(!h.includes('mod-sources-data.js'),f);
 }
 assert(read('fiche.html').includes('src="mod-sources-v60.js"'));
});
