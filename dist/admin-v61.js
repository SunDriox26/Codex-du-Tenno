'use strict';
(()=>{
const $=id=>document.getElementById(id),Apply=window.CodexAdminApply,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k in n&&!k.includes('-'))n[k]=v;else n.setAttribute(k,v);}n.append(...kids);return n;};
// Mêmes noms que scripts/admin-marks.mjs ; un test compare les deux listes.
const PAGES=[
 ['Accueil et actualités',[['index','Accueil'],['actualites','Actualités'],['outils','Outils'],['guides','Guides']]],
 ['Guides',[['premiers-pas','Premiers pas'],['arbitrages','Arbitrages'],['shield-gate','Shield gate'],['progression-incarnon','Du build pas cher à l’Incarnon'],['amplificateurs','Amplificateurs'],['armes-a-conserver','Armes à conserver'],['maitrise','Paliers de maîtrise']]],
 ['Rubriques',[['arsenal','Arsenal'],['mecanique','Mécanique du jeu'],['ressources','Ressources'],['modifications','Modifications'],['farm','Farm'],['collections','Collections'],['univers','Univers']]],
 ['Outils',[['build','Atelier de builds'],['simulateur','Simulateur de mêlée'],['slam','Simulateur de slam'],['critique','Calculateur critique'],['arcane-energie','Arcane et énergie'],['comparateur','Comparateur d’armes'],['rivens','Comparateur de Rivens'],['objectifs','Objectifs de farm'],['favoris','Favoris'],['profil','Profil'],['signalement','Signalement']]],
];
const NAMES=Object.fromEntries(PAGES.flatMap(([,l])=>l)),HOME_LABELS={recherche:'Recherche'};
const MARK='[data-sous-bloc],[data-bloc]';
// Même calcul que limit() dans lib/admin-schema.mjs.
const heading=key=>/\.(?:sur)?titre(?:-|$)/.test(key);
const limit=(page,key)=>heading(key)?(page==='index'?120:160):page==='index'?600:1500;
let role='',revision='',published='',draft=null,history=[],page='index',busy=false,allHistory=false,ready=false;
// Une entrée par page déjà ouverte : {doc, defaults, base, local}. local = à l'écran, base = brouillon du serveur.
const P=new Map(),frame=$('admin-frame');
const cur=()=>P.get(page),path=p=>p==='index'?'/':'/'+p;

/* --- Modèle --- */
const copy=s=>({order:[...s.order],hidden:[...s.hidden],zones:Object.fromEntries(Object.entries(s.zones).map(([k,v])=>[k,[...v]])),texts:{...s.texts}});
const blank=d=>({order:[...d.order],hidden:[...d.masques],zones:Apply.arrange(d.zones),texts:{}});
// À l'écran, hidden = tout ce qui est masqué. Le serveur sépare ce qu'on masque (hidden)
// et ce qu'on affiche alors que le code le masque d'origine (shown).
const offOf=(d,hidden,shown)=>[...new Set([...(hidden||[]),...d.masques.filter(k=>!(shown||[]).includes(k))])].sort();
const split=(d,off)=>({hidden:off.filter(k=>!d.masques.includes(k)),shown:d.masques.filter(k=>!off.includes(k))});
function pageOf(d,name){const p=draft?.pages?.[name]||{};return {order:Apply.sequence(d.order,p.order),hidden:offOf(d,p.hidden,p.shown),zones:Apply.arrange(d.zones,p.zones),texts:{...(p.texts||{})}};}
const moved=(d,zones)=>Object.fromEntries(Object.entries(zones).filter(([k,v])=>!same(v,d.zones[k].items)));
function changesOf({defaults,base,local}){
 const out={};
 if(!same(local.order,base.order))out.order=same(local.order,defaults.order)?null:local.order;
 const now=split(defaults,local.hidden),was=split(defaults,base.hidden);
 for(const k of ['hidden','shown'])if(!same(now[k],was[k]))out[k]=now[k].length?now[k]:null;
 if(!same(local.zones,base.zones)){const z=moved(defaults,local.zones);out.zones=Object.keys(z).length?z:null;}
 const texts={};
 for(const key of new Set([...Object.keys(local.texts),...Object.keys(base.texts)])){const v=own(local.texts,key)?local.texts[key]:null,b=own(base.texts,key)?base.texts[key]:null;if(v!==b)texts[key]=v;}
 if(Object.keys(texts).length)out.texts=texts;
 return Object.keys(out).length?out:null;
}
function changes(){
 const out={};for(const [name,s] of P){const c=changesOf(s);if(c)out[name]=c;}
 return Object.keys(out).length?out:null;
}
// Reprend les modifications non enregistrées par-dessus un brouillon plus récent.
function merge(d,next,c){
 const s=copy(next);if(!c)return s;
 if(own(c,'order'))s.order=[...(c.order||d.order)];
 const was=split(d,next.hidden);s.hidden=offOf(d,own(c,'hidden')?c.hidden:was.hidden,own(c,'shown')?c.shown:was.shown);
 if(own(c,'zones'))s.zones=Apply.arrange(d.zones,c.zones);
 for(const [k,v] of Object.entries(c.texts||{}))if(v===null)delete s.texts[k];else s.texts[k]=v;
 return s;
}
const asContent=(name,s)=>({pages:{[name]:{order:s.order,...split(P.get(name).defaults,s.hidden),zones:s.zones,texts:s.texts}}});
function fault(name,key,v){
 if(/[<>]/.test(v))return 'Les caractères < et > ne sont pas acceptés.';
 if(v.length>limit(name,key))return limit(name,key)+' caractères maximum.';
 for(const [,href] of v.matchAll(/\]\(([^)]*)\)?/g))if(!href||!Apply.LINK.test(href))return 'Lien à corriger : une adresse en https:// ou une page du Codex, comme farm.html.';
 return '';
}
function problems(){
 const bad=[];for(const [name,{local}] of P)for(const [key,v] of Object.entries(local.texts)){const m=fault(name,key,v);if(m)bad.push([name,key,m]);}
 return bad;
}

