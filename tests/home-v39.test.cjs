'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),test=require('node:test');
const root=path.join(__dirname,'../dist'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('homepage retains only the five requested tiles, and personal menu remains',()=>{
 const s=read('index.html');const tiles=[...s.matchAll(/<a class="discovery-tile" href="([^"]+)">/g)].map(m=>m[1]);
 assert.deepEqual(tiles,['arsenal.html','mecanique.html','ressources.html','farm.html','mecanique.html#mechanics-pathways']);
 const personal=s.match(/<nav class="page-nav personal-nav[^>]*data-personal-nav hidden[^>]*>(.*?)<\/nav>/s)[1];assert.match(personal,/href="build.html"/);assert.match(personal,/href="rivens.html"/);
});
test('every page has one header profile button, none duplicated in the public menu, Personal Progression kept',()=>{
 for(const name of fs.readdirSync(root).filter(x=>x.endsWith('.html'))){const s=read(name);const header=s.match(/<nav class="nav codex-header-actions"[^>]*>(.*?)<\/nav>/s)?.[1];assert.ok(header,name);assert.equal((header.match(/class="profile-nav-link"/g)||[]).length,1,name);
 const publicNav=s.match(/<nav class="page-nav codex-menu-public"[^>]*>(.*?)<\/nav>/s)?.[1];assert.ok(publicNav,name);assert.doesNotMatch(publicNav,/href="(?:https:\/\/codexdutenno\.vercel\.app\/)?profil(?:\.html)?"/);assert.match(s,/href="\/?profil.html#estimation-maitrise"/);}
});
test('a single full-viewport noninteractive watermark replaces the clipped hero graphic',()=>{
 const html=read('index.html'),css=read('home-watermark-v39.css');assert.match(html,/href="(?:kuva-aware-)?home-watermark-v39.css"/);assert.doesNotMatch(html,/class="hero-svg hero-emblem"/);assert.match(css,/position:fixed;inset:0;z-index:0;pointer-events:none/);assert.match(css,/url\("orokin-emblem.svg"\) center/);assert.match(css,/\.hero\{background:transparent\}/);assert.match(css,/grid-column:1\/-1/);
});
