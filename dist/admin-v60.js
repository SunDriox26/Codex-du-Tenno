'use strict';
(()=>{
const $=id=>document.getElementById(id),Apply=window.CodexAdminApply,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const el=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k in n&&!k.includes('-'))n[k]=v;else n.setAttribute(k,v);}n.append(...kids);return n;};
const BLOCKS={recherche:'Recherche',explorer:'Explore le Codex',nouveautes:'Nouveautés du Codex'};
const GROUPS=[
 ['hero',[['hero.titre','Titre','Les deux derniers mots s’affichent en doré.'],['hero.intro','Introduction']]],
 ['recherche',[['recherche.titre','Titre'],['recherche.description','Description']]],
 ['explorer',[['explorer.titre','Titre du bloc'],...[['arsenal','Arsenal'],['mecanique','Mécanique du jeu'],['ressources','Ressources'],['farm','Farm'],['debuter','Débuter ici']].flatMap(([k,n])=>[['explorer.'+k+'.titre','Tuile '+n+' : titre'],['explorer.'+k+'.description','Tuile '+n+' : description']])]],
 ['nouveautes',[['nouveautes.titre','Titre','La liste des fiches se remplit toute seule.']]],
];
const limit=key=>/titre$/.test(key)?120:600;
let base=null,role='',revision='',published='',history=[],defaults=null,local=null,busy=false,allHistory=false,ready=false;
const frame=$('admin-frame');

