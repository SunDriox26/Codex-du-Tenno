'use strict';
// Demande de Nony (02/01/2027) : recherche des rubriques comme sur l'accueil, Arsenal épuré, favoris dans l'en-tête, Outils et Guides séparés.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const dist=path.join(__dirname,'../dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const LISTS={arsenal:4,modifications:3,ressources:0,farm:6,univers:2,mecanique:1,collections:5};
const pages=fs.readdirSync(dist).filter(f=>f.endsWith('.html'));
test('chaque rubrique a le même bloc de recherche que l’accueil, sous-catégorie cachée au départ',()=>{
 for(const p of ['index',...Object.keys(LISTS)]){const s=read(p+'.html');
  assert.match(s,/<section class="section[^"]*" id="recherche"[^>]*><h2[^>]*>Recherche /,p);
  assert(s.includes('<span class="family-control" hidden>'),p);}
});
// L'application complète, avec les scripts de la page Arsenal, dans un document minimal.
const catalogue=(()=>{
 const w=vm.createContext({window:{addEventListener(){}},document:{body:{dataset:{page:'detail',category:'-1'}},getElementById:()=>null,querySelectorAll:()=>[]},URL,URLSearchParams,location:{origin:'https://codexdutenno.vercel.app',pathname:'/fiche.html',search:'',hash:'',replace(){}}});
 const scripts=[...read('fiche.html').matchAll(/<script[^>]+src="([\w.-]+\.js)"/g)].map(m=>m[1]).filter(f=>!/^(kuva-theme|codex-menu|profile-nav|personal-tools|mod-hover|back-to-top|admin|app)/.test(f));
 for(const f of scripts)vm.runInContext(read(f),w);
 const app=read('app-v46.js');vm.runInContext(app.slice(0,app.indexOf('if(isDetail){renderDetail();}')),w);
 return code=>vm.runInContext(code,w);
})();
test('Arsenal : les deux index ne sont plus listés, leur fiche existe toujours, Sporelacer est une arme secondaire',()=>{
 for(const cat of [-1,4])for(const id of ['codex-1581521480724779050','codex-1581597644755570781'])assert.equal(catalogue('groupedListing('+cat+').some(r=>r.id==='+JSON.stringify(id)+')'),false,id);
 assert.equal(catalogue("byId.has('codex-1581521480724779050')&&byId.has('codex-1581597644755570781')"),true);
 assert.equal(catalogue("groupedListing(4).find(r=>r.id==='codex-1581597024216682537').type"),'Arme secondaire');
 assert.deepEqual(JSON.parse(catalogue("JSON.stringify(groupedListing(4).filter(r=>r.type==='Guide').map(r=>r.guidePage).sort())")),['amplificateurs.html','armes-a-conserver.html']);
 for(const p of ['amplificateurs.html','armes-a-conserver.html'])assert(read('arsenal.html').includes('class="textlink" href="'+p+'"'),p);
});
test('Outils et Guides sont deux entrées distinctes sur toutes les pages',()=>{
 for(const f of pages){const s=read(f),slash=f==='404.html'?'/':'';
  const top=s.match(/<nav class="codex-desktop-nav".*?<\/nav>/s)[0];
  assert(top.includes('href="'+slash+'outils.html">Outils</a>')&&top.includes('href="'+slash+'guides.html">Guides</a>'),f);
  assert.doesNotMatch(s,/Outils (?:&amp;|et) [Gg]uides/,f);}
 const o=read('outils.html'),g=read('guides.html');
 for(const p of ['simulateur','slam','critique','arcane-energie','build','rivens','objectifs','comparateur'])assert(o.includes('class="discovery-tile" href="'+p+'.html"'),p);
 for(const p of ['premiers-pas','mecanique','maitrise','arbitrages','shield-gate','progression-incarnon','armes-a-conserver','amplificateurs'])assert(g.includes('class="discovery-tile" href="'+p+'.html"'),p);
 assert(read('sitemap.xml').includes('/guides</loc>'));
});
test('sous-catégories : rien qui répète le type choisi ou mène à une fiche déjà listée',()=>{
 const fam=(cat,type)=>JSON.parse(catalogue('JSON.stringify(usefulFamilies(groupedListing('+cat+').filter(r=>r.type==='+JSON.stringify(type)+'),'+JSON.stringify(type)+'))'));
 assert.deepEqual(fam(4,'Arme principale'),['Armes Incarnon','Armes Kuva, Principe et Coda']);
 for(const t of ['Arme principale','Arme secondaire','Arme de mêlée','Compagnon','Sentinelle'])for(const f of fam(4,t))assert.doesNotMatch(f,/^(?:Composants|Fabrication|Farm|Armes (?:principales|secondaires|de mêlée)$)/,t);
 assert(fam(3,'Mod').includes('Mods de Warframe'));
});
