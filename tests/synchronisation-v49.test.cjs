'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dist=path.join(__dirname,'../dist');
const read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const pages=fs.readdirSync(dist).filter(f=>f.endsWith('.html'));

test('toute page qui charge le catalogue charge aussi les corrections Tau, après lui',()=>{
 for(const f of pages){
  const html=read(f),cat=html.search(/src="catalog-v\d+\.js"/);
  if(cat<0)continue;
  const tau=html.indexOf('src="tau-hotfix-data-v45.js"');
  assert(tau>cat,f);
  assert(tau>html.indexOf('src="fiches-v41.js"'),f);
 }
});
test('Favoris et Build public reçoivent les valeurs corrigées, sans le module de consolidation',()=>{
 for(const f of ['favoris.html','build-public.html']){
  const ctx=vm.createContext({window:{}});
  const scripts=[...read(f).matchAll(/<script[^>]+src="([^"?]+)"/g)].map(m=>m[1]);
  for(const s of scripts.slice(0,scripts.indexOf('tau-hotfix-data-v45.js')+1))if(!/kuva-theme|codex-menu/.test(s))vm.runInContext(read(s),ctx,{filename:s});
  const {CODEX}=ctx.window;
  assert.match(CODEX.find(r=>r.id==='item-3582').arcaneEffect.stats[0],/150 % de chance critique/,f);
  assert.equal(CODEX.find(r=>r.en==='Caustic Barillet').drops[0][1],0.8574,f);
 }
});
test('le simulateur est dans le menu de toutes les pages et les liens restent sur le domaine courant',()=>{
 for(const f of pages){
  const html=read(f);
  if(!html.includes('data-profile-nav'))continue;
  assert(html.includes('<a href="/simulateur"'),f);
  assert(!/<a [^>]*href="https:\/\/codexdutenno\.vercel\.app/.test(html),f);
 }
});
