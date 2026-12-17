'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const api=require('../dist/kuva-theme-v40.js');
function fixture(type='navigate',stored=null){
 let now=0,id=0;const timers=new Map();const root={dataset:{},classList:{add(){},remove(){}}};const classes=()=>({});
 const targets=()=>({events:{},addEventListener(n,f){(this.events[n]??=[]).push(f)},fire(n,e={}){for(const f of this.events[n]||[])f(e);return e;}});
 const link=targets(),doc={...targets(),documentElement:root,readyState:'complete',querySelector:selector=>selector.includes('profile-nav-link')?link:null};
 const w={...targets(),document:doc,performance:{getEntriesByType:()=>[{type}],now:()=>now},sessionStorage:{getItem:()=>stored,setItem:(k,v)=>stored=v,removeItem:()=>stored=null},matchMedia:()=>({matches:true}),setTimeout:(f,n)=>{let i=++id;timers.set(i,{at:now+n,f});return i},clearTimeout:i=>timers.delete(i)};
 api.init(w);const tick=ms=>{const target=now+ms;while([...timers.values()].some(t=>t.at<=target)){const [i,t]=[...timers].filter(([,x])=>x.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];timers.delete(i);now=t.at;t.f();}now=target;};
 const start=()=>link.fire('pointerdown',{button:0,isPrimary:true,pointerId:1,clientX:5,clientY:5});const end=()=>doc.fire('pointerup',{pointerId:1});const click=()=>{let blocked=false;link.fire('click',{preventDefault(){blocked=true},stopImmediatePropagation(){}});return blocked;};
 return {root,doc,link,tick,start,end,click,getStored:()=>stored};
}
test('Orokin by default and reload clears tab-local Kuva',()=>{
 assert.equal(api.themeForNavigation('navigate',null),'orokin');assert.equal(api.themeForNavigation('navigate','kuva'),'kuva');assert.equal(api.themeForNavigation('reload','kuva'),'orokin');
 const f=fixture('reload','kuva');assert.equal(f.root.dataset.codexTheme,undefined);assert.equal(f.getStored(),null);
 const next=fixture('navigate','kuva');assert.equal(next.root.dataset.codexTheme,'kuva');
});
test('2-second hold works; short click is normal; release never opens Profile; another hold undoes theme',()=>{
 const f=fixture();f.start();f.tick(450);f.end();assert.equal(f.click(),false);assert.equal(f.root.dataset.codexTheme,undefined);
 f.start();f.tick(1999);assert.equal(f.root.dataset.codexTheme,undefined);f.tick(1);assert.equal(f.root.dataset.codexTheme,'kuva');assert.equal(f.getStored(),'kuva');f.end();assert.equal(f.click(),true);
 f.start();f.tick(2000);f.end();assert.equal(f.click(),true);assert.equal(f.root.dataset.codexTheme,undefined);assert.equal(f.getStored(),null);
 f.start();f.tick(100);f.end();assert.equal(f.click(),false);
});
test('movement and cancelled touch do not activate the secret',()=>{const f=fixture();f.start();f.tick(500);f.doc.fire('pointermove',{pointerId:1,clientX:100,clientY:100});f.tick(2500);assert.equal(f.root.dataset.codexTheme,undefined);f.start();f.tick(500);f.doc.fire('pointercancel',{pointerId:1});f.tick(2500);assert.equal(f.root.dataset.codexTheme,undefined);});
test('all pages load secret theme and preserve one ordinary profile link',()=>{for(const f of fs.readdirSync('dist').filter(n=>n.endsWith('.html'))){const html=fs.readFileSync('dist/'+f,'utf8');assert.match(html,/<head><script src="kuva-theme-v40.js"><\/script>/,f);assert.match(html,/href="kuva-theme-v40.css"/);assert.match(html,/class="profile-nav-link" data-profile-nav href="https:\/\/codexdutenno.vercel.app\/profil.html"/);}});
test('themeable copies are semantically identical to originals without theme colors',()=>{for(const n of fs.readdirSync('dist').filter(x=>x.startsWith('kuva-aware-')&&x.endsWith('.css'))){let themed=fs.readFileSync('dist/'+n,'utf8');const original=fs.readFileSync('dist/'+n.replace('kuva-aware-',''),'utf8');while(themed.includes('var(--kuva-')){const start=themed.indexOf('var(--kuva-');const comma=themed.indexOf(',',start);let level=1,i=comma+1;for(;i<themed.length;i++){if(themed[i]==='(')level++;else if(themed[i]===')'&&--level===0)break;}themed=themed.slice(0,start)+themed.slice(comma+1,i)+themed.slice(i+1)}assert.equal(themed,original,n);}});
test('custom skull and progressive transition are present and reduced motion is respected',()=>{const s=fs.readFileSync('dist/kuva-theme-v40.css','utf8');assert.match(s,/kuva-skull-v40.svg/);assert.match(s,/1\.65s/);assert.match(s,/prefers-reduced-motion/);assert.ok(fs.statSync('dist/kuva-skull-v40.svg').size>1000);});
