/* Simulateur de build (mêlée), interface. Dépend de CodexSimEngine, CodexModTools, CODEX_BUILD_DATA, CODEX_CRIT_MODES, CODEX_WEAPON_DAMAGE. */
(function(){
'use strict';
const doc=typeof document==='object'?document:null;
const E=typeof window==='object'?window.CodexSimEngine:null,T=typeof window==='object'?window.CodexModTools:null;
if(!doc||!E||!T||!doc.getElementById||!doc.getElementById('sim-out'))return;
const $=id=>doc.getElementById(id);
const data=window.CODEX_BUILD_DATA||{};
const damage=window.CODEX_WEAPON_DAMAGE||{};
const modes=window.CODEX_CRIT_MODES?.modes||{};
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fmt=(n,d=0)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:0});
const signed=(n,d=0)=>(n>0?'+':'')+fmt(n,d);
const flat=s=>String(s??'').replace(/\s*\n\s*/g,' ').trim();
const el=(tag,props={},kids=[])=>{
 const n=doc.createElement(tag);
 for(const [k,v] of Object.entries(props)){if(v==null||v===false)continue;if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else n.setAttribute(k,v===true?'':v)}
 for(const c of [].concat(kids))if(c!=null&&c!==false)n.append(c);
 return n;
};
const SVG_NS='http://www.w3.org/2000/svg';
const ICONS={plus:'M12 5v14M5 12h14',minus:'M5 12h14',close:'M6 6l12 12M18 6 6 18',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7'};
function icon(name){
 const s=doc.createElementNS(SVG_NS,'svg'),p=doc.createElementNS(SVG_NS,'path');
 s.setAttribute('class','sim-icon');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.setAttribute('focusable','false');
 p.setAttribute('d',ICONS[name]);s.append(p);return s;
}

/* ── Données ── */
const weapons=(data.equipment||[]).filter(w=>w.type==='Arme de mêlée'&&damage[w.id]?.attacks?.length).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const meleeMods=(data.mods||[]).filter(m=>m.type==='MELEE'||m.type==='STANCE').sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const modByEn=new Map(meleeMods.map(m=>[m.en,m]));
const arcanes=(data.arcanes||[]).filter(a=>a.type===E.ARCANE_TYPE).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const arcByEn=new Map(arcanes.map(a=>[a.en,a]));
const categoryCache=new Map();
const categoryOf=m=>{if(!categoryCache.has(m.en))categoryCache.set(m.en,E.category(m));return categoryCache.get(m.en)};

/* ── État ── */
const KEYS=['m0','m1','m2','m3','m4','m5','m6','m7'];
const AUX={stance:'Posture',exilus:'Exilus',arcane:'Arcane'};
const KIND_LABELS={mod:'Mods',stance:'Postures',exilus:'Exilus',arcane:'Arcanes'};
const LIB_TITLES={mod:'Mods disponibles',stance:'Postures compatibles',exilus:'Mods Exilus',arcane:'Arcanes de mêlée'};
const LIB_NOTES={
 stance:'Les postures n’entrent pas encore dans le calcul : les multiplicateurs de chaque enchaînement ne sont pas simulés.',
 exilus:'Les mods Exilus de mêlée ne changent pas les dégâts simulés.',
 arcane:'Les arcanes ne sont pas encore calculés. Règle à la main le combo ou les bonus que le tien apporte.'
};
const CATS=[['reco','Conseillés'],['all','Tous'],...E.CATEGORY_ORDER.map(c=>[c,E.CATEGORY_LABELS[c]]),['utility',E.CATEGORY_LABELS.utility]];
// sel : emplacement dont la fenêtre de choix est ouverte. lib et pick : filtres de la liste de la page et de la fenêtre.
let last=null,builds=null;
const state={weapon:'',attack:'a0',slots:{},sel:null,lib:{kind:'mod',cat:'reco',query:'',pol:'',sort:'use'},pick:{cat:'reco',query:'',pol:'',sort:'use'}};
const MOD_KEYS=[...KEYS,'exilus'];
const flying=new Map();
const reduced=()=>!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const kindOf=key=>key in AUX?key:'mod';
const slotLabel=key=>AUX[key]||'Emplacement '+(KEYS.indexOf(key)+1);
const itemOf=key=>{const e=state.slots[key];return !e||e.riven?null:(key==='arcane'?arcByEn:modByEn).get(e.en)||null};
const resolve=key=>{const e=state.slots[key];if(!e)return null;if(e.riven)return {riven:e.riven};const mod=itemOf(key);return mod?{mod,rank:e.rank,stacks:e.stacks}:null};
const entryFor=item=>({en:item.en,rank:item.max??0,stacks:E.maxStacks(item)});
const fxText=(item,rank)=>E.modLines(item,rank).map(l=>flat(l.fr)).join(' · ');
function rivenText(stats){
 const parts=[];
 for(const s of stats){
  const d=E.RIVEN_STATS[s.stat],v=Number(String(s.value).replace(',','.'));
  if(d&&Number.isFinite(v)&&v!==0)parts.push(d.label+' '+signed(v,1)+(d.unit==='%'?' %':d.unit?' '+d.unit:''));
 }
 return parts.join(' · ');
}

const fields=['combo','status-count','gladiator','slam-bonus','external','violet','violet-tau','red','red-tau','preset','faction','level','base-level','health','shield','armor','overguard','strip'];
const checks=['energy','sp'];
const ENEMY_BASE=['faction','base-level','health','shield','armor','overguard'];
const DEFAULTS={combo:'1','status-count':'0',gladiator:'0','slam-bonus':'0',external:'0',violet:'0','violet-tau':'0',red:'0','red-tau':'0',preset:'',faction:'grineer',level:'100','base-level':'1',health:'300',shield:'0',armor:'500',overguard:'0',strip:'0'};
const val=id=>$('sim-'+id).value;
const set=(id,v)=>{$('sim-'+id).value=String(v)};
const nira=()=>doc.querySelector('input[name="sim-nira"]:checked')?.value||'0';
const setNira=v=>{const c=$('sim-nira-'+v);if(c)c.checked=true};
const say=msg=>{$('sim-build-note').textContent=msg||''};
const announce=msg=>{$('sim-say').textContent=msg};

for(const [k,f] of Object.entries(E.FACTIONS))$('sim-faction').append(el('option',{value:k,text:f.label}));
for(const p of E.ENEMIES)$('sim-preset').append(el('option',{value:p.id,text:p.label}));

/* ── Arme et attaque ── */
function currentWeapon(){return weapons.find(w=>w.id===state.weapon)||null}
function currentAttacks(){const w=currentWeapon();return w?E.attacksFor(w.id,damage,modes):[]}
function currentAttack(){return currentAttacks().find(a=>a.key===state.attack)||null}
function attackLabel(a){return a.slam?(a.heavy?'Frappe au sol lourde':'Frappe au sol'):a.label}
const classFr=w=>meleeMods.find(m=>m.type==='STANCE'&&E.compatible(m,w,'stance'))?.compatFr||'';

function fillWeapons(){
 const q=norm($('sim-search').value).trim(),sel=$('sim-weapon'),cur=state.weapon;
 sel.textContent='';
 const list=weapons.filter(w=>!q||norm(w.name).includes(q)||norm(w.en).includes(q));
 for(const w of list)sel.append(el('option',{value:w.id,text:w.name}));
 if(!list.length)sel.append(el('option',{value:'',text:'Aucune arme trouvée'}));
 if(list.some(w=>w.id===cur))sel.value=cur;
 else if(list.length){sel.value=list[0].id;if(state.weapon!==list[0].id){state.weapon=list[0].id;state.attack='a0';pruneSlots()}}
}
// Après un changement d'arme : retire les mods et la posture qui ne lui vont plus.
function pruneSlots(){
 const w=currentWeapon();
 for(const k of [...KEYS,'stance','exilus']){const e=state.slots[k];if(e&&!e.riven){const m=itemOf(k);if(!m||!w||!E.compatible(m,w,kindOf(k)))state.slots[k]=null}}
}
function renderWeapon(){
 const w=currentWeapon(),box=$('sim-weapon-art');box.textContent='';
 if(w&&/^https:\/\/cdn\.warframestat\.us\//.test(w.image||'')){
  const img=el('img',{src:w.image,alt:'',width:'96',height:'96',decoding:'async',referrerpolicy:'no-referrer'});
  img.addEventListener('error',()=>img.remove());box.append(img);
 }
 const b=w?.base||{},parts=[];
 if(w){
  const cls=classFr(w);if(cls)parts.push(cls);
  if(b.totalDamage)parts.push(fmt(b.totalDamage,1)+' dégâts');
  if(b.criticalChance!=null)parts.push('critique '+fmt(b.criticalChance*100,1)+' % ×'+fmt(b.criticalMultiplier,2));
  if(b.procChance!=null)parts.push('statut '+fmt(b.procChance*100,1)+' %');
  if(b.fireRate)parts.push('vitesse '+fmt(b.fireRate,2));
  if(b.range)parts.push('portée '+fmt(b.range,2)+' m');
 }
 $('sim-weapon-base').textContent=parts.join(' · ');
 const max=w?E.comboMax(w):12,combo=$('sim-combo');
 combo.max=String(max);if(Number(combo.value)>max)combo.value=String(max);
}
function renderAttacks(){
 const box=$('sim-attacks');box.textContent='';
 const list=currentAttacks();
 if(!list.some(a=>a.key===state.attack))state.attack=list[0]?.key||'a0';
 for(const a of list){
  const id='sim-att-'+a.key,input=el('input',{type:'radio',name:'sim-attack',id,value:a.key});
  input.checked=a.key===state.attack;
  input.addEventListener('change',()=>{state.attack=a.key;refresh()});
  box.append(el('label',{class:'sim-chip',for:id},[input,el('span',{text:attackLabel(a)})]));
 }
}

/* ── Emplacements ── */
function art(item,cls){
 const full=T.art(item),box=el('span',{class:cls+(full?' is-full':''),'aria-hidden':'true'}),src=full||item?.image||'';
 if(/^(https:\/\/|images\/)/.test(src)){
  const img=el('img',{src,alt:'',loading:'lazy',decoding:'async',referrerpolicy:'no-referrer',draggable:'false'});
  img.addEventListener('error',()=>img.remove());box.append(img);
 }
 return box;
}
function pips(max,rank){
 if(!(max>0)||max>10)return null;
 const p=el('span',{class:'sim-pips','aria-hidden':'true'});
 for(let i=0;i<max;i++)p.append(el('i',{class:i<rank?'on':null}));
 return p;
}
function slotCard(key){
 const kind=kindOf(key),entry=state.slots[key],item=itemOf(key),label=slotLabel(key),selected=state.sel===key,riven=!!entry?.riven,filled=riven||!!item;
 const card=el('div',{class:'sim-slot'+(kind==='mod'?'':' sim-slot-aux')+(filled?'':' is-empty')+(riven?' is-riven':'')+(selected?' is-selected':'')+(flying.has(key)?' is-flying':''),
  role:'button',tabindex:'0','data-key':key,'data-fk':'slot:'+key,'aria-haspopup':'dialog'});
 const kindTag=kind==='mod'?null:el('span',{class:'sim-slot-kind',text:label});
 if(riven){
  const t=rivenText(entry.riven);
  card.append(el('span',{class:'sim-art sim-art-riven','aria-hidden':'true'}),el('span',{class:'sim-slot-body'},[el('span',{class:'sim-slot-name',text:'Mod Riven'}),el('span',{class:'sim-slot-fx',text:t||'Statistiques à saisir'})]));
  card.setAttribute('aria-label',label+' : mod Riven'+(t?', '+t:''));
 }else if(item){
  card.append(art(item,'sim-art'+(kind==='arcane'?' sim-art-icon':'')),el('span',{class:'sim-slot-body'},[kindTag,el('span',{class:'sim-slot-name',text:item.name}),el('span',{class:'sim-slot-fx',text:fxText(item,entry.rank)})]),pips(item.max,entry.rank));
  card.setAttribute('aria-label',label+' : '+item.name+', rang '+entry.rank+' sur '+item.max);
 }else{
  card.append(el('span',{class:'sim-slot-plus','aria-hidden':'true'},icon('plus')),el('span',{class:'sim-slot-kind',text:label}));
  card.setAttribute('aria-label',label+' : vide');
 }
 return card;
}
function renderBoard(){
 const aux=$('sim-aux'),grid=$('sim-slots');aux.textContent='';grid.textContent='';
 for(const k of Object.keys(AUX))aux.append(slotCard(k));
 for(const k of KEYS)grid.append(slotCard(k));
}

/* ── Réglages de l'emplacement sélectionné ── */
function stepper(label,value,max,fk,onChange){
 const dec=el('button',{type:'button',class:'sim-step','aria-label':label+' : baisser','data-fk':fk+'-',disabled:value<=0},icon('minus'));
 const inc=el('button',{type:'button',class:'sim-step','aria-label':label+' : monter','data-fk':fk+'+',disabled:value>=max},icon('plus'));
 dec.addEventListener('click',()=>onChange(value-1));inc.addEventListener('click',()=>onChange(value+1));
 return el('div',{class:'sim-stepper',role:'group','aria-label':label},[el('span',{class:'sim-stepper-label',text:label}),dec,el('output',{class:'sim-stepper-value',text:value+' / '+max}),inc]);
}
/** Plage possible en jeu sous une valeur de Riven, signalée quand la saisie en sort. */
function rangeHint(node,stats,i){
 const calc=window.CODEX_RIVEN,layout=E.rivenLayout(stats);node.classList.remove('is-out');
 if(!calc){node.textContent='';return}
 if(!layout){node.textContent='Un Riven a trois bonus et un malus au plus.';node.classList.add('is-out');return}
 const r=E.rivenRange(stats,i,calc),v=Number(String(stats[i]?.value).replace(',','.')),unit=E.RIVEN_STATS[stats[i]?.stat]?.unit;
 if(!r){node.textContent=v<0?'Ce trait n’existe pas en malus.':'';node.classList.toggle('is-out',v<0);return}
 const d=unit==='m'?2:1,eps=unit==='m'?.0051:.51,out=!!v&&(v<r.min-eps||v>r.max+eps);
 node.textContent=(out?'Hors plage. ':'')+'En jeu, rang 8, '+layout.pos+' bonus'+(layout.neg?' et 1 malus':'')+' : '+signed(r.min,d)+' à '+signed(r.max,d)+(unit?' '+unit:'');
 node.classList.toggle('is-out',out);
}
function rivenEditor(entry){
 const wrap=el('div',{class:'sim-riven'});
 const hints=()=>{for(const n of wrap.querySelectorAll('[data-range]'))rangeHint(n,entry.riven,Number(n.getAttribute('data-range')))};
 entry.riven.forEach((s,i)=>{
  const sel=el('select',{'aria-label':'Statistique '+(i+1)+' du Riven','data-fk':'riv-s'+i});
  for(const [k,d] of Object.entries(E.RIVEN_STATS))sel.append(el('option',{value:k,text:d.label}));
  sel.value=s.stat;
  const inp=el('input',{type:'number',step:'0.1',placeholder:'0','aria-label':'Valeur '+(i+1)+' du Riven','data-fk':'riv-v'+i});
  inp.value=s.value;
  const rm=el('button',{type:'button',class:'sim-step','aria-label':'Supprimer la statistique '+(i+1),'data-fk':'riv-x'+i},icon('close'));
  sel.addEventListener('change',()=>{s.stat=sel.value;refresh()});
  inp.addEventListener('input',()=>{s.value=inp.value;hints();renderBoard();update()});
  rm.addEventListener('click',()=>{entry.riven.splice(i,1);refresh('riv-add')});
  wrap.append(el('div',{class:'sim-riven-row'},[sel,inp,el('span',{class:'sim-riven-unit',text:E.RIVEN_STATS[s.stat]?.unit||''}),rm]),el('p',{class:'small sim-riven-range','data-range':String(i)}));
 });
 if(entry.riven.length<E.RIVEN_MAX_LINES){
  const add=el('button',{type:'button',class:'back-button sim-btn','data-fk':'riv-add'},[icon('plus'),'Ajouter une statistique']);
  add.addEventListener('click',()=>{
   const free=Object.keys(E.RIVEN_STATS).find(k=>!entry.riven.some(s=>s.stat===k))||'damage';
   entry.riven.push({stat:free,value:''});refresh('riv-v'+(entry.riven.length-1));
  });
  wrap.append(add);
 }
 wrap.append(el('p',{class:'small',text:'Recopie les valeurs de ta carte Riven, quatre lignes au plus. Mets un signe moins devant un malus.'}));
 hints();
 return wrap;
}
function renderInspector(){
 const box=$('sim-inspector'),key=state.sel;box.textContent='';
 box.hidden=true;if(!key)return;
 const kind=kindOf(key),entry=state.slots[key],item=itemOf(key),label=slotLabel(key);
 if(!entry||(!entry.riven&&!item))return;
 box.hidden=false;
 const remove=el('button',{type:'button',class:'back-button sim-btn','data-fk':'insp-remove'},[icon('close'),'Retirer']);
 remove.addEventListener('click',()=>{removeFrom(key);closePicker()});
 const title=el('div',{class:'sim-insp-title'},[el('strong',{text:entry.riven?'Mod Riven':item.name}),el('span',{class:'sim-insp-en',text:(item&&item.en!==item.name?item.en+' · ':'')+label})]);
 box.append(el('div',{class:'sim-insp-head'},[entry.riven?null:art(item,'sim-art sim-art-thumb'+(kind==='arcane'?' sim-art-icon':'')),title,remove]));
 const controls=el('div',{class:'sim-insp-controls'});
 if(item&&item.max>0)controls.append(stepper('Rang',entry.rank,item.max,'insp-rank',v=>{entry.rank=Math.min(item.max,Math.max(0,v));refresh()}));
 const maxStacks=item?E.maxStacks(item):0;
 if(maxStacks>0)controls.append(stepper('Cumuls sur élimination',entry.stacks,maxStacks,'insp-stacks',v=>{entry.stacks=Math.min(maxStacks,Math.max(0,v));refresh()}));
 if(kind==='mod'){
  const i=KEYS.indexOf(key);
  const mv=(dir,name,text)=>{
   const b=el('button',{type:'button',class:'sim-step','aria-label':text,title:text,'data-fk':'insp-move'+dir,disabled:i+dir<0||i+dir>=KEYS.length},icon(name));
   b.addEventListener('click',()=>{const other=KEYS[i+dir];state.sel=other;swap(key,other)});
   return b;
  };
  controls.append(el('div',{class:'sim-stepper',role:'group','aria-label':'Déplacer le mod'},[el('span',{class:'sim-stepper-label',text:'Déplacer'}),mv(-1,'left','Déplacer vers l’emplacement précédent'),mv(1,'right','Déplacer vers l’emplacement suivant')]));
 }
 if(controls.childNodes.length)box.append(controls);
 if(entry.riven){box.append(rivenEditor(entry));return}
 const lines=el('ul',{class:'sim-insp-lines'});
 for(const l of E.modLines(item,entry.rank)){
  let tag=null;
  if(kind==='mod'||kind==='exilus'){
   if(!l.fx)tag=el('span',{class:'sim-tag',text:'hors calcul'});
   else if(l.fx.k==='stack')tag=el('span',{class:'sim-tag sim-tag-on',text:entry.stacks+' / '+l.fx.max+' cumuls actifs'});
  }
  lines.append(el('li',{},[el('span',{text:flat(l.fr)}),tag]));
 }
 box.append(lines);
}

/* ── Liste des mods ── */
function candidates(kind){
 const w=currentWeapon();if(!w)return [];
 return kind==='arcane'?arcanes:T.released(meleeMods).filter(m=>E.compatible(m,w,kind));
}
/** Mods de la liste avant le filtre de polarité et le tri : la recherche porte sur tout, sinon la catégorie choisie. */
function libraryPool(all,kind,view){
 if(view.query.trim()||kind!=='mod'||view.cat==='all')return all;
 if(view.cat==='reco'){const a=currentAttack();return (a?E.recommended(a):[]).map(n=>all.find(m=>m.en===n)).filter(Boolean)}
 return all.filter(m=>categoryOf(m)===view.cat);
}
const homesOf=kind=>kind==='mod'||kind==='exilus'?MOD_KEYS:[kind];
const whereIs=(item,kind)=>homesOf(kind).find(k=>itemOf(k)?.en===item.en);
function tile(item,kind,prefix){
 const at=whereIs(item,kind);
 const clash=homesOf(kind)===MOD_KEYS&&!at?MOD_KEYS.map(itemOf).find(o=>o&&E.conflicts(item,o)):null;
 const stateText=at?(at in AUX?'Équipé'+(kind==='mod'?', '+AUX[at]:''):'Équipé, emplacement\u00a0'+(KEYS.indexOf(at)+1)):clash?'Remplace '+clash.name:'';
 return el('div',{class:'sim-tile'+(at?' is-on':''),role:'button',tabindex:'0','data-en':item.en,'data-kind':kind,'data-fk':prefix+':'+item.en,'aria-pressed':at?'true':'false'},[
  art(item,'sim-art'+(kind==='arcane'?' sim-art-icon':'')),
  el('span',{class:'sim-tile-body'},[el('span',{class:'sim-tile-name',text:item.name}),el('span',{class:'sim-tile-fx',text:fxText(item,item.max)}),stateText?el('span',{class:'sim-tile-state',text:stateText}):null])
 ]);
}
const bars={lib:T.bar($('sim-lib-tools'),state.lib,()=>renderLibrary()),pick:T.bar($('sim-pick-tools'),state.pick,()=>renderPicker())};
/** Remplit une liste : celle de la page (prefix « lib ») ou celle de la fenêtre de choix (« pick »). */
function renderList(prefix,box,kind,view){
 const all=candidates(kind),pool=libraryPool(all,kind,view),q=norm(view.query).trim(),a=currentAttack(),isMod=kind!=='arcane',byUse=kind==='mod'&&view.cat==='reco'&&!q;
 // Les arcanes n'ont ni polarité ni drain : ni filtre ni tri pour eux.
 $('sim-'+prefix+'-tools').hidden=!isMod;
 const sort=isMod?bars[prefix].sync(all,T.filter(pool,{query:view.query}),byUse):'name';
 const list=T.filter(pool,{query:view.query,pol:isMod?view.pol:'',sort});
 $('sim-'+prefix+'-cats').hidden=kind!=='mod';
 for(const c of doc.querySelectorAll('input[name="sim-'+prefix+'-cat"]'))c.checked=c.value===view.cat;
 let note=LIB_NOTES[kind]||'';
 if(q)note=T.count(list,view.query);
 else if(byUse&&a)note='Sélection pour : '+attackLabel(a).toLowerCase()+(sort==='use'?', du plus utile au moins utile.':'.');
 $('sim-'+prefix+'-note').textContent=note;
 box.textContent='';box.classList.toggle('is-long',prefix==='lib'&&list.length>24);
 if(!list.length){box.append(el('p',{class:'sim-lib-empty',text:q||view.pol?'Aucun résultat. Essaie un autre mot, ou retire le filtre de polarité.':'Rien de compatible avec cette arme dans cette catégorie.'}));return}
 for(const item of list)box.append(tile(item,kind,prefix));
}
function renderLibrary(){
 const kind=state.lib.kind;
 $('sim-h-lib').textContent=LIB_TITLES[kind];
 $('sim-riven-add').hidden=kind!=='mod';
 for(const c of doc.querySelectorAll('input[name="sim-lib-kind"]'))c.checked=c.value===kind;
 renderList('lib',$('sim-lib'),kind,state.lib);
}
function renderPicker(){
 const key=state.sel,kind=kindOf(key),filled=!!resolve(key);
 $('sim-h-pick').textContent=slotLabel(key);
 $('sim-h-pick-list').textContent=filled?'Remplacer par':{mod:'Choisir un mod',stance:'Choisir une posture',exilus:'Choisir un mod Exilus',arcane:'Choisir un arcane'}[kind];
 const riven=KEYS.find(k=>state.slots[k]?.riven),btn=$('sim-pick-riven');
 btn.hidden=kind!=='mod'||riven===key;btn.textContent=riven?'Déplacer le Riven ici':'Mettre un Riven ici';
 renderList('pick',$('sim-pick-list'),kind,state.pick);
}

/* ── Pose, retrait, déplacement ── */
const slotEl=key=>doc.querySelector('.sim-slot[data-key="'+key+'"]');
const sourceOf=node=>node?{rect:node.getBoundingClientRect(),node:node.cloneNode(true)}:null;
const nameAt=key=>state.slots[key]?.riven?'Mod Riven':itemOf(key)?.name||'';
/** Vrai si la carte (mod, posture, arcane ou Riven) peut aller dans cet emplacement avec l'arme choisie. */
function fits(card,key){
 const kind=kindOf(key),w=currentWeapon();
 if(!card||!w)return false;
 if(card.riven)return kind==='mod';
 return arcanes.includes(card)?kind==='arcane':kind!=='arcane'&&E.compatible(card,w,kind);
}
const cardAt=key=>state.slots[key]?.riven?state.slots[key]:itemOf(key);
const canSwap=(a,b)=>a!==b&&fits(cardAt(a),b)&&(!cardAt(b)||fits(cardAt(b),a));
function clearConflicts(item,key){
 if(!MOD_KEYS.includes(key))return;
 for(const k of MOD_KEYS){if(k===key)continue;const o=itemOf(k);if(o&&E.conflicts(item,o))state.slots[k]=null}
}
/** Échange deux emplacements. source : position de départ de la carte déplacée quand elle vient d'un glissement. */
function swap(from,to,source,focus){
 const a=source||sourceOf(slotEl(from)),b=cardAt(to)?sourceOf(slotEl(to)):null;
 [state.slots[from],state.slots[to]]=[state.slots[to]||null,state.slots[from]||null];
 refresh(focus);
 if(source!==null){fly(to,a);if(b)fly(from,b)}
 announce(nameAt(to)+' déplacé : '+slotLabel(to)+'.');
}
/** Pose une carte de la liste. source : d'où elle s'envole, ou null pour une pose sans animation (clavier). */
function place(item,key,source){
 const at=MOD_KEYS.concat('stance','arcane').find(k=>itemOf(k)===item);
 say('');
 if(at===key){refresh('slot:'+key);return}
 if(at&&canSwap(at,key)){swap(at,key,source,'slot:'+key);return}
 clearConflicts(item,key);
 state.slots[key]=entryFor(item);
 refresh('slot:'+key);
 if(source)fly(key,source);
 announce(item.name+' posé : '+slotLabel(key)+'.');
}
function removeFrom(key){
 const name=nameAt(key);if(!name)return;
 state.slots[key]=null;say('');refresh('slot:'+key);announce(name+' retiré du build.');
}
/** Clic sur une carte de la liste de la page : premier emplacement libre, ou retrait si elle est déjà posée. */
function pickFromLibrary(item,kind,source){
 const at=whereIs(item,kind);
 if(at){const fk='lib:'+item.en;removeFrom(at);focusFk(fk);return}
 const clash=homesOf(kind)===MOD_KEYS?MOD_KEYS.find(k=>{const o=itemOf(k);return o&&fits(item,k)&&E.conflicts(item,o)}):null;
 const target=clash||(kind==='mod'?KEYS.find(k=>!resolve(k)):kind);
 if(!target){say('Les 8 emplacements sont pris : glisse le mod sur celui à remplacer, ou clique cet emplacement.');return}
 place(item,target,source);focusFk('lib:'+item.en);
}

/* ── Fenêtre de choix, ouverte sur un emplacement ── */
const picker=$('sim-picker');
const finePointer=()=>!!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
function openPicker(key,focus){
 landAll();
 state.sel=key;state.pick.query='';state.pick.cat='reco';state.pick.pol='';$('sim-pick-search').value='';say('');
 refresh();
 if(!picker.open)picker.showModal();
 $('sim-pick-body').scrollTop=0;T.anchor(picker,slotEl(key));
 // Au doigt, on n'ouvre pas le clavier virtuel d'office : il cacherait la liste.
 if(focus)focusFk(focus);else (finePointer()&&!resolve(key)?$('sim-pick-search'):$('sim-h-pick')).focus({preventScroll:true});
}
function closePicker(){
 const key=state.sel;state.sel=null;
 if(picker.open)picker.close();
 if(key)refresh('slot:'+key);
}
function chooseInPicker(item,source){
 const key=state.sel;if(!key)return;
 state.sel=null;picker.close();
 place(item,key,source);
}
const rivenKey=()=>KEYS.find(k=>state.slots[k]?.riven)||null;
function putRiven(key,stats){state.slots[key]={riven:stats||[{stat:'critChance',value:''}]};announce('Mod Riven posé : '+slotLabel(key)+'.')}
function addRiven(){
 say('');
 const have=rivenKey();if(have){openPicker(have,'riv-v0');return}
 const target=KEYS.find(k=>!resolve(k));
 if(!target){say('Les 8 emplacements sont pris : clique celui à remplacer, puis « Mettre un Riven ici ».');return}
 putRiven(target);openPicker(target,'riv-v0');
}
function rivenInPicker(){
 const key=state.sel,have=rivenKey();if(!key)return;
 if(!have)putRiven(key);
 else if(canSwap(have,key))swap(have,key,null);
 else return;
 refresh('riv-v0');$('sim-pick-body').scrollTop=0;
}

/* ── Calcul et résultat ── */
function readInput(){
 const w=currentWeapon(),a=currentAttack();
 if(!w||!a)return null;
 const b=w.base||{};
 return {
  attack:{damage:a.damage,chance:a.chance??(b.criticalChance!=null?b.criticalChance*100:0),multiplier:a.multiplier??b.criticalMultiplier??1,status:a.status??(b.procChance!=null?b.procChance*100:0),slam:a.slam,heavy:a.heavy},
  cadence:b.fireRate??null,range:b.range??null,
  slots:KEYS.map(resolve),exilus:resolve('exilus'),
  combo:val('combo'),comboMax:E.comboMax(w),comboStep:E.comboStep(w),statusCount:val('status-count'),
  nira:nira(),gladiator:val('gladiator'),slamBonus:val('slam-bonus'),external:val('external'),falloff:0,
  shards:{violet:val('violet'),violetTau:val('violet-tau'),red:val('red'),redTau:val('red-tau'),energyOver500:$('sim-energy').checked},
  enemy:{faction:val('faction'),level:val('level'),baseLevel:val('base-level'),health:val('health'),shield:val('shield'),armor:val('armor'),overguard:val('overguard'),armorStrip:val('strip'),steelPath:$('sim-sp').checked},
  _weapon:w,_attack:a
 };
}
const stat=(label,value,extra)=>el('div',{class:'sim-stat'},[el('dt',{text:label}),el('dd',{},[value,extra?el('small',{text:extra}):null])]);
const row=(label,base,build,detail)=>el('tr',{},[el('th',{scope:'row',text:label}),el('td',{text:base}),el('td',{class:'sim-strong'},[build,detail?el('small',{text:detail}):null])]);
function targetName(en){return (E.ENEMIES.find(p=>p.id===val('preset'))?.label||en.faction.label)+' niv. '+fmt(en.level)+(en.steelPath?', Route de l’Acier':'')}

function renderDerived(r,input){
 const a=input._attack,L=E.TYPE_LABELS,en=r.enemy;
 const uniq=r.elementsOrder.filter((k,i,o)=>o.indexOf(k)===i),parts=[];
 for(let i=0;i<uniq.length;i+=2){const x=uniq[i],y=uniq[i+1];parts.push(y?L[x]+' + '+L[y]+' = '+L[E.COMBOS[x+'+'+y]||E.COMBOS[y+'+'+x]]:L[x])}
 for(const k of Object.keys(r.totals.combined))parts.push(L[k]);
 $('sim-elements').textContent=parts.length?'Éléments : '+parts.join(' · '):'';
 $('sim-combo-out').textContent='×'+r.combo.effective;
 $('sim-combo-note').textContent='Le combo multiplie les attaques lourdes et alimente Coup de Sang.'+(r.combo.initial>0?' Combo initial de tes mods : '+fmt(r.combo.initial)+' points, soit un plancher de ×'+r.combo.min+'.':'');
 $('sim-shard-note').textContent='+25 % de dégâts critiques de mêlée par fragment, +37,5 % en Tauforgé.'+(r.shards.total>0?' Bonus actuel : +'+fmt(r.shards.total,1)+' %.':'');
 const types=Object.keys(a.damage).map(k=>L[k]||k).join(', ');
 $('sim-attack-note').textContent=a.slam?'Zone de '+(a.radius?fmt(a.radius,1)+' m':'rayon inconnu')+'. Dégâts de base : '+fmt(r.base.total,1)+' ('+types+').'+(a.heavy?' Attaque lourde : multipliée par le combo.':''):a.heavy?'Attaque lourde : dégâts multipliés par le combo.':'Dégâts de base : '+fmt(r.base.total,1)+' ('+types+').';
 const bits=['santé '+fmt(en.health)];
 if(en.overguard>0)bits.push('Garde renforcée '+fmt(en.overguard));
 if(en.shield>0)bits.push('bouclier '+fmt(en.shield));
 bits.push(en.armor>0?'armure '+fmt(en.armor)+' (dégâts réduits de '+fmt(en.dr*100,1)+' %)':'pas d’armure');
 $('sim-enemy-out').textContent='Au niveau '+fmt(en.level)+(en.steelPath?', Route de l’Acier':'')+' : '+bits.join(' · ')+'.';
 $('sim-preset-note').textContent=E.ENEMIES.find(p=>p.id===val('preset'))?.note||'';
}

function render(r,input){
 const out=$('sim-out');out.textContent='';
 const a=input._attack,w=input._weapon,en=r.enemy,target=targetName(en);
 out.append(el('p',{class:'sim-context',text:[w.name,attackLabel(a),'combo ×'+r.combo.effective,target].join(' · ')}));

 const hitsText=r.hits==null?'—':fmt(r.hits);
 const spread=r.hitsRange&&r.hitsRange[0]!==r.hitsRange[1]?'de '+fmt(r.hitsRange[0])+' à '+fmt(r.hitsRange[1])+' selon les critiques':null;
 const key=el('dl',{class:'sim-key'});
 key.append(stat('Dégât moyen par coup',fmt(r.vsEnemy.average),'sur la santé, après armure'));
 key.append(stat('Dégât max par coup',fmt(r.vsEnemy.max),'palier critique '+r.crit.maxTier));
 key.append(stat('Coups pour tuer',hitsText,r.hits==null?'aucun dégât sur cette cible':spread));
 if(a.slam){
  const edge=E.simulate({...input,falloff:1});
  key.append(stat('Au bord de la zone',fmt(edge.vsEnemy.average),(a.radius?'à '+fmt(a.radius,1)+' m, ':'')+'dégât moyen'));
 }else if(a.heavy)key.append(stat('Sans critique',fmt(r.vsEnemy.nonCrit),'sur la santé, après armure'));
 else key.append(stat('Temps pour tuer',r.ttk==null?'—':fmt(r.ttk,2)+' s',r.dps==null?'vitesse d’attaque inconnue':fmt(r.dps)+' dégâts bruts par seconde'));
 out.append(key);
 // Pas de changement d'ancre : l'adresse contient le build.
 const link=el('a',{href:'#calcul',class:'sim-to-calc',text:'Voir le calcul étape par étape'});
 link.addEventListener('click',ev=>{ev.preventDefault();const h=$('sim-h-calc');$('calcul').scrollIntoView();h.focus({preventScroll:true})});
 out.append(link);

 const tgt=el('dl',{class:'sim-detail'});
 if(en.overguard>0)tgt.append(stat('Garde renforcée',fmt(en.overguard)));
 if(en.shield>0)tgt.append(stat('Bouclier',fmt(en.shield)));
 tgt.append(stat('Santé',fmt(en.health)));
 tgt.append(stat('Armure',en.armor>0?fmt(en.armor)+' (−'+fmt(en.dr*100,1)+' %)':'aucune'));
 out.append(el('h3',{text:'Cible : '+target}),tgt);

 const body=el('tbody');
 body.append(row('Chance critique',fmt(r.base.chance,1)+' %',fmt(r.crit.chance,1)+' %'));
 body.append(row('Multiplicateur critique','×'+fmt(r.base.multiplier,2),'×'+fmt(r.crit.multiplier,2)));
 body.append(row('Chance de statut',fmt(r.base.status,1)+' %',fmt(r.status,1)+' %'));
 if(r.speed!=null)body.append(row('Vitesse d’attaque',fmt(r.base.cadence,2),fmt(r.speed,2)));
 if(r.range!=null)body.append(row('Portée',fmt(r.base.range,2)+' m',fmt(r.range,2)+' m'));
 body.append(row('Coup sans critique',fmt(r.base.total,1),fmt(r.hit.nonCrit)));
 body.append(row('Bonus de dégâts','—',signed(r.damageBonus,1)+' %'));
 if(a.slam)body.append(row('Bonus de frappe au sol','—',signed(r.slamBonus,1)+' %'));
 body.append(row('Combo','×1','×'+r.combo.effective,r.combo.min>1?'plancher ×'+r.combo.min:null));
 if(a.heavy)body.append(row('Efficacité d’attaque lourde','0 %',fmt(r.combo.heavyEff,1)+' %','reste ×'+r.combo.retained+' après le coup'));
 out.append(el('table',{class:'sim-table sim-table-stats'},[el('caption',{text:'Stats avec le build'}),el('thead',{},el('tr',{},[el('th',{scope:'col',text:'Stat'}),el('th',{scope:'col',text:'Base'}),el('th',{scope:'col',text:'Build'})])),body]));

 if(r.crit.tiers.length){
  const p=el('p',{class:'small sim-tiers'});p.append('Paliers critiques : ');
  r.crit.tiers.forEach((t,i)=>{if(i)p.append(' · ');p.append(el('span',{class:'sim-tier sim-tier-'+Math.min(3,t.tier),text:fmt(t.probability*100,1)+' % au palier '+t.tier+' (×'+fmt(t.multiplier,2)+')'}))});
  out.append(p);
 }

 const tb=el('tbody');
 for(const x of r.rows)tb.append(el('tr',{},[el('th',{scope:'row',text:x.label}),el('td',{text:fmt(x.raw)}),el('td',{class:x.faction>1?'sim-up':x.faction<1?'sim-down':null,text:'×'+fmt(x.faction,1)}),el('td',{text:fmt(x.health)})]));
 out.append(el('table',{class:'sim-table'},[el('caption',{text:'Répartition d’un coup sans critique'}),el('thead',{},el('tr',{},[el('th',{scope:'col',text:'Type'}),el('th',{scope:'col',text:'Brut'}),el('th',{scope:'col',text:'Faction'}),el('th',{scope:'col',text:'Sur la santé'})])),tb]));

 const notes=[],slamSources=r.totals.slam>0||Number(input.slamBonus)>0;
 if(a.slam&&!(r.slamBonus>0))notes.push('Aucun bonus de frappe au sol actif.');
 if(!a.slam&&slamSources)notes.push('Les bonus de frappe au sol ne comptent que pour les attaques au sol.');
 if(!a.heavy&&r.combo.effective>1)notes.push('Le combo ne multiplie que les attaques lourdes : ici il ne sert qu’à Coup de Sang et aux autres effets liés au combo.');
 if(en.overguard>0)notes.push('La Garde renforcée encaisse les dégâts bruts, sans armure ni faiblesse de faction.');
 if(r.shards.count>5)notes.push('Plus de 5 fragments saisis : aucun bonus de fragment n’est compté. Ramène le total à 5 ou moins.');
 for(const n of notes)out.append(el('p',{class:'small sim-warn',text:n}));

 const bar=$('sim-bar');bar.textContent='';
 for(const [k,v] of [['Moyen',fmt(r.vsEnemy.average)],['Max',fmt(r.vsEnemy.max)],['Coups',hitsText]])bar.append(el('span',{},[el('small',{text:k}),el('b',{text:v})]));
 $('sim-live').textContent='Dégât moyen '+fmt(r.vsEnemy.average)+', dégât max '+fmt(r.vsEnemy.max)+', coups pour tuer : '+hitsText+'.';
}

/* ── Critique : total, paliers, apport du Riven ── */
const TIER_NAMES=['Pas de critique','Critique jaune','Critique orange','Critique rouge'];
const tierName=t=>TIER_NAMES[Math.min(3,t)]+(t>3?' (palier '+t+')':'');
const tierClass=t=>'sim-tier-'+Math.min(3,Math.max(0,t));
const PARTS=[['base','Arme'],['mods','Mods'],['combo','Coup de Sang et Gladiateur'],['riven','Riven']];
// Une stat du Riven posé, modifiable ici ou dans la fenêtre de l'emplacement : c'est la même donnée.
const rivenLine=stat=>{const k=rivenKey();return k?state.slots[k].riven.find(s=>s.stat===stat)||null:null};
function setRivenLine(stat,value){
 const k=rivenKey();if(!k)return;
 const stats=state.slots[k].riven,line=stats.find(s=>s.stat===stat);
 if(line)line.value=value;else if(stats.length<E.RIVEN_MAX_LINES)stats.push({stat,value});
 renderBoard();update();
}
function averageRoll(stat){
 const r=E.rivenRange([{stat:'critChance',value:'1'},{stat:'critDamage',value:'1'}],stat==='critChance'?0:1,window.CODEX_RIVEN);
 return r?String(Math.round((r.min+r.max)*5)/10):'';
}
function syncCritField(id,stat){
 const line=rivenLine(stat),k=rivenKey(),inp=$(id),stats=k?state.slots[k].riven:[],hint=$(id+'-range');
 if(inp!==doc.activeElement)inp.value=line?line.value:'';
 inp.disabled=!line&&stats.length>=E.RIVEN_MAX_LINES;
 if(inp.disabled){hint.textContent='Ton Riven a déjà quatre lignes.';hint.classList.remove('is-out')}
 else if(line)rangeHint(hint,stats,stats.indexOf(line));else{hint.textContent='';hint.classList.remove('is-out')}
}
function renderCrit(input){
 const d=E.critDetail(input),r=d.result,chance=r.crit.chance,top=r.crit.tiers[r.crit.tiers.length-1],low=r.crit.tiers[0];
 const activeFk=doc.activeElement?.getAttribute?.('data-fk');
 const total=$('sim-crit-total');total.textContent='';
 const sure=low&&top&&low!==top
  ?(low.tier?'Palier '+low.tier+' garanti, ':'')+fmt(top.probability*100,1)+' % de chance d’atteindre le palier '+top.tier+'.'
  :top?.tier?'Palier '+top.tier+' garanti à chaque coup.':'Aucun critique possible.';
 total.append(el('p',{class:'sim-crit-number'},[el('strong',{text:fmt(chance,1)+' %'}),el('span',{text:'de chance critique, ×'+fmt(r.crit.multiplier,2)})]),el('p',{class:'sim-crit-sure',text:sure}));

 // Barre empilée : chaque source, sur une échelle graduée tous les 100 % (un palier).
 const max=Math.max(1,Math.ceil(chance/100-1e-9))*100,gauge=$('sim-crit-gauge'),track=el('div',{class:'sim-gauge-track'}),scale=el('div',{class:'sim-gauge-scale'});
 let room=max;
 for(const [k,label] of PARTS){
  const v=Math.min(room,Math.max(0,d.parts[k]));if(!(v>0))continue;room-=v;
  const seg=el('i',{class:'sim-part-'+k,title:label+' : '+signed(d.parts[k],1)+' %'});seg.style.width=v/max*100+'%';track.append(seg);
 }
 const step=Math.max(1,Math.ceil(max/500));
 for(let t=1;t*100<=max;t++){
  const pos=t*100/max*100;
  if(t*100<max){const line=el('b');line.style.left=pos+'%';track.append(line)}
  if(t%step)continue;
  const lab=el('span',{class:t*100===max?'is-end':null},[el('em',{class:tierClass(t),text:'Palier '+t}),el('small',{text:' '+t*100+' %'})]);lab.style.left=pos+'%';scale.append(lab);
 }
 gauge.textContent='';gauge.setAttribute('aria-hidden','true');gauge.append(track,scale);

 const parts=$('sim-crit-parts');parts.textContent='';
 for(const [k,label] of PARTS){
  if(k==='riven'&&!d.hasRiven)continue;
  const v=d.parts[k],text=k==='combo'?label+' (combo ×'+r.combo.effective+')':label;
  parts.append(el('div',{},[el('dt',{},[el('i',{class:'sim-part-'+k,'aria-hidden':'true'}),text]),el('dd',{text:(k==='base'?fmt(v,1):signed(v,1)||'0')+' %'})]));
 }

 // Riven : pose rapide ou saisie, puis comparaison sans / avec.
 $('sim-crit-none').hidden=d.hasRiven;$('sim-crit-edit').hidden=!d.hasRiven;
 const sel=$('sim-crit-slot');
 if(!d.hasRiven&&sel!==doc.activeElement){
  const keep=sel.value;sel.textContent='';
  for(const k of KEYS)sel.append(el('option',{value:k,text:(KEYS.indexOf(k)+1)+' · '+(resolve(k)?'à la place de '+nameAt(k):'libre')}));
  const free=KEYS.find(k=>!resolve(k));sel.value=free||(KEYS.includes(keep)?keep:KEYS[KEYS.length-1]);
 }
 const cmp=$('sim-crit-compare');cmp.textContent='';
 if(d.hasRiven){
  syncCritField('sim-crit-chance','critChance');syncCritField('sim-crit-damage','critDamage');
  const o=d.without,gain=o.vsEnemy.average>0?(r.vsEnemy.average/o.vsEnemy.average-1)*100:null;
  const line=(label,a,b,extra)=>el('tr',{},[el('th',{scope:'row',text:label}),el('td',{text:a}),el('td',{class:'sim-strong'},[b,extra?el('small',{text:extra}):null])]);
  const span=c=>c.minTier===c.maxTier?String(c.maxTier):c.minTier+' à '+c.maxTier;
  cmp.append(el('table',{class:'sim-table'},[el('caption',{class:'sim-sr',text:'Build sans et avec le Riven'}),el('thead',{},el('tr',{},[el('td'),el('th',{scope:'col',text:'Sans Riven'}),el('th',{scope:'col',text:'Avec Riven'})])),el('tbody',{},[
   line('Chance critique',fmt(o.crit.chance,1)+' %',fmt(chance,1)+' %'),
   line('Multiplicateur','×'+fmt(o.crit.multiplier,2),'×'+fmt(r.crit.multiplier,2)),
   line('Paliers',span(o.crit),span(r.crit)),
   line('Dégât moyen',fmt(o.vsEnemy.average),fmt(r.vsEnemy.average),gain==null?null:signed(gain,1)+' %')])]));
  if(d.next.rivenStat!=null)cmp.append(el('p',{class:'small',text:'Pour garantir le palier '+d.next.tier+' : il manque '+fmt(d.next.missing,1)+' points, soit '+signed(d.next.rivenStat,1)+' % de chance critique en plus sur le Riven'+(input.attack.heavy?' (elle compte double sur cette attaque lourde).':'.')}));
 }

 // Paliers obtenus avec ce build.
 const tb=el('tbody');
 for(let t=0;t<=Math.max(3,r.crit.maxTier);t++){
  if(t>3&&t<r.crit.minTier)continue;
  const hit=r.crit.tiers.find(x=>x.tier===t),m=1+t*(r.crit.multiplier-1);
  tb.append(el('tr',{class:hit?'is-hit':null},[el('th',{scope:'row'},[el('span',{class:tierClass(t),text:tierName(t)}),t?el('small',{text:'garanti à '+t*100+' %'}):null]),el('td',{text:hit?fmt(hit.probability*100,1)+' %':'0 %'}),el('td',{text:'×'+fmt(m,2)}),el('td',{text:fmt(r.vsEnemy.nonCrit*m)})]));
 }
 const tiersBox=$('sim-crit-tiers');tiersBox.textContent='';
 tiersBox.append(el('table',{class:'sim-table sim-tier-table'},[el('caption',{text:'Les paliers de critique avec ce build'}),el('thead',{},el('tr',{},['Palier','Chance','Bonus','Dégât sur la cible'].map(t=>el('th',{scope:'col',text:t})))),tb]));

 // Chance à chaque multiplicateur de combo : un appui règle le combo du build.
 const box=$('sim-crit-combo');box.textContent='';
 if(!d.comboMatters){box.append(el('p',{class:'small',text:'Sans Coup de Sang ni mod du Gladiateur, le combo ne change pas ta chance critique.'}));return}
 const peak=Math.max(100,...d.byCombo.map(x=>x.chance)),plot=el('div',{class:'sim-combo-plot',role:'group','aria-labelledby':'sim-combo-title'});
 for(let t=1;t*100<=peak;t++){const g=el('b',{'aria-hidden':'true'},el('span',{text:t*100+' %'}));g.style.setProperty('bottom','calc(1.4rem + (100% - 2.7rem) * '+t*100/peak+')');plot.append(g)}
 for(const x of d.byCombo){
  const t=Math.floor(x.chance/100+1e-9),on=x.combo===r.combo.effective;
  const bar=el('i',{class:tierClass(t)});bar.style.height='calc((100% - 2.7rem) * '+x.chance/peak+')';
  const b=el('button',{type:'button',class:on?'is-on':null,'data-fk':'combo:'+x.combo,'aria-pressed':on?'true':'false','aria-label':'Combo ×'+x.combo+' : '+fmt(x.chance,1)+' %, palier '+t+' garanti',title:'Combo ×'+x.combo+' : '+fmt(x.chance,1)+' %'},[el('span',{text:fmt(x.chance)}),bar,el('small',{text:'×'+x.combo})]);
  b.addEventListener('click',()=>{set('combo',x.combo);update()});plot.append(b);
 }
 box.append(el('h3',{id:'sim-combo-title',text:'Chance critique selon le combo'}),plot,el('p',{class:'small',text:'Couleur : palier garanti. Clique une colonne pour régler le combo du build.'+(r.combo.min>1?' Ton combo initial fixe un plancher de ×'+r.combo.min+'.':'')}));
 if(activeFk?.startsWith('combo:'))focusFk(activeFk);
}

/* ── Le calcul déroulé, avec les mods qui comptent à chaque étape ── */
const pct=v=>signed(v,1)+' %';
/** Mods du build (et Riven) dont un effet appartient à l'une des familles demandées, avec leur valeur. */
function sources(kinds,text=f=>pct(f.v)){
 const out=[],seen=[];
 for(const k of MOD_KEYS){
  const s=resolve(k);if(!s||(s.mod&&seen.some(m=>E.conflicts(m,s.mod))))continue;
  if(s.mod)seen.push(s.mod);
  const fx=E.slotEffects(s).filter(f=>kinds.includes(f.k));
  if(fx.length)out.push((s.riven?'Riven':s.mod.name)+' '+fx.map(text).join(', '));
 }
 return out;
}
function renderCalc(input){
 const {result:r,steps}=E.calcSteps(input),a=input.attack,t=r.totals,L=E.TYPE_LABELS,en=r.enemy,heavy=!!a.heavy,c=r.combo.effective,x=(v,d=2)=>'×'+fmt(v,d);
 const elem=f=>pct(f.v)+' '+(L[f.t]||f.t),dbl=f=>pct(f.v)+(heavy&&f.heavyDouble?' ×2 (attaque lourde)':'');
 const pair=t.sets.sacrificial?['paire Sacrificielle : ces deux mods ×1,25']:[];
 const extraSlam=Number(String(input.slamBonus).replace(',','.'))||0;
 const about={
  base:['Dégâts de base de l’attaque',[attackLabel(input._attack)+' de '+input._weapon.name+' : '+Object.entries(r.base.types).map(([k,v])=>fmt(v,1)+' '+(L[k]||k)).join(', ')]],
  types:['Mods physiques et élémentaires',sources(['phys','elem','combined'],elem)],
  damage:['Bonus de dégâts',[...sources(['damage','heavyDamage','perStatus'].filter(k=>heavy||k!=='heavyDamage'),f=>pct(f.v)+(f.k==='perStatus'?' × '+(Number(input.statusCount)||0)+' statut(s)':'')),...pair]],
  slam:['Bonus de frappe au sol',[...sources(['slam']),t.sets.nira?'set Nira '+t.sets.nira+' × 150 %':null,extraSlam?'autre bonus '+pct(extraSlam):null].filter(Boolean)],
  falloff:['Distance au centre de la frappe',[]],
  combo:['Combo (attaque lourde)',['multiplicateur ×'+c]],
  external:['Buffs de Warframe',['valeur saisie']],
  faction:['Mods de faction',sources(['faction'],f=>x(f.v))],
  crit:['Critique, en moyenne',['1 + '+fmt(r.crit.chance,1)+' % × ('+fmt(r.crit.multiplier,3)+' − 1)']],
  weakness:['Faiblesses et résistances de la cible',r.rows.filter(w=>w.faction!==1).map(w=>w.label+' '+x(w.faction,1))],
  armor:['Armure de la cible',[en.armor>0?fmt(en.armor)+' d’armure : 1 − 90 % × √('+fmt(en.armor)+' ÷ 2 700)':'aucune armure']]
 };
 const list=$('sim-steps');list.textContent='';
 for(const s of steps){
  const [title,from]=about[s.key];
  list.append(el('li',{},[el('div',{class:'sim-step-text'},[el('strong',{text:title}),el('span',{text:from.length?from.join(' · '):'rien dans ce build'})]),el('span',{class:'sim-step-factor',text:s.factor==null?'':x(s.factor,3)}),el('span',{class:'sim-step-value',text:fmt(s.value,s.value<1000?1:0)})]));
 }
 const box=$('sim-calc-more');box.textContent='';
 const block=(title,formula,detail)=>box.append(el('h3',{text:title}),el('p',{class:'sim-formula',text:formula}),...(detail.length?[el('p',{class:'small',text:detail.join(' · ')})]:[]));
 const shard=r.shards.total;
 block('Chance critique',fmt(r.base.chance,1)+' % × (1 + '+fmt(t.critChance,1)+' %'+(t.bloodRush?' + '+fmt(t.bloodRush,1)+' % × ('+c+' − 1)':'')+') = '+fmt(r.crit.chance,1)+' %',
  [...sources(['critChance'],dbl),...sources(['bloodRush'],f=>pct(f.v)+' par palier de combo'),t.sets.gladiator?'set Gladiateur '+t.sets.gladiator+' × 10 % par palier de combo':null,...pair].filter(Boolean));
 block('Multiplicateur critique',fmt(r.base.multiplier,2)+' × (1 + '+fmt(t.critDamage,1)+' %'+(shard?' + '+fmt(shard,1)+' % de fragments':'')+') = '+x(r.crit.multiplier,3),sources(['critDamage']));
 const parts=[];
 if(en.overguard>0)parts.push(fmt(en.overguard)+' de Garde renforcée ÷ '+fmt(r.vsEnemy.overguardAverage));
 if(en.shield>0)parts.push(fmt(en.shield)+' de bouclier ÷ '+fmt(r.vsEnemy.shieldAverage));
 parts.push(fmt(en.health)+' de santé ÷ '+fmt(r.vsEnemy.average));
 block('Coups pour tuer',parts.join(' + ')+' = '+(r.hits==null?'impossible':fmt(r.hits)+' coup'+(r.hits>1?'s':'')),['arrondi au coup supérieur, avec le dégât moyen']);
 box.append(el('h3',{text:'Ce que fait chaque mod dans ce calcul'}),modRoles(input,r));
}
/** Étape où compte un effet, ou la raison pour laquelle il ne change pas ce dégât. */
function roleOf(f,input,r){
 const a=input.attack;
 const only=(ok,step,why)=>ok?[true,step]:[false,why];
 switch(f.k){
  case 'phys':case 'elem':case 'combined':return [true,'Mods physiques et élémentaires'];
  case 'damage':return [true,'Bonus de dégâts'];
  case 'perStatus':return only(Number(input.statusCount)>0,'Bonus de dégâts','aucun statut sur la cible');
  case 'heavyDamage':return only(a.heavy,'Bonus de dégâts','attaque lourde seulement');
  case 'slam':return only(a.slam,'Bonus de frappe au sol','frappe au sol seulement');
  case 'critChance':return [true,'Chance critique'];
  case 'bloodRush':return only(r.combo.effective>1,'Chance critique','demande du combo');
  case 'critDamage':return [true,'Multiplicateur critique'];
  case 'faction':return only(E.FACTION_WORDS[f.t]?.includes(r.enemy.factionKey),'Mods de faction','autre faction que la cible');
  case 'heavyEff':case 'initialCombo':return [false,'agit sur le combo gardé ou de départ'];
  case 'speed':return [false,'agit sur la vitesse, pas sur le dégât'];
  case 'status':case 'weeping':return [false,'agit sur la chance de statut'];
  case 'range':return [false,'agit sur la portée'];
  default:return [false,'hors calcul'];
 }
}
function modRoles(input,r){
 const list=el('ul',{class:'sim-roles'}),seen=[];
 for(const k of [...MOD_KEYS,'stance','arcane']){
  const s=resolve(k);if(!s||(!s.mod&&!s.riven))continue;
  const name=s.riven?'Riven':s.mod.name,rows=el('ul');
  const row=(text,[on,where])=>rows.append(el('li',{},[el('span',{text}),el('span',{class:on?'sim-role-on':'sim-role-off',text:where})]));
  if(k in AUX&&k!=='exilus')row(AUX[k],[false,'pas encore simulé'+(k==='stance'?'e':'')]);
  else if(s.mod&&seen.some(m=>E.conflicts(m,s.mod)))row('Mod en double ou incompatible',[false,'ignoré']);
  else if(s.riven)for(const stat of s.riven){
   const d=E.RIVEN_STATS[stat.stat],v=Number(String(stat.value).replace(',','.'));
   if(d&&Number.isFinite(v)&&v!==0)row(rivenText([stat]),roleOf(d.fx(v),input,r));
  }
  else for(const l of E.modLines(s.mod,s.rank)){
   const st=l.fx?.k==='stack';
   row(flat(l.fr),!l.fx?[false,'hors calcul']:st&&!E.slotEffects(s).length?[false,'aucun cumul actif']:roleOf(st?{k:l.fx.sk}:l.fx,input,r));
  }
  if(s.mod)seen.push(s.mod);
  list.append(el('li',{},[el('strong',{text:name}),rows]));
 }
 return list.children.length?list:el('p',{class:'small',text:'Aucun mod équipé.'});
}

function update(){
 const input=readInput(),out=$('sim-out');
 $('sim-mod-count').textContent=KEYS.filter(k=>resolve(k)).length+'/'+E.MAX_MODS;
 if(!input){out.textContent='';out.append(el('p',{class:'small',text:'Choisis une arme pour lancer la simulation.'}));return}
 const r=E.simulate(input);
 renderDerived(r,input);render(r,input);renderCrit(input);renderCalc(input);saveHash();last={r,input};builds?.refresh();
}
function focusFk(fk){
 for(const n of doc.querySelectorAll('[data-fk]')){
  if(n.getAttribute('data-fk')!==fk)continue;
  const target=n.disabled?n.parentElement?.querySelector('button:not([disabled])'):n;
  if(target&&target!==doc.activeElement)target.focus({preventScroll:true});
  return;
 }
}
/** Redessine emplacements, réglages et liste, puis recalcule. Le focus clavier est rendu à l'élément équivalent. */
function refresh(focus){
 const fk=focus||doc.activeElement?.getAttribute?.('data-fk'),body=$('sim-pick-body'),top=body.scrollTop,libTop=$('sim-lib').scrollTop;
 renderBoard();renderLibrary();
 if(state.sel){renderInspector();renderPicker()}
 body.scrollTop=top;$('sim-lib').scrollTop=libTop;
 if(fk)focusFk(fk);
 update();
}

/* ── Exemples, lien partageable ── */
function applyPreset(id){
 const p=E.ENEMIES.find(x=>x.id===id);
 set('preset',p?p.id:'');
 if(p){set('faction',p.faction);set('base-level',p.baseLevel);set('health',p.health);set('shield',p.shield);set('armor',p.armor);set('overguard',p.overguard)}
 $('sim-enemy-details').open=!p;
}
function applyExample(ex){
 if(ex.weapon){const w=weapons.find(x=>x.en===ex.weapon);if(w){state.weapon=w.id;$('sim-search').value='';fillWeapons()}}
 const w=currentWeapon();if(!w)return;
 const list=currentAttacks();state.attack=(list.find(a=>E.attackKind(a)===ex.attack)||list[0]).key;
 state.slots={};state.sel=null;Object.assign(state.lib,{kind:'mod',cat:'reco',query:''});$('sim-lib-search').value='';
 (ex.mods||[]).slice(0,KEYS.length).forEach((n,i)=>{const m=modByEn.get(n);if(m&&E.compatible(m,w))state.slots[KEYS[i]]=entryFor(m)});
 for(const k of ['stance','exilus']){const m=modByEn.get(ex[k]);if(m&&E.compatible(m,w,k)){clearConflicts(m,k);state.slots[k]=entryFor(m)}}
 const arc=arcByEn.get(ex.arcane);if(arc)state.slots.arcane=entryFor(arc);
 for(const f of ['gladiator','slam-bonus','external'])set(f,DEFAULTS[f]);
 setNira(ex.nira||0);
 const s=ex.shards||{};set('violet',s.violet||0);set('violet-tau',s.violetTau||0);set('red',s.red||0);set('red-tau',s.redTau||0);$('sim-energy').checked=!!s.energyOver500;
 set('combo',Math.min(ex.combo||1,E.comboMax(w)));set('status-count',ex.statusCount||0);
 if(ex.enemy){applyPreset(ex.enemy.preset);set('strip',DEFAULTS.strip);if(ex.enemy.level)set('level',ex.enemy.level);$('sim-sp').checked=!!ex.enemy.steelPath}
 say('');renderWeapon();renderAttacks();refresh();
}
function encodeEntry(key){
 const e=state.slots[key];if(!e)return 0;
 if(e.riven)return {r:e.riven.map(s=>[s.stat,String(s.value)])};
 const item=itemOf(key);if(!item)return 0;
 return e.rank===(item.max??0)&&e.stacks===E.maxStacks(item)?e.en:[e.en,e.rank,e.stacks];
}
function decodeEntry(v,kind,w){
 if(v&&typeof v==='object'&&!Array.isArray(v)){
  if(kind!=='mod'||!Array.isArray(v.r))return null;
  return {riven:v.r.slice(0,E.RIVEN_MAX_LINES).filter(s=>Array.isArray(s)&&Object.hasOwn(E.RIVEN_STATS,s[0])).map(s=>({stat:s[0],value:String(s[1]??'').slice(0,8)}))};
 }
 const [en,rank,stacks]=Array.isArray(v)?v:[v];
 if(typeof en!=='string')return null;
 const item=(kind==='arcane'?arcByEn:modByEn).get(en);
 if(!item||(kind!=='arcane'&&!E.compatible(item,w,kind)))return null;
 const e=entryFor(item);
 if(Number.isInteger(rank))e.rank=Math.min(item.max??0,Math.max(0,rank));
 if(Number.isInteger(stacks))e.stacks=Math.min(E.maxStacks(item),Math.max(0,stacks));
 return e;
}
function snapshot(){
 const w=currentWeapon(),o={w:w?w.en:'',a:state.attack,m:KEYS.map(encodeEntry)};
 for(const [k,short] of [['stance','st'],['exilus','ex'],['arcane','ar']]){const v=encodeEntry(k);if(v)o[short]=v}
 for(const f of fields)if(val(f)!==DEFAULTS[f])o[f]=val(f);
 for(const c of checks)if($('sim-'+c).checked)o[c]=1;
 if(nira()!=='0')o.nira=nira();
 return o;
}
function saveHash(){try{const h='#b='+encodeURIComponent(JSON.stringify(snapshot()));if(location.hash!==h)history.replaceState(null,'',h)}catch{}}
function loadHash(){
 const m=/^#b=(.+)$/.exec(location.hash||'');if(!m)return false;
 try{return restore(JSON.parse(decodeURIComponent(m[1])))}catch{return false}
}
/** Applique un build enregistré ou partagé. Faux s'il est illisible. */
function restore(o){
 try{
  if(!o||typeof o!=='object')return false;
  const w=weapons.find(x=>x.en===o.w||x.id===o.w);if(!w)return false;
  state.weapon=w.id;
  if(typeof o.a==='string'&&/^a\d{1,2}$/.test(o.a))state.attack=o.a;
  state.slots={};
  if(Array.isArray(o.m))o.m.slice(0,KEYS.length).forEach((v,i)=>{
   const e=decodeEntry(v,'mod',w);if(!e)return;
   const mine=e.riven?null:modByEn.get(e.en);
   const taken=KEYS.some(k=>{const s=state.slots[k];return s&&(e.riven?!!s.riven:!!mine&&E.conflicts(mine,itemOf(k)))});
   if(!taken)state.slots[KEYS[i]]=e;
  });
  for(const [k,short] of [['stance','st'],['exilus','ex'],['arcane','ar']]){
   if(!o[short])continue;
   const entry=decodeEntry(o[short],k,w);
   if(k==='exilus'&&entry&&KEYS.some(key=>E.conflicts(modByEn.get(entry.en),itemOf(key))))continue;
   state.slots[k]=entry;
  }
  $('sim-combo').max=String(E.comboMax(w));
  // Un champ absent du lien, ou invalide, reprend sa valeur par défaut : le lien décrit tout le build.
  for(const f of fields){
   const v=o[f],node=$('sim-'+f);
   const ok=typeof v==='string'&&(node.tagName==='SELECT'?[...node.options].some(x=>x.value===v):v.length<=11);
   node.value=ok?v:DEFAULTS[f];
  }
  for(const c of checks)$('sim-'+c).checked=!!o[c];
  setNira(['0','1','2'].includes(String(o.nira))?o.nira:0);
  $('sim-enemy-details').open=!val('preset');
  return true;
 }catch{return false}
}

/* ── Cartes en vol : la carte quitte sa place d'origine et vient se caler dans son emplacement ── */
const layer=el('div',{class:'sim-layer','aria-hidden':'true',popover:'manual'}),stage=el('div',{class:'sim-stage'});
layer.append(stage);doc.querySelector('.sim-page').append(layer);
function showLayer(){
 // Même largeur que le panneau du build : les cartes copiées gardent la mise en page de leur emplacement.
 stage.style.width=doc.querySelector('.sim-build').clientWidth+'px';
 try{if(!layer.matches(':popover-open'))layer.showPopover()}catch{}
 layer.classList.add('is-on');
}
function hideLayer(){
 if(flying.size||drag||stage.childNodes.length)return;
 try{if(layer.matches(':popover-open'))layer.hidePopover()}catch{}
 layer.classList.remove('is-on');
}
function copyOf(node,rect){
 const n=node.cloneNode(true);
 for(const x of [n,...n.querySelectorAll('*')])for(const a of ['data-fk','data-key','tabindex','role','aria-label','aria-haspopup','aria-pressed'])x.removeAttribute(a);
 n.classList.remove('is-flying','is-lifted','is-selected','is-drop','is-target');n.classList.add('sim-copy');
 n.style.cssText='left:0;top:0;width:'+rect.width+'px;height:'+rect.height+'px';
 return n;
}
/** Ressort amorti échantillonné en images clés. Lâchée avec élan, la carte garde sa vitesse et dépasse à peine sa cible. */
const FLIGHT=420;
function springPath(dx,dy,scale,v){
 const w=20,z=v?.84:1,wd=w*Math.sqrt(1-z*z),out=[],N=28;
 const pos=(x0,v0,t)=>z===1?(x0+(v0+w*x0)*t)*Math.exp(-w*t):Math.exp(-z*w*t)*(x0*Math.cos(wd*t)+(v0+z*w*x0)/wd*Math.sin(wd*t));
 for(let i=0;i<=N;i++){const t=i/N*FLIGHT/1000;out.push(i===N?[0,0,1]:[pos(dx,v?.x||0,t),pos(dy,v?.y||0,t),1+(scale-1)*(1+w*t)*Math.exp(-w*t)])}
 return out;
}
const at=(cx,cy,w,h,s)=>'translate3d('+(cx-w/2)+'px,'+(cy-h/2)+'px,0) scale('+s+')';
function fly(key,source){
 const card=slotEl(key);if(!card||!source)return;
 flying.get(key)?.();
 if(reduced()||!card.animate){card.animate?.([{opacity:.4},{opacity:1}],{duration:160,easing:'ease-out'});return}
 const to=card.getBoundingClientRect(),from=source.rect;if(!to.width||!from.width)return;
 const cx=to.left+to.width/2,cy=to.top+to.height/2,path=springPath(from.left+from.width/2-cx,from.top+from.height/2-cy,from.width/to.width,source.velocity);
 const next=copyOf(card,to),prev=copyOf(source.node,from),lock=el('span',{class:'sim-lock'});
 lock.style.cssText='left:'+to.left+'px;top:'+to.top+'px;width:'+to.width+'px;height:'+to.height+'px';
 card.classList.add('is-flying');showLayer();stage.append(next,prev,lock);
 const main=next.animate(path.map(([x,y,s])=>({transform:at(cx+x,cy+y,to.width,to.height,s)})),{duration:FLIGHT,easing:'linear',fill:'both'});
 const ratio=to.width/from.width;
 prev.animate(path.map(([x,y,s])=>({transform:at(cx+x,cy+y,from.width,from.height,s*ratio)})),{duration:FLIGHT,easing:'linear',fill:'both'});
 prev.animate([{opacity:1},{opacity:0}],{duration:140,easing:'ease-out',fill:'both'});
 // Le cadre doré se resserre sur la carte au moment où elle se cale.
 lock.animate([{opacity:0,transform:'scale(1.16)'},{opacity:1,transform:'scale(1)',offset:.55},{opacity:0,transform:'scale(1)'}],{duration:420,delay:170,easing:'cubic-bezier(.23,1,.32,1)',fill:'both'});
 let done=false;
 const land=()=>{
  if(done)return;done=true;if(flying.get(key)===land)flying.delete(key);
  slotEl(key)?.classList.remove('is-flying');next.remove();prev.remove();
  if(flying.size||lock.getAnimations().every(a=>a.playState!=='running')){lock.remove();hideLayer()}
  else Promise.allSettled(lock.getAnimations().map(a=>a.finished)).then(()=>{lock.remove();hideLayer()});
 };
 flying.set(key,land);main.finished.then(land,land);
}
function landAll(){for(const land of [...flying.values()])land();for(const n of stage.querySelectorAll('.sim-lock'))n.remove();hideLayer()}
window.addEventListener('scroll',()=>{if(!drag&&flying.size)landAll()},{passive:true});

/* ── Glisser : souris dès quelques pixels, doigt après un appui long (le défilement reste normal) ── */
const HOLD=240,SLOP=6,EDGE=84;
let press=null,drag=null;
const itemFrom=t=>(t.getAttribute('data-kind')==='arcane'?arcByEn:modByEn).get(t.getAttribute('data-en'))||null;
const inside=(r,x,y,m=0)=>x>=r.left-m&&x<=r.right+m&&y>=r.top-m&&y<=r.bottom+m;
function onDown(e){
 if(e.button!==0||!e.isPrimary||drag)return;
 const node=e.target.closest('.sim-tile,.sim-slot'),key=node?.getAttribute('data-key');
 if(!node||(key&&!cardAt(key)))return;
 endPress();
 press={node,key,card:key?cardAt(key):itemFrom(node),id:e.pointerId,touch:e.pointerType!=='mouse',x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY};
 if(press.touch)press.timer=setTimeout(lift,HOLD);
 doc.addEventListener('pointermove',onMove);doc.addEventListener('pointerup',onUp);doc.addEventListener('pointercancel',onCancel);
}
function endPress(){
 if(press)clearTimeout(press.timer);press=null;
 doc.removeEventListener('pointermove',onMove);doc.removeEventListener('pointerup',onUp);doc.removeEventListener('pointercancel',onCancel);
}
function onMove(e){
 if(!press||e.pointerId!==press.id)return;
 press.x=e.clientX;press.y=e.clientY;
 if(drag){drag.trail.push([e.clientX,e.clientY,performance.now()]);if(drag.trail.length>12)drag.trail.shift();return}
 if(Math.hypot(press.x-press.x0,press.y-press.y0)<(press.touch?10:SLOP))return;
 if(press.touch)endPress();else lift();
}
function lift(){
 const p=press;if(!p||!p.node.isConnected){endPress();return}
 landAll();
 const rect=p.node.getBoundingClientRect(),ghost=copyOf(p.node,rect),hold=el('div',{class:'sim-ghost'},ghost);
 drag={...p,rect,hold,dx:p.x0-rect.left,dy:p.y0-rect.top,over:null,trail:[[p.x,p.y,performance.now()]]};
 showLayer();stage.append(hold);
 p.node.classList.add('is-lifted');doc.documentElement.classList.add('sim-dragging');
 for(const s of doc.querySelectorAll('.sim-slot[data-key]'))s.classList.toggle('is-target',accepts(s.getAttribute('data-key')));
 if(p.key)$('sim-library').classList.add('is-bin');
 follow();requestAnimationFrame(()=>hold.classList.add('is-up'));
}
const accepts=key=>!!drag&&(drag.key?canSwap(drag.key,key):fits(drag.card,key));
/** Une image du glissement : défilement près des bords, carte collée au pointeur, cible survolée. */
function follow(){
 if(!drag)return;
 const {x,y,y0}=press,h=window.innerHeight,pull=y<EDGE&&y<y0-12?-(EDGE-y):y>h-EDGE&&y>y0+12?y-(h-EDGE):0;
 if(pull)window.scrollBy({top:pull/EDGE*18,behavior:'instant'});
 drag.hold.style.transform='translate3d('+(x-drag.dx)+'px,'+(y-drag.dy)+'px,0)';
 const slots=[...doc.querySelectorAll('.sim-slot[data-key]')].filter(s=>accepts(s.getAttribute('data-key')));
 const hit=slots.find(s=>inside(s.getBoundingClientRect(),x,y))||slots.find(s=>inside(s.getBoundingClientRect(),x,y,7));
 const over=hit?hit.getAttribute('data-key'):drag.key&&inside($('sim-library').getBoundingClientRect(),x,y)?'bin':null;
 if(over!==drag.over){
  drag.over=over;
  for(const s of doc.querySelectorAll('.sim-slot[data-key]'))s.classList.toggle('is-drop',s===hit);
  $('sim-library').classList.toggle('is-drop',over==='bin');
 }
 drag.raf=requestAnimationFrame(follow);
}
function velocity(){
 const now=performance.now(),t=drag.trail.filter(p=>now-p[2]<90);if(t.length<2)return {x:0,y:0};
 const a=t[0],b=t[t.length-1],dt=Math.max(8,b[2]-a[2])/1000,cap=v=>Math.max(-1800,Math.min(1800,v));
 return {x:cap((b[0]-a[0])/dt),y:cap((b[1]-a[1])/dt)};
}
function drop(cancel){
 const d=drag,source={rect:d.hold.firstChild.getBoundingClientRect(),node:d.hold.firstChild,velocity:velocity()};
 cancelAnimationFrame(d.raf);endPress();drag=null;
 doc.documentElement.classList.remove('sim-dragging');$('sim-library').classList.remove('is-bin','is-drop');
 for(const s of doc.querySelectorAll('.sim-slot[data-key]'))s.classList.remove('is-target','is-drop');
 // Le clic qui suit un glissement ne doit ni ouvrir la fenêtre ni poser le mod une seconde fois.
 const mute=e=>{e.stopPropagation();e.preventDefault()};
 doc.addEventListener('click',mute,true);setTimeout(()=>doc.removeEventListener('click',mute,true),60);
 const over=cancel?null:d.over;
 if(over==='bin'){
  d.node.classList.remove('is-lifted');removeFrom(d.key);
  const gone=d.hold.animate?.([{opacity:1},{opacity:0}],{duration:140,easing:'ease-out',fill:'both'});
  const end=()=>{d.hold.remove();hideLayer()};gone?gone.finished.then(end,end):end();return;
 }
 if(over){
  d.hold.remove();
  if(d.key){say('');swap(d.key,over,source,'slot:'+over)}else place(d.card,over,source);
  hideLayer();return;
 }
 // Lâchée ailleurs : la carte retourne d'où elle vient.
 const end=()=>{d.hold.remove();d.node.classList.remove('is-lifted');hideLayer()};
 const home=d.node.getBoundingClientRect();
 if(reduced()||!d.hold.animate){end();return}
 d.hold.classList.remove('is-up');
 const back=springPath(source.rect.left-home.left,source.rect.top-home.top,1,source.velocity);
 d.hold.animate(back.map(([x,y])=>({transform:'translate3d('+(home.left+x)+'px,'+(home.top+y)+'px,0)'})),{duration:FLIGHT,easing:'linear',fill:'both'}).finished.then(end,end);
}
function onUp(e){if(!press||e.pointerId!==press.id)return;if(drag)drop(false);else endPress()}
function onCancel(e){if(!press||e.pointerId!==press.id)return;if(drag)drop(true);else endPress()}
doc.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){e.preventDefault();e.stopPropagation();drop(true)}},true);
window.addEventListener('blur',()=>{if(drag)drop(true)});