/* --- Échanges avec le serveur --- */
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
async function api(body){
 let r,data;
 try{r=await fetch('/api/admin',{credentials:'same-origin',cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});}
 catch{throw new ApiError(0,'Connexion au site impossible. Vérifie ta connexion, puis réessaie.');}
 try{data=await r.json();}catch{data=null;}
 if(!r.ok||!data?.ok)throw new ApiError(r.status,data?.message||'Le serveur ne répond pas comme prévu. Réessaie dans un instant.');
 return data;
}
function receive(data,keep=null){
 role=data.role;revision=data.revision;published=data.publishedRevision;history=data.history||[];draft=data.draft;
 for(const [name,s] of P){s.base=pageOf(s.defaults,name);s.local=merge(s.defaults,s.base,keep?.[name]);}
}
async function open(name){
 if(P.has(name))return;
 const html=await fetch(path(name),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.text();}).catch(()=>{throw new ApiError(0,'La page « '+NAMES[name]+' » n’a pas pu être lue. Réessaie.');});
 const doc=new DOMParser().parseFromString(html,'text/html'),defaults=Apply.read(doc),base=pageOf(defaults,name);
 P.set(name,{doc,defaults,base,local:copy(base)});
}
const when=iso=>new Date(iso).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'});

/* --- Affichage --- */
function say(text,type=''){const s=$('admin-message');s.textContent=text;s.dataset.state=type;}
function gate(title,text,link){
 $('admin-app').hidden=true;const g=$('admin-gate');g.hidden=false;
 g.replaceChildren(el('h2',{},title),el('p',{},text),...(link?[link]:[]));
}
function preview(){
 const w=frame.contentWindow;
 try{if(ready&&w?.CodexAdminApply)w.CodexAdminApply.apply(w.document,asContent(page,cur().local),page);}catch{}
}
const plain=s=>s.replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\*+/g,'').replace(/\s+/g,' ').trim();
const value=key=>own(cur().local.texts,key)?cur().local.texts[key]:cur().defaults.texts[key]||'';
const node=key=>cur().doc.querySelector('[data-sous-bloc="'+CSS.escape(key)+'"],[data-bloc="'+CSS.escape(key)+'"]');
const short=s=>s.length>70?s.slice(0,68).trimEnd()+'…':s;
// Nom affiché d'un bloc ou d'un sous-bloc : ses propres mots, à jour de la saisie.
function label(key){
 const n=node(key);if(!n)return key;
 if(page==='index'&&HOME_LABELS[key])return HOME_LABELS[key];
 if(/^(UL|OL)$/.test(n.tagName)){const c=cur().local.zones[key]?.length??n.children.length;return 'Liste de '+c+(c>1?' lignes':' ligne');}
 if(n.querySelector('table'))return 'Tableau';
 if(n.dataset.zone&&n.dataset.sousBloc){const c=cur().local.zones[key].length;return ({tuiles:'Tuiles',cartes:'Cartes',liens:'Liens'}[n.dataset.accepte]||'Groupe')+' ('+c+')';}
 if(n.tagName==='NAV')return 'Sommaire';
 const t=n.dataset.texte?n:[...n.querySelectorAll('[data-texte]')].find(x=>heading(x.dataset.texte)&&x.closest(MARK)===n&&!x.classList.contains('eyebrow'));
 const date=n.querySelector(':scope>.news-meta')?.textContent.trim();
 return short(date||(t&&plain(value(t.dataset.texte)))||n.textContent.replace(/\s+/g,' ').trim()||key);
}
function refresh(){
 // Pendant un envoi, rien ne se modifie : la réponse du serveur remplace l'écran.
 const edit=document.querySelector('.admin-edit');edit.inert=busy;edit.setAttribute('aria-busy',String(busy));$('admin-page').disabled=busy;
 const c=changes(),dirty=!!c,bad=problems(),admin=role==='admin',pending=revision!==published,elsewhere=bad.find(b=>b[0]!==page);
 $('admin-state').textContent=elsewhere?'Texte à corriger : '+NAMES[elsewhere[0]]:dirty?'Non enregistré : '+Object.keys(c).map(n=>NAMES[n]).join(', '):pending?'Brouillon enregistré, pas encore en ligne':'Tout est en ligne';
 $('admin-state').dataset.state=dirty?'dirty':pending?'pending':'live';
 $('admin-by').textContent=draft.updatedAt||draft.publishedAt?(pending?'Brouillon de ':'Publié par ')+(draft.updatedBy||draft.publishedBy||'l’équipe')+', '+when(draft.updatedAt||draft.publishedAt):'Le site d’origine est en ligne.';
 $('admin-save').disabled=busy||!dirty||bad.length>0;
 $('admin-publish').hidden=!admin;$('admin-publish').disabled=busy||bad.length>0||(!dirty&&!pending);
 $('admin-cancel').hidden=!dirty;$('admin-cancel').disabled=busy;
 $('admin-editor-note').hidden=admin;
 const {local,defaults}=cur();$('admin-reset-page').hidden=same(local,blank(defaults));
 for(const o of $('admin-page').querySelectorAll('option')){const s=P.get(o.value),on=s?!same(s.local,blank(s.defaults)):!!draft.pages?.[o.value];o.textContent=NAMES[o.value]+(on?' (modifiée)':'');}
 for(const b of document.querySelectorAll('.admin-restore'))b.disabled=busy;
 const errors=new Map(bad.filter(b=>b[0]===page).map(b=>[b[1],b[2]]));
 for(const f of document.querySelectorAll('.admin-field')){
  const key=f.dataset.key,input=f.querySelector('textarea'),error=errors.get(key);
  f.querySelector('.admin-count').textContent=input.value.length+' / '+limit(page,key);
  f.querySelector('.admin-reset').hidden=!own(local.texts,key);
  f.querySelector('.admin-error').textContent=error||'';
  input.setAttribute('aria-invalid',String(!!error));
 }
 for(const li of document.querySelectorAll('[data-item]')){
  const key=li.dataset.item,name=label(key),off=local.hidden.includes(key),eye=li.querySelector(':scope>.admin-row>.admin-eye');
  li.querySelector(':scope>.admin-row .admin-name').textContent=name;li.classList.toggle('is-hidden',off);
  if(eye){eye.replaceChildren(svg(off?ICON.off:ICON.eye));eye.title=off?'Afficher':'Masquer';eye.setAttribute('aria-label',(off?'Afficher ':'Masquer ')+name);}
  const all=[...li.parentElement.children],i=all.indexOf(li);
  for(const b of li.querySelectorAll(':scope>.admin-row>[data-move]')){const upward=b.dataset.move==='-1';b.disabled=upward?i===0:i===all.length-1;b.setAttribute('aria-label',(upward?'Monter ':'Descendre ')+name);}
 }
}
function changed(){say('');refresh();preview();}
function grow(t){t.style.height='auto';t.style.height=t.scrollHeight+2+'px';}
function field(t){
 const key=t.dataset.texte,defaults=cur().defaults,rich=!heading(key)&&!/^H\d$/.test(t.tagName)&&!t.closest('a')&&key!=='hero.titre';
 const name=t.tagName==='H1'?'Titre':t.classList.contains('eyebrow')?'Surtitre':t.tagName==='SUMMARY'||/^H\d$/.test(t.tagName)?(t.tagName==='H2'?'Titre du bloc':'Titre'):t.closest('.page-head,.hero')?'Introduction':t.dataset.sousBloc||t.dataset.bloc?'Texte':'Description';
 const id='champ-'+key.replace(/\./g,'-'),input=el('textarea',{id,rows:1,maxLength:limit(page,key),spellcheck:true,'aria-describedby':id+'-aide'});
 input.value=value(key);
 const {local}=cur(),set=v=>{const clean=v.replace(/\s*\n\s*/g,' ');if(!clean.trim()||clean===defaults.texts[key])delete local.texts[key];else local.texts[key]=clean;};
 const typed=()=>{set(input.value);grow(input);changed();};
 input.addEventListener('input',typed);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)e.preventDefault();});
 // Un champ vidé reprend le texte d'origine : on le montre au lieu de laisser un vide.
 input.addEventListener('blur',()=>{if(!input.value.trim()){input.value=defaults.texts[key];grow(input);changed();}});
 const reset=el('button',{type:'button',class:'admin-reset','aria-label':'Texte d’origine pour : '+name},'Texte d’origine');
 reset.addEventListener('click',()=>{delete local.texts[key];input.value=defaults.texts[key];grow(input);changed();input.focus();});
 const tools=[];
 if(rich)for(const [text,title,before,after] of [['Gras','Mettre la sélection en gras','**','**'],['Italique','Mettre la sélection en italique','*','*'],['Lien','Transformer la sélection en lien','[','](https://)']]){
  const b=el('button',{type:'button',class:'admin-format',title},text);
  b.addEventListener('click',()=>{
   const a=input.selectionStart,z=input.selectionEnd,pick=input.value.slice(a,z)||'texte';
   input.focus();input.setRangeText(before+pick+after,a,z,'end');
   if(text==='Lien')input.setSelectionRange(a+pick.length+3,a+pick.length+11);else input.setSelectionRange(a+before.length,a+before.length+pick.length);
   typed();
  });tools.push(b);
 }
 return el('div',{class:'admin-field','data-key':key},el('div',{class:'admin-field-head'},el('label',{htmlFor:id},name),...tools),input,
  el('p',{class:'admin-field-foot',id:id+'-aide'},el('span',{class:'admin-error'}),el('span',{class:'admin-hint'},key==='hero.titre'?'Les deux derniers mots s’affichent en doré.':''),reset,el('span',{class:'admin-count'})));
}
const svg=d=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))s.setAttribute(k,v);const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);s.append(p);return s;};
const ICON={grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',up:'M12 19V5m-6 6 6-6 6 6',down:'M12 5v14m6-6-6 6-6-6',eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',off:'M3 3l18 18M10.6 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3 3.8M6.6 6.6A17.5 17.5 0 0 0 2 12s3.5 7 10 7a10.5 10.5 0 0 0 5.4-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2'};

