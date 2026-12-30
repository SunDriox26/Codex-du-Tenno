/* Simulateur de slam, interface. Dépend de CodexSlamEngine, CodexSimEngine, CodexModTools, CODEX_BUILD_DATA, CODEX_CRIT_MODES, CODEX_WEAPON_DAMAGE. */
(function(){
'use strict';
const doc=document,$=id=>doc.getElementById(id),E=window.CodexSimEngine,S=window.CodexSlamEngine,T=window.CodexModTools;
if(!E||!S||!T||!$('slam-out'))return;
const data=window.CODEX_BUILD_DATA||{},damage=window.CODEX_WEAPON_DAMAGE||{},modes=window.CODEX_CRIT_MODES?.modes||{};
const fmt=(n,d=0)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:d});
const signed=(n,d=1)=>(n>0?'+':'')+fmt(n,d);
const flat=s=>String(s??'').replace(/\s*\n\s*/g,' ').trim();
const el=(tag,props={},kids=[])=>{
 const n=doc.createElement(tag);
 for(const [k,v] of Object.entries(props)){if(v==null||v===false)continue;if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else n.setAttribute(k,v===true?'':v)}
 for(const c of [].concat(kids))if(c!=null&&c!==false)n.append(c);
 return n;
};
// Un rôle = une couleur, la même dans les mods, les bonus, les critiques et le calcul (voir slam-v54.css).
const ROLE_OF_CATEGORY={slam:'slam',damage:'damage',crit:'crit',element:'element',physical:'element',combo:'combo',faction:'power'};
const ROLE_OF_FX={critChance:'crit',critDamage:'crit',flatChance:'crit',flatDamage:'crit',element:'element',physical:'element',damage:'damage'};
const ROLE_OF_BONUS={crescendo:'combo',hatred:'slam',anguish:'slam',dynaChance:'crit',dynaDamage:'crit'};
const bonusRole=(id,b)=>ROLE_OF_BONUS[id]||ROLE_OF_FX[b.fx?.[0].k]||'power';
const picture=src=>{
 if(!/^(https:\/\/|images\/)/.test(src||''))return null;
 const img=el('img',{src,alt:'',decoding:'async',loading:'lazy',referrerpolicy:'no-referrer'});
 img.addEventListener('error',()=>img.remove());return img;
};
// Dessin de chaque rôle, visible quand l'illustration du mod manque.
const ROLE_ICONS={riven:'M12 2.5 18.5 12 12 21.5 5.5 12ZM12 8l2.6 4-2.6 4-2.6-4Z',crit:'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 2v6M12 16v6M2 12h6M16 12h6',damage:'M20 4l-1 5-9 9-4-4 9-9ZM5 13l6 6M7.5 16.5 4 20',
 element:'M12 3c4 4.5 6 7.300 6 11a6 6 0 0 1-12 0c0-2 1-3.700 2.500-5 .5 1.500 1.200 2.200 2 2.500C10.200 8.500 10.500 6 12 3Z',slam:'M12 3v11M7.500 9.500 12 14l4.500-4.500M3 19h18M5.500 15 3 19M18.500 15l2.500 4',combo:'M6 12l6-6 6 6M6 19l6-6 6 6',power:'M12 3l8 4.500v9L12 21l-8-4.500v-9Z'};
const roleIcon=role=>{
 if(!ROLE_ICONS[role])return null;
 const ns='http://www.w3.org/2000/svg',svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d',ROLE_ICONS[role]);svg.append(path);return svg;
};
const byName=(a,b)=>a.name.localeCompare(b.name,'fr');
const weapons=(data.equipment||[]).filter(w=>w.type==='Arme de mêlée'&&S.heavySlam(w.id,damage,modes)).sort(byName);
const melee=(data.mods||[]).filter(m=>m.type==='MELEE').sort(byName),modByEn=new Map(melee.map(m=>[m.en,m]));
const families=[...new Set((data.equipment||[]).filter(x=>x.type==='Warframe').map(x=>x.family))].sort((a,b)=>a.localeCompare(b,'fr'));
const RIVEN='riven',SLOTS=8,LINES=4;
// L'exemple reprend le tableur de Nony.
const EXAMPLE={w:'Hate',evo:0,form:false,evobase:false,mods:['Galvanized Steel','Primed Pressure Point','Blood Rush','Seismic Wave',RIVEN,'Focus Energy','North Wind','Primed Fever Strike'],
 riven:[['damage',160],['',''],['',''],['','']],combo:12,frame:'Revenant',helminth:'xata',own:true,strength:349,violet:0,violettau:3,energy:true,
 bonus:['crescendo','tenacious','hatred','anguish'],augs:{},enemy:'thrax-centurion',level:9999,sp:true,auras:1,layer:0,faction:'',baseLevel:1,health:0,shield:0,armor:0,overguard:0};
const BASE=['faction','baseLevel','health','shield','armor','overguard'];
const preset=()=>S.TARGETS.find(e=>e.id===state.enemy);
const applyPreset=s=>{const p=S.TARGETS.find(e=>e.id===s.enemy);if(p)for(const k of BASE)s[k]=p[k]};
applyPreset(EXAMPLE);
let state=structuredClone(EXAMPLE),last=null,builds=null;
const weapon=()=>weapons.find(w=>w.en===state.w)||weapons[0];

