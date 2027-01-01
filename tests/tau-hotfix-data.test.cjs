'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8');

const snapshot={};
const els={};
const element=id=>els[id]||={style:{},querySelectorAll:()=>[],querySelector:()=>null,classList:{toggle(){},add(){},remove(){}},scrollIntoView(){}};
const location={origin:'https://codexdutenno.vercel.app',pathname:'/fiche.html',search:'',hash:'',replace(s){this.redirected=s;}};
const ctx=vm.createContext({window:{addEventListener(){}},location,document:{body:{dataset:{page:'detail',category:'-1'}},getElementById:element,querySelectorAll:()=>[]},URL,URLSearchParams,requestAnimationFrame:()=>{}});
const assets=[...read('fiche.html').matchAll(/<script[^>]+src="([^"?]+)"/g)].map(x=>x[1]).filter(x=>!/(kuva-theme|codex-menu|profile-nav|personal-tools|back-to-top|^app)/.test(x));
for(const f of assets) {
 if(f==='tau-hotfix-data-v45.js') {
  const {CODEX,FICHES,CODEX_CONSOLIDATIONS}=ctx.window;
  snapshot.catalogueIds=CODEX.map(r=>r.id).join(',');
  snapshot.ficheIds=FICHES.map(r=>r.id).join(',');
  snapshot.redirects=JSON.stringify(CODEX_CONSOLIDATIONS.redirects);
 }
 vm.runInContext(read(f),ctx,{filename:f});
}
const app=read('app-v46.js');
vm.runInContext(app.slice(0,app.indexOf('if(isDetail){renderDetail();}')),ctx);
vm.runInContext(read('mod-sources-data.js'),ctx);
// Les tableaux d'obtention des mods sont remplis après l'affichage : on fait ici le même remplissage.
const fill=html=>html.replace(/<div class="mod-sources" data-mod="([^"]*)" data-view="(\w+)">.*?<\/div>/g,(_,en,view)=>ctx.window.CodexModSources.render(ctx.window.CODEX_MOD_SOURCES,en,view));
const render=id=>{
 location.search='?id='+id;
 location.redirected=null;element('detail').innerHTML='';
 vm.runInContext('renderDetail()',ctx);
 return fill(element('detail').innerHTML);
};
const record=id=>ctx.window.CODEX.find(r=>r.id===id);
const plain=text=>text.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ');

test('the Tau overlay preserves all catalogue and fiche IDs and existing redirects',()=>{
 // mod-fixes-v60.js ajoute ensuite quelques mods absents de l'export, tous en « mod-… ».
 assert.equal(ctx.window.CODEX.map(r=>r.id).filter(id=>!id.startsWith('mod-')).join(','),snapshot.catalogueIds);
 assert.equal(ctx.window.FICHES.map(r=>r.id).join(','),snapshot.ficheIds);
 assert.equal(JSON.stringify(ctx.window.CODEX_CONSOLIDATIONS.redirects),snapshot.redirects);
});
test('all seven Caustic drop tables and their editorial guides use the new pool rate',()=>{
 const rows=ctx.window.CODEX.filter(r=>r.en.startsWith('Caustic ')&&/Caustiques/.test(r.family||''));
 assert.equal(rows.length,7);
 for(const r of rows) {
  assert.equal(r.drops.length,3,r.name);
  assert(r.drops.every(d=>d[1]===0.8574),r.name);
  const html=plain(render(r.id));
  assert.match(html,/0,8574\s*%/);
  assert.doesNotMatch(html,/0,4287\s*%/);
 }
 assert.match(plain(render('codex-1581162188704583682')),/6\s*%.*0,86\s*%/);
});
test('Fornax enemy pools preserve distinct rates; both aura fiches resolve with the official enemies',()=>{
 assert.equal(record('item-1806').drops[0][1],0.0471);
 assert.equal(record('item-1735').drops[0][1],0.0483);
 assert.equal(record('item-5741').drops[0][1],0.048);
 assert.deepEqual([...new Set(record('item-2178').drops.map(d=>d[1]))].sort(),[0.0471,0.048,0.0483]);
 assert.equal(record('item-5744').drops[0][1],0.1599);
 for(const id of ['codex-1581338248242794570','codex-1581338249509736580']){
  const text=plain(render(id));
  assert.match(text,/Drowner Alkonost/); assert.match(text,/0,1569\s*%/);
  assert.match(text,/Aucune rotation hebdomadaire sur Perita/);
 }
});
test('the public arcane fiche and the gated Atelier dataset share the revised Chipflip effect',()=>{
 const html=plain(render('item-3582'));
 assert.match(html,/\+150 % de chance critique/);
 assert.match(html,/\+150 % de dégâts critiques/);
 assert.doesNotMatch(html,/\+200%|Chances de Statut hors Points Faibles/i);
 assert.match(plain(render('item-315')),/2 à 12 %/);
 const fixture={arcanes:[{id:'a-b71d5ce1c084fc8f',levels:[['obsolete']]},{id:'untouched',levels:[['unchanged']]}]};
 assert.equal(ctx.window.CodexTauPatch.applyBuild(fixture),fixture);
 assert.match(fixture.arcanes[0].levels[0][0],/non vérifié/);
 assert.match(fixture.arcanes[0].levels[5][0],/\+150 % de chance critique/);
 assert.deepEqual(fixture.arcanes[1].levels,[['unchanged']]);
 assert.match(read('build-v56.js'),/CodexTauPatch\.applyBuild\(data\)/);
 assert(read('build.html').indexOf('tau-hotfix-data-v45.js')<read('build.html').indexOf('build-v56.js'));
});
test('actualités, merchants, Fornax, and old relic/blueprint URLs show the new sourced data',()=>{
 const news=read('actualites.html');
 assert.match(news,/45\.0\.5 \+ 5\.1/);assert.match(news,/45\.0\.4/);assert.match(news,/45\.0\.3/);
 assert.equal([...news.matchAll(/class="news-newest"/g)].length,1);
 assert.match(plain(render('item-1483')),/100 pour le rang 5/);
 assert.match(plain(render('codex-1581237837918113833')),/Drown the Drowners.*Eximus/);
 assert.match(plain(render('codex-1581251748134265004')),/5 000 points de réputation/);
 assert.match(plain(render('item-644')),/25 ducats/);
 assert.match(plain(render('item-1786')),/25 ducats/);
 assert.match(plain(render('item-4507')),/Meso V21/);
 for(const id of ['item-4235','item-4247','item-4571'])assert.match(plain(render(id)),/de nouveau disponible chez Catulast/);
});
