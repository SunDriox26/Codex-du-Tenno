/* « Mes builds », commun aux simulateurs de mêlée et de slam. Les builds restent dans le navigateur (localStorage), comme dans l'Atelier.
   Un build = {id, name, at, info, data}. data est le réglage de la page, info la ligne affichée dans la liste. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(typeof window==='object')window.CodexSimBuilds=api})(this,function(){
'use strict';
const MAX_NAME=60,SEARCH_FROM=6;
const clean=s=>String(s??'').replace(/\s+/g,' ').trim().slice(0,MAX_NAME);
const norm=s=>clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const parse=text=>{try{const l=JSON.parse(text);return Array.isArray(l)?l.filter(b=>b&&typeof b.name==='string'&&b.name&&b.data&&typeof b.data==='object').map((b,i)=>({...b,id:String(b.id??'b'+i),info:String(b.info??''),at:Number(b.at)||0})):[]}catch{return []}};
const byName=(list,name)=>list.find(b=>norm(b.name)===norm(name));
/** Nom libre : « Hate », puis « Hate (2) », « Hate (3) »… */
function freeName(list,name){
 const base=clean(name)||'Mon build';if(!byName(list,base))return base;
 for(let n=2;;n++){const end=' ('+n+')',x=base.slice(0,MAX_NAME-end.length)+end;if(!byName(list,x))return x}
}
/** Enregistre en tête de liste. Un nom déjà pris met à jour ce build. */
function upsert(list,build){const old=byName(list,build.name);return [{...build,id:old?old.id:build.id},...list.filter(b=>b!==old)]}
const search=(list,q)=>{const words=norm(q).split(' ').filter(Boolean);return list.filter(b=>{const t=norm(b.name)+' '+String(b.info).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return words.every(w=>t.includes(w))})};

/** Branche le panneau. key : clé de stockage ; get() : réglage actuel ; set(data) : l'applique, faux si illisible ;
 *  describe() : {name, info} du build affiché. Renvoie refresh(), à appeler après chaque calcul. */
