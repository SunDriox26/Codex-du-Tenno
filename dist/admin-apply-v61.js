'use strict';
/* Pose les modifications de l'admin (window.CODEX_ADMIN) sur une page.
   Repères : data-blocs (conteneur), data-bloc, data-zone + data-accepte
   (liste de sous-blocs), data-sous-bloc, data-texte. Ils sont posés par
   scripts/admin-marks.mjs. data-masque : masqué d'origine, affiché si l'admin
   le cite dans shown. Contrat : docs/ADMIN-API.md.
   Sert aussi à l'aperçu de admin.html. */
(function(root){
 const PROTECTED=new Set(['recherche']);
 // Adresse en https ou page du Codex : la même règle est vérifiée par le serveur.
 const LINK=/^(?:https:\/\/[^\s()<>"'\\*]+|(?:[a-z0-9-]+\.html)?(?:[?#][^\s()<>"'\\*]*)?)$/;
 const originals=new WeakMap();
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const all=(doc,sel)=>[...doc.querySelectorAll(sel)];
 const plainOnly=key=>key==='hero.titre';
 // **gras**, *italique* et [texte](adresse) : jamais de HTML.
 function toText(node){
  let out='';
  for(const n of node.childNodes){
   if(n.nodeType===3){out+=n.data;continue;}
   if(n.nodeType!==1)continue;
   const t=toText(n),tag=n.tagName;
   out+=tag==='STRONG'?'**'+t+'**':tag==='EM'?'*'+t+'*':tag==='A'?'['+t+']('+n.getAttribute('href').replace(/\(/g,'%28').replace(/\)/g,'%29')+')':t;
  }
  return out;
 }
 const clean=s=>s.replace(/\s+/g,c=>c.includes('\u00a0')?c:' ').trim();
 function toNodes(doc,value,links=true){
  const out=[],re=/\*\*(.+?)\*\*(?!\*)|\*([^*]+)\*|\[([^[\]]+)\]\(([^()\s]+)\)/g;let at=0;
  for(const m of value.matchAll(re)){
   let n;
   if(m[1]!==undefined)n=doc.createElement('strong');
   else if(m[2]!==undefined)n=doc.createElement('em');
   else if(!LINK.test(m[4]))continue;
   else if(links){n=doc.createElement('a');n.setAttribute('href',m[4]);if(m[4].startsWith('https:')){n.target='_blank';n.rel='noopener noreferrer';}}
   else n=doc.createElement('span');
   if(m.index>at)out.push(doc.createTextNode(value.slice(at,m.index)));
   n.append(...toNodes(doc,m[1]??m[2]??m[3],links&&m[3]===undefined));out.push(n);at=m.index+m[0].length;
  }
  if(at<value.length)out.push(doc.createTextNode(value.slice(at)));
  return out;
 }
 // État d'origine, lu une seule fois par document, avant toute modification.
 function original(doc){
  let o=originals.get(doc);if(o)return o;
  const host=doc.querySelector('[data-blocs]');
  o={host:host&&zone(host,'bloc'),zones:new Map(),items:new Map(),texts:new Map()};
  for(const el of all(doc,'[data-zone]'))o.zones.set(el.dataset.zone,zone(el,'sousBloc'));
  for(const el of all(doc,'[data-sous-bloc]'))o.items.set(el.dataset.sousBloc,el);
  for(const el of all(doc,'[data-texte]'))o.texts.set(el,{now:null,html:el.innerHTML,text:plainOnly(el.dataset.texte)?el.textContent:clean(toText(el))});
  originals.set(doc,o);return o;
 }
 function zone(el,name){const kids=[...el.children];return {el,kids,accepte:el.dataset.accepte,items:kids.filter(k=>k.dataset[name]).map(k=>k.dataset[name])};}
 function read(doc){
  const o=original(doc);
  return {masques:all(doc,'[data-masque]').map(el=>el.dataset.sousBloc||el.dataset.bloc).sort(),order:o.host?[...o.host.items]:[],zones:Object.fromEntries([...o.zones].map(([k,z])=>[k,{accepte:z.accepte,items:[...z.items]}])),texts:Object.fromEntries([...o.texts].map(([el,t])=>[el.dataset.texte,t.text]))};
 }
 // Blocs cités d'abord ; un bloc ajouté plus tard dans le code reste affiché à la fin.
 function sequence(names,order){
  const wanted=(Array.isArray(order)?order:[]).filter((n,i,a)=>names.includes(n)&&a.indexOf(n)===i);
  return [...wanted,...names.filter(n=>!wanted.includes(n))];
 }
 // Même principe entre plusieurs zones : un sous-bloc non cité reste dans la sienne.
 function arrange(zones,saved){
  const home=new Map(),used=new Set(),out={};saved=saved&&typeof saved==='object'?saved:{};
  for(const [k,z] of Object.entries(zones))for(const i of z.items)home.set(i,k);
  for(const [k,z] of Object.entries(zones))out[k]=!own(saved,k)||!Array.isArray(saved[k])?null:saved[k].filter(i=>home.has(i)&&!used.has(i)&&zones[home.get(i)].accepte===z.accepte&&used.add(i));
  for(const [k,z] of Object.entries(zones))out[k]=[...(out[k]||[]),...z.items.filter(i=>!used.has(i))];
  return out;
 }
 // Les éléments fixes d'une zone gardent leur place ; les autres prennent les places libres.
 function place(z,name,next){
  const queue=[...next],wanted=[],last=z.kids.findLastIndex(k=>k.dataset[name]);
  z.kids.forEach((k,i)=>{if(!k.dataset[name])wanted.push(k);else if(i===last)wanted.push(...queue.splice(0));else if(queue.length)wanted.push(queue.shift());});
  wanted.forEach((w,i)=>{if(z.el.children[i]!==w)z.el.insertBefore(w,z.el.children[i]||null);});
 }
 // Le titre du haut garde ses deux derniers mots en doré, comme l'original.
 function goldTitle(doc,el,value){
  const words=value.trim().split(/\s+/);
  if(words.length<3){el.textContent=value;return;}
  const em=doc.createElement('em');em.textContent=words.slice(-2).join(' ');
  el.replaceChildren(doc.createTextNode(words.slice(0,-2).join(' ')+' '),em);
 }
 function apply(doc,content,page='index'){
  const pages=content?.pages||{},p=own(pages,page)?pages[page]:{};
  const o=original(doc),texts=p.texts||{},base=read(doc);
  for(const [el,t] of o.texts){
   const key=el.dataset.texte,wish=own(texts,key)?texts[key]:null,value=typeof wish!=='string'||!wish.trim()||wish===t.text?null:wish;
   // Un texte inchangé n'est pas réécrit : un script de la page a pu y ajouter un bouton.
   if(value===t.now)continue;t.now=value;
   if(value===null)el.innerHTML=t.html;
   else if(plainOnly(key))goldTitle(doc,el,value);
   else el.replaceChildren(...toNodes(doc,value,!el.closest('a')));
  }
  if(o.host){const blocks=new Map(o.host.kids.map(k=>[k.dataset.bloc,k]));place(o.host,'bloc',sequence(base.order,p.order).map(n=>blocks.get(n)));}
  const next=arrange(base.zones,p.zones);
  for(const [k,z] of o.zones)place(z,'sousBloc',next[k].map(i=>o.items.get(i)));
  // display et non hidden : les scripts des pages gèrent eux-mêmes hidden.
  const hidden=new Set(Array.isArray(p.hidden)?p.hidden:[]),shown=new Set(Array.isArray(p.shown)?p.shown:[]);
  for(const name of base.masques)if(!shown.has(name))hidden.add(name);
  for(const el of all(doc,'[data-bloc],[data-sous-bloc]')){
   const names=[el.dataset.bloc,el.dataset.sousBloc];
   if(names.some(n=>n&&hidden.has(n)&&!PROTECTED.has(n)))el.style.setProperty('display','none','important');
   else if(el.style.display==='none'&&el.style.getPropertyPriority('display'))el.style.removeProperty('display');
  }
 }
 const pageName=path=>(path.split('/').pop()||'index').replace(/\.html$/,'');
 const api={read,apply,sequence,arrange,toNodes,pageName,PROTECTED,LINK};
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root){root.CodexAdminApply=api;
  // Une donnée inattendue ne doit jamais empêcher la page de s'afficher.
  if(root.document&&root.CODEX_ADMIN)try{apply(root.document,root.CODEX_ADMIN,pageName(root.location.pathname));}catch{}}
})(typeof window!=='undefined'?window:null);