/* ── Lien partageable : tout le réglage est dans l'adresse ── */
function load(){
 const m=/^#s=(.+)$/.exec(location.hash);if(!m)return;
 try{restore(JSON.parse(decodeURIComponent(m[1])))}catch{state=structuredClone(EXAMPLE)}
}
/** Applique un réglage enregistré ou partagé. Ce qui manque ou n'existe plus reprend la valeur de l'exemple. */
function restore(o){
  state=structuredClone(EXAMPLE);o=structuredClone(o);
  for(const [k,v] of Object.entries(EXAMPLE))if(k in o&&typeof o[k]===typeof v&&Array.isArray(o[k])===Array.isArray(v))state[k]=o[k];
  if(!weapons.some(w=>w.en===state.w))state.w=EXAMPLE.w;
  state.mods=Array.from({length:SLOTS},(_,i)=>state.mods[i]===RIVEN||modByEn.has(state.mods[i])?state.mods[i]:'');
  state.riven=Array.from({length:LINES},(_,i)=>{const l=state.riven[i];return Array.isArray(l)&&S.RIVEN_STATS.includes(l[0])?[l[0],l[1]]:['','']});
  state.bonus=state.bonus.filter(id=>Object.hasOwn(S.BONUSES,id));
  state.augs=Object.fromEntries(Object.entries(state.augs||{}).filter(([id,n])=>Object.hasOwn(S.AUGMENTS,id)&&Number(n)>0));
  if(!families.includes(state.frame))state.frame='';
  if(!Object.hasOwn(S.POWERS,state.helminth))state.helminth='';
  // Une cible connue reprend sa fiche ; sinon les valeurs du lien sont gardées.
  if(preset())applyPreset(state);else state.enemy='';
  if(!Object.hasOwn(E.FACTIONS,state.faction))state.faction=EXAMPLE.faction;
}
const save=()=>{try{history.replaceState(null,'','#s='+encodeURIComponent(JSON.stringify(state)))}catch{}};

/* ── Lecture des réglages ── */
const rivenStats=()=>state.riven.filter(([k,v])=>k&&v!==''&&Number(String(v).replace(',','.'))).map(([stat,value])=>({stat,value}));
const slotOf=v=>{if(v===RIVEN)return {riven:rivenStats()};const mod=modByEn.get(v);return mod?{mod,rank:mod.max,stacks:E.maxStacks(mod)}:null};
function readInput(){
 const w=weapon(),inc=S.incarnon(w.en),n=v=>Number(String(v).replace(',','.'))||0;
 return {attack:S.heavySlam(w.id,damage,modes),weaponClass:w.class,slots:state.mods.map(slotOf),combo:n(state.combo),comboMax:E.comboMax(w),comboStep:E.comboStep(w),
  shards:{violet:n(state.violet),violetTau:n(state.violettau),energyOver500:state.energy},family:state.frame,ownActive:state.own,helminth:state.helminth,strength:state.strength,
  bonus:Object.fromEntries(state.bonus.map(id=>[id,true])),augments:state.augs,
  evo:inc?.evo[state.evo]||null,evoBase:inc&&state.evobase?inc.base:0,form:!!inc&&state.form,
  enemy:{...Object.fromEntries(BASE.map(k=>[k,state[k]])),level:n(state.level)||1,steelPath:state.sp},auras:n(state.auras),factor:S.THRAX_FACTOR};
}

/* ── Champs ── */
const options=(select,list,value)=>{select.textContent='';for(const [v,text] of list)select.append(el('option',{value:v,text}));select.value=String(value);if(select.selectedIndex<0)select.selectedIndex=0};
const slotName=v=>v===RIVEN?'Riven':modByEn.get(v)?.name||'';
const modText=mod=>E.modLines(mod,mod.max).filter(l=>l.fx).map(l=>flat(l.fr)).join(' · ');
let useful=[];
function renderSlots(){
 useful=S.usefulMods(T.released(melee),weapon());
 state.mods=state.mods.map(v=>v===RIVEN||useful.some(m=>m.en===v)?v:'');
 const box=$('slam-slots');box.textContent='';
 state.mods.forEach((v,i)=>{
  const open=el('button',{type:'button',id:'slam-slot-'+i,class:'slam-slot-open','aria-haspopup':'dialog','aria-describedby':'slam-slot-note-'+i});
  open.addEventListener('click',()=>openPicker(i));
  box.append(el('div',{class:'slam-slot'},[el('span',{class:'slam-slot-art','aria-hidden':'true'}),el('span',{class:'slam-slot-head'},['Emplacement '+(i+1),el('span',{class:'slam-slot-kind'})]),open,el('small',{id:'slam-slot-note-'+i})]));
 });
}

