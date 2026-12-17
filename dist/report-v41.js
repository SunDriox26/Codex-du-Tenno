'use strict';
(()=>{
const $=id=>document.getElementById(id);
const index=window.REPORT_INDEX||[],byId=new Map(index.map(r=>[r[0],r]));
const norm=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const hidden=new Set(window.REPORT_HIDDEN||[]);const rows=index.filter(r=>!hidden.has(r[0])).map(r=>({r,name:norm(r[1]),search:norm(r.slice(1).join(' '))}));
let chosen=null,requestId=null,signature='',busy=false;
const search=$('report-search'),category=$('report-category'),matches=$('report-matches'),form=$('report-form'),status=$('report-status'),send=$('report-submit');
for(const c of [...new Set(index.map(r=>r[2]))].sort((a,b)=>a.localeCompare(b,'fr'))){const o=document.createElement('option');o.value=c;o.textContent=c;category.append(o);}
function msg(text,type=''){status.textContent=text;status.dataset.state=type;}
function showSelection(r){
 chosen=r;matches.replaceChildren();const area=$('report-selection');area.replaceChildren();
 if(!r){area.textContent='Aucune fiche sélectionnée.';area.dataset.selected='false';return;}
 area.dataset.selected='true';const label=document.createElement('strong');label.textContent='Fiche sélectionnée : '+r[1];const meta=document.createElement('small');meta.textContent=r[2]+' · '+r[3];const link=document.createElement('a');link.textContent='Consulter la fiche';link.href=r[0]==='paliers'?'maitrise.html':'fiche.html?'+new URLSearchParams({id:r[0]});const b=document.createElement('button');b.type='button';b.textContent='Changer';b.className='report-change';b.addEventListener('click',()=>{showSelection(null);search.value='';search.focus();});area.append(label,meta,link,b);
 search.value=r[1];const back=$('report-back');back.href=link.href;back.textContent='Retour à la fiche';
}
function render(){
 showSelection(null);const q=norm(search.value),cat=category.value;
 if(!q&&!cat){matches.replaceChildren();return;}
 const terms=q.split(' ').filter(Boolean);
 const result=rows.filter(x=>(!cat||x.r[2]===cat)&&terms.every(t=>x.search.includes(t))).sort((a,b)=>Number(b.name===q)-Number(a.name===q)||Number(b.name.startsWith(q))-Number(a.name.startsWith(q))||Number(b.name.includes(q))-Number(a.name.includes(q))||a.r[1].localeCompare(b.r[1],'fr'));
 if(!result.length){matches.textContent='Aucune fiche trouvée. Essaie un autre nom.';return;}
 const frag=document.createDocumentFragment();for(const {r} of result.slice(0,20)){const b=document.createElement('button');b.type='button';const s=document.createElement('strong');s.textContent=r[1];const small=document.createElement('small');small.textContent=r[2]+' · '+r[3];b.append(s,small);b.addEventListener('click',()=>{showSelection(r);$('report-reason').focus();});frag.append(b);}
 if(result.length>20){const note=document.createElement('p');note.className='small';note.textContent='20 résultats affichés sur '+result.length+' : précise la recherche.';frag.append(note);}matches.replaceChildren(frag);
}
search.addEventListener('input',render);category.addEventListener('change',render);
$('report-details').addEventListener('input',()=>{$('report-count').textContent=$('report-details').value.length.toLocaleString('fr-FR')+' / 1 000 caractères';});
const pref=byId.get(new URLSearchParams(location.search).get('id'));if(pref)showSelection(pref);
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;if(!chosen){msg('Sélectionne la fiche dans les résultats.','error');search.focus();return;}
 const payload={fiche:chosen[0],reason:$('report-reason').value,details:$('report-details').value.trim(),source:$('report-source').value.trim(),website:$('report-website').value};
 if(payload.details.length<10){msg('Décris le problème avec au moins 10 caractères.','error');return;}
 if(payload.source&&!/^https:\/\//i.test(payload.source)){msg('Le lien doit commencer par https://.','error');return;}
 const next=JSON.stringify(payload);if(next!==signature||!requestId){signature=next;requestId=crypto.randomUUID();}payload.requestId=requestId;
 busy=true;send.disabled=true;msg('Transmission à Sebastian…');
 try{
  const configResponse=await fetch('/api/report-config',{cache:'no-store',credentials:'omit'});
  if(!configResponse.ok)throw Error('Le service de signalement est indisponible sur ce domaine.');
  const config=await configResponse.json();
  if(!config.endpoint){
   if(!config.form)throw Error('Le service de signalement n’est pas configuré sur ce domaine.');
   const fallback=new URL(config.form);
   if(fallback.origin===location.origin)throw Error('Le service de signalement n’est pas configuré sur ce domaine.');
   fallback.searchParams.set('id',chosen[0]);
   msg('Aucun signalement n’a été envoyé depuis ce domaine. ');
   const link=document.createElement('a');link.href=fallback.href;link.textContent='Ouvrir le formulaire officiel';
   status.append(link);return;
  }
  const response=await fetch(config.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit'});
  const data=await response.json();if(!response.ok||data.ok!==true)throw Error(data.message||'La transmission a échoué.');
  msg('Signalement transmis aux administrateurs. Merci pour ton aide ! Référence : '+data.reference,'success');
  $('report-details').value='';$('report-count').textContent='0 / 1 000 caractères';$('report-source').value='';$('report-reason').value='';$('report-consent').checked=false;requestId=null;signature='';
 }catch(err){msg(err.message==='Failed to fetch'?'Impossible de contacter Sebastian. Réessaie dans quelques instants.':err.message,'error');}
 finally{busy=false;send.disabled=false;}
});
})();