/* --- Blocs et sous-blocs : une seule mécanique pour tous les niveaux --- */
// zone '' = les blocs de la page ; sinon le nom d'un data-zone.
const order=zone=>zone?cur().local.zones[zone]:cur().local.order;
const zoneOf=key=>cur().local.order.includes(key)?'':Object.keys(cur().local.zones).find(z=>cur().local.zones[z].includes(key));
const zoneNode=z=>cur().doc.querySelector('[data-zone="'+CSS.escape(z)+'"]');
function zoneName(z){
 const n=zoneNode(z),holder=n.closest(MARK);if(!holder)return sectionName(n.closest('section'));
 if(holder.dataset.bloc)return label(holder.dataset.bloc)+(holder===n?'':' · '+(n.matches('ul,ol')?'liste':'groupe'));
 const key=holder.dataset.sousBloc;return zoneName(zoneOf(key))+' · '+label(key);
}
function put(key,zone,index){
 const from=order(zoneOf(key));from.splice(from.indexOf(key),1);order(zone).splice(index,0,key);
}
function announce(key){const list=order(zoneOf(key));$('admin-live').textContent=label(key)+' : position '+(list.indexOf(key)+1)+' sur '+list.length+'.';}
// Ce qui appartient directement à un élément : ses textes, puis ses listes de sous-blocs.
function content(root,mine){
 const pick=sel=>[...(root.matches(sel)?[root]:[]),...root.querySelectorAll(sel)].filter(mine);
 return [...pick('[data-texte]').map(field),...pick('[data-zone]').map(z=>el('ol',{class:'admin-list admin-sub','data-liste':z.dataset.zone,'data-accepte':z.dataset.accepte},...order(z.dataset.zone).map(row)))];
}
function expander(name,build){
 const box=el('div',{class:'admin-body'}),d=el('details',{},el('summary',{},el('span',{class:'admin-name'},name)),box);
 // Le contenu n'est construit qu'à la première ouverture.
 d.fill=()=>{if(box.childNodes.length)return;box.append(...build());refresh();};
 d.addEventListener('toggle',()=>{if(d.open){d.fill();box.querySelectorAll('textarea').forEach(grow);}});
 return d;
}
function row(key){
 const n=node(key),block=!!n.dataset.bloc,locked=Apply.PROTECTED.has(key),mine=x=>x.closest(MARK)===n;
 const targets=()=>block?[]:Object.keys(cur().local.zones).filter(z=>zoneNode(z).dataset.accepte===n.parentElement.dataset.accepte);
 const has=[n,...n.querySelectorAll('[data-texte],[data-zone]')].some(x=>(x.dataset.texte||x.dataset.zone)&&mine(x))||targets().length>1;
 const item=el('li',{class:block?'admin-block':'admin-item','data-item':key});
 const grip=el('button',{type:'button',class:'admin-icon admin-grip',tabIndex:-1,'aria-hidden':'true',title:'Glisser pour déplacer'},svg(ICON.grip));
 const up=el('button',{type:'button',class:'admin-icon','data-move':-1,title:'Monter'},svg(ICON.up)),down=el('button',{type:'button',class:'admin-icon','data-move':1,title:'Descendre'},svg(ICON.down));
 const eye=locked?[]:[el('button',{type:'button',class:'admin-icon admin-eye'})];
 for(const b of eye)b.addEventListener('click',()=>{const l=cur().local,h=new Set(l.hidden);if(!h.delete(key))h.add(key);l.hidden=[...h].sort();changed();});
 const build=()=>{
  const out=content(n,mine),zones=targets();
  if(zones.length>1){
   const s=el('select',{class:'select'},...zones.map(z=>el('option',{value:z},zoneName(z))));s.value=zoneOf(key);
   s.addEventListener('change',()=>{put(key,s.value,order(s.value).length);render(opened());reveal(key);changed();announce(key);});
   out.push(el('label',{class:'admin-target'},'Placer dans',s));
  }
  return out;
 };
 item.append(el('div',{class:'admin-row'},grip,has?expander(label(key),build):el('span',{class:'admin-name'}),...eye,up,down));
 for(const b of [up,down])b.addEventListener('click',()=>{
  const step=Number(b.dataset.move),zone=zoneOf(key),i=order(zone).indexOf(key)+step;if(i<0||i>=order(zone).length)return;
  put(key,zone,i);if(step<0)item.previousElementSibling.before(item);else item.nextElementSibling.after(item);
  changed();announce(key);(b.disabled?item.querySelector(':scope>.admin-row>[data-move]:not(:disabled)'):b)?.focus();
 });
 drag(grip,item,block?'':n.parentElement.dataset.accepte);return item;
}
function drag(grip,item,kind){
 grip.addEventListener('pointerdown',e=>{
  if(e.button||busy)return;e.preventDefault();
  const edit=document.querySelector('.admin-edit'),top=item.getBoundingClientRect().top;
  // Blocs repliés pendant leur déplacement : la poignée reste sous le doigt.
  item.classList.add('is-dragging');if(!kind)edit.classList.add('is-sorting');
  window.scrollBy(0,item.getBoundingClientRect().top-top);
  let x=e.clientX,y=e.clientY,loop=0,waiting=null,timer=0;
  const hover=()=>{
   const under=document.elementFromPoint(x,y);
   let list=under?.closest('[data-liste]');while(list&&list.dataset.accepte!==(kind||'bloc'))list=list.parentElement.closest('[data-liste]');
   // Au-dessus des champs d'un bloc ouvert, on vise sa liste.
   if(!list&&kind)list=[...(under?.closest('.admin-block')?.querySelectorAll('[data-liste]')||[])].find(l=>l.dataset.accepte===kind&&l.offsetParent);
   // S'arrêter sur un bloc fermé l'ouvre, pour y déposer le sous-bloc.
   const closed=kind&&under?.closest('summary')?.parentElement;
   if(closed!==waiting){clearTimeout(timer);waiting=closed||null;if(closed&&!closed.open)timer=setTimeout(()=>{closed.fill();closed.open=true;},450);}
   if(!list)return;
   const next=[...list.children].find(c=>{if(c===item)return false;const r=c.getBoundingClientRect();return y<r.top+r.height/2;})||null;
   if(item.parentElement!==list||(next?item.nextElementSibling!==next:list.lastElementChild!==item))list.insertBefore(item,next);
  };
  const tick=()=>{const speed=y<190?-Math.min(14,(190-y)/6):y>innerHeight-90?Math.min(14,(y-innerHeight+90)/5):0;if(speed){window.scrollBy(0,speed);hover();}loop=requestAnimationFrame(tick);};
  const onMove=m=>{x=m.clientX;y=m.clientY;hover();};
  // Écoute sur window : déplacer l'élément dans la page annulerait une capture du pointeur.
  const end=()=>{
   window.removeEventListener('pointermove',onMove);for(const t of ['pointerup','pointercancel'])window.removeEventListener(t,end);
   cancelAnimationFrame(loop);clearTimeout(timer);frame.style.pointerEvents='';
   const before=item.getBoundingClientRect().top;item.classList.remove('is-dragging');edit.classList.remove('is-sorting');
   if(!item.isConnected)return;window.scrollBy(0,item.getBoundingClientRect().top-before);
   const key=item.dataset.item,zone=item.parentElement.dataset.liste,i=[...item.parentElement.children].indexOf(item),other=zone!==zoneOf(key);
   if(!other&&order(zone).indexOf(key)===i)return;
   put(key,zone,i);const s=item.querySelector(':scope>.admin-row .admin-target select');if(s)s.value=zone;
   changed();announce(key);
  };
  frame.style.pointerEvents='none';window.addEventListener('pointermove',onMove);for(const t of ['pointerup','pointercancel'])window.addEventListener(t,end);loop=requestAnimationFrame(tick);
 });
}
function renderHistory(){
 const box=$('admin-history'),admin=role==='admin',rows=allHistory?history:history.slice(0,8);
 const restore=(target,label)=>{const b=el('button',{type:'button',class:'admin-restore','aria-label':'Reprendre '+label},'Reprendre');b.addEventListener('click',()=>askRestore(target,label));return b;};
 box.replaceChildren(...rows.map(h=>{const live=h.revision===published,label='la version du '+when(h.publishedAt);
  return el('li',{},el('span',{},el('strong',{},when(h.publishedAt)),' par '+h.publishedBy),...(live?[el('span',{class:'admin-live-tag'},'En ligne')]:[]),...(admin&&!(live&&revision===published)?[restore(h.revision,label)]:[]));}),
  el('li',{},el('span',{},el('strong',{},'Site d’origine'),' sans aucune modification'),...(published==='initial'?[el('span',{class:'admin-live-tag'},'En ligne')]:[]),...(admin&&revision!=='initial'?[restore('initial','le site d’origine')]:[])));
 $('admin-history-more').hidden=allHistory||history.length<=8;
}
const sectionName=s=>!s||s.matches('.page-head,.hero')?'Haut de page':short(s.querySelector('h2')?.textContent.trim()||'Partie fixe');
function render(open=[]){
 const {doc,local}=cur(),free=x=>!x.closest(MARK),fixed=new Map();
 // Parties liées au fonctionnement de la page : leurs textes se changent, leur place non.
 for(const x of doc.querySelectorAll('main [data-texte],main [data-zone]'))if(free(x)){const s=x.closest('section');fixed.set(s,true);}
 $('admin-fixed').replaceChildren(...[...fixed.keys()].map((s,i)=>{const d=expander(sectionName(s),()=>content(s,x=>free(x)&&x.closest('section')===s));d.dataset.fixe=i;return el('div',{class:'admin-hero'},d);}));
 $('admin-blocks').replaceChildren(...local.order.map(row));
 $('admin-blocks-head').hidden=!local.order.length;
 $('admin-steps-note').hidden=![...doc.querySelectorAll('[data-bloc] .eyebrow,[data-bloc] h2')].some(x=>/^(Étape \d|\d+\.)/.test(x.textContent.trim()));
 for(const key of open)if(/^\d+$/.test(key))unfold($('admin-fixed').children[key]?.firstElementChild);else if(node(key))show(key);
 renderHistory();refresh();preview();
}
const opened=()=>[...document.querySelectorAll('.admin-edit details[open]')].map(d=>d.dataset.fixe??d.closest('[data-item]').dataset.item);
function unfold(d){if(!d)return;d.fill();d.open=true;d.querySelectorAll('textarea').forEach(grow);}
// Ouvre tout ce qui contient un bloc ou un sous-bloc, là où il se trouve maintenant.
function show(key){
 const zone=zoneOf(key);
 if(zone){const n=zoneNode(zone),holder=n.closest(MARK);if(holder)show(holder.dataset.sousBloc||holder.dataset.bloc);else showFixed(n.closest('section'));}
 const li=document.querySelector('[data-item="'+CSS.escape(key)+'"]');unfold(li?.querySelector(':scope>.admin-row>details'));return li;
}
function showFixed(s){for(const h of $('admin-fixed').children)if(h.querySelector('.admin-name').textContent===sectionName(s))unfold(h.firstElementChild);}
function reveal(key,focus=false){
 if(busy)return;
 const t=cur().doc.querySelector('[data-texte="'+CSS.escape(key)+'"]'),holder=(t||node(key))?.closest(MARK);
 view('edit');let at=holder?show(holder.dataset.sousBloc||holder.dataset.bloc):(showFixed((t||zoneNode(key))?.closest('section')),null);
 if(focus&&t){const f=document.querySelector('.admin-field[data-key="'+CSS.escape(key)+'"]');if(f){f.querySelector('textarea').focus({preventScroll:true});at=f;}}
 at?.scrollIntoView({block:at.offsetHeight>innerHeight/2?'start':'center'});
}