/* ── Fenêtre de choix d'un mod ── */
const picker=$('slam-picker'),view={slot:-1,cat:'all',query:'',pol:'',sort:'name'},bar=T.bar($('slam-pick-tools'),view,()=>renderPicker());
const conflictAt=(mod,i)=>state.mods.findIndex((v,j)=>j!==i&&modByEn.has(v)&&v!==mod.en&&E.conflicts(modByEn.get(v),mod));
function tile(mod){
 const at=state.mods.indexOf(mod.en),clash=at<0?conflictAt(mod,view.slot):-1,role=ROLE_OF_CATEGORY[E.category(mod)]||'';
 const text=at>=0?'Équipé, emplacement\u00a0'+(at+1):clash>=0?'Remplace '+slotName(state.mods[clash]):'';
 const b=el('button',{type:'button',class:'sim-tile slam-tile'+(at>=0?' is-on':''),'data-en':mod.en,'data-role':role,'aria-pressed':String(at>=0)},[
  el('span',{class:'sim-art is-full','aria-hidden':'true'},[roleIcon(role),picture(T.art(mod))]),
  el('span',{class:'sim-tile-body'},[el('span',{class:'sim-tile-name',text:mod.name}),el('span',{class:'sim-tile-fx',text:modText(mod)}),text?el('span',{class:'sim-tile-state',text}):null])]);
 return b;
}
function renderPicker(){
 const cats=[['all','Tous'],...E.CATEGORY_ORDER.filter(c=>useful.some(m=>E.category(m)===c)).map(c=>[c,E.CATEGORY_LABELS[c]])],q=view.query.trim(),box=$('slam-pick-cats');
 if(!cats.some(([c])=>c===view.cat))view.cat='all';
 if(box.dataset.cats!==cats.join()){
  box.dataset.cats=cats.join();box.textContent='';
  for(const [value,label] of cats){
   const input=el('input',{type:'radio',name:'slam-pick-cat',id:'slam-pick-cat-'+value,value});
   input.addEventListener('change',()=>{view.cat=value;renderPicker()});
   box.append(el('label',{class:'sim-chip',for:input.id},[input,el('span',{text:label})]));
  }
 }
 for(const c of box.querySelectorAll('input'))c.checked=c.value===view.cat;
 const pool=view.cat==='all'?useful:useful.filter(m=>E.category(m)===view.cat);
 const sort=bar.sync(useful,T.filter(pool,{query:q}),false),list=T.filter(pool,{query:q,pol:view.pol,sort});
 $('slam-pick-note').textContent=T.count(list,q);
 const out=$('slam-pick-list');out.textContent='';
 if(list.length)out.append(...list.map(tile));
 else out.append(el('p',{class:'sim-lib-empty',text:'Aucun résultat. Essaie un autre mot, une autre catégorie, ou retire le filtre de polarité.'}));
 const have=state.mods[view.slot];
 $('slam-pick-riven').hidden=have===RIVEN;$('slam-pick-riven').textContent=state.mods.includes(RIVEN)?'Déplacer le Riven ici':'Mettre le Riven ici';
 $('slam-pick-clear').hidden=!have;
}
function openPicker(i){
 Object.assign(view,{slot:i,cat:'all',query:'',pol:''});$('slam-pick-search').value='';
 $('slam-h-pick').textContent='Emplacement '+(i+1)+(state.mods[i]?' : '+slotName(state.mods[i]):'');
 renderPicker();picker.showModal();$('slam-pick-body').scrollTop=0;T.anchor(picker,$('slam-slot-'+i).parentElement);
 // Au doigt, on n'ouvre pas le clavier virtuel d'office : il cacherait la liste.
 (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches?$('slam-pick-search'):$('slam-h-pick')).focus({preventScroll:true});
}
/** Met v dans l'emplacement ouvert. Déjà posé ailleurs : les deux échangent leur place. Un mod incompatible laisse la sienne. */
function choose(v){
 const i=view.slot,at=v?state.mods.indexOf(v):-1,mod=modByEn.get(v);
 if(at>=0)[state.mods[at],state.mods[i]]=[state.mods[i],v];
 else{if(mod)for(let j;(j=conflictAt(mod,i))>=0;)state.mods[j]='';state.mods[i]=v}
 picker.close();update();$('slam-slot-'+i).focus({preventScroll:true});
}
$('slam-pick-list').addEventListener('click',e=>{const b=e.target.closest('.sim-tile');if(b)choose(b.dataset.en)});
$('slam-pick-riven').addEventListener('click',()=>choose(RIVEN));
$('slam-pick-clear').addEventListener('click',()=>choose(''));
$('slam-pick-close').addEventListener('click',()=>picker.close());
picker.addEventListener('click',e=>{if(e.target===picker)picker.close()});
$('slam-pick-search').addEventListener('input',e=>{view.query=e.target.value;renderPicker()});
$('slam-pick-search').addEventListener('keydown',e=>{
 if(e.key!=='Enter')return;e.preventDefault();
 const first=view.query.trim()?$('slam-pick-list').querySelector('.sim-tile'):null;if(first)choose(first.dataset.en);
});
function renderRiven(){
 const box=$('slam-riven-lines');box.textContent='';
 state.riven.forEach((line,i)=>{
  const s=el('select',{'aria-label':'Ligne '+(i+1)+' du Riven'}),v=el('input',{type:'number',step:'0.1','aria-label':'Valeur de la ligne '+(i+1)});
  options(s,[['','Aucune'],...S.RIVEN_STATS.map(k=>[k,E.RIVEN_STATS[k].label+(E.RIVEN_STATS[k].unit?' ('+E.RIVEN_STATS[k].unit+')':'')])],line[0]);v.value=line[1];
  s.addEventListener('change',()=>{line[0]=s.value;update()});v.addEventListener('input',()=>{line[1]=v.value;update()});
  box.append(el('div',{class:'slam-riven-line'},[s,v,el('small',{id:'slam-riven-range-'+i})]));
 });
}
// Crescendo et le combo vont ensemble : coché, le combo est au maximum ; un combo plus bas le décoche.
const maxCombo=()=>{state.combo=E.comboMax(weapon());$('slam-combo').value=String(state.combo)};
function renderWeapon(){
 const w=weapon(),a=S.heavySlam(w.id,damage,modes),inc=S.incarnon(w.en);
 if(!inc?.evo[state.evo])state.evo=inc?.evo.length?0:-1;
 const art=$('slam-weapon-art');art.textContent='';const img=picture(w.image);if(img)art.append(img);
 $('slam-evo-label').hidden=!inc?.evo.length;$('slam-inc').hidden=!inc;
 if(inc?.evo.length)options($('slam-evo'),[[-1,'Aucune'],...inc.evo.map((e,i)=>[i,[e.chance?'+'+fmt(e.chance)+' % critique':'',e.multiplier?'+'+fmt(e.multiplier,1)+' multi. critique':''].filter(Boolean).join(', ')+' ('+e.label+')'])],state.evo);
 $('slam-evobase').closest('label').hidden=!inc?.base;
 if(inc?.base)$('slam-evobase-text').textContent='Évolution II : +'+inc.base+' dégâts de base (effet sur le slam lourd à confirmer en jeu)';
 $('slam-weapon-note').textContent='Slam lourd : '+fmt(Object.values(a.damage).reduce((n,v)=>n+v,0))+' dégâts ('+Object.keys(a.damage).map(k=>E.TYPE_LABELS[k]||k).join(', ')+') · critique '+fmt(a.chance,1)+' % ×'+fmt(a.multiplier,2)+(a.radius?' · portée '+fmt(a.radius,1)+' m':'');
 options($('slam-combo'),Array.from({length:E.comboMax(w)},(_,i)=>[i+1,'×'+(i+1)]),Math.min(state.combo,E.comboMax(w)));
 state.combo=Number($('slam-combo').value);
 if(state.bonus.includes('crescendo'))maxCombo();
}
const fxText=(f,s)=>{
 const v=f.fixed?f.v:f.v*s;
 return {damage:'+'+fmt(v,1)+' % de dégâts, additif aux mods',final:'dégâts ×'+fmt(1+v/100,2),faction:'+'+fmt(v,1)+' % de dégâts finaux',element:'+'+fmt(v,1)+' % '+(E.TYPE_LABELS[f.t]||f.t),
  extraHit:'coup supplémentaire de '+fmt(v,1)+' % en '+(E.TYPE_LABELS[f.t]||f.t),critChance:'+'+fmt(v,1)+' % de chance critique, additif aux mods',critDamage:'+'+fmt(v,1)+' % de dégâts critiques, additif aux mods',
  flatChance:'+'+fmt(v,1)+' points de chance critique',flatDamage:'+'+fmt(v,2)+' au multiplicateur critique final',
  armor:'−'+fmt(Math.min(100,v),1)+' % d’armure',melee:'+'+fmt(v,1)+' % de dégâts de mêlée, multiplicateur à part',vuln:'+'+fmt(v,1)+' % de dégâts subis par la cible',strength:'+'+fmt(v,1)+' % de puissance'}[f.k];
};
function renderPowers(strength){
 const s=strength/100,own=S.ownPower(state.frame),list=S.helminthPowers(state.frame);
 if(state.helminth&&!list.includes(state.helminth))state.helminth='';
 options($('slam-helminth'),[['','Aucun'],...list.map(id=>{const p=S.POWERS[id];return [id,p.label+' ('+p.family+')']})],state.helminth);
 const row=$('slam-own-row');row.hidden=!own||own==='dynar'||S.replacesOwn(state.frame,state.helminth);
 if(own)$('slam-own-text').textContent=S.POWERS[own].label+' actif : '+S.POWERS[own].fx.map(f=>fxText(f,s)).join(', ');
 const notes=[],h=S.POWERS[state.helminth];
 if(h)notes.push(h.label+' par Helminth : '+h.fx.map(f=>fxText({...f,v:h.h},s)).join(', ')+'.');
 if(S.replacesOwn(state.frame,state.helminth))notes.push('Sur '+state.frame+', ce pouvoir remplace '+S.POWERS[own].label+' : les deux ne se cumulent pas.');
 if(own==='dynar')notes.push('Coche les bonus Dyna’ plus bas pour Furtivité de Dynar.');
 else if(state.frame&&!own)notes.push(S.augmentsOf(state.frame).length?'Sans mod d’augmentation, aucun pouvoir de '+state.frame+' n’entre dans ce calcul.':'Aucun pouvoir de '+state.frame+' n’entre dans ce calcul.');
 $('slam-power-note').textContent=notes.join(' ');
}
/* ── Mods d'augmentation de la Warframe choisie : « Ash (Ombre de Fumée / +150 % de chance critique) » ── */
function renderAugments(){
 const f=state.frame,ids=S.augmentsOf(f),box=$('slam-augs');box.textContent='';
 $('slam-augs-box').hidden=!f;$('slam-augs-title').textContent='Mods d’augmentation de '+f;
 for(const id of ids){
  const a=S.AUGMENTS[id],c=el('input',{type:'checkbox','data-aug':id}),n=a.count?el('input',{type:'number',min:1,max:a.count[1],step:1,'data-aug-count':id}):null;
  c.checked=!!state.augs[id];if(n)n.value=state.augs[id]||a.count[2];
  const set=()=>{if(c.checked)state.augs[id]=n?Math.min(a.count[1],Math.max(1,Math.round(Number(n.value))||1)):1;else delete state.augs[id];update()};
  c.addEventListener('change',set);n?.addEventListener('input',set);
  box.append(el('div',{},[el('label',{},[c,el('span',{},[el('b',{'data-aug-text':id}),el('small',{text:a.when})])]),n?el('label',{class:'slam-inline'},[a.count[0]+' (max '+a.count[1]+')',n]):null]));
 }
 const note=S.AUGMENT_NOTES[f]||(ids.length?'':'Aucun mod d’augmentation de '+f+' ne renforce ce slam.');
 $('slam-augs-note').textContent=note;$('slam-augs-note').hidden=!note;
}
function syncAugments(given,strength){
 for(const b of doc.querySelectorAll('[data-aug-text]')){
  const id=b.dataset.augText,a=S.AUGMENTS[id],row=b.closest('div'),c=row.querySelector('[data-aug]'),n=row.querySelector('[data-aug-count]');
  const fx=S.augmentFx(id,a.fx[0].k==='strength'?given:strength,n?.value);
  b.textContent=state.frame+' ('+a.label+' / '+fx.map(f=>fxText({...f,fixed:true},1).replace(', additif aux mods','')).join(', ')+')';
  c.disabled=!!a.noOverguard&&Number(state.overguard)>0;c.checked=!c.disabled&&!!state.augs[id];c.closest('label').classList.toggle('is-off',c.disabled);
  if(n)n.closest('label').hidden=!c.checked;
 }
}
const BONUS_GROUPS=[['melee','Arcane de mêlée',S.GROUP_MAX.melee],['warframe','Arcanes de Warframe',S.GROUP_MAX.warframe],['mods','Mods de Warframe et de compagnon'],['other','École et Opérateur'],['power','Pouvoir de Voruna']];
const bonusGroup=b=>b.power?'power':b.group||(/^Mod /.test(b.where)?'mods':'other');
function renderBonus(){
 const box=$('slam-bonus'),lists=new Map();box.textContent='';
 for(const [key,title,max] of BONUS_GROUPS){
  const list=el('div',{class:'slam-bonus-list'});lists.set(key,list);
  box.append(el('fieldset',{class:'slam-bonus-group',id:'slam-group-'+key},[el('legend',{},[title,max?el('span',{class:'slam-count',id:'slam-count-'+key}):null]),list]));
 }
 for(const [id,b] of Object.entries(S.BONUSES)){
  const c=el('input',{type:'checkbox',id:'slam-b-'+id});
  c.addEventListener('change',()=>{
   state.bonus=state.bonus.filter(x=>x!==id);
   if(c.checked){
    // Un seul arcane de mêlée, deux arcanes de Warframe : le plus ancien laisse sa place.
    const same=state.bonus.filter(x=>b.group&&S.BONUSES[x].group===b.group);
    if(b.group&&same.length>=S.GROUP_MAX[b.group])state.bonus=state.bonus.filter(x=>x!==same[0]);
    state.bonus.push(id);
    if(id==='crescendo')maxCombo();
   }
   update();
  });
  lists.get(bonusGroup(b)).append(el('label',{class:'slam-pick','data-role':bonusRole(id,b)},[c,el('span',{},[el('b',{text:b.label}),b.en?el('i',{lang:'en',text:b.en}):null,el('small',{text:(b.group?'':b.where+' : ')+b.text})])]));
 }
}
function syncBonus(){
 const w=weapon();
 $('slam-bonus').querySelector('#slam-group-power').hidden=S.ownPower(state.frame)!=='dynar'; // Furtivité de Dynar ne sert qu'à Voruna
 for(const [id,b] of Object.entries(S.BONUSES)){
  const c=$('slam-b-'+id),off=(b.power&&S.ownPower(state.frame)!==b.power)||(b.classes&&!b.classes.includes(w.class));
  c.disabled=!!off;c.checked=!off&&state.bonus.includes(id);c.closest('label').classList.toggle('is-off',!!off);
 }
 for(const [key,max] of Object.entries(S.GROUP_MAX))$('slam-bonus').querySelector('#slam-count-'+key).textContent=state.bonus.filter(id=>S.BONUSES[id].group===key).length+' sur '+max;
}