/* ── Événements ── */
// event.detail vaut 0 pour une activation au clavier : la pose est alors immédiate, sans vol.
function onActivate(box,selector,fn){
 box.addEventListener('click',e=>{const t=e.target.closest(selector);if(t&&box.contains(t))fn(t,e.detail>0)});
 box.addEventListener('keydown',e=>{if((e.key!=='Enter'&&e.key!==' ')||!e.target.matches?.(selector))return;e.preventDefault();fn(e.target,false)});
}
for(const id of ['sim-aux','sim-slots','sim-lib']){
 const box=$(id);
 box.addEventListener('pointerdown',onDown);
 // Pendant un glissement au doigt, la page ne défile pas et le menu contextuel ne s'ouvre pas.
 box.addEventListener('touchmove',e=>{if(drag&&e.cancelable)e.preventDefault()},{passive:false});
 box.addEventListener('contextmenu',e=>{if(press?.touch||drag)e.preventDefault()});
}
for(const id of ['sim-aux','sim-slots']){
 onActivate($(id),'.sim-slot',t=>openPicker(t.getAttribute('data-key')));
 $(id).addEventListener('keydown',e=>{
  const key=e.target.matches?.('.sim-slot')?e.target.getAttribute('data-key'):null;if(!key||!cardAt(key))return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeFrom(key);return}
  const dir=e.shiftKey?{ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key]:0,to=dir&&KEYS.includes(key)?KEYS[KEYS.indexOf(key)+dir]:null;
  if(!dir)return;e.preventDefault();
  if(to&&canSwap(key,to))swap(key,to,null,'slot:'+to);
 });
}
onActivate($('sim-lib'),'.sim-tile',(t,pointer)=>{const item=itemFrom(t);if(item)pickFromLibrary(item,t.getAttribute('data-kind'),pointer?sourceOf(t):null)});
onActivate($('sim-pick-list'),'.sim-tile',(t,pointer)=>{const item=itemFrom(t);if(item)chooseInPicker(item,pointer?sourceOf(t):null)});
$('sim-pick-close').append(icon('close'));
$('sim-pick-close').addEventListener('click',closePicker);
$('sim-pick-riven').addEventListener('click',rivenInPicker);
picker.addEventListener('cancel',e=>{if(e.target!==picker)return;e.preventDefault();closePicker()});
picker.addEventListener('close',()=>{if(state.sel)closePicker()});
picker.addEventListener('click',e=>{if(e.target===picker)closePicker()});

