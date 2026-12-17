'use strict';
(async()=>{
const m=window.CODEX_RIVEN,$=id=>document.getElementById(id);
const el=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};
const requireProfile=message=>{$('riven-auth-note').textContent=message;$('riven-login').hidden=false};
if(location.origin!=='https://codexdutenno.vercel.app'){requireProfile('Ouvre le Codex à son adresse principale et connecte-toi via Discord.');return}
try{const r=await fetch('/api/profile?mode=session',{credentials:'same-origin',cache:'no-store'});if(!r.ok||!(await r.json()).authenticated){requireProfile('Connecte-toi avec Discord pour ouvrir le comparateur de Rivens.');return}}catch{requireProfile('Impossible de vérifier la connexion. Réessaie depuis ton profil.');return}
if(!m){requireProfile('Les données ne sont pas disponibles. Recharge la page.');return}
$('riven-auth').hidden=true;$('riven-tool').hidden=false;
const family=$('riven-family'),rank=$('riven-rank'),search=$('riven-search'),sign=$('riven-sign'),selected=new Set();
for(const [i,n] of m.families.entries())family.append(el('option',n,{value:String(i)}));
for(let i=8;i>=0;i--)rank.append(el('option',i===8?'8 · Maximum':String(i),{value:String(i)}));
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const fmt=(n,unit)=>{
const digits=unit==='×'||unit==='m'?2:1, v=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(Math.abs(n));
return unit==='×'?'×'+v:(n<0?'−':'+')+v+(unit==='%'?' %':unit==='pts'?'':' '+unit);
};
const rangeText=r=>r?fmt(r.min,r.unit)+' à '+fmt(r.max,r.unit):'—';
const shortRange=r=>r?fmt(r.min,r.unit)+' – '+fmt(r.max,r.unit):'—';
function filtered(){const q=normalize(search.value.trim());return m.stats.filter(s=>s.values[+family.value]!=null&&(!q||normalize(s.name+' '+s.group+' '+s.splice).includes(q))&&(sign.value==='all'||sign.value==='positive'&&m.allowed(s,+family.value,false)||sign.value==='negative'&&m.allowed(s,+family.value,true)||sign.value==='connected'&&s.splice))}
function renderChips(){const box=$('riven-chips');box.replaceChildren();for(const s of filtered()){const b=el('button',s.name,{type:'button',class:'riven-chip','aria-pressed':String(selected.has(s.id))});b.addEventListener('click',()=>{selected.has(s.id)?selected.delete(s.id):selected.add(s.id);renderChips();renderRanges()});box.append(b)}$('riven-clear').hidden=selected.size===0}
function renderRanges(){const rows=filtered().filter(s=>!selected.size||selected.has(s.id));const body=$('riven-ranges');body.replaceChildren();let count=0;
for(const s of rows){const positives=m.allowed(s,+family.value,false)&&sign.value!=='negative', negatives=m.allowed(s,+family.value,true)&&sign.value!=='positive'&&sign.value!=='connected';for(const neg of [false,true]){if(neg?!negatives:!positives)continue;const tr=el('tr'),name=el('td',s.name,{class:s.splice?'riven-connected':''});name.append(el('small',neg?'Malus':s.splice?'Connexion':'Bonus'));if(s.ips&&!neg)name.append(el('small','Tau ×1,5'));tr.append(name);for(const l of m.layouts){const r=m.range(s.id,+family.value,l.id,+rank.value,neg);tr.append(el('td',rangeText(r),{class:r?neg?'riven-negative':'riven-positive':'riven-na'}))}body.append(tr);count++}}
$('riven-count').textContent=count+' plage(s) · '+m.families[+family.value]+' · rang '+rank.value;
if(!count){const tr=el('tr'),td=el('td','Aucun résultat.',{colspan:'5'});tr.append(td);body.append(tr)}
}
function renderSplices(){const box=$('riven-splices');box.replaceChildren();for(const s of m.stats.filter(s=>s.splice&&s.values[+family.value]!=null)){const art=el('article');art.append(el('b',s.name),el('small',s.splice));if(s.note)art.append(el('small',s.note));box.append(art)}}
for(const f of [family,search,sign])f.addEventListener(f===search?'input':'change',()=>{selected.clear();renderChips();renderRanges();if(f===family)renderSplices()});
rank.addEventListener('change',renderRanges);$('riven-clear').addEventListener('click',()=>{selected.clear();renderChips();renderRanges()});
const initial=()=>[{family:0,rank:8,layout:'21',lines:[{id:'crit',v:''},{id:'critd',v:''},{id:'zoom',v:''}]},{family:0,rank:8,layout:'31',lines:[{id:'crit',v:''},{id:'critd',v:''},{id:'multi',v:''},{id:'zoom',v:''}]}];
let rolls=initial();
function createSelect(id,label,opts,value,change){const lbl=el('label',label,{for:id}),sel=el('select',null,{id});for(const [v,t] of opts)sel.append(el('option',t,{value:String(v)}));sel.value=String(value);sel.addEventListener('change',()=>change(sel.value));lbl.append(sel);return lbl}
function updateLayout(i,newLayout){const r=rolls[i],old=m.layouts.find(l=>l.id===r.layout),next=m.layouts.find(l=>l.id===newLayout);const pos=r.lines.slice(0,old.pos),neg=old.neg?r.lines[old.pos]:null;r.layout=newLayout;r.lines=Array.from({length:next.pos},(_,j)=>pos[j]||{id:'',v:''});if(next.neg)r.lines.push(neg||{id:'',v:''});renderRolls()}
function renderRolls(){const p=$('riven-pair');p.replaceChildren();rolls.forEach((r,i)=>{
const l=m.layouts.find(x=>x.id===r.layout),card=el('article',null,{class:'riven-roll'});card.append(el('h3','Riven '+(i?'B':'A')));
const c=el('div',null,{class:'riven-roll-config'});
c.append(createSelect('rv-family-'+i,'Famille',m.families.map((n,j)=>[j,n]),r.family,v=>{r.family=+v;r.lines.forEach((line,j)=>{if(!m.allowed(m.get(line.id),r.family,j>=l.pos)){line.id='';line.v=''}});renderRolls()}),createSelect('rv-layout-'+i,'Configuration',m.layouts.map(x=>[x.id,x.label]),r.layout,v=>updateLayout(i,v)),createSelect('rv-rank-'+i,'Rang',Array.from({length:9},(_,j)=>[8-j,8-j===8?'8 · Maximum':8-j]),r.rank,v=>{r.rank=+v;renderRolls()}));card.append(c);
r.lines.forEach((line,j)=>{
const negative=j>=l.pos, wrapper=el('div',null,{class:'riven-line'}), top=el('div',null,{class:'riven-line-top'});
wrapper.append(el('div',negative?'Malus':'Bonus '+(j+1),{class:'riven-line-label'}));
const otherIds=new Set(r.lines.filter((_,k)=>k!==j).map(x=>x.id)),otherSplice=r.lines.some((x,k)=>k!==j&&m.get(x.id)?.splice);
const options=[['','Choisir un trait…'],...m.stats.filter(s=>m.allowed(s,r.family,negative)&&(!otherIds.has(s.id))&&(!s.splice||!otherSplice)).map(s=>[s.id,s.name+(s.splice?' · Connecté':'')])];
const s=m.get(line.id);
top.append(createSelect('rv-stat-'+i+'-'+j,'Trait',options,line.id,v=>{line.id=v;line.v='';renderRolls()}));
const lab=el('label','Valeur',{for:'rv-value-'+i+'-'+j}),inp=el('input',null,{id:'rv-value-'+i+'-'+j,type:'text',inputmode:'decimal',autocomplete:'off',placeholder:s?.unit==='×'?'1,56':negative?'−35':'125,5'});inp.value=line.v;inp.disabled=!line.id;inp.addEventListener('input',()=>{line.v=inp.value;renderLine(i,j);compareRolls()});lab.append(inp);top.append(lab);wrapper.append(top,el('div',null,{id:'rv-eval-'+i+'-'+j,class:'riven-eval'}));card.append(wrapper)
});p.append(card);r.lines.forEach((_,j)=>renderLine(i,j))
});compareRolls()}
function parse(v){if(typeof v!=='string'||!v.trim())return NaN;const n=v.trim().replace(/−/g,'-').replace(/,/g,'.').replace(/[×%\s]/g,'');return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n)?Number(n):NaN}
function lineData(i,j){const r=rolls[i],line=r.lines[j],l=m.layouts.find(x=>x.id===r.layout),s=m.get(line.id),rg=m.range(line.id,r.family,r.layout,r.rank,j>=l.pos);let value=parse(line.v);if(rg&&rg.max<0&&Number.isFinite(value)&&value>=0&&!/^[+−-]/.test(line.v.trim()))value=-value;return {s,rg,value,a:m.assess(value,rg),negative:j>=l.pos}}
function renderLine(i,j){const out=$('rv-eval-'+i+'-'+j),{s,rg,a}=lineData(i,j);out.className='riven-eval';out.replaceChildren();if(!rg){out.textContent='Sélectionne un trait.';return}out.append(el('div','Plage : '+shortRange(rg)));if(s.note)out.append(el('small',s.note));if(!rolls[i].lines[j].v.trim())return;if(!a){out.classList.add('error');out.append(el('div','Saisis un nombre valide.'));return}if(a.outside){out.classList.add('error');out.append(el('div','Hors plage : vérifie le rang, le signe et la configuration.'));return}const progress=el('div',null,{class:'riven-meter',role:'progressbar','aria-label':'Qualité du jet','aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':String(Math.round(a.score))});const bar=el('i');bar.style.width=a.score+'%';progress.append(bar);out.append(el('strong',Math.round(a.score)+' / 100 · '+(a.score>=95?'Très proche du maximum':a.score>=75?'Haut de plage':a.score>=40?'Milieu de plage':'Bas de plage')),progress)}
function compareRolls(){const out=$('riven-comparison');out.replaceChildren();const info=rolls.map((r,i)=>r.lines.map((_,j)=>lineData(i,j)));const valid=info.map(lines=>lines.filter(x=>x.a&&!x.a.outside));const msg=el('p');for(const i of [0,1]){if(i)msg.append(document.createTextNode(' · '));const n=valid[i].length,tot=info[i].length;msg.append(el('strong','Riven '+(i?'B':'A')+' : '+(n===tot?Math.round(valid[i].reduce((a,x)=>a+x.a.score,0)/n)+' / 100 (moyenne des jets)':n+' / '+tot+' traits évalués')))}out.append(msg);const common=valid[0].filter(x=>valid[1].some(y=>y.s.id===x.s.id&&y.negative===x.negative));for(const a of common){const b=valid[1].find(y=>y.s.id===a.s.id&&y.negative===a.negative);out.append(el('p',a.s.name+(a.negative?' (malus)':'')+' : '+fmt(a.value,a.rg.unit)+' (A) / '+fmt(b.value,b.rg.unit)+' (B) · '+(Math.round(a.a.score)===Math.round(b.a.score)?'qualité de jet équivalente':(a.a.score>b.a.score?'A':'B')+' plus proche de son meilleur jet'),{class:'small'}))}out.append(el('p','Un meilleur indice ne signifie pas automatiquement un meilleur mod : un trait utile à ton arme vaut davantage qu’un jet élevé sur un trait inutile.',{class:'small'}))}
$('riven-example').addEventListener('click',()=>{rolls=initial();rolls[0].lines.forEach((x,i)=>x.v=['225','180','-35'][i]);rolls[1].lines.forEach((x,i)=>x.v=['170','135','100','-54'][i]);renderRolls()});
$('riven-reset').addEventListener('click',()=>{rolls=initial();renderRolls()});
renderChips();renderRanges();renderSplices();renderRolls();
})();