/* ── Résultat ── */
const verdict=h=>h.hits===1?el('span',{class:'slam-yes',text:'Tué à coup sûr'}):el('span',{class:'slam-no',text:h.hits==null?'Aucun dégât':'Pas garanti : '+fmt(h.hits)+' slams'});
const table=(caption,head,rows)=>el('table',{class:'slam-table'},[caption?el('caption',{text:caption}):null,el('thead',{},el('tr',{},head.map(t=>el('th',{scope:'col',text:t})))),el('tbody',{},rows)]);
const row=(cells,cls)=>el('tr',{class:cls},cells.map((c,i)=>{const n=el(i?'td':'th',i?{}:{scope:'row'});n.append(c);return n}));
function renderResult(input,r){
 const out=$('slam-out'),en=r.enemy;out.textContent='';
 const target=(preset()?.label||'Cible personnalisée')+' niv. '+fmt(en.level)+(en.steelPath?', Route de l’Acier':'');
 out.append(el('p',{class:'sim-context',text:[weapon().name,'combo ×'+r.combo.effective,target].join(' · ')}));
 // La jauge compare le dégât sûr à la santé effective : le trait marque le seuil à dépasser.
 const gauge=h=>{
  if(!(r.ehp>0))return null;
  const ratio=h.min.damage/r.ehp,scale=Math.max(1,ratio);
  return el('div',{class:'slam-gauge'},[el('div',{class:'slam-gauge-track','aria-hidden':'true'},[el('i',{style:'width:'+(ratio/scale*100).toFixed(2)+'%'}),el('b',{style:'left:'+(100/scale).toFixed(2)+'%'})]),
   el('p',{text:fmt(Math.floor(ratio*1000)/10,1)+' % de la santé effective ('+fmt(r.ehp)+')'})]);
 };
 const hit=(title,h,main,extra)=>el('div',{class:'slam-hit'+(main?' is-main':'')+(h.min.hits===1?' is-sure':'')},[el('h3',{text:title}),el('div',{class:'slam-hit-head'},[el('strong',{text:fmt(h.min.damage)}),verdict(h.min)]),gauge(h),el('p',{class:'slam-hit-extra',text:extra})]);
 out.append(hit('Dégât sûr (minimum), au centre',r.center,true,'moyen '+fmt(r.center.mean.damage)+' · max '+fmt(r.center.max.damage)));
 out.append(hit('Dégât sûr au bout de la portée (×0,7)',r.edge,false,'moyen '+fmt(r.edge.mean.damage)+' · max '+fmt(r.edge.max.damage)));
 if(r.radius)out.append(el('p',{class:'slam-range',text:'Portée du slam : '+fmt(r.radius.base,1)+' m, jusqu’à '+fmt(r.radius.high,1)+' m si tu tombes d’au moins 15 m.'}));
 const chosen=Number(state.auras);
 out.append(table('Tué à coup sûr, selon les Projections Corrosives',['Projections','Santé effective','Centre','Bout'],[0,1,2,3,4].map(n=>{
  const x=n===chosen?r:S.simulate({...input,auras:n}),v=ok=>el('span',{class:ok?'slam-yes':'slam-no',text:ok?'Oui':'Non'});
  return row([n?String(n):'Aucune',fmt(x.ehp),v(x.sure),v(x.sureEdge)],n===chosen?'is-current':null);
 })));
 const lv=n=>n?'niv. '+fmt(n):'aucun';
 const stats=(title,list)=>[el('h3',{class:'slam-stats-title',text:title}),el('dl',{class:'slam-stats'},list.map(([k,v,role])=>el('div',{'data-role':role},[el('dt',{text:k}),el('dd',{text:v})])))];
 out.append(...stats('Stats finales',[
  ['Tué à coup sûr jusqu’au',lv(S.maxLevel(input))],['Au bout, jusqu’au',lv(S.maxLevel(input,true))],
  ['Chance critique',fmt(r.crit.chance,1)+' %','crit'],['Multiplicateur critique','×'+fmt(r.crit.multiplier,3),'crit'],
  ['Multiplicateur de dégâts (hors critique)',fmt(r.damageMultiplier),'damage'],['Puissance de pouvoir',fmt(r.strength,1)+' %','power']
 ]),...stats('Santé de la cible',[['Garde renforcée',fmt(en.overguard)],['Santé',fmt(en.health)],['Armure',fmt(en.armor)+' (−'+fmt(en.dr*100,1)+' %)']]));
 const bar=$('slam-bar');bar.textContent='';bar.classList.toggle('is-sure',r.sure);
 bar.append(el('span',{text:'Dégât sûr '+fmt(r.center.min.damage)}),el('span',{text:r.sure?'Tué à coup sûr':'Pas garanti'}));
 $('slam-live').textContent='Dégât sûr '+fmt(r.center.min.damage)+', '+(r.sure?'tué à coup sûr':'pas garanti');
}