for(const [prefix,view] of [['lib',state.lib],['pick',state.pick]]){
 const render=()=>prefix==='lib'?renderLibrary():renderPicker();
 for(const [value,label] of CATS){
  const id='sim-'+prefix+'-cat-'+value,input=el('input',{type:'radio',name:'sim-'+prefix+'-cat',id,value});
  input.addEventListener('change',()=>{view.cat=value;render()});
  $('sim-'+prefix+'-cats').append(el('label',{class:'sim-chip',for:id},[input,el('span',{text:label})]));
 }
 $('sim-'+prefix+'-search').addEventListener('input',e=>{view.query=e.target.value;render()});
}
$('sim-pick-search').addEventListener('keydown',e=>{
 if(e.key!=='Enter')return;e.preventDefault();
 const first=state.pick.query.trim()?$('sim-pick-list').querySelector('.sim-tile'):null;
 if(first)chooseInPicker(itemFrom(first),null);
});
for(const [value,label] of Object.entries(KIND_LABELS)){
 const id='sim-lib-kind-'+value,input=el('input',{type:'radio',name:'sim-lib-kind',id,value});
 input.addEventListener('change',()=>{state.lib.kind=value;state.lib.query='';state.lib.pol='';$('sim-lib-search').value='';renderLibrary()});
 $('sim-lib-kinds').append(el('label',{class:'sim-chip',for:id},[input,el('span',{text:label})]));
}
$('sim-riven-add').addEventListener('click',addRiven);
$('sim-crit-add').addEventListener('click',()=>{
 const key=$('sim-crit-slot').value;if(!KEYS.includes(key))return;
 putRiven(key,['critChance','critDamage'].map(stat=>({stat,value:averageRoll(stat)})));
 refresh();$('sim-crit-chance').focus({preventScroll:true});
});
$('sim-crit-open').addEventListener('click',()=>{const k=rivenKey();if(k)openPicker(k)});
$('sim-crit-chance').addEventListener('input',e=>setRivenLine('critChance',e.target.value));
$('sim-crit-damage').addEventListener('input',e=>setRivenLine('critDamage',e.target.value));
for(const ex of E.EXAMPLES){
 const b=el('button',{type:'button',class:'back-button sim-btn',text:ex.label});
 b.addEventListener('click',()=>applyExample(ex));
 $('sim-examples').append(b);
}
$('sim-clear').addEventListener('click',()=>{state.slots={};state.sel=null;say('');refresh()});
$('sim-search').addEventListener('input',()=>{fillWeapons();renderWeapon();renderAttacks();refresh()});
$('sim-weapon').addEventListener('change',e=>{state.weapon=e.target.value;state.attack='a0';pruneSlots();renderWeapon();renderAttacks();refresh()});
// Modifier une valeur de base repasse la cible en « Personnalisée » avant de recalculer.
for(const f of fields){
 if(f==='preset')continue;
 $('sim-'+f).addEventListener('input',()=>{if(ENEMY_BASE.includes(f))set('preset','');update()});
}
for(const c of checks)$('sim-'+c).addEventListener('change',update);
for(const c of doc.querySelectorAll('input[name="sim-nira"]'))c.addEventListener('change',update);
$('sim-preset').addEventListener('change',e=>{applyPreset(e.target.value);update()});
$('sim-share').addEventListener('click',async()=>{
 saveHash();
 try{await navigator.clipboard.writeText(location.href);$('sim-share-note').textContent='Lien copié : il recharge exactement ce build.'}
 catch{$('sim-share-note').textContent='Copie impossible ici : copie l’adresse de la page, elle contient le build.'}
});
$('sim-reset').addEventListener('click',()=>{
 state.slots={};state.sel=null;
 for(const f of fields)set(f,DEFAULTS[f]);
 for(const c of checks)$('sim-'+c).checked=false;
 setNira(0);applyPreset('');$('sim-share-note').textContent='';say('');refresh();
});