/* --- Modèle : local = ce qui est à l'écran, base = brouillon du serveur --- */
const pageOf=d=>{const p=d?.pages?.index||{};return {order:Apply.sequence(defaults.order,p.order),hidden:[...(p.hidden||[])].sort(),texts:{...(p.texts||{})}};};
const copy=s=>({order:[...s.order],hidden:[...s.hidden],texts:{...s.texts}});
function changes(){
 const out={};
 if(!same(local.order,base.order))out.order=same(local.order,defaults.order)?null:local.order;
 if(!same(local.hidden,base.hidden))out.hidden=local.hidden.length?local.hidden:null;
 const texts={};
 for(const key of new Set([...Object.keys(local.texts),...Object.keys(base.texts)])){const v=own(local.texts,key)?local.texts[key]:null,b=own(base.texts,key)?base.texts[key]:null;if(v!==b)texts[key]=v;}
 if(Object.keys(texts).length)out.texts=texts;
 return Object.keys(out).length?out:null;
}
// Reprend les modifications non enregistrées par-dessus un brouillon plus récent.
function merge(next,c){
 const s=copy(next);if(!c)return s;
 if(own(c,'order'))s.order=[...(c.order||defaults.order)];
 if(own(c,'hidden'))s.hidden=[...(c.hidden||[])];
 for(const [k,v] of Object.entries(c.texts||{}))if(v===null)delete s.texts[k];else s.texts[k]=v;
 return s;
}
const asContent=s=>({pages:{index:{order:s.order,hidden:s.hidden,texts:s.texts}}});
function problems(){
 const bad=[];
 for(const [key,v] of Object.entries(local.texts)){if(/[<>]/.test(v))bad.push([key,'Les caractères < et > ne sont pas acceptés.']);else if(v.length>limit(key))bad.push([key,limit(key)+' caractères maximum.']);}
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
 role=data.role;revision=data.revision;published=data.publishedRevision;history=data.history||[];
 base=pageOf(data.draft);base.by=data.draft.updatedBy||data.draft.publishedBy||'';base.at=data.draft.updatedAt||data.draft.publishedAt||'';
 local=merge(base,keep);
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
 try{if(ready&&w?.CodexAdminApply)w.CodexAdminApply.apply(w.document,asContent(local));}catch{}
}
function refresh(){
 // Pendant un envoi, rien ne se modifie : la réponse du serveur remplace l'écran.
 const edit=document.querySelector('.admin-edit');edit.inert=busy;edit.setAttribute('aria-busy',String(busy));
 const dirty=!!changes(),bad=problems(),admin=role==='admin',pending=revision!==published;
 $('admin-state').textContent=dirty?'Modifications non enregistrées':pending?'Brouillon enregistré, pas encore en ligne':'Tout est en ligne';
 $('admin-state').dataset.state=dirty?'dirty':pending?'pending':'live';
 $('admin-by').textContent=base.at?(pending?'Brouillon de ':'Publié par ')+(base.by||'l’équipe')+', '+when(base.at):'L’accueil d’origine est en ligne.';
 $('admin-save').disabled=busy||!dirty||bad.length>0;
 $('admin-publish').hidden=!admin;$('admin-publish').disabled=busy||bad.length>0||(!dirty&&!pending);
 $('admin-cancel').hidden=!dirty;$('admin-cancel').disabled=busy;
 $('admin-editor-note').hidden=admin;
 for(const b of document.querySelectorAll('.admin-restore'))b.disabled=busy;
 const errors=new Map(bad);
 for(const f of document.querySelectorAll('.admin-field')){
  const key=f.dataset.key,input=f.querySelector('textarea'),value=input.value,error=errors.get(key);
  f.querySelector('.admin-count').textContent=value.length+' / '+limit(key);
  f.querySelector('.admin-reset').hidden=!own(local.texts,key);
  f.querySelector('.admin-error').textContent=error||'';
  input.setAttribute('aria-invalid',String(!!error));
 }
}
function changed(){say('');refresh();preview();}
function grow(t){t.style.height='auto';t.style.height=t.scrollHeight+2+'px';}
function field([key,label,hint]){
 const id='champ-'+key.replace(/\./g,'-'),input=el('textarea',{id,rows:1,maxLength:limit(key),spellcheck:true,'aria-describedby':id+'-aide'});
 input.value=own(local.texts,key)?local.texts[key]:defaults.texts[key]||'';
 const set=v=>{const clean=v.replace(/\s*\n\s*/g,' ');if(!clean.trim()||clean===defaults.texts[key])delete local.texts[key];else local.texts[key]=clean;};
 input.addEventListener('input',()=>{set(input.value);grow(input);changed();});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing)e.preventDefault();});
 // Un champ vidé reprend le texte d'origine : on le montre au lieu de laisser un vide.
 input.addEventListener('blur',()=>{if(!input.value.trim()){input.value=defaults.texts[key];grow(input);changed();}});
 const reset=el('button',{type:'button',class:'admin-reset','aria-label':'Texte d’origine pour : '+label},'Texte d’origine');
 reset.addEventListener('click',()=>{delete local.texts[key];input.value=defaults.texts[key];grow(input);changed();input.focus();});
 return el('div',{class:'admin-field','data-key':key},el('label',{htmlFor:id},label),input,
  el('p',{class:'admin-field-foot',id:id+'-aide'},el('span',{class:'admin-error'}),el('span',{class:'admin-hint'},hint||''),reset,el('span',{class:'admin-count'})));
}
const svg=d=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:20,height:20,fill:'none',stroke:'currentColor','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))s.setAttribute(k,v);const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d',d);s.append(p);return s;};
const ICON={grip:'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',up:'M12 19V5m-6 6 6-6 6 6',down:'M12 5v14m6-6-6 6-6-6'};
function fields(name,title){
 const list=GROUPS.find(g=>g[0]===name)[1],d=el('details',{class:'admin-texts'},el('summary',{},title+' ('+list.length+')'),...list.map(field));
 d.addEventListener('toggle',()=>{if(d.open)d.querySelectorAll('textarea').forEach(grow);});return d;
}
function block(name){
 const title=BLOCKS[name]||name,locked=Apply.PROTECTED.has(name);
 const grip=el('button',{type:'button',class:'admin-icon admin-grip',tabIndex:-1,'aria-hidden':'true',title:'Glisser pour déplacer'},svg(ICON.grip));
 const up=el('button',{type:'button',class:'admin-icon','data-move':-1,'aria-label':'Monter '+title,title:'Monter'},svg(ICON.up));
 const down=el('button',{type:'button',class:'admin-icon','data-move':1,'aria-label':'Descendre '+title,title:'Descendre'},svg(ICON.down));
 const visible=el('input',{type:'checkbox',checked:locked||!local.hidden.includes(name),disabled:locked});
 visible.addEventListener('change',()=>{const h=new Set(local.hidden);if(visible.checked)h.delete(name);else h.add(name);local.hidden=[...h].sort();item.classList.toggle('is-hidden',!visible.checked);changed();});
 const item=el('li',{class:'admin-block'+(local.hidden.includes(name)?' is-hidden':''),'data-name':name},
  el('div',{class:'admin-block-head'},grip,el('h3',{},title),up,down),
  el('label',{class:'admin-visible'},visible,locked?'Toujours affiché':'Afficher ce bloc'),fields(name,'Textes'));
 for(const b of [up,down])b.addEventListener('click',()=>move(name,Number(b.dataset.move),b));
 drag(grip,item);return item;
}
function edges(){const items=[...$('admin-blocks').children];items.forEach((li,i)=>{li.querySelector('[data-move="-1"]').disabled=i===0;li.querySelector('[data-move="1"]').disabled=i===items.length-1;});}
function commitOrder(name){
 const order=[...$('admin-blocks').children].map(li=>li.dataset.name);edges();
 if(same(order,local.order))return;local.order=order;changed();
 $('admin-live').textContent=(BLOCKS[name]||name)+' : position '+(order.indexOf(name)+1)+' sur '+order.length+'.';
}
function move(name,step,button){
 const list=$('admin-blocks'),item=[...list.children].find(li=>li.dataset.name===name),other=step<0?item.previousElementSibling:item.nextElementSibling;
 if(!other)return;if(step<0)other.before(item);else other.after(item);
 commitOrder(name);(button.disabled?item.querySelector('[data-move]:not(:disabled)'):button)?.focus();
}
function drag(grip,item){
 grip.addEventListener('pointerdown',e=>{
  if(e.button)return;e.preventDefault();item.classList.add('is-dragging');const list=item.parentElement;
  const onMove=m=>{const prev=item.previousElementSibling,next=item.nextElementSibling;
   if(prev){const r=prev.getBoundingClientRect();if(m.clientY<r.top+r.height/2){prev.before(item);return;}}
   if(next){const r=next.getBoundingClientRect();if(m.clientY>r.top+r.height/2)next.after(item);}};
  // Écoute sur window : déplacer l'élément dans la page annulerait une capture du pointeur.
  const end=()=>{window.removeEventListener('pointermove',onMove);for(const t of ['pointerup','pointercancel'])window.removeEventListener(t,end);frame.style.pointerEvents='';item.classList.remove('is-dragging');if(item.parentElement===list)commitOrder(item.dataset.name);};
  frame.style.pointerEvents='none';window.addEventListener('pointermove',onMove);for(const t of ['pointerup','pointercancel'])window.addEventListener(t,end);
 });
}
function renderHistory(){
 const box=$('admin-history'),admin=role==='admin',rows=allHistory?history:history.slice(0,8);
 const restore=(target,label)=>{const b=el('button',{type:'button',class:'admin-restore','aria-label':'Reprendre '+label},'Reprendre');b.addEventListener('click',()=>askRestore(target,label));return b;};
 box.replaceChildren(...rows.map(h=>{const live=h.revision===published,label='la version du '+when(h.publishedAt);
  return el('li',{},el('span',{},el('strong',{},when(h.publishedAt)),' par '+h.publishedBy),...(live?[el('span',{class:'admin-live-tag'},'En ligne')]:[]),...(admin&&!(live&&revision===published)?[restore(h.revision,label)]:[]));}),
  el('li',{},el('span',{},el('strong',{},'Accueil d’origine'),' sans aucune modification'),...(published==='initial'?[el('span',{class:'admin-live-tag'},'En ligne')]:[]),...(admin&&revision!=='initial'?[restore('initial','l’accueil d’origine')]:[])));
 $('admin-history-more').hidden=allHistory||history.length<=8;
}
function render(open=[]){
 $('admin-hero').replaceChildren(el('h3',{},'Haut de page'),el('p',{class:'small'},'Toujours en premier.'),fields('hero','Textes'));
 $('admin-blocks').replaceChildren(...local.order.map(block));
 const ds=[...document.querySelectorAll('.admin-texts')];
 ds.forEach(d=>{const n=d.closest('[data-name]')?.dataset.name||'hero';d.open=open.includes(n);});
 edges();renderHistory();refresh();preview();
}
const opened=()=>[...document.querySelectorAll('.admin-texts[open]')].map(d=>d.closest('[data-name]')?.dataset.name||'hero');

