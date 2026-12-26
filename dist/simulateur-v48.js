/* Simulateur de build (mêlée), interface. Dépend de CodexSimEngine, CODEX_BUILD_DATA, CODEX_CRIT_MODES, CODEX_WEAPON_DAMAGE. */
(function(){
'use strict';
const doc=typeof document==='object'?document:null;
const E=typeof window==='object'?window.CodexSimEngine:null;
if(!doc||!E||!doc.getElementById||!doc.getElementById('sim-out'))return;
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
const LIB_TITLES={mod:'Mods disponibles',stance:'Postures compatibles',exilus:'Mods Exilus',arcane:'Arcanes de mêlée'};
const LIB_NOTES={
 stance:'Les postures n’entrent pas encore dans le calcul : les multiplicateurs de chaque enchaînement ne sont pas simulés.',
 exilus:'Les mods Exilus de mêlée ne changent pas les dégâts simulés.',
 arcane:'Les arcanes ne sont pas encore calculés. Règle à la main le combo ou les bonus que le tien apporte.'
};
const CATS=[['reco','Conseillés'],['all','Tous'],...E.CATEGORY_ORDER.map(c=>[c,E.CATEGORY_LABELS[c]]),['utility',E.CATEGORY_LABELS.utility]];
const state={weapon:'',attack:'a0',slots:{},sel:null,cat:'reco',query:''};
let seated=null,drag=null;

const kindOf=key=>key in AUX?key:'mod';
const slotLabel=key=>AUX[key]||'Emplacement '+(KEYS.indexOf(key)+1);
const keysOf=kind=>kind==='mod'?KEYS:[kind];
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
 const box=el('span',{class:cls,'aria-hidden':'true'}),src=item?.image||'';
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
 const card=el('div',{class:'sim-slot'+(kind==='mod'?'':' sim-slot-aux')+(filled?'':' is-empty')+(riven?' is-riven':'')+(selected?' is-selected':'')+(seated===key?' is-seated':''),
  role:'button',tabindex:'0','data-key':key,'data-fk':'slot:'+key,'aria-pressed':selected?'true':'false',draggable:filled&&kind==='mod'?'true':null});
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
 seated=null;
}

/* ── Réglages de l'emplacement sélectionné ── */
function stepper(label,value,max,fk,onChange){
 const dec=el('button',{type:'button',class:'sim-step','aria-label':label+' : baisser','data-fk':fk+'-',disabled:value<=0},icon('minus'));
 const inc=el('button',{type:'button',class:'sim-step','aria-label':label+' : monter','data-fk':fk+'+',disabled:value>=max},icon('plus'));
 dec.addEventListener('click',()=>onChange(value-1));inc.addEventListener('click',()=>onChange(value+1));
 return el('div',{class:'sim-stepper',role:'group','aria-label':label},[el('span',{class:'sim-stepper-label',text:label}),dec,el('output',{class:'sim-stepper-value',text:value+' / '+max}),inc]);
}
function rivenEditor(entry){
 const wrap=el('div',{class:'sim-riven'});
 entry.riven.forEach((s,i)=>{
  const sel=el('select',{'aria-label':'Statistique '+(i+1)+' du Riven','data-fk':'riv-s'+i});
  for(const [k,d] of Object.entries(E.RIVEN_STATS))sel.append(el('option',{value:k,text:d.label}));
  sel.value=s.stat;
  const inp=el('input',{type:'number',step:'0.1',placeholder:'0','aria-label':'Valeur '+(i+1)+' du Riven','data-fk':'riv-v'+i});
  inp.value=s.value;
  const rm=el('button',{type:'button',class:'sim-step','aria-label':'Supprimer la statistique '+(i+1),'data-fk':'riv-x'+i},icon('close'));
  sel.addEventListener('change',()=>{s.stat=sel.value;refresh()});
  inp.addEventListener('input',()=>{s.value=inp.value;renderBoard();update()});
  rm.addEventListener('click',()=>{entry.riven.splice(i,1);refresh('riv-add')});
  wrap.append(el('div',{class:'sim-riven-row'},[sel,inp,el('span',{class:'sim-riven-unit',text:E.RIVEN_STATS[s.stat]?.unit||''}),rm]));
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
 return wrap;
}
function renderInspector(){
 const box=$('sim-inspector'),key=state.sel;box.textContent='';
 if(!key){box.append(el('p',{class:'sim-insp-empty',text:'Sélectionne un emplacement pour régler son rang, le déplacer ou le vider.'}));return}
 const kind=kindOf(key),entry=state.slots[key],item=itemOf(key),label=slotLabel(key);
 if(!entry||(!entry.riven&&!item)){
  const what={mod:'un mod',stance:'une posture',exilus:'un mod Exilus',arcane:'un arcane'}[kind];
  box.append(el('p',{class:'sim-insp-empty',text:label+' vide : choisis '+what+' dans la liste ci-dessous.'}));return;
 }
 const remove=el('button',{type:'button',class:'back-button sim-btn','data-fk':'insp-remove'},[icon('close'),'Retirer']);
 remove.addEventListener('click',()=>{state.slots[key]=null;refresh('slot:'+key)});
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
   b.addEventListener('click',()=>{const j=i+dir,other=KEYS[j];[state.slots[key],state.slots[other]]=[state.slots[other],state.slots[key]];state.sel=other;refresh()});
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
 if(LIB_NOTES[kind]&&kind!=='exilus')box.append(el('p',{class:'small',text:LIB_NOTES[kind]}));
}

/* ── Liste des mods ── */
function candidates(kind){
 const w=currentWeapon();if(!w)return [];
 return kind==='arcane'?arcanes:meleeMods.filter(m=>E.compatible(m,w,kind));
}
function libraryItems(kind){
 const all=candidates(kind),q=norm(state.query).trim();
 if(q)return all.filter(m=>norm(m.name).includes(q)||norm(m.en).includes(q)||norm(fxText(m,m.max)).includes(q));
 if(kind!=='mod'||state.cat==='all')return all;
 if(state.cat==='reco'){const a=currentAttack();return (a?E.recommended(a):[]).map(n=>all.find(m=>m.en===n)).filter(Boolean)}
 return all.filter(m=>categoryOf(m)===state.cat);
}
function tile(item,kind){
 const at=keysOf(kind).find(k=>itemOf(k)?.en===item.en);
 const clash=kind==='mod'&&!at?KEYS.map(itemOf).find(o=>o&&E.conflicts(item,o)):null;
 const stateText=at?(kind==='mod'?'Équipé, emplacement\u00a0'+(KEYS.indexOf(at)+1):'Équipé'):clash?'Remplace '+clash.name:'';
 return el('div',{class:'sim-tile'+(at?' is-on':''),role:'button',tabindex:'0','data-en':item.en,'data-kind':kind,'data-fk':'lib:'+item.en,'aria-pressed':at?'true':'false',draggable:'true'},[
  art(item,'sim-art'+(kind==='arcane'?' sim-art-icon':'')),
  el('span',{class:'sim-tile-body'},[el('span',{class:'sim-tile-name',text:item.name}),el('span',{class:'sim-tile-fx',text:fxText(item,item.max)}),stateText?el('span',{class:'sim-tile-state',text:stateText}):null])
 ]);
}
function renderLibrary(){
 const kind=state.sel?kindOf(state.sel):'mod',list=libraryItems(kind),box=$('sim-lib'),q=norm(state.query).trim();
 $('sim-h-lib').textContent=LIB_TITLES[kind];
 $('sim-lib-cats').hidden=kind!=='mod';
 $('sim-riven-add').hidden=kind!=='mod';
 for(const c of doc.querySelectorAll('input[name="sim-cat"]'))c.checked=c.value===state.cat;
 const a=currentAttack();
 let note=LIB_NOTES[kind]||'';
 if(q)note=list.length+' résultat'+(list.length>1?'s':'')+' pour cette recherche.';
 else if(kind==='mod'&&state.cat==='reco'&&a)note='Sélection pour : '+attackLabel(a).toLowerCase()+', du plus utile au moins utile.';
 $('sim-lib-note').textContent=note;
 box.textContent='';box.classList.toggle('is-long',list.length>24);
 if(!list.length){box.append(el('p',{class:'sim-lib-empty',text:q?'Aucun mod ne correspond. Essaie un autre mot, en français ou en anglais.':'Rien de compatible avec cette arme dans cette catégorie.'}));return}
 for(const item of list)box.append(tile(item,kind));
}

/* ── Pose, retrait, déplacement ── */
function placeAt(item,kind,key){
 if(kind==='mod'||kind==='exilus'){
  for(const k of [...KEYS,'exilus']){
   if(k===key)continue;
   const o=itemOf(k);if(o&&E.conflicts(item,o))state.slots[k]=null;
  }
 }
 state.slots[key]=entryFor(item);seated=key;
}
function pick(item,kind){
 const keys=keysOf(kind),at=keys.find(k=>itemOf(k)?.en===item.en);
 say('');
 if(at){state.slots[at]=null;state.sel=at;refresh();return}
 const clash=kind==='mod'?KEYS.find(k=>{const o=itemOf(k);return o&&E.conflicts(item,o)}):null;
 const target=clash||(state.sel&&kindOf(state.sel)===kind?state.sel:keys.find(k=>!state.slots[k]));
 if(!target){say('Les 8 emplacements sont pris : clique celui à remplacer, puis le mod.');return}
 placeAt(item,kind,target);
 if(kind==='mod'){const i=KEYS.indexOf(target);state.sel=KEYS.slice(i+1).concat(KEYS.slice(0,i)).find(k=>!state.slots[k])||target}
 else state.sel=target;
 refresh();
}
function addRiven(){
 say('');
 const have=KEYS.find(k=>state.slots[k]?.riven);
 if(have){state.sel=have;refresh('riv-v0');return}
 const target=state.sel&&kindOf(state.sel)==='mod'?state.sel:KEYS.find(k=>!state.slots[k]);
 if(!target){say('Les 8 emplacements sont pris : clique celui à remplacer, puis « Ajouter un Riven ».');return}
 state.slots[target]={riven:[{stat:'damage',value:''}]};state.sel=target;seated=target;refresh('riv-v0');
}
function select(key){
 const before=state.sel?kindOf(state.sel):'mod';
 state.sel=state.sel===key?null:key;
 if((state.sel?kindOf(state.sel):'mod')!==before){state.query='';$('sim-lib-search').value=''}
 say('');refresh();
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
  combo:val('combo'),comboMax:E.comboMax(w),statusCount:val('status-count'),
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

function update(){
 const input=readInput(),out=$('sim-out');
 $('sim-mod-count').textContent=KEYS.filter(k=>resolve(k)).length+'/'+E.MAX_MODS;
 if(!input){out.textContent='';out.append(el('p',{class:'small',text:'Choisis une arme pour lancer la simulation.'}));return}
 const r=E.simulate(input);
 renderDerived(r,input);render(r,input);saveHash();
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
 const fk=focus||doc.activeElement?.getAttribute?.('data-fk');
 renderBoard();renderInspector();renderLibrary();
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
 state.slots={};state.sel=null;state.cat='reco';state.query='';$('sim-lib-search').value='';
 (ex.mods||[]).slice(0,KEYS.length).forEach((n,i)=>{const m=modByEn.get(n);if(m&&E.compatible(m,w))state.slots[KEYS[i]]=entryFor(m)});
 for(const k of ['stance','exilus']){const m=modByEn.get(ex[k]);if(m&&E.compatible(m,w,k))placeAt(m,k,k)}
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
 try{
  const m=/^#b=(.+)$/.exec(location.hash||'');if(!m)return false;
  const o=JSON.parse(decodeURIComponent(m[1]));if(!o||typeof o!=='object')return false;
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
   const ok=typeof v==='string'&&v.length<=11&&(node.tagName!=='SELECT'||[...node.options].some(x=>x.value===v));
   node.value=ok?v:DEFAULTS[f];
  }
  for(const c of checks)$('sim-'+c).checked=!!o[c];
  setNira(['0','1','2'].includes(String(o.nira))?o.nira:0);
  $('sim-enemy-details').open=!val('preset');
  return true;
 }catch{return false}
}

/* ── Événements ── */
function onActivate(box,selector,fn){
 box.addEventListener('click',e=>{const t=e.target.closest(selector);if(t&&box.contains(t))fn(t)});
 box.addEventListener('keydown',e=>{if((e.key!=='Enter'&&e.key!==' ')||!e.target.matches?.(selector))return;e.preventDefault();fn(e.target)});
}
function onTile(t){
 const kind=t.getAttribute('data-kind'),item=(kind==='arcane'?arcByEn:modByEn).get(t.getAttribute('data-en'));
 if(item)pick(item,kind);
}
const clearDrop=()=>{for(const n of doc.querySelectorAll('.sim-slot.is-drop'))n.classList.remove('is-drop')};
const accepts=key=>!!drag&&(drag.from?kindOf(key)==='mod'&&key!==drag.from:kindOf(key)===drag.kind);
for(const id of ['sim-aux','sim-slots']){
 const box=$(id);
 onActivate(box,'.sim-slot',t=>select(t.getAttribute('data-key')));
 box.addEventListener('dragstart',e=>{
  const s=e.target.closest?.('.sim-slot'),key=s?.getAttribute('data-key');
  if(!key||kindOf(key)!=='mod'||!state.slots[key]||!e.dataTransfer)return;
  drag={from:key};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',slotLabel(key));
 });
 box.addEventListener('dragover',e=>{
  const s=e.target.closest?.('.sim-slot');if(!s||!accepts(s.getAttribute('data-key')))return;
  e.preventDefault();if(!s.classList.contains('is-drop')){clearDrop();s.classList.add('is-drop')}
 });
 box.addEventListener('dragleave',e=>{if(!box.contains(e.relatedTarget))clearDrop()});
 box.addEventListener('drop',e=>{
  const s=e.target.closest?.('.sim-slot'),key=s?.getAttribute('data-key');
  if(!key||!accepts(key))return;
  e.preventDefault();
  if(drag.from){[state.slots[key],state.slots[drag.from]]=[state.slots[drag.from],state.slots[key]];seated=key}
  else{const item=(drag.kind==='arcane'?arcByEn:modByEn).get(drag.en);if(item)placeAt(item,drag.kind,key)}
  state.sel=key;drag=null;say('');refresh('slot:'+key);
 });
 box.addEventListener('dragend',()=>{drag=null;clearDrop()});
}
const lib=$('sim-lib');
onActivate(lib,'.sim-tile',onTile);
lib.addEventListener('dragstart',e=>{
 const t=e.target.closest?.('.sim-tile');if(!t||!e.dataTransfer)return;
 drag={en:t.getAttribute('data-en'),kind:t.getAttribute('data-kind')};e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('text/plain',drag.en);
});
lib.addEventListener('dragend',()=>{drag=null;clearDrop()});

for(const [value,label] of CATS){
 const id='sim-cat-'+value,input=el('input',{type:'radio',name:'sim-cat',id,value});
 input.addEventListener('change',()=>{state.cat=value;renderLibrary()});
 $('sim-lib-cats').append(el('label',{class:'sim-chip',for:id},[input,el('span',{text:label})]));
}
for(const ex of E.EXAMPLES){
 const b=el('button',{type:'button',class:'back-button sim-btn',text:ex.label});
 b.addEventListener('click',()=>applyExample(ex));
 $('sim-examples').append(b);
}
$('sim-lib-search').addEventListener('input',e=>{state.query=e.target.value;renderLibrary()});
$('sim-riven-add').addEventListener('click',addRiven);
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
if(loadHash()){fillWeapons();renderWeapon();renderAttacks();refresh()}
else{state.weapon=weapons[0]?.id||'';fillWeapons();if(E.EXAMPLES[0])applyExample(E.EXAMPLES[0]);else{renderWeapon();renderAttacks();refresh()}}
})();