/* ── Démarrage : lien partagé, sinon le premier exemple ── */
const toCalc=location.hash==='#calcul';
if(loadHash()){fillWeapons();renderWeapon();renderAttacks();refresh()}
else{state.weapon=weapons[0]?.id||'';fillWeapons();if(E.EXAMPLES[0])applyExample(E.EXAMPLES[0]);else{renderWeapon();renderAttacks();refresh()}}
/* ── Mes builds ── */
const buildsBox=$('mes-builds');
if(buildsBox&&window.CodexSimBuilds&&last)builds=window.CodexSimBuilds.mount({box:buildsBox,key:'codex-sim-melee-builds-v1',get:snapshot,
 set(o){if(!restore(o))return false;state.sel=null;$('sim-search').value='';say('');fillWeapons();renderWeapon();renderAttacks();refresh();return true},
 describe(){const {r,input}=last;return {name:input._weapon.name+' · '+attackLabel(input._attack),info:'Dégât moyen '+fmt(r.vsEnemy.average)+' · combo ×'+r.combo.effective+' · '+targetName(r.enemy)}}
});
// L'adresse devient aussitôt celle du build : on va donc soi-même à l'ancre demandée.
if(toCalc)requestAnimationFrame(()=>$('calcul').scrollIntoView());
})();