/* ── Critiques ── */
function renderCrit(input,r){
 const box=$('slam-crit'),c=r.crit;box.textContent='';
 box.append(el('p',{class:'slam-crit-head'},[el('strong',{text:fmt(c.chance,1)+' %'}),' de chance critique, multiplicateur ×'+fmt(c.multiplier,3)]));
 const up=c.tiers.find(t=>t.tier!==c.minTier),next=(c.minTier+1)*100-c.chance;
 box.append(el('p',{text:'Chaque tranche de 100 % garantit un palier. Tu as donc toujours au moins le palier '+c.minTier+(up?', et '+fmt(up.probability*100,1)+' % de chance d’atteindre le palier '+up.tier:'')+'. Il manque '+fmt(next,1)+' points pour garantir le palier '+(c.minTier+1)+(c.baseChance?', soit +'+fmt(next/c.baseChance/2*100,1)+' % de chance critique en plus sur un Riven':'')+'. Ton dégât sûr monterait d’un cran.'}));
}
/* Barres de comparaison : même échelle pour le build, chaque autre mod critique et le meilleur Riven. */
const PARTS=[['base','Arme',p=>p.base],['evo','Incarnon',p=>p.evo],['crit','Mods',p=>p.mods],['combo','Combo (Coup de Sang)',p=>p.combo],['riven','Riven',p=>p.riven],['power','Arcanes et pouvoirs fixes',p=>p.flat]];
const TIER_TEXT=t=>t?'palier '+t+' garanti':'aucun palier garanti';
// Paliers garantis gagnés ou perdus par rapport au build.
function renderGauges(now,rows,riven){
 const gain=r=>{const d=r.result.crit.minTier-now.crit.minTier;return r.now?null:el('span',{class:'slam-cmp-gain '+(d>0?'slam-yes':d<0?'slam-no':''),text:d?(d>0?'+':'−')+Math.abs(d)+' palier'+(Math.abs(d)>1?'s':''):'même palier'})};
 const box=$('slam-gauges');box.textContent='';
 const line=(r,main,small,track)=>el('div',{class:'slam-cmp'+(r.now?' is-now':'')},[el('p',{class:'slam-cmp-head'},[el('span',{text:r.name}),el('span',{},[el('strong',{text:main}),' '+small+' ',gain(r)])]),track]);
 const mark=(track,pos)=>{const b=el('b');b.style.left=pos+'%';track.append(b)};
 const track=()=>el('div',{class:'sim-gauge-track','aria-hidden':'true'});
 // Chance critique, graduée par palier.
 const top=Math.max(1,Math.ceil(Math.max(...rows.map(r=>r.result.crit.chance))/100-1e-9)),max=top*100,step=Math.max(1,Math.ceil(top/6));
 const crit=el('div',{class:'slam-chart'});
 for(const r of rows){
  const c=r.result.crit,t=track();let room=c.chance;
  for(const [k,label,of] of PARTS){const v=Math.min(room,Math.max(0,of(c.parts)));if(!(v>0))continue;room-=v;const seg=el('i',{'data-role':k,title:label+' : '+fmt(of(c.parts),1)+' %'});seg.style.width=v/max*100+'%';t.append(seg)}
  for(let n=1;n<top;n++)mark(t,n/top*100);
  crit.append(line(r,fmt(c.chance,1)+' %',TIER_TEXT(c.minTier),t));
 }
 const scale=el('div',{class:'sim-gauge-scale','aria-hidden':'true'});
 for(let n=step;n<=top;n+=step){const s=el('span',{class:n===top?'is-end':null},el('em',{class:'sim-tier-'+Math.min(3,n),text:top>3?String(n):'Palier '+n}));s.style.left=n/top*100+'%';scale.append(s)}
 if(top>3)scale.prepend(el('span',{class:'is-start',text:'Paliers'}));
 const used=PARTS.filter(([,,of])=>rows.some(r=>of(r.result.crit.parts)>0));
 crit.append(scale,el('ul',{class:'slam-legend'},used.map(([k,label,of])=>el('li',{},[el('i',{'data-role':k,'aria-hidden':'true'}),label+' '+fmt(of(now.crit.parts),1)+' %']))));
 box.append(crit);
 if(riven)box.append(el('p',{class:'slam-best','data-role':'riven'},[el('strong',{text:'Meilleur Riven : '}),riven.stats.filter(s=>s.value>0).map(s=>'+'+fmt(s.value,1)+(E.RIVEN_STATS[s.stat].unit?' '+E.RIVEN_STATS[s.stat].unit:'')+' '+E.RIVEN_STATS[s.stat].label).join(', ')+'. C’est le jet maximum au rang 8, avec un malus de statut qui ne gêne pas le slam.']));
}
function renderLayer(input){
 const s=$('slam-layer-slot');options(s,state.mods.map((v,i)=>[i,(i+1)+'. '+(slotName(v)||'Emplacement vide')]),state.layer);
 const list=S.compareCrit(input,state.layer,useful),now=S.simulate(input);
 // Le Riven déjà posé est remplacé par le meilleur ; sinon il prend l'emplacement testé.
 const others=list.filter(x=>!x.current),at=state.mods.indexOf(RIVEN)<0?state.layer:state.mods.indexOf(RIVEN),riven=S.bestRiven(input,at,window.CODEX_RIVEN);
 const gone=slotName(state.mods[state.layer]);
 renderGauges(now,[{name:'Ton build'+(gone?' ('+gone+')':''),result:now,now:true},...others.map(x=>({name:x.mod.name,result:x.result})),riven?{name:state.mods[at]===RIVEN?'Meilleur Riven, à la place du tien':'Meilleur Riven'+(gone?', à la place de '+gone:''),result:riven.result}:null].filter(Boolean),riven);
}

