'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const dist = path.resolve(process.argv[2]||path.join(__dirname,'../dist'));
const html = fs.readFileSync(path.join(dist, 'mecanique.html'), 'utf8');
const app = fs.readFileSync(path.join(dist, 'app.js'), 'utf8');
const data = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(dist, html.match(/<script src="(fiches[^"?]*\.js)/)[1]),'utf8'),data);
const hits = data.window.FICHES.filter(row=>row.cat===1);
const grouping = app.slice(app.indexOf('if(mechanicsOverview&&hits.length){'), app.indexOf("bindImages($('results'));}"));
assert.ok(hits.length>65);
assert.match(app,/hidden=mechanicsOverview\|\|hits\.length<=pageSize/);
assert.match(app,/mechanicsOverview\?hits:hits\.slice/);

class Element {
 constructor(tag){ this.tag=tag; this.children=[]; this.classList={toggle:(name,on)=>{this.isDirectory=on}}; }
 setAttribute(k,v){this[k]=v;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(fragment){this.children=fragment.children;}
}
const document={
 createElement:tag=>new Element(tag),
 createDocumentFragment:()=>new Element('fragment')
};
const run=(mechanicsOverview,rows)=>{
 const result=new Element('div');
 for(const r of rows) result.children.push({tag:'a',id:r.id,href:'fiche.html?id='+r.id});
 vm.runInNewContext(grouping, {document, $:()=>result, mechanicsOverview, hits:rows});
 return result;
};
const overview=run(true,hits);
assert.equal(overview.isDirectory,true);
assert.equal(overview.children.length,new Set(hits.map(r=>r.family)).size);
const linked=[];
for(const section of overview.children){
 const [title,grid]=section.children;
 assert.equal(title.tag,'h2');
 assert.equal(section['aria-labelledby'],title.id);
 assert.equal(grid.className,'results');
 for(const a of grid.children){
   assert.equal(hits.find(row=>row.id===a.id).family,title.textContent);
   linked.push(a.href);
 }
}
assert.equal(linked.length,hits.length);
assert.equal(new Set(linked).size,hits.length);
const filtered=run(false,hits.slice(0,24));
assert.equal(filtered.isDirectory,false);
assert.equal(filtered.children.length,24);
assert.ok(filtered.children.every(a=>a.tag==='a'));
const ids=[...html.matchAll(/href="fiche\.html\?id=(codex-\d+)&amp;back=mecanique\.html%23mechanics-pathways"/g)].map(m=>m[1]);
assert.equal(ids.length,12);
assert.equal(new Set(ids).size,12);
assert.ok(ids.every(id=>hits.some(item=>item.id===id)));
console.log(`V37 étape 6 : ${hits.length} fiches, ${overview.children.length} groupes et ${ids.length} liens; affichage filtré conservé.`);
