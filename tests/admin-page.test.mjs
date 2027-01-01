import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {blocks,hideable,applyChanges,emptyContent} from '../lib/admin-schema.mjs';
const require=createRequire(import.meta.url),read=f=>fs.readFileSync(new URL('../dist/'+f,import.meta.url),'utf8');
const index=read('index.html'),Apply=require('../dist/admin-apply-v60.js');
const keys=[...index.matchAll(/data-texte="([^"]+)"/g)].map(m=>m[1]);

test('accueil : chaque repère existe une fois et le serveur l’accepte',()=>{
  assert.deepEqual([...index.matchAll(/data-bloc="([^"]+)"/g)].map(m=>m[1]),[...blocks]);
  assert.equal(new Set(keys).size,keys.length);assert.equal(keys.length,16);
  const texts=Object.fromEntries(keys.map(k=>[k,'x']));
  assert.deepEqual(applyChanges(emptyContent(),{pages:{index:{texts}}}).pages.index.texts,texts);
  // Un champ proposé par l'interface existe sur la page, et inversement.
  const js=read('admin-v60.js');
  for(const k of keys){const [,tile,end]=k.match(/^explorer\.(\w+)\.(titre|description)$/)||[];assert(js.includes("'"+k+"'")||(end&&js.includes("['"+tile+"',")),k);}
});
test('la couche admin est posée avant les données et l’application',()=>{
  const at=s=>{const i=index.indexOf(s);assert(i>0,s);return i;};
  assert(at('src="/api/site-content?format=js"')<at('src="admin-apply-v60.js"'));
  assert(at('src="admin-apply-v60.js"')<index.search(/src="app-v\d+\.js"/));assert(at('</main>')<at('src="admin-apply-v60.js"'));
});
test('ordre : un bloc non cité reste à la fin, un nom inconnu est ignoré',()=>{
  assert.deepEqual(Apply.sequence(['a','b','c'],['c','inconnu','c']),['c','a','b']);
  assert.deepEqual(Apply.sequence(['a','b'],undefined),['a','b']);
});
test('la recherche ne peut pas être masquée, ni par la page ni par le serveur',()=>{
  for(const b of blocks)assert.equal(Apply.PROTECTED.has(b),!hideable.includes(b),b);
});
test('page admin : hors des moteurs, sans donnée privée ni injection de HTML',()=>{
  const h=read('admin.html');assert(h.includes('<meta name="robots" content="noindex">'));
  assert(!read('sitemap.xml').includes('/admin'));assert.doesNotMatch(h,/\d{17,20}/);
  assert.doesNotMatch(read('admin-v60.js'),/innerHTML|insertAdjacentHTML|document\.write/);
  assert.match(read('profil.html'),/id="profile-admin"[^>]*href="admin\.html" hidden/);
});
test('envoi en cours : l’éditeur est verrouillé jusqu’à la réponse, conflit compris',()=>{
  const js=read('admin-v60.js');
  assert(js.includes('edit.inert=busy'));assert(js.includes('if(busy)return;busy=true;'));
  assert.match(js,/function reveal\(key\)\{\s*if\(busy\)return;/);
  // En cas de 409, le verrou tient pendant la relecture du brouillon.
  const conflict=js.slice(js.indexOf('e.status===409'));
  assert(conflict.indexOf('receive(await api(),keep)')<conflict.indexOf('busy=false'));
  assert(!js.slice(js.indexOf('async function run'),js.indexOf('e.status===409')).includes('catch(e){busy=false'));
});