/* ── Calcul ── */
function renderSteps(input,r){
 const m=r.multipliers,list=$('slam-steps');list.textContent='';let value=r.base;
 const names=(kinds)=>{const out=[];state.mods.forEach((v,i)=>{const s=slotOf(v);if(s&&E.slotEffects(s).some(f=>kinds.includes(f.k)))out.push(slotName(v))});return [...new Set(out)]};
 const from=(...k)=>[...new Set(r.effects.filter(f=>k.includes(f.k)).map(f=>f.source))];
 const step=(title,factor,why,role)=>{
  const from=why.filter(Boolean),text=el('span',{},from.length?from.flatMap((x,i)=>[i?' · ':'',x==='Riven'?el('em',{class:'slam-riven-name',text:x}):x]):'rien dans ce build');
  if(factor!=null)value*=factor;
  list.append(el('li',{'data-role':role,class:factor===1?'is-neutral':null},[el('div',{class:'sim-step-text'},[el('strong',{text:title}),text]),el('span',{class:'sim-step-factor',text:factor==null?'':'×'+fmt(factor,3)}),el('span',{class:'sim-step-value',text:fmt(value)})]));
 };
 step('Dégâts de base du slam lourd',null,[Object.entries(r.types).map(([k,v])=>fmt(v)+' '+(E.TYPE_LABELS[k]||k)).join(', ')],'base');
 step('Éléments',m.elements,[...names(['elem','combined','phys']),...from('element','physical')],'element');
 step('Bonus de dégâts',m.damage,[...names(['damage','heavyDamage']),...from('damage'),input.form?'forme Incarnon':''],'damage');
 step('Bonus de slam',m.slam,[...names(['slam']),r.totals.sets.nira?'set Nira '+r.totals.sets.nira+' × 150 %':''],'slam');
 step('Combo',m.combo,[input.bonus.crescendo?'Crescendo de Mêlée':r.combo.initial?'combo initial '+fmt(r.combo.initial)+' coups':''],'combo');
 if(m.final!==1)step('Multiplicateurs de pouvoir',m.final,from('final','melee','vuln'),'power');
 if(m.faction!==1)step('Dégâts finaux de faction',m.faction,[...names(['faction']),...from('faction')],'power');
 // Le facteur de correction Thrax n'a pas sa ligne : il est compté avec les faiblesses de la cible.
 const extra=m.extra*m.factor,f=r.enemy.faction,types=[...new Set(r.hits.map(h=>h.type))],mark=(list,x)=>types.filter(t=>list.includes(t)).map(t=>(E.TYPE_LABELS[t]||t)+' '+x);
 if(Math.abs(extra-1)>1e-9)step('Coup supplémentaire et cible',extra,[...from('extraHit'),...mark(f.weak,'×1,5'),...mark(f.resist,'×0,5'),m.factor!==1?'correction Thrax':''],'power');
 step('Critique garanti (palier '+r.crit.minTier+')',r.crit.min,['1 + '+r.crit.minTier+' × ('+fmt(r.crit.multiplier,3)+' − 1)'],'crit');
 step('Au bout de la portée',S.EDGE,['un slam lourd garde 70 % de ses dégâts au bord']);
}

