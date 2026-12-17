'use strict';
(()=>{
const C=window.CodexCritEngine, D=window.CODEX_CRIT_ARSENAL||[], M=window.CODEX_CRIT_MODES?.modes||{};
const el=id=>document.getElementById(id);
const make=(tag,text='',cls='')=>{const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x;};
const fr=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4});
const n=v=>Number.isFinite(v)?fr.format(v):'Non renseigné';
const val=(v,unit='')=>Number.isFinite(v)?unit==='×'?'×'+n(v):n(v)+(unit?' '+unit:''):'Non renseigné';
const clean=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const byKey=new Map(D.map(w=>[w.id,w]));
const stats=[['critChance','Chance critique (%)'],['critDamage','Dégâts critiques (%)'],['damage','Dégâts directs (%)'],['fireRate','Cadence (%)']];
const bases=[['chance',0,10000],['multiplier',1,1000],['damage',0,1e9],['cadence',0,1e5]];
function field(id,label){
 const l=make('label',label),i=make('input');i.id=id;i.type='text';i.inputMode='decimal';i.maxLength=16;i.placeholder='0';l.append(i);return l;
}
for(const [k,l] of stats)for(const mode of ['mods','riven'])el('crit-'+mode).append(field(`crit-${mode}-${k}`,l));
function filter(){
 const q=clean(el('crit-search').value),select=el('crit-weapon'),prev=select.value;
 const option=(k,label)=>{const a=make('option',label);a.value=k;return a;};
 select.replaceChildren(option('','Saisie manuelle'));
 const hit=D.filter(e=>clean(e.name+' '+e.en).includes(q));
 if(prev&&!hit.some(e=>e.id===prev)){const w=byKey.get(prev);if(w)hit.unshift(w);}
 for(const e of hit)select.append(option(e.id,e.name));
 select.value=prev;
}
function selectedBase(syncSelect=false,modeKey=''){
 const e=byKey.get(el('crit-weapon').value),modes=C.modesFor(e,M),modeSel=el('crit-mode');
 if(syncSelect){
  const first=make('option',e?'Fiche générale · '+(e.statSource||'catalogue'):'Saisie manuelle');first.value='';
  modeSel.replaceChildren(first);
  for(const m of modes){const o=make('option',m.label+' · WFCD');o.value=m.key;modeSel.append(o);}
  modeSel.value=modes.some(m=>m.key===modeKey)?modeKey:'';
  el('crit-mode-label').hidden=modes.length<2;
 }
 const mode=modes.find(m=>m.key===modeSel.value),base=C.baseFor(e,mode,M);
 for(const [k] of bases)el('crit-base-'+k).value=base[k]??'';
 if(!e)el('crit-source-mode').textContent='Saisie manuelle : renseigne les valeurs affichées en jeu.';
 else if(mode)el('crit-source-mode').textContent='Mode WFCD : '+(mode.raw||mode.label)+'. Source distincte de l’export général.'+(mode.cadence==null?' Cadence non vérifiée pour ce mode : saisis-la si tu l’as.':' La cadence affichée est nominale.');
 else el('crit-source-mode').textContent='Fiche générale · '+(e.statSource||'catalogue')+'. '+(modes.length>1?'Entrée agrégée : choisis une attaque pour chiffrer ses dégâts directs et sa cadence.':'Saisie possible si une valeur de base manque.');
 update();
}
function loadWeapon(key,mode){
 el('crit-search').value='';filter();el('crit-weapon').value=key;
 selectedBase(true,mode);
}
let arcId=0;
function select(label,entries,value){
 const l=make('label',label),s=make('select');
 for(const [k,t] of entries){const opt=make('option',t);opt.value=k;s.append(opt);}
 s.value=value;l.append(s);return [l,s];
}
function addArc(a={}){
 const area=el('crit-arcs');
 if(area.children.length>=8)return;
 const row=make('div','','crit-arc');
 const [lt,t]=select('Appliquer à',[['chance','Chance critique'],['multiplier','Multiplicateur critique']],a.target||'chance');t.dataset.arcTarget='1';
 const [ly,y]=select('Type de bonus',[['relative','Relatif · additif aux mods (%)'],['flat','Plat · points ou × ajoutés'],['factor','Facteur séparé (×)']],a.type||'relative');y.dataset.arcType='1';
 const id='crit-arc-value-'+(++arcId),l=field(id,'Valeur du bonus'),i=l.querySelector('input');i.value=a.value??'';i.dataset.arcValue='1';
 const button=make('button','Retirer','back-button');button.type='button';button.addEventListener('click',()=>{row.remove();el('crit-add-arc').disabled=false;update();});
 row.append(lt,ly,l,button);area.append(row);el('crit-add-arc').disabled=area.children.length>=8;update();
}
function update(){
 const errs=[];
 function read(input,min,max,optional=true){
  const s=input.value.trim().replace(/−/g,'-').replace(',','.');
  if(!s&&optional){input.removeAttribute('aria-invalid');return null;}
  if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(Number(s))||Number(s)<min||Number(s)>max){
   input.setAttribute('aria-invalid','true');errs.push(input.closest('label')?.textContent?.trim()||'Valeur');return null;
  }
  input.removeAttribute('aria-invalid');return Number(s);
 }
 const base=Object.fromEntries(bases.map(([k,min,max])=>[k,read(el('crit-base-'+k),min,max)]));
 const mods=Object.fromEntries(stats.map(([k])=>[k,read(el('crit-mods-'+k),-10000,10000)]));
 const riven=Object.fromEntries(stats.map(([k])=>[k,read(el('crit-riven-'+k),-10000,10000)]));
 const arcanes=[];
 for(const arc of el('crit-arcs').children){
  const target=arc.querySelector('[data-arc-target]').value,type=arc.querySelector('[data-arc-type]').value;
  const value=read(arc.querySelector('[data-arc-value]'),type==='factor'?.01:-10000,type==='factor'?100:10000);
  if(value!=null)arcanes.push({target,type,value});
 }
 const out=el('crit-out');out.replaceChildren();
 el('crit-errors').textContent=errs.length?'Corrige les valeurs signalées avant de calculer.':'';
 if(errs.length)return;
 if(base.chance==null&&base.multiplier==null){out.append(make('p','Renseigne la chance et le multiplicateur de base, ou sélectionne une arme.','small'));return;}
 const {before,after}=C.calculate(base,mods,riven,arcanes);
 const table=(title,rows)=>{
  const t=make('table'),h=make('thead'),r=make('tr'),b=make('tbody');t.append(make('caption',title));
  for(const name of ['Mesure','Avant','Après']){const c=make('th',name);c.scope='col';r.append(c);}h.append(r);t.append(h,b);
  for(const [label,x,y,cls] of rows){const row=make('tr'),th=make('th',label,cls);th.scope='row';row.append(th,make('td',x,cls),make('td',y,cls));b.append(row);}
  out.append(t);
 };
 const rows=[['Chance critique','chance','%'],['Multiplicateur critique niv. 1','multiplier','×'],['Multiplicateur moyen','mean','×'],['Dégâts directs moyens / impact','average',''],['Cadence nominale','cadence','/s'],['DPS direct nominal','dps','']];
 table('Statistiques',rows.map(([t,k,u])=>[t,val(before[k],u),val(after[k],u)]));
 const groups=[['Non critique',0,'crit-white'],['Jaune',1,'crit-yellow'],['Orange',2,'crit-orange'],['Rouge (niveau 3 et +)',3,'crit-red']];
 const prob=(s,i)=>s.chance==null?'Non renseigné':val(C.distribution(s.chance,s.multiplier??1).filter(t=>i<3?t.tier===i:t.tier>=i).reduce((a,t)=>a+t.probability*100,0),'%');
 if(before.chance!=null||after.chance!=null)table('Répartition des impacts',groups.map(([name,tier,cls])=>[name,prob(before,tier),prob(after,tier),cls]));
 const tiers=[...new Set([...before.tiers,...after.tiers].map(t=>t.tier))].sort((a,b)=>a-b);
 function atTier(x,t){
  const tier=x.tiers.find(y=>y.tier===t);
  return tier?val(tier.multiplier,'×')+' · '+val(tier.probability*100,'%'):'—';
 }
 if(tiers.length)table('Dégâts et fréquence par niveau',tiers.map(t=>[t?'Critique '+t:'Non critique',atTier(before,t),atTier(after,t),groups[Math.min(t,3)][2]]));
}
function loadBonuses(data={}){
 for(const [k] of stats)for(const g of ['mods','riven'])el('crit-'+g+'-'+k).value=data[g]?.[k]||'';
 el('crit-arcs').replaceChildren();el('crit-add-arc').disabled=false;
 for(const a of data.arcanes||[])addArc(a);
}
function importHash(){
 const prefix='#atelier=';
 if(!location.hash.startsWith(prefix))return false;
 let p;try{p=C.decodeImport(decodeURIComponent(location.hash.slice(prefix.length)));}catch{}
 if(!p||!byKey.has(p.key)){
  el('crit-import-note').textContent='Ce lien d’atelier ne contient pas une arme reconnue. Saisis les valeurs manuellement.';
  return false;
 }
 loadWeapon(p.key,p.mode);loadBonuses(p);
 el('crit-import-note').textContent='Configuration importée de l’atelier. '+p.ignored.join(' ');
 update();return true;
}
filter();selectedBase(true);
el('crit-search').addEventListener('input',filter);
el('crit-weapon').addEventListener('change',()=>{selectedBase(true);el('crit-import-note').textContent='Arme modifiée. Vérifie que tes bonus restent applicables.'});
el('crit-mode').addEventListener('change',()=>selectedBase());
el('crit-add-arc').addEventListener('click',()=>{addArc();el('crit-arcs').lastElementChild?.querySelector('select')?.focus();});
el('crit-example').addEventListener('click',()=>{
 const w=D.find(e=>e.en==='Nataruk');if(!w)return;
 loadWeapon(w.id,'perfect-shot');loadBonuses({mods:{critChance:200,critDamage:120,fireRate:-40}});
 el('crit-import-note').textContent='Exemple · Nataruk, tir parfait, Délai Critique et Perception Vitale au rang maximal. La cadence de cycle n’est pas estimée.';
 update();
});
document.querySelector('.crit-input').addEventListener('input',e=>{if(e.target.matches('input:not([type=search])'))update();});
el('crit-arcs').addEventListener('change',update);
window.addEventListener('hashchange',importHash);
importHash();
})();