/* --- Changement de page --- */
let asked='';
async function go(name){
 if(busy||!own(NAMES,name)||name===page&&P.has(name))return;
 asked=name;$('admin-page').value=name;say('Ouverture de la page…');
 try{await open(name);}catch(e){if(asked===name){$('admin-page').value=page;say(e.message,'error');}return;}
 if(asked!==name)return;
 page=name;say('');window.history.replaceState(null,'','#'+name);load();render();window.scrollTo(0,0);
}
$('admin-page').append(...PAGES.map(([group,list])=>el('optgroup',{label:group},...list.map(([v,n])=>el('option',{value:v},n)))));
$('admin-page').addEventListener('change',e=>{if(busy)e.target.value=page;else go(e.target.value);});
$('admin-reset-page').addEventListener('click',()=>{const s=cur();s.local=blank(s.defaults);render();say('« '+NAMES[page]+' » reprend sa version d’origine ici. Enregistre ou publie pour garder ce choix, ou annule.');});

/* --- Actions --- */
async function run(work,done){
 if(busy)return;busy=true;say('Enregistrement…');refresh();
 try{await work();busy=false;render(opened());say(done,'success');}
 catch(e){
  if(e.status===409){
   // Toujours verrouillé pendant la relecture du brouillon.
   const keep=changes();
   try{receive(await api(),keep);busy=false;render(opened());say('Le brouillon a été modifié entre-temps'+(draft.updatedBy?' par '+draft.updatedBy:'')+'. Il est à jour ici et tes modifications non enregistrées sont conservées. Relis, puis recommence.','error');}
   catch(x){busy=false;refresh();say(x.message,'error');}
   return;
  }
  busy=false;refresh();
  say(e.status===401?'Ta session a expiré. Reconnecte-toi dans un autre onglet depuis la page Profil, puis recommence : tes modifications restent ici.':e.message,'error');
 }
}
const saveDraft=async()=>{const c=changes();if(c)receive(await api({action:'save',revision,changes:{pages:c}}));};
$('admin-save').addEventListener('click',()=>run(saveDraft,'Brouillon enregistré. Le site n’a pas changé.'));
$('admin-publish').addEventListener('click',()=>run(async()=>{await saveDraft();receive(await api({action:'publish',revision}));},'Publié. Le site se met à jour en une minute environ.'));
$('admin-cancel').addEventListener('click',()=>{for(const s of P.values())s.local=copy(s.base);render(opened());say('Modifications non enregistrées annulées.');});
$('admin-history-more').addEventListener('click',()=>{allHistory=true;renderHistory();refresh();});
const dialog=$('admin-dialog');let target=null,targetLabel='';
function askRestore(t,label){target=t;targetLabel=label;$('admin-dialog-text').textContent='Le brouillon actuel sera remplacé par '+label+(changes()?', et tes modifications non enregistrées seront perdues':'')+'. Le site ne change pas tant que tu ne publies pas.';dialog.showModal();}
dialog.addEventListener('close',()=>{if(dialog.returnValue==='ok'&&target)run(async()=>receive(await api({action:'restore',revision,target})),'Le brouillon reprend '+targetLabel+'. Relis l’aperçu, puis publie.');target=null;dialog.returnValue='';});
window.addEventListener('beforeunload',e=>{if(draft&&changes())e.preventDefault();});

