'use strict';
/* Pose les modifications de l'admin (window.CODEX_ADMIN) sur une page.
   Repères : data-blocs (conteneur), data-bloc (bloc déplaçable), data-texte.
   Contrat : docs/ADMIN-API.md. Sert aussi à l'aperçu de admin.html. */
(function(root){
 const PROTECTED=new Set(['recherche']);
 const originals=new WeakMap();
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const all=(doc,sel)=>[...doc.querySelectorAll(sel)];
 // État d'origine, lu une seule fois par document, avant toute modification.
 function original(doc){
  let o=originals.get(doc);if(o)return o;
  const host=doc.querySelector('[data-blocs]');
  o={host,blocks:host?[...host.children].filter(el=>el.dataset.bloc):[],texts:new Map()};
  for(const el of all(doc,'[data-texte]'))o.texts.set(el,{html:el.innerHTML,text:el.textContent});
  originals.set(doc,o);return o;
 }
 function read(doc){
  const o=original(doc);
  return {order:o.blocks.map(b=>b.dataset.bloc),texts:Object.fromEntries([...o.texts].map(([el,t])=>[el.dataset.texte,t.text]))};
 }
 // Blocs cités d'abord ; un bloc ajouté plus tard dans le code reste affiché à la fin.
 function sequence(names,order){
  const wanted=(Array.isArray(order)?order:[]).filter((n,i,a)=>names.includes(n)&&a.indexOf(n)===i);
  return [...wanted,...names.filter(n=>!wanted.includes(n))];
 }
 // Le titre du haut garde ses deux derniers mots en doré, comme l'original.
 function goldTitle(doc,el,value){
  const words=value.trim().split(/\s+/);
  if(words.length<3){el.textContent=value;return;}
  const em=doc.createElement('em');em.textContent=words.slice(-2).join(' ');
  el.replaceChildren(doc.createTextNode(words.slice(0,-2).join(' ')+' '),em);
 }
 function apply(doc,content,page='index'){
  const o=original(doc),p=content?.pages?.[page]||{},texts=p.texts||{};
  for(const [el,t] of o.texts){
   const key=el.dataset.texte,value=own(texts,key)?texts[key]:null;
   if(typeof value!=='string'||!value.trim()||value===t.text){if(el.innerHTML!==t.html)el.innerHTML=t.html;}
   else if(key==='hero.titre')goldTitle(doc,el,value);
   else el.textContent=value;
  }
  if(!o.host)return;
  const byName=new Map(o.blocks.map(b=>[b.dataset.bloc,b]));
  const next=sequence([...byName.keys()],p.order).map(n=>byName.get(n));
  const now=[...o.host.children].filter(el=>el.dataset.bloc);
  if(next.some((b,i)=>b!==now[i]))o.host.append(...next);
  // display et non hidden : app-vNN.js gère lui-même hidden sur les nouveautés.
  const hidden=new Set(Array.isArray(p.hidden)?p.hidden:[]);
  for(const [name,b] of byName){
   if(hidden.has(name)&&!PROTECTED.has(name))b.style.setProperty('display','none','important');
   else b.style.removeProperty('display');
  }
 }
 const api={read,apply,sequence,PROTECTED};
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.CodexAdminApply=api;
  // Une donnée inattendue ne doit jamais empêcher la page de s'afficher.
  if(root.document&&root.CODEX_ADMIN)try{apply(root.document,root.CODEX_ADMIN);}catch{}}
})(typeof window!=='undefined'?window:null);
