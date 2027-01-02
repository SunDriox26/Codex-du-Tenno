'use strict';
(()=>{
const links=document.querySelectorAll('[data-profile-nav]'),menus=document.querySelectorAll('[data-personal-nav]');
if(!links.length&&!menus.length)return;
fetch('/api/profile?mode=session',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null).then(s=>{
 if(!s?.authenticated)return;
 document.body.classList.add('tenno-connected');
 links.forEach(l=>{l.textContent='Profil';l.href='/profil.html'});
 menus.forEach(m=>{m.hidden=false});
 quickFavorites();
}).catch(()=>{});

// Bouton « Favoris » de l'en-tête : la liste s'ouvre sur place, depuis n'importe quelle page.
function quickFavorites(){
 const actions=document.querySelector('.codex-header-actions'),anchor=document.querySelector('.codex-menu-anchor');
 if(!actions||!anchor)return;
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const norm=s=>String(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
 const toggle=el('button','fav-toggle');toggle.type='button';toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','fav-panel');toggle.setAttribute('aria-label','Favoris');
 toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z"/></svg><span aria-hidden="true">Favoris</span>';
 const panel=el('section','fav-panel');panel.id='fav-panel';panel.hidden=true;panel.setAttribute('aria-labelledby','fav-panel-title');
 const title=el('h2','fav-panel-title','Mes favoris');title.id='fav-panel-title';
 const body=el('div','fav-panel-body');body.setAttribute('aria-live','polite');
 const all=el('a','fav-panel-all','Gérer mes favoris');all.href='/favoris.html';
 panel.append(title,body,all);actions.prepend(toggle);anchor.append(panel);
 const close=(focus)=>{if(panel.hidden)return;panel.hidden=true;toggle.setAttribute('aria-expanded','false');if(focus)toggle.focus({preventScroll:true});};
 // Les noms viennent de l'index léger du signalement, chargé seulement à la première ouverture.
 const load=src=>new Promise((ok,ko)=>{const s=el('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();ko(Error(src));};document.head.append(s);});
 const names=new Map();
 async function loadNames(ids){
  if(!window.REPORT_INDEX)await load('/report-index-v41.js');
  for(const r of window.REPORT_INDEX)names.set(r[0],{name:r[1],meta:[...new Set([r[2],r[3]])].join(' · ')});
  // Quelques anciens favoris (mods d'augmentation) ne sont que dans le catalogue complet.
  if(ids.every(id=>names.has(id)))return;
  try{if(!window.CODEX)await load('/catalog-v41.js');for(const r of window.CODEX)if(!names.has(r.id))names.set(r.id,{name:r.name,meta:r.type});}catch{}
 }
 const here=/^\/fiche(?:\.html)?$/.test(location.pathname)?'/favoris.html':location.pathname+location.search;
 function show(rows){
  const list=el('ul','fav-panel-list');
  const draw=q=>{
   const found=rows.filter(r=>norm(r.name).includes(q));
   list.replaceChildren(...found.map(r=>{const li=el('li'),a=el('a');a.href='/fiche.html?'+new URLSearchParams({id:r.id,back:here});a.append(el('strong','',r.name),el('small','',r.meta));li.append(a);return li;}));
   if(!found.length)list.append(el('li','fav-panel-note','Aucun favori ne porte ce nom.'));
  };
  draw('');
  if(rows.length<=8){body.replaceChildren(list);return;}
  const field=el('input','fav-panel-search');field.type='search';field.placeholder='Chercher un favori…';field.setAttribute('aria-label','Chercher dans mes favoris');field.autocomplete='off';
  field.addEventListener('input',()=>draw(norm(field.value)));
  body.replaceChildren(field,list);
 }
 let turn=0;
 async function open(){
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');
  const mine=++turn;
  if(!body.childElementCount)body.replaceChildren(el('p','fav-panel-note','Chargement…'));
  try{
   const response=await fetch('/api/profile',{credentials:'same-origin',cache:'no-store'});
   if(!response.ok)throw Error('profil');
   const data=await response.json(),ids=data.favorites||[];
   if(ids.length)await loadNames(ids);
   if(mine!==turn)return;
   if(!data.authenticated){body.replaceChildren(el('p','fav-panel-note','Ta connexion a expiré. Reconnecte-toi depuis ton profil.'));return;}
   const rows=ids.map(id=>({id,name:'Fiche indisponible',meta:'',...names.get(id)})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
   title.textContent='Mes favoris'+(rows.length?' ('+rows.length+')':'');
   if(rows.length)show(rows);else body.replaceChildren(el('p','fav-panel-note','Aucun favori pour l’instant. Ouvre une fiche et appuie sur « Enregistrer cette fiche ».'));
  }catch{if(mine===turn)body.replaceChildren(el('p','fav-panel-note','Tes favoris ne répondent pas. Ferme puis rouvre cette liste pour réessayer.'));}
 }
 toggle.addEventListener('click',()=>{if(panel.hidden)open();else close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.preventDefault();close(true);}});
 document.addEventListener('click',e=>{if(!panel.contains(e.target)&&!toggle.contains(e.target))close();});
 panel.addEventListener('focusout',e=>{if(e.relatedTarget&&!panel.contains(e.relatedTarget)&&!toggle.contains(e.relatedTarget))close();});
}
})();