/* --- Aperçu : la vraie page, à l'échelle --- */
let width=1280;const phone=matchMedia('(max-width:960px)').matches;
function scale(){const box=$('admin-preview-box'),w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;const k=Math.min(1,w/width);frame.style.width=width+'px';frame.style.height=h/k+'px';frame.style.transform='scale('+k+')';frame.style.left=Math.max(0,(w-width*k)/2)+'px';}
for(const b of document.querySelectorAll('[data-width]'))b.addEventListener('click',()=>{width=Number(b.dataset.width);document.querySelectorAll('[data-width]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));scale();});
new ResizeObserver(scale).observe($('admin-preview-box'));
function load(){ready=false;$('admin-preview-wait').hidden=false;frame.title='Aperçu : '+NAMES[page];frame.contentWindow.location.replace(path(page));}
frame.addEventListener('load',()=>{
 const d=frame.contentDocument;if(!d||!frame.contentWindow.CodexAdminApply||Apply.pageName(d.location.pathname)!==page)return;
 ready=true;$('admin-preview-wait').hidden=true;
 d.head.append(Object.assign(d.createElement('style'),{textContent:'[data-texte],[data-sous-bloc]{cursor:pointer}[data-texte]:hover,[data-sous-bloc]:hover:not(:has([data-texte]:hover,[data-sous-bloc]:hover)),.admin-cible{outline:2px dashed #e4c47d!important;outline-offset:4px}'}));
 // L'aperçu ne sert qu'à choisir quoi modifier : aucun lien ni bouton n'y agit (déconnexion, envoi…).
 d.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const t=e.target.closest('[data-texte],[data-sous-bloc],[data-bloc]');if(t)reveal(t.dataset.texte||t.dataset.sousBloc||t.dataset.bloc,true);},true);
 d.addEventListener('submit',e=>{e.preventDefault();e.stopPropagation();},true);
 preview();
});
// Le bloc en cours d'édition est amené et entouré dans l'aperçu.
document.querySelector('.admin-edit').addEventListener('focusin',e=>{
 const d=ready&&frame.contentDocument;if(!d)return;
 const key=e.target.closest('[data-key]')?.dataset.key,item=e.target.closest('[data-item]')?.dataset.item;
 const t=key?d.querySelector('[data-texte="'+CSS.escape(key)+'"]'):item&&d.querySelector('[data-sous-bloc="'+CSS.escape(item)+'"],[data-bloc="'+CSS.escape(item)+'"]');
 d.querySelectorAll('.admin-cible').forEach(x=>x.classList.remove('admin-cible'));if(!t)return;
 t.classList.add('admin-cible');const r=t.getBoundingClientRect(),w=frame.contentWindow;
 if(r.height&&(r.top<90||r.bottom>w.innerHeight-20))w.scrollTo({top:w.scrollY+r.top-Math.max(110,(w.innerHeight-r.height)/2),behavior:'instant'});
});
function view(name){$('admin-app').dataset.view=name;document.querySelectorAll('[data-show]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.show===name)));scale();}
for(const b of document.querySelectorAll('[data-show]'))b.addEventListener('click',()=>view(b.dataset.show));

if(phone)document.querySelector('[data-width="390"]').click();

/* --- Démarrage --- */
async function start(){
 const retry=()=>{const b=el('button',{type:'button',class:'profile-primary'},'Réessayer');b.addEventListener('click',()=>{gate('Chargement','Ouverture du brouillon…');start();});return b;};
 try{
  const data=await api();
  receive(data);const wanted=location.hash.slice(1);if(own(NAMES,wanted))page=wanted;
  await open(page);$('admin-page').value=page;
  $('admin-gate').hidden=true;$('admin-app').hidden=false;render();scale();load();
 }catch(e){
  if(e.status===401)gate('Connecte-toi pour continuer','L’administration utilise ta connexion Discord du Codex. Une fois connecté, reviens sur cette page depuis ton profil.',el('a',{class:'profile-primary',href:'/api/discord-login'},'Connexion avec Discord'));
  else if(e.status===403)gate('Accès réservé à l’équipe','Ton compte n’a pas de rôle sur le Codex. Si c’est une erreur, demande à un administrateur de t’ajouter.',el('a',{class:'profile-primary',href:'index.html'},'Retour à l’accueil'));
  else if(e instanceof ApiError)gate('L’administration ne s’ouvre pas',e.message,retry());
  else{console.error(e);gate('L’administration ne s’ouvre pas','Une erreur inattendue est survenue. Réessaie.',retry());}
 }
}
start();
})();
