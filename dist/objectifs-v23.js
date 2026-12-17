'use strict';
(()=>{
function calculate(db, goals){
 const order=[],visiting=new Set(),visited=new Set(),quantity=new Map(),unavailable=[],resources=[],crafts=[],blueprints=[];
 const add=(id,n)=>{const total=(quantity.get(id)||0)+n;if(!Number.isSafeInteger(total))throw Error('Quantité trop grande.');quantity.set(id,total);};
 for(const [key,n] of Object.entries(goals)){
  const id=db.target[key];if(id===undefined||!db.rows[id]?.[3]){unavailable.push([key,n]);continue;}add(id,n);
 }
 const roots=new Set(quantity.keys()),expand=id=>!!db.rows[id]?.[3]&&(roots.has(id)||db.rows[id][2]);
 function visit(id){if(visited.has(id))return;if(visiting.has(id))throw Error('Une recette circulaire empêche le calcul.');if(!db.rows[id])throw Error('Une recette est incomplète.');visiting.add(id);if(expand(id))for(const [child] of db.rows[id][3][3])visit(child);visiting.delete(id);visited.add(id);order.push(id);}
 for(const id of roots)visit(id);
 let credits=0;
 for(const id of order.reverse()){
  const [name,link,,recipe]=db.rows[id],n=quantity.get(id),item={name,link,n};
  if(!expand(id)){resources.push(item);continue;}
  const [output,price,consumed,children]=recipe,batches=Math.ceil(n/output);credits+=price*batches;
  if(!Number.isSafeInteger(credits)||!Number.isSafeInteger(batches)||batches<1)throw Error('Calcul hors limites.');
  if(!roots.has(id))crafts.push({...item,output:batches*output});
  blueprints.push({...item,n:consumed?batches:1,reusable:!consumed});
  for(const [child,count] of children)add(child,count*batches);
 }
 const sort=(a,b)=>a.name.localeCompare(b.name,'fr');
 return {credits,resources:resources.sort(sort),crafts:crafts.sort(sort),blueprints:blueprints.sort(sort),unavailable};
}
if(typeof module==='object'&&module.exports){module.exports={calculate};return;}
const canonical='https://codexdutenno.vercel.app',db=window.OBJECTIFS_RECETTES,all=window.PROFILE_EQUIPMENT||[];
const byKey=new Map(all.map(row=>[row.key,row])),normalize=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const index=new Map(all.map(x=>[x.key,normalize(x.name+' '+x.en+' '+x.type)]));
const $=i=>document.getElementById(i),fmt=n=>n.toLocaleString('fr-FR');
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
const select=$('goal-equipment'),search=$('goal-search'),status=$('goal-status'),qty=$('goal-qty'),form=$('goal-form'),save=$('goal-save');
let goals={},busy=false,logged=false;
function api(body){return fetch('/api/profile',{credentials:'same-origin',cache:'no-store',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined}).then(async res=>{let result;try{result=await res.json()}catch{throw Error('Service Profil indisponible.')}if(!res.ok||!result.ok)throw Error(res.status===401?'Session expirée. Reconnecte-toi depuis ton profil.':result.message||'La sauvegarde a échoué.');return result;});}
function note(text,error=false){status.textContent=text;status.dataset.error=String(error)}
function link(name,id){const a=el('a',name);a.href=id?'fiche.html?'+new URLSearchParams({id}):'index.html?'+new URLSearchParams({q:name})+'#recherche';return a}
function showSignIn(text,url=canonical+'/profil.html'){$('goal-login-note').textContent=text;$('goal-login-link').href=url;$('goal-login-link').hidden=false;}
function putChoices(desired){
 const base=normalize(search.value),list=all.filter(x=>base.split(' ').filter(Boolean).every(w=>index.get(x.key).includes(w)));
 const sorted=list.sort((a,b)=>Number(!normalize(a.name).startsWith(base))-Number(!normalize(b.name).startsWith(base))||a.name.localeCompare(b.name,'fr'));
 select.replaceChildren();let prompt=el('option',list.length?'Choisir un équipement':'Aucun équipement trouvé');prompt.value='';select.append(prompt);
 const choices=sorted.slice(0,100);if(desired&&list.some(x=>x.key===desired)&&!choices.some(x=>x.key===desired))choices.push(byKey.get(desired));
 for(const item of choices){const option=el('option',item.name+' · '+item.type);option.value=item.key;select.append(option);}
 if(desired&&choices.some(x=>x.key===desired))select.value=desired;
 else if(base&&choices.length===1)select.value=choices[0].key;
 $('goal-matches').textContent=fmt(list.length)+' équipement(s) trouvé(s)'+(list.length>100?' · affine la recherche pour n’afficher que les résultats utiles.':'.');
}
function pick(key){
 const item=byKey.get(key);if(!item)return;
 search.value=item.name;putChoices(key);qty.value=goals[key]||1;
}
function formatFarm(source){
 const fr=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:4});
 return [source.where, source.kind, source.reward, typeof source.rate==='number'?fr.format(source.rate)+' %':null].filter(Boolean).join(' · ');
}
function block(title,items,mode){
 const out=el('div',undefined,'goal-block'),list=el('ul'),index=window.OBJECTIFS_FARM?.[mode];
 out.append(el('h3',title));
 for(const row of items){
  const li=el('li',undefined,'goal-material'),group=el('div',undefined,'goal-material-content'),farm=row.link&&index?.[row.link];
  const title=mode==='blueprint'?'Schéma — '+row.name:row.name;
  group.append(link(title,farm?.link||row.link));
  if(mode==='resource'||mode==='blueprint'){
   const where=el('div',undefined,'goal-material-farm');
   if(farm?.sources?.length)for(const source of farm.sources)where.append(el('small',formatFarm(source)));
   else where.append(el('small','Lieu non renseigné pour ce '+(mode==='blueprint'?'schéma.':'butin.')));
   group.append(where);
  }
  li.append(group,el('strong','× '+fmt(row.n)+(row.reusable?' (réutilisable)':row.output>row.n?' · '+fmt(row.output)+' produits':'')));
  list.append(li);
 }
 out.append(list);return out;
}
function render(){
 const entries=Object.entries(goals).filter(([k])=>byKey.has(k)).sort((a,b)=>byKey.get(a[0]).name.localeCompare(byKey.get(b[0]).name,'fr'));
 const current=$('goal-current'),totals=$('goal-totals'),summary=$('goal-summary');current.replaceChildren();totals.replaceChildren();
 if(!entries.length){current.append(el('p','Aucun objectif enregistré. Ajoute un équipement pour commencer.','goal-note'));summary.textContent='Les totaux s’afficheront ici.';return;}
 for(const [key,n] of entries){
  const item=byKey.get(key),row=el('div',undefined,'goal-entry'),label=el('div'),edit=el('button','Modifier','back-button'),remove=el('button','Retirer','back-button'),actions=el('div');
  label.append(link(item.name,item.urlId),el('small',item.type+(db.target[key]===undefined?' · Pas de recette vérifiée':'')));edit.type=remove.type='button';edit.setAttribute('aria-label','Modifier la quantité de '+item.name);remove.setAttribute('aria-label','Retirer '+item.name);edit.disabled=remove.disabled=busy;
  edit.addEventListener('click',()=>{pick(key);qty.focus()});remove.addEventListener('click',()=>persist(key,0));actions.append(edit,document.createTextNode(' '),remove);row.append(label,el('strong','× '+fmt(n)),actions);current.append(row);
 }
 try{
  const c=calculate(db,Object.fromEntries(entries)),partial=c.unavailable.length>0;
  summary.textContent=c.blueprints.length?(partial?'Total partiel : ':'')+fmt(c.credits)+' crédits de fonderie'+(partial?' · '+fmt(c.unavailable.length)+' objectif(s) sans recette vérifiée.':'.'):'Aucun coût de fonderie calculable pour ces objectifs.';
  if(c.resources.length)totals.append(block('Ressources et pièces à réunir',c.resources,'resource'));
  if(c.blueprints.length)totals.append(block('Schémas nécessaires',c.blueprints,'blueprint'));
  if(c.crafts.length)totals.append(block('Sous-composants à fabriquer (déjà comptés)',c.crafts));
  if(partial)totals.append(block('À obtenir séparément',c.unavailable.map(([k,n])=>({name:byKey.get(k).name,link:byKey.get(k).urlId,n})),'resource'));
 }catch(e){summary.textContent=e.message;}
}
function updateButtons(){save.disabled=busy||!logged||!select.value;save.textContent=goals[select.value]?'Mettre à jour la quantité':'Enregistrer l’objectif';}
function receive(data){goals={};for(const [key,n] of Object.entries(data.goals||{}))if(byKey.has(key)&&Number.isInteger(n)&&n>=1&&n<=20)goals[key]=n;}
async function persist(key,quantity){
 if(busy||!logged||!byKey.has(key)||!Number.isInteger(quantity)||quantity<0||quantity>20)return;
 if(quantity&&!goals[key]&&Object.keys(goals).length>=100){note('Tu peux conserver jusqu’à 100 objectifs. Retire-en un pour continuer.',true);return;}
 busy=true;updateButtons();render();note('Enregistrement…');
 try{const data=await api({action:'save',goalChanges:[{key,quantity}]});if(!data.authenticated||!data.goals||typeof data.goals!=='object')throw Error('La sauvegarde des objectifs n’est pas encore accessible.');receive(data);note(quantity?'Objectif enregistré.':'Objectif retiré.');}
 catch(e){note(e.message,true);}
 finally{busy=false;updateButtons();render();}
}
search.addEventListener('input',()=>{putChoices(select.value);updateButtons();});
select.addEventListener('change',()=>{qty.value=goals[select.value]||1;updateButtons();});
form.addEventListener('submit',e=>{e.preventDefault();persist(select.value,qty.valueAsNumber);});
if(db?.source){const src=el('a','export officiel Warframe');src.href=db.source;src.target='_blank';src.rel='noopener noreferrer';$('goal-source').append(document.createTextNode('Recettes issues de l’'),src,document.createTextNode(' du '+db.date+'.'));}
const preset=new URLSearchParams(location.search).get('key'),canonicalUrl=new URL('/objectifs.html',canonical);
if(byKey.has(preset))canonicalUrl.searchParams.set('key',preset);
if(location.origin!==canonical){$('goal-login-link').textContent='Ouvrir mes objectifs';showSignIn('Ouvre cette page depuis l’adresse principale du Codex pour retrouver tes objectifs privés.',canonicalUrl.href);}
else if(!db?.rows){showSignIn('Les recettes sont momentanément indisponibles.');}
else api().then(data=>{
 if(!data.authenticated){showSignIn('Connecte-toi avec Discord pour enregistrer tes objectifs.');return;}
 if(!data.goals||typeof data.goals!=='object'){showSignIn('La sauvegarde des objectifs sera disponible après la mise à jour du service Profil.');return;}
 receive(data);logged=true;$('goal-login').hidden=true;$('goal-tools').hidden=false;
 if(byKey.has(preset))pick(preset);else putChoices('');
 updateButtons();render();
}).catch(e=>showSignIn(e.message));
})();
