import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {applyChanges,emptyContent,publicContent,hideable,masked,limit,LINK,pages} from '../lib/admin-schema.mjs';
import {manifest} from '../lib/admin-manifest.mjs';
import {build,PAGES} from '../scripts/admin-marks.mjs';
const require=createRequire(import.meta.url),read=f=>fs.readFileSync(new URL('../dist/'+f,import.meta.url),'utf8');
const index=read('index.html'),Apply=require('../dist/admin-apply-v61.js'),editor=read('admin-v61.js');
const save=(page,p,from=emptyContent())=>applyChanges(from,{pages:{[page]:p}});
const refused=(page,p)=>assert.throws(()=>save(page,p),{code:400});

test('repères et liste du serveur à jour (sinon : node scripts/admin-marks.mjs)',()=>{
  for(const [f,data] of Object.entries(build()))assert(fs.readFileSync(f,'utf8')===data,f+' : lancer node scripts/admin-marks.mjs');
  assert.deepEqual(pages,Object.keys(PAGES));
  for(const p of ['mentions-legales','fiche','admin'])assert(!pages.includes(p),p);
});
test('chaque clé est unique sur sa page',()=>{
  for(const [p,m] of Object.entries(manifest)){
    for(const list of [m.texts,hideable(p),Object.keys(m.zones)])assert.equal(new Set(list).size,list.length,p);
    for(const z of Object.values(m.zones))assert(z.accepte&&z.items.length,p);
  }
});
test('accueil : les clés déjà publiées ne changent pas',()=>{
  assert.deepEqual(manifest.index.blocks,['recherche','explorer','nouveautes']);
  assert.deepEqual([...manifest.index.texts].sort(),['hero.titre','hero.intro','recherche.titre','recherche.description','explorer.titre','nouveautes.titre',...['arsenal','mecanique','ressources','farm','debuter',...manifest.index.masques.map(k=>k.slice(9))].flatMap(k=>['explorer.'+k+'.titre','explorer.'+k+'.description'])].sort());
});
test('l’éditeur propose les pages du serveur, avec les mêmes noms et les mêmes limites',()=>{
  const list=new Function(editor.match(/const PAGES=\[[\s\S]*?\n\];/)[0]+'return PAGES.flatMap(g=>g[1])')();
  assert.deepEqual(Object.fromEntries(list),PAGES);
  const local=new Function(editor.match(/const heading=.*\nconst limit=.*/)[0]+'return limit')();
  for(const [p,m] of Object.entries(manifest))for(const k of m.texts)assert.equal(local(p,k),limit(p,k),p+' '+k);
  assert.equal(String(Apply.LINK),String(LINK));
});
test('la couche admin est posée avant les données et l’application, sur chaque page',()=>{
  for(const p of pages){const h=read(p+'.html'),at=s=>{const i=h.indexOf(s);assert(i>0,p+' '+s);return i;};
    assert(at('</main>')<at('src="/api/site-content?format=js"'));assert(at('src="/api/site-content?format=js"')<at('src="admin-apply-v61.js"'));
    const after=h.slice(at('src="admin-apply-v61.js"'));if(h.includes('catalog-v41.js'))assert(after.includes('catalog-v41.js'),p);}
});
test('sous-blocs : déplacement entre zones de même type seulement, une place chacun',()=>{
  const z=manifest.arbitrages.zones,[a]=z['etape-1'].items,[ligne]=z[Object.keys(z).find(k=>z[k].accepte==='lignes')].items;
  const moved={'etape-1':z['etape-1'].items.slice(1),'etape-2':[...z['etape-2'].items,a]};
  assert.deepEqual(save('arbitrages',{zones:moved,hidden:[a,'etape-3']}).pages.arbitrages,{hidden:[a,'etape-3'],zones:moved});
  refused('arbitrages',{zones:{'etape-1':[a],'etape-2':[a]}});refused('arbitrages',{zones:{'etape-1':[ligne]}});
  refused('arbitrages',{zones:{inconnue:[a]}});refused('arbitrages',{zones:{'etape-1':['inconnu']}});refused('arbitrages',{hidden:['entete']});
  assert.deepEqual(save('arbitrages',{zones:null},save('arbitrages',{zones:moved})).pages,{});
  const next=Apply.arrange(z,moved);assert.equal(next['etape-2'].at(-1),a);assert(!next['etape-1'].includes(a));
  assert.deepEqual(Object.values(next).flat().sort(),Object.values(z).flatMap(x=>x.items).sort());
});
test('sous-bloc non cité ou ajouté plus tard : il reste dans sa zone',()=>{
  const z={a:{accepte:'x',items:['1','2','3']},b:{accepte:'x',items:['4']},c:{accepte:'y',items:['5']}};
  assert.deepEqual(Apply.arrange(z,{b:['2','5','4','inconnu']}),{a:['1','3'],b:['2','4'],c:['5']});
  assert.deepEqual(Apply.arrange(z,null),{a:['1','2','3'],b:['4'],c:['5']});
});
test('liens dans un texte : https ou page du Codex, rien d’autre',()=>{
  const k=manifest.arbitrages.texts.find(x=>/\.p-/.test(x)),t=v=>({texts:{[k]:v}});
  for(const ok of ['**gras** et *italique*','[Farm](farm.html)','[fiche](fiche.html?id=item-4817)','[x](https://www.warframe.com/fr)','[haut](#etape-1)','tableau [1] seul'])assert.equal(save('arbitrages',t(ok)).pages.arbitrages.texts[k],ok);
  for(const bad of ['[x](javascript:alert(1))','[x](//autre.example)','[x](http://autre.example)','[x](data:text/html,a)','[x]()','[x](https://)','<b>x</b>'])refused('arbitrages',t(bad));
});
test('un repère disparu du code n’efface pas les autres modifications',()=>{
  const stored={...emptyContent(),pages:{ancienne:{texts:{a:'b'}},arbitrages:{order:['etape-2','disparu'],hidden:['disparu','etape-3'],zones:{disparue:['x'],'etape-1':['disparu']},texts:{disparu:'x','entete.titre':'Gardé'}},index:{texts:{'hero.titre':'Accueil'}}}};
  const p=publicContent(stored).pages;
  assert.equal(p.index.texts['hero.titre'],'Accueil');assert.deepEqual(p.arbitrages,{order:['etape-2'],hidden:['etape-3'],zones:{'etape-1':[]},texts:{'entete.titre':'Gardé'}});assert(!('ancienne' in p));
});
test('ordre : un bloc non cité reste à la fin, un nom inconnu est ignoré',()=>{
  assert.deepEqual(Apply.sequence(['a','b','c'],['c','inconnu','c']),['c','a','b']);
  assert.deepEqual(Apply.sequence(['a','b'],undefined),['a','b']);
});
test('la recherche ne peut pas être masquée, ni par la page ni par le serveur',()=>{
  for(const p of pages)for(const b of manifest[p].blocks)assert.equal(Apply.PROTECTED.has(b),!hideable(p).includes(b),p+' '+b);
});
test('masqué d’origine : invisible sans l’admin, affiché seulement si l’admin le demande',()=>{
  const all=pages.flatMap(masked);assert.equal(all.length,12);
  for(const k of masked('index')){assert(manifest.index.zones['explorer.tuiles'].items.includes(k),k);assert(index.includes('data-sous-bloc="'+k+'" data-masque style="display:none!important"'),k);}
  const p=save('index',{shown:['explorer.univers'],hidden:['explorer.farm']});
  assert.deepEqual(publicContent(p).pages.index,{shown:['explorer.univers'],hidden:['explorer.farm']});
  assert.deepEqual(save('index',{shown:null,hidden:null},p).pages,{});
  refused('index',{shown:['explorer.farm']});refused('index',{shown:['inconnu']});refused('arsenal',{shown:['explorer.univers']});refused('index',{shown:['explorer.univers','explorer.univers']});
  const old={...emptyContent(),pages:{index:{shown:['disparu','explorer.slam'],texts:{disparu:'x'}}}};
  assert.deepEqual(publicContent(old).pages.index.shown,['explorer.slam']);
});
test('éditeur : ce qui est masqué à l’écran est séparé en « masquer » et « afficher »',()=>{
  const {offOf,split}=new Function(editor.match(/const offOf=.*\nconst split=.*/)[0]+'return {offOf,split}')(),d={masques:['b','c']};
  assert.deepEqual(offOf(d),['b','c']);assert.deepEqual(split(d,['b','c']),{hidden:[],shown:[]});
  for(const [hidden,shown] of [[['a'],['b']],[[],['b','c']],[['a'],[]]])assert.deepEqual(split(d,offOf(d,hidden,shown)),{hidden,shown});
});
test('page admin : hors des moteurs, sans donnée privée ni injection de HTML',()=>{
  const h=read('admin.html');assert(h.includes('<meta name="robots" content="noindex">'));
  assert(!read('sitemap.xml').includes('/admin'));assert.doesNotMatch(h,/\d{17,20}/);
  assert.doesNotMatch(editor,/innerHTML|insertAdjacentHTML|document\.write/);
  assert.match(read('profil.html'),/id="profile-admin"[^>]*href="admin\.html" hidden/);
});
test('envoi en cours : l’éditeur est verrouillé jusqu’à la réponse, conflit compris',()=>{
  const js=editor;
  assert(js.includes('edit.inert=busy'));assert(js.includes('if(busy)return;busy=true;'));
  assert.match(js,/function reveal\(key,focus=false\)\{\s*if\(busy\)return;/);
  // En cas de 409, le verrou tient pendant la relecture du brouillon.
  const conflict=js.slice(js.indexOf('e.status===409'));
  assert(conflict.indexOf('receive(await api(),keep)')<conflict.indexOf('busy=false'));
  assert(!js.slice(js.indexOf('async function run'),js.indexOf('e.status===409')).includes('catch(e){busy=false'));
});
