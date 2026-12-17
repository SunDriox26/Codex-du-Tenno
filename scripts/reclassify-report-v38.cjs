'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.resolve(__dirname,'../dist'),ctx=vm.createContext({window:{}});
for(const f of ['catalog-v33.js','fiches-v30.js','report-index-v35.js'])vm.runInContext(fs.readFileSync(path.join(dist,f),'utf8'),ctx);
const {classify}=require('../dist/category-split-v38.js');
const map=new Map([...ctx.window.CODEX,...ctx.window.FICHES].map(r=>[r.id,r]));
const result=ctx.window.REPORT_INDEX.map(r=>{if(r[2]!=='Ressources et Farm')return r;const item=map.get(r[0]);const cat=item?classify(item).cat:r[3]==='Relique'?6:0;return [r[0],r[1],cat===6?'Farm':'Ressources',...r.slice(3)];});
fs.writeFileSync(path.join(dist,'report-index-v38.js'),'window.REPORT_INDEX='+JSON.stringify(result)+';\n');
console.log('Report index:',result.length,'entries preserved');