function update(){
 const w=weapon();
 $('slam-riven').hidden=!state.mods.includes(RIVEN);
 state.mods.forEach((v,i)=>{const mod=modByEn.get(v),open=$('slam-slot-'+i),l=open.parentElement,c=mod?E.category(mod):'',art=l.querySelector('.slam-slot-art');
  l.dataset.role=v===RIVEN?'riven':ROLE_OF_CATEGORY[c]||'';l.classList.toggle('is-empty',!v);
  open.textContent=slotName(v)||'Choisir un mod';open.setAttribute('aria-label','Emplacement '+(i+1)+' : '+(slotName(v)||'vide')+'. '+(v?'Changer':'Choisir un mod'));
  l.querySelector('.slam-slot-kind').textContent=v===RIVEN?'Riven':mod?E.CATEGORY_LABELS[c]:'Vide';
  if(art.dataset.mod!==v){art.dataset.mod=v;art.textContent='';art.append(...[roleIcon(l.dataset.role),picture(T.art(mod))].filter(Boolean))}
  $('slam-slot-note-'+i).textContent=mod?modText(mod):''});
 const dup=state.mods.filter((v,i)=>{const m=modByEn.get(v);return m&&state.mods.slice(0,i).some(x=>modByEn.has(x)&&E.conflicts(modByEn.get(x),m))}).map(slotName);
 $('slam-mod-note').textContent=dup.length?dup.join(', ')+' : en double ou incompatible, compté une seule fois.':'';
 const stats=state.riven.map(([stat,value])=>({stat,value})),filled=stats.filter(s=>s.stat);
 stats.forEach((s,i)=>{const g=s.stat?E.rivenRange(filled,filled.indexOf(s),window.CODEX_RIVEN):null;$('slam-riven-range-'+i).textContent=g?'En jeu : de '+fmt(Math.min(g.min,g.max),1)+' à '+fmt(Math.max(g.min,g.max),1)+' au rang 8':''});
 syncBonus();
 let input=readInput();const fx=S.effects(input);renderPowers(fx.strength);syncAugments(fx.given,fx.strength);input=readInput();
 const sh=E.shardCritDamage(input.shards);$('slam-shard-note').textContent=sh.count>5?'Cinq fragments au maximum : le bonus est ignoré.':'+'+fmt(sh.total,1)+' % de dégâts critiques';
 const r=S.simulate(input);
 renderResult(input,r);renderCrit(input,r);renderLayer(input);renderSteps(input,r);save();last=r;builds?.refresh();
}