/* --- Actions --- */
async function run(work,done){
 if(busy)return;busy=true;say('Enregistrement…');refresh();
 try{await work();busy=false;render(opened());say(done,'success');}
 catch(e){
  if(e.status===409){
   // Toujours verrouillé pendant la relecture du brouillon.
   const keep=changes();
   try{receive(await api(),keep);busy=false;render(opened());say('Le brouillon a été modifié entre-temps'+(base.by?' par '+base.by:'')+'. Il est à jour ici et tes modifications non enregistrées sont conservées. Relis, puis recommence.','error');}
   catch(x){busy=false;refresh();say(x.message,'error');}
   return;
  }
  busy=false;refresh();
  say(e.status===401?'Ta session a expiré. Reconnecte-toi dans un autre onglet depuis la page Profil, puis recommence : tes modifications restent ici.':e.message,'error');
 }
}
const saveDraft=async()=>{const c=changes();if(c)receive(await api({action:'save',revision,changes:{pages:{index:c}}}));};
$('admin-save').addEventListener('click',()=>run(saveDraft,'Brouillon enregistré. Le site n’a pas changé.'));
$('admin-publish').addEventListener('click',()=>run(async()=>{await saveDraft();receive(await api({action:'publish',revision}));},'Publié. L’accueil se met à jour en une minute environ.'));
$('admin-cancel').addEventListener('click',()=>{local=copy(base);render(opened());say('Modifications non enregistrées annulées.');});
$('admin-history-more').addEventListener('click',()=>{allHistory=true;renderHistory();refresh();});
const dialog=$('admin-dialog');let target=null,targetLabel='';
function askRestore(t,label){target=t;targetLabel=label;$('admin-dialog-text').textContent='Le brouillon actuel sera remplacé par '+label+(changes()?', et tes modifications non enregistrées seront perdues':'')+'. Le site ne change pas tant que tu ne publies pas.';dialog.showModal();}
dialog.addEventListener('close',()=>{if(dialog.returnValue==='ok'&&target)run(async()=>receive(await api({action:'restore',revision,target})),'Le brouillon reprend '+targetLabel+'. Relis l’aperçu, puis publie.');target=null;dialog.returnValue='';});
window.addEventListener('beforeunload',e=>{if(local&&changes())e.preventDefault();});