function mount({box,key,get,set,describe}){
 const doc=box.ownerDocument;
 const el=(tag,props={},kids=[])=>{const n=doc.createElement(tag);for(const [k,v] of Object.entries(props)){if(v==null||v===false)continue;if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else n.setAttribute(k,v===true?'':v)}n.append(...[].concat(kids).filter(Boolean));return n};
 const button=(text,run,props={})=>{const b=el('button',{type:'button',class:'back-button sim-btn',text,...props});b.addEventListener('click',run);return b};
 const read=()=>{try{return parse(localStorage.getItem(key))}catch{return []}};
 const write=next=>{try{localStorage.setItem(key,JSON.stringify(next));list=next;return true}catch{say('Enregistrement impossible : le stockage de ce navigateur est plein ou désactivé.');return false}};
 let list=read(),query='',renaming='',active='';
 const same=b=>JSON.stringify(b.data)===JSON.stringify(get());

 const name=el('input',{maxlength:MAX_NAME,autocomplete:'off'}),submit=el('button',{type:'submit',class:'back-button sim-btn sim-build-save'});
 const form=el('form',{class:'sim-build-form'},[el('label',{},['Nom du build',name]),submit]);
 const find=el('input',{type:'search',autocomplete:'off',placeholder:'Nom, arme ou cible'}),findRow=el('label',{class:'sim-build-find'},['Chercher dans mes builds',find]);
 const note=el('p',{class:'small sim-build-note'}),noteText=el('span',{role:'status'}),noteUndo=el('span');note.append(noteText,noteUndo);
 const rows=el('ul',{class:'sim-build-list'});
 const count=el('span',{class:'sim-count'});box.querySelector('h2')?.append(count);
 box.append(form,note,findRow,rows);

 function say(text,undo){noteText.textContent=text;noteUndo.textContent='';if(undo)noteUndo.append(button(undo.label,()=>{undo.run()},{class:'sim-build-link'}))}
 function label(){submit.textContent=byName(list,name.value)?'Mettre à jour':'Enregistrer'}
 function open(b){
  const before=get(),was=active;
  if(!set(b.data)){say('« '+b.name+' » est illisible et n’a pas pu être ouvert.');return}
  active=b.id;name.value=b.name;
  say('« '+b.name+' » est ouvert.',{label:'Revenir au build d’avant',run(){set(before);active=was;name.value=list.find(x=>x.id===was)?.name||'';say('Le build d’avant est revenu.');render()}});
  render();
 }
 function remove(b){
  list=read();const at=list.findIndex(x=>x.id===b.id);if(at<0){render();return}
  if(!write(list.filter(x=>x.id!==b.id)))return;
  say('« '+b.name+' » est supprimé.',{label:'Annuler',run(){const back=read();if(!back.some(x=>x.id===b.id)){back.splice(at,0,byName(back,b.name)?{...b,name:freeName(back,b.name)}:b);if(!write(back))return}say('« '+b.name+' » est revenu.');render()}});
  render();noteUndo.querySelector('button')?.focus({preventScroll:true});
 }
 function rename(b,value){
  const next=clean(value);list=read();const other=byName(list,next);
  if(next&&other&&other.id!==b.id){say('Un autre build s’appelle déjà « '+other.name+' ».');return}
  if(next&&next!==b.name){if(!write(list.map(x=>x.id===b.id?{...x,name:next}:x)))return;if(active===b.id)name.value=next;say('Le build s’appelle maintenant « '+next+' ».')}
  renaming='';render();rows.querySelector('[data-id="'+CSS.escape(b.id)+'"] .sim-build-open')?.focus({preventScroll:true});
 }
 function item(b){
  const li=el('li',{'data-id':b.id});
  if(renaming===b.id){
   const input=el('input',{maxlength:MAX_NAME,autocomplete:'off','aria-label':'Nouveau nom de '+b.name});input.value=b.name;
   const f=el('form',{class:'sim-build-rename'},[input,el('button',{type:'submit',class:'back-button sim-btn',text:'Valider'}),button('Annuler',()=>{renaming='';render()})]);
   f.addEventListener('submit',e=>{e.preventDefault();rename(b,input.value)});
   f.addEventListener('keydown',e=>{if(e.key==='Escape'){renaming='';render()}});
   li.append(f);return li;
  }
  const openB=el('button',{type:'button',class:'sim-build-open'},[el('strong',{text:b.name}),el('small',{text:b.info}),el('small',{class:'sim-build-state'})]);
  openB.addEventListener('click',()=>open(b));
  li.append(openB,el('span',{class:'sim-build-tools'},[button('Renommer',()=>{renaming=b.id;render();rows.querySelector('.sim-build-rename input')?.select()},{class:'sim-build-link','aria-label':'Renommer '+b.name}),button('Supprimer',()=>remove(b),{class:'sim-build-link','aria-label':'Supprimer '+b.name})]));
  return li;
 }
 function render(){
  const found=search(list,query);
  count.textContent=list.length?String(list.length):'';
  findRow.hidden=list.length<SEARCH_FROM&&!query;
  rows.textContent='';rows.append(...found.map(item));
  if(!found.length)rows.append(el('li',{class:'sim-build-empty',text:list.length?'Aucun build ne correspond.':'Aucun build enregistré pour l’instant. Ils restent dans ce navigateur : pour en garder un ailleurs, copie l’adresse de la page.'}));
  refresh();
 }
 /** Suit le build affiché : nom proposé, build ouvert, modifications pas encore enregistrées. */
 function refresh(){
  name.placeholder=freeName(list,describe().name);label();
  for(const li of rows.querySelectorAll('[data-id]')){
   const b=list.find(x=>x.id===li.dataset.id),state=li.querySelector('.sim-build-state');if(!b||!state)continue;
   const eq=same(b),on=eq||b.id===active;li.classList.toggle('is-on',on);
   state.textContent=eq?'Affiché':on?'Modifié, pas encore enregistré':'';state.hidden=!on;
  }
 }
 form.addEventListener('submit',e=>{
  e.preventDefault();list=read();
  const d=describe(),n=clean(name.value)||freeName(list,d.name),old=byName(list,n);
  const build={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:old?old.name:n,at:Date.now(),info:d.info,data:get()};
  const next=upsert(list,build);if(!write(next))return;
  active=next[0].id;name.value=build.name;query='';find.value='';
  say(old?'« '+build.name+' » est mis à jour.':'« '+build.name+' » est enregistré dans ce navigateur.',old&&JSON.stringify(old.data)!==JSON.stringify(build.data)?{label:'Annuler',run(){if(write(read().map(b=>b.id===old.id?old:b)))say('L’ancienne version de « '+old.name+' » est revenue.');render()}}:null);
  render();
 });
 name.addEventListener('input',label);
 find.addEventListener('input',()=>{query=find.value;render()});
 doc.defaultView.addEventListener('storage',e=>{if(e.key===key||e.key===null){list=read();render()}});
 render();
 return {refresh};
}
return {mount,parse,upsert,freeName,search,clean};
});