/* ── Démarrage ── */
const FIELDS={'slam-strength':'strength','slam-violet':'violet','slam-violettau':'violettau','slam-level':'level','slam-faction':'faction','slam-base-level':'baseLevel','slam-health':'health','slam-shield':'shield','slam-armor':'armor','slam-overguard':'overguard','slam-enemy':'enemy','slam-auras':'auras','slam-frame':'frame','slam-combo':'combo','slam-helminth':'helminth','slam-evo':'evo','slam-layer-slot':'layer'};
const CHECKS={'slam-form':'form','slam-evobase':'evobase','slam-own':'own','slam-energy':'energy','slam-sp':'sp'};
const TEXT=['frame','helminth','enemy','faction'];
const syncBase=()=>{for(const [id,k] of Object.entries(FIELDS))if(BASE.includes(k))$(id).value=state[k]};
function renderAll(){
 options($('slam-weapon'),weapons.map(w=>[w.en,w.name]),state.w);
 options($('slam-frame'),[['','Aucune'],...families.map(f=>[f,f])],state.frame);
 options($('slam-enemy'),[...S.TARGETS.map(e=>[e.id,E.FACTIONS[e.faction].label.replace(/ \(.*/,'')+' : '+e.label+' ('+fmt(e.health)+' PV)']),['','Personnalisée']],state.enemy);
 options($('slam-faction'),Object.entries(E.FACTIONS).map(([k,f])=>[k,f.label]),state.faction);
 renderWeapon();renderSlots();renderRiven();renderAugments();
 for(const [id,k] of Object.entries(FIELDS))if(!['slam-helminth','slam-evo','slam-layer-slot'].includes(id))$(id).value=state[k];
 for(const [id,k] of Object.entries(CHECKS))$(id).checked=state[k];
 $('slam-base').open=!state.enemy; // repliées, sauf pour une cible personnalisée
 update();
}
$('slam-weapon').addEventListener('change',e=>{state.w=e.target.value;state.evo=0;renderWeapon();renderSlots();update()});
for(const [id,k] of Object.entries(FIELDS))$(id).addEventListener($(id).tagName==='SELECT'?'change':'input',e=>{state[k]=TEXT.includes(k)?e.target.value:Number(e.target.value)||0;
 if(k==='enemy'){applyPreset(state);if(!state.enemy)$('slam-base').open=true;syncBase()}
 else if(k==='faction'){state.enemy=S.targetOf(state.faction)?.id||'';applyPreset(state);$('slam-enemy').value=state.enemy;syncBase()}
 else if(k==='combo'&&state.combo<E.comboMax(weapon()))state.bonus=state.bonus.filter(x=>x!=='crescendo');
 else if(k==='frame')renderAugments();
 else if(BASE.includes(k)){state.enemy='';$('slam-enemy').value=''}
 update();
});
for(const [id,k] of Object.entries(CHECKS))$(id).addEventListener('change',e=>{state[k]=e.target.checked;update()});
$('slam-reset').addEventListener('click',()=>{state=structuredClone(EXAMPLE);renderAll()});
load();renderBonus();renderAll();

/* ── Mes builds ── L'emplacement comparé (layer) n'est qu'un choix d'affichage : il n'est pas enregistré. */
const buildsBox=$('mes-builds');
if(buildsBox&&window.CodexSimBuilds)builds=window.CodexSimBuilds.mount({box:buildsBox,key:'codex-sim-slam-builds-v1',
 get(){const {layer,...rest}=state;return structuredClone(rest)},
 set(o){try{restore(o);renderAll();return true}catch{state=structuredClone(EXAMPLE);renderAll();return false}},
 describe(){return {name:[weapon().name,state.frame].filter(Boolean).join(' · '),info:'Dégât sûr '+fmt(last.center.min.damage)+' · combo ×'+last.combo.effective+' · '+(preset()?.label||'Cible personnalisée')+' niv. '+fmt(last.enemy.level)}}
});
})();