/* --- Aperçu : la vraie page d'accueil, à l'échelle --- */
let width=1280;const phone=matchMedia('(max-width:960px)').matches;
function scale(){const box=$('admin-preview-box'),w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;const k=Math.min(1,w/width);frame.style.width=width+'px';frame.style.height=h/k+'px';frame.style.transform='scale('+k+')';frame.style.left=Math.max(0,(w-width*k)/2)+'px';}
for(const b of document.querySelectorAll('[data-width]'))b.addEventListener('click',()=>{width=Number(b.dataset.width);document.querySelectorAll('[data-width]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));scale();});
new ResizeObserver(scale).observe($('admin-preview-box'));
function reveal(key){
 if(busy)return;
 const f=document.querySelector('.admin-field[data-key="'+CSS.escape(key)+'"]');if(!f)return;
 show('edit');f.closest('details').open=true;const t=f.querySelector('textarea');grow(t);t.focus({preventScroll:true});f.scrollIntoView({block:'center'});
}
frame.addEventListener('load',()=>{
 const d=frame.contentDocument;if(!d||!frame.contentWindow.CodexAdminApply)return;
 ready=true;$('admin-preview-wait').hidden=true;
 d.head.append(Object.assign(d.createElement('style'),{textContent:'[data-texte]{cursor:text}[data-texte]:hover{outline:2px dashed #e4c47d;outline-offset:4px}'}));
 // Dans l'aperçu, un clic choisit le texte à corriger au lieu de quitter la page.
 d.addEventListener('click',e=>{const t=e.target.closest('[data-texte]'),a=e.target.closest('a');if(a||t){e.preventDefault();e.stopPropagation();}if(t)reveal(t.dataset.texte);},true);
 preview();
});
function show(view){$('admin-app').dataset.view=view;document.querySelectorAll('[data-show]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.show===view)));scale();}
for(const b of document.querySelectorAll('[data-show]'))b.addEventListener('click',()=>show(b.dataset.show));

if(phone)document.querySelector('[data-width="390"]').click();

/* --- Démarrage --- */
async function start(){
 const retry=()=>{const b=el('button',{type:'button',class:'profile-primary'},'Réessayer');b.addEventListener('click',()=>{gate('Chargement','Ouverture du brouillon…');start();});return b;};
 try{
  const data=await api();
  const html=await fetch('/',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.text();}).catch(()=>{throw new ApiError(0,'La page d’accueil n’a pas pu être lue. Réessaie.');});
  defaults=Apply.read(new DOMParser().parseFromString(html,'text/html'));
  receive(data);$('admin-gate').hidden=true;$('admin-app').hidden=false;render();scale();frame.src='/';
 }catch(e){
  if(e.status===401)gate('Connecte-toi pour continuer','L’administration utilise ta connexion Discord du Codex. Une fois connecté, reviens sur cette page depuis ton profil.',el('a',{class:'profile-primary',href:'/api/discord-login'},'Connexion avec Discord'));
  else if(e.status===403)gate('Accès réservé à l’équipe','Ton compte n’a pas de rôle sur le Codex. Si c’est une erreur, demande à un administrateur de t’ajouter.',el('a',{class:'profile-primary',href:'index.html'},'Retour à l’accueil'));
  else if(e instanceof ApiError)gate('L’administration ne s’ouvre pas',e.message,retry());
  else{console.error(e);gate('L’administration ne s’ouvre pas','Une erreur inattendue est survenue. Réessaie.',retry());}
 }
}
start();
})();
