const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');
test('native selector selects exact filtered Acceltra entries, not first unfiltered weapon',async()=>{
class El{constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attrs={};this.dataset={};this.value='';this.textContent='';this.disabled=false;this.hidden=false;}setAttribute(k,v){this.attrs[k]=v;if(k==='value')this.value=v;}append(...nodes){this.children.push(...nodes)}replaceChildren(...nodes){this.children=[...nodes]}addEventListener(k,f){this.handlers[k]=f}fire(k,arg={}){this.handlers[k]?.(arg)}blur(){}scrollIntoView(){}}
const doc={nodes:new Map(),getElementById(id){if(!this.nodes.has(id))this.nodes.set(id,new El(id));return this.nodes.get(id)},createElement(t){return new El(t)},createTextNode(t){const e=new El("text");e.textContent=t;return e}};
const table=doc.getElementById('compare-table');table.tHead=new El('thead');table.tBodies=[new El('tbody')];
const ctx=vm.createContext({document:doc,window:{},location:{origin:'https://codexdutenno.vercel.app'},fetch:async()=>({ok:true,json:async()=>({authenticated:true})}),URLSearchParams,Intl,console});
vm.runInContext(fs.readFileSync('dist/weapon-stats.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/weapon-damage-v24.js','utf8'),ctx);await vm.runInContext(fs.readFileSync('dist/comparateur.js','utf8'),ctx);
const g=id=>doc.getElementById(id);
assert.equal(g('compare-add').disabled,true);
g('compare-query').value='Acceltra';g('compare-query').fire('input');
const picker=g('compare-weapon'),opts=picker.children.filter(x=>x.value);
assert.deepEqual(opts.map(x=>x.textContent),['Acceltra · Arme principale','Acceltra Prime · Arme principale']);
assert.equal(picker.value,'');assert.equal(g('compare-add').disabled,true);
picker.value=opts[0].value;picker.fire('change');assert.equal(g('compare-add').textContent,'Ajouter Acceltra');g('compare-add').fire('click');
assert.equal(g('compare-selected').children.length,1);assert.equal(g('compare-add').disabled,true);
assert.equal(picker.children.find(x=>x.value===opts[0].value).disabled,true);
picker.value=opts[1].value;picker.fire('change');g('compare-add').fire('click');assert.equal(g('compare-selected').children.length,2);
assert.equal(g('compare-table-wrap').hidden,false);const headers=table.tHead.children[0].children;assert.deepEqual(headers.slice(1).map(x=>x.children[0].textContent),['Acceltra','Acceltra Prime']);
const raw=table.tBodies[0].children.map(row=>row.children.map(c=>c.textContent));assert.deepEqual(raw.find(x=>x[0]==='Impact').slice(1),['26','44']);assert.deepEqual(raw.find(x=>x[0]==='Perforation').slice(1),['35,2','42,4']);assert.deepEqual(raw.find(x=>x[0]==='Tranchant').slice(1),['8,8','10,6']);assert.deepEqual(raw.find(x=>x[0]==='Dégâts de zone').slice(1),['44','53']);
 g('compare-query').value='Braton';g('compare-query').fire('input');picker.value=picker.children.find(x=>x.textContent==='Braton · Arme principale').value;picker.fire('change');g('compare-add').fire('click');
assert.equal(g('compare-selected').children.length,3);assert.equal(picker.disabled,true);g('compare-add').fire('click');assert.equal(g('compare-selected').children.length,3);
g('compare-reset').fire('click');assert.equal(g('compare-selected').children.length,0);assert.equal(g('compare-table-wrap').hidden,true);
});
