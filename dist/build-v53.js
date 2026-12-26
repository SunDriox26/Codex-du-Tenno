'use strict';
(()=>{
const $=id=>document.getElementById(id), E=window.CodexBuildEngine, Card=window.CodexModCard, Stats=window.CodexBuildStats, Load=window.CodexLoadout, RB=window.CodexRivenBuild, AB=window.CodexAbilities, html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), fr=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
const n=v=>fr.format(v), sign=v=>(v>=0?'+':'')+n(v), opt=(v,l,sel)=>`<option value="${html(v)}"${String(v)===String(sel)?' selected':''}>${html(l)}</option>`, img=(s,cl='')=>s?`<img class="${cl}" src="${html(s)}" alt="" loading="lazy" onerror="this.hidden=true">`:'';
let data, state={e:null,slots:[],arcs:[],shards:[],rank:30,reactor:true,exilus:true,melee:''}, picker={kind:'mod',slot:'',page:0}, results=[], pendingText='', loadout={}, active='Warframe';
const KEY='codex-atelier-v1', KEY_BUILDS='codex-atelier-builds-v1';
const classFR={Sentinel:'Sentinelle',Kubrow:'Kubrow',Kavat:'Kavat',Vulpaphyla:'Vulpaphyla',Predasite:'Prédasite',Moa:'Moa',Hound:'Molosse'};
const meleeFamilies=['Sword','Dual Swords','Heavy Blade','Hammer','Polearm','Glaive','Scythe','Machete','Sword and Shield','Fist','Tonfa','Dagger','Staff','Whip','Sparring','Warfan','Heavy Scythe','Nikana','Dual Daggers','Claws','Two-Handed Nikana','Blade and Whip','Gunblade','Nunchaku','Rapier','Assault Saw','Dual Nikanas','Bayonet'];
const meleeFR={'Sword':'Épée','Dual Swords':'Épées doubles','Heavy Blade':'Lame lourde','Hammer':'Marteau','Polearm':'Arme d’hast','Glaive':'Glaive','Scythe':'Faux','Machete':'Machette','Sword and Shield':'Épée et bouclier','Fist':'Poings','Tonfa':'Tonfas','Dagger':'Dague','Staff':'Bâton','Whip':'Fouet','Sparring':'Combat à mains nues','Warfan':'Éventail de guerre','Heavy Scythe':'Faux lourde','Nikana':'Nikana','Dual Daggers':'Dagues doubles','Claws':'Griffes','Two-Handed Nikana':'Nikana à deux mains','Blade and Whip':'Lame et fouet','Gunblade':'Lame-fusil','Nunchaku':'Nunchaku','Rapier':'Rapière','Assault Saw':'Scie d’assaut','Dual Nikanas':'Nikanas doubles','Bayonet':'Baïonnette'};
const subType=e=>e.type==='Arme de mêlée'?meleeFR[e.class]:e.type==='Compagnon'?classFR[e.class]:'';
const dispType=e=>e.type+(subType(e)?' · '+subType(e):'');
function notice(t=''){pendingText=t;$('build-message').textContent=t}
function on(id,ev,fn){$(id).addEventListener(ev,fn)}
function setEquipment(e){loadout[e.type]=Load.blank(e,meleeFamilies.includes(e.class)?e.class:'');showSlot(e.type)}
function showSlot(type){
 active=type;notice();zoomer?.hide();state=loadout[type]||{e:null,slots:[],arcs:[],shards:[]};const e=state.e;$('build-equip-search').value='';
 if(!e){for(const id of ['build-options','build-workspace','build-status','build-reset'])$(id).hidden=true;$('build-empty').hidden=false;$('build-empty').textContent=type==='Warframe'?'Choisis une Warframe dans la liste : ses emplacements de mods s’ouvriront ici.':'Cet emplacement est vide. Choisis un équipement dans la liste pour l’ajouter à ton build.';toggleEquipment(true);renderTabs();return}
 $('build-options').hidden=false;$('build-workspace').hidden=false;$('build-empty').hidden=true;$('build-status').hidden=false;$('build-reset').hidden=false;$('build-rank').innerHTML=(e.max===40?[30,32,34,36,38,40]:[30]).map(r=>opt(r,r,state.rank)).join('');$('build-reactor').checked=state.reactor;$('build-reactor-label').textContent=['Warframe','Compagnon'].includes(e.type)?'Réacteur Orokin':'Catalyseur Orokin';$('build-exilus-toggle').hidden=!('exilus'in e);$('build-exilus').checked=state.exilus;$('build-melee-label').hidden=e.type!=='Arme de mêlée'||(meleeFamilies.includes(e.class)&& !/dark split|versatiles sombres/i.test(e.en+' '+e.name));$('build-melee').innerHTML=opt('','Choisir la famille',state.melee)+meleeFamilies.map(c=>opt(c,meleeFR[c],state.melee)).join('');$('build-shard-section').hidden=e.type!=='Warframe';$('build-ability-section').hidden=e.type!=='Warframe'||!AB.forFrame(data.abilities,e).length;$('build-arcane-section').hidden=!state.arcs.length;$('build-arcane-note').textContent=e.type==='Warframe'?'Deux arcanes sans drain de capacité.':'Simule l’adaptateur d’arcane requis : aucun drain de capacité.';$('build-selected').innerHTML=`${img(e.image,'build-equip-image')}<div><div class="small">${html(dispType(e))}</div><h3>${html(e.name)}</h3>${e.fiche?`<a href="fiche.html?id=${encodeURIComponent(e.fiche)}" target="_blank" rel="noopener noreferrer">Fiche du Codex</a>`:''}</div>`;toggleEquipment(false);setModeOptions();notice();render()}
function costState(s){const m=s.mod;if(!m||!s.pol)return '';const c=Math.abs(E.drain(m,s.rank,s.pol)),plain=m.custom?m.drain:m.drain+s.rank;if(c===plain)return '';return (m.bonus?c>plain:c<plain)?'good':'bad'}
function slotUI(s){
 const m=s.mod,allow=s.kind!=='exilus'||state.exilus,changed=s.pol!==s.initial,k=html(s.key);
 const polar=Object.entries(E.POL).filter(([p])=>E.canUsePol(state.e,s.kind,p)||p===s.initial||p===s.pol);
 const cost=E.drain(m,s.rank,s.pol);
 const card=m
  ?`<button type="button" class="mod-card" data-rarity="${Card.rarity(m)}" data-pick-slot="${k}" data-mod-zoom="slot:${k}" aria-describedby="fx-${k}" aria-label="${html(m.name)}, rang ${s.rank}, ${cost<0?'capacité +'+(-cost):'coût '+cost}. ${m.custom?'Modifier ce Riven':'Changer ce mod'}">${Card.face(m,{rank:s.rank,cost,state:costState(s)})}</button><button class="mod-remove" type="button" data-remove-slot="${k}" aria-label="Retirer ${html(m.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><span class="atelier-sr" id="fx-${k}">${html(Card.lines(m,s.rank).join('. '))}</span>`
  :`<button type="button" class="mod-card mod-empty" data-pick-slot="${k}" ${allow?'':'disabled'}>${Card.polIcon(s.pol)}<span>${allow?(s.kind==='mod'?'Ajouter un mod':'Ajouter : '+html(s.label)):'Exilus verrouillé'}</span></button>`;
 return `<article class="mod-slot${m?' occupied':''}${changed?' changed':''}" data-slot="${k}"><div class="mod-slot-card">${card}</div><div class="mod-slot-tools"><label><span>${html(s.label)}${changed?' · Forma':''}</span><select aria-label="Polarité ${html(s.label)}" data-pol-slot="${k}" ${allow?'':'disabled'}>${polar.map(([p,l])=>opt(p,p?l:'Aucune',s.pol)).join('')}</select></label>${m&&!m.custom&&m.max?`<label><span>Rang</span><select aria-label="Rang de ${html(m.name)}" data-rank-slot="${k}">${Array.from({length:m.max+1},(_,i)=>opt(i,i,s.rank)).join('')}</select></label>`:''}</div></article>`;
}
function renderTabs(){
 $('build-tabs').innerHTML=Load.TABS.map(([type,label])=>{const s=loadout[type],e=s?.e,over=e&&E.totals(e,s.slots,s.reactor,s.rank).left<0,count=e?s.slots.filter(x=>x.mod).length:0;return `<button type="button" class="load-tab${e?' filled':''}" data-tab="${html(type)}" aria-pressed="${type===active}">${e?img(e.image,'load-thumb'):'<span class="load-thumb load-none" aria-hidden="true"></span>'}<span><small>${html(label)}</small><strong>${e?html(e.name):'Vide'}</strong>${e?`<small class="${over?'over':''}">${over?'Capacité dépassée':`${count} mod${count>1?'s':''}`}</small>`:''}</span></button>`}).join('');
}
function store(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
function load(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function render(){if(!state.e)return;renderTabs();store(KEY,Load.pack(loadout));const t=E.totals(state.e,state.slots,state.reactor,state.rank);$('build-capacity').innerHTML=`<div class="build-meter-head"><span>CAPACITÉ DE MODS</span><strong class="${t.left<0?'over':'valid'}">${n(t.used)} / ${n(t.total)}</strong><span>${t.left<0?`${-t.left} points en trop`:`${t.left} points libres`}</span></div><div class="build-meter"><span class="${t.left<0?'over':''}" style="width:${Math.min(100,t.total?100*t.used/t.total:0)}%"></span></div><div class="build-cap-sub"><span>Base ${t.base}${t.bonus?` + ${t.bonus} (Aura/Posture)`:''}</span><span class="build-form-count"><b>${t.formTotal}</b> Forma${t.formTotal===1?'':'s'} · ${t.forms.normal} classique${t.forms.normal===1?'':'s'} · ${t.forms.omni} Omni · ${t.forms.umbra} Umbra${t.extra?` · +${t.extra} pour le rang`:''}</span></div>`;
$('build-special').innerHTML=state.slots.filter(s=>['aura','stance'].includes(s.kind)).map(slotUI).join('');$('build-mod-slots').innerHTML=state.slots.filter(s=>s.kind==='mod').map(slotUI).join('');$('build-exilus-slot').innerHTML=state.slots.filter(s=>s.kind==='exilus').map(slotUI).join('');
$('build-arcane-slots').innerHTML=state.arcs.map((a,i)=>a.arc?`<article class="arc-slot"><button type="button" class="arc-pick" data-pick-arc="${i}" aria-label="Changer ${html(a.arc.name)}">${img(a.arc.image,'arc-art')}</button><div class="arc-body"><h3>${html(a.arc.name)}</h3><div class="arc-effect">${Card.lines(a.arc,a.rank).map(x=>`<p>${html(x)}</p>`).join('')||'<p>Effet non renseigné.</p>'}</div><div class="arc-tools"><label>Rang<select data-arc-rank="${i}">${Array.from({length:a.arc.max+1},(_,r)=>opt(r,r,a.rank)).join('')}</select></label><button type="button" class="build-small" data-remove-arc="${i}" aria-label="Retirer ${html(a.arc.name)}">Retirer</button></div></div></article>`:`<button type="button" class="arc-slot arc-empty" data-pick-arc="${i}">Ajouter : ${html(a.label)}</button>`).join('');
if(state.e.type==='Warframe'){$('build-shard-slots').innerHTML=state.shards.map((s,i)=>`<article class="build-shard" style="--shard:${E.SHARDS[s.color]?.color||'#615d50'}"><div class="build-shard-header"><span class="build-gem" aria-hidden="true"></span><b>Fragment ${i+1}</b></div><label>Couleur<select data-shard-color="${i}">${opt('','Non équipé',s.color)}${Object.entries(E.SHARDS).map(([v,d])=>opt(v,d.name,s.color)).join('')}</select></label>${s.color?`<label>Bonus<select data-shard-effect="${i}">${E.shardEffects(state.e,s.color).map(f=>opt(f[0],`+${n(f[s.tau?3:2])}${f[4]} · ${f[1]}`,s.effect)).join('')}</select></label><label class="build-toggle"><input type="checkbox" data-shard-tau="${i}" ${s.tau?'checked':''}> Tauforgé ×1,5</label>`:''}</article>`).join('');let sum=E.shardTotals(state.shards);$('build-shard-summary').innerHTML=Object.keys(sum).length?`<h3>Bonus cumulés des fragments</h3>${Object.values(sum).map(s=>`<div class="build-effect-row"><strong>${html(s.name)}</strong><span>+${n(s.value)}${html(s.unit)}</span>${s.note?`<small>${html(s.note)}</small>`:''}</div>`).join('')}`:'<p class="small">Aucun fragment équipé.</p>'}
if(state.e.type==='Warframe')renderAbilities();renderAnalysis();makeExport();$('build-message').textContent=pendingText}
// Pouvoirs : valeurs recalculées avec les stats du build, et remplacement d'un pouvoir par Helminth.
function renderAbilities(){
 const p=E.powerStats(state.slots,state.shards),power={...p,strength:p.strength+(state.e.family==='Nidus'?15:0)},dir=d=>d>0?' up':d<0?' down':'';
 $('build-abilities').innerHTML=AB.forFrame(data.abilities,state.e,state.helminth).map(x=>{const a=x.ability,v=AB.view(a,power);
  return `<article class="ability-card${x.infused?' infused':''}"><div class="ability-head"><span class="ability-key" aria-hidden="true">${x.slot+1}</span><h3>${html(a.n)}</h3><span class="ability-cost${dir(v.cost.dir)}"><span class="atelier-sr">Coût en énergie : </span>${v.cost.dir?`<small><span class="atelier-sr">base </span>${n(v.cost.base)}</small> `:''}<strong>${n(v.cost.value)}</strong> <span aria-hidden="true">énergie</span></span></div>${x.infused?`<p class="ability-origin">Helminth · pouvoir de ${html(a.f)}, à la place de ${html(x.replaced.n)}</p>`:''}<p class="ability-desc">${html(a.d)}</p>${v.groups.length?`<dl class="ability-stats">${v.groups.map(g=>`<div class="ability-group${dir(g.dir)}"><dt>${g.label} <span>${n(g.pct)} %</span></dt>${g.lines.map(l=>`<dd>${g.dir?`<small><span class="atelier-sr">base </span>${html(l.base)}</small> `:''}<strong>${html(l.value)}</strong>${l.label?' '+html(l.label):''}</dd>`).join('')}</div>`).join('')}</dl>`:'<p class="small">Pas de valeur liée à la puissance, à la durée ou à la portée pour ce pouvoir.</p>'}<div class="ability-tools">${x.infused?`<button type="button" class="build-button build-small" data-helminth-clear>Rétablir ${html(x.replaced.n)}</button>`:''}<button type="button" class="build-button build-small" data-helminth="${x.slot}">${x.infused?'Changer de pouvoir':'Remplacer avec Helminth'}</button></div></article>`}).join('');
}
const crit=window.CodexCritEngine, verifiedModes=()=>window.CODEX_CRIT_MODES?.modes||{};
function getMode(){return crit.modesFor(state.e,verifiedModes()).find(x=>x.key===state.critMode)||null}
function setModeOptions(){
 if(state.e.type==='Compagnon'){$('build-crit-mode-label').hidden=true;return}
 const modes=crit.modesFor(state.e,verifiedModes());
 if(!modes.some(m=>m.key===state.critMode))state.critMode='';
 $('build-crit-mode-label').hidden=modes.length<2;
 $('build-crit-mode').innerHTML=opt('', 'Fiche générale · export officiel', '')+modes.map(m=>opt(m.key,m.label+' · WFCD',state.critMode)).join('');
}
function renderAnalysis(){
 const e=state.e, stats=[];
 if(e.type==='Warframe'){
  const p=E.powerStats(state.slots,state.shards),nidus=e.family==='Nidus'?15:0,sh=E.shardTotals(state.shards);
  for(const x of Stats.frameStats(e,state.slots,sh))stats.push([x.label,n(x.base),n(x.value),Math.sign(x.value-x.base)]);
  for(const [label,val,base] of [['Puissance',p.strength+nidus,100+nidus],['Durée',p.duration,100],['Portée',p.range,100],['Efficacité',p.efficiency,100]])stats.push([label,base+' %',n(val)+' %',Math.sign(val-base)]);
  $('build-crit-open').hidden=true;
  $('build-crit-context').textContent='Valeurs au rang 30, avec les bonus directs des mods, des auras et des fragments. Les bonus de set (Umbra par exemple) et les effets temporaires des arcanes ne sont pas comptés. L’efficacité est plafonnée à 175 %, hors canalisation.';
 }else if(e.type==='Compagnon'){
  for(const x of Stats.frameStats(e,state.slots))stats.push([x.label,n(x.base),n(x.value),Math.sign(x.value-x.base)]);
  $('build-crit-open').hidden=true;
  $('build-crit-context').textContent=(e.base?'Les bonus directs de santé, de boucliers et d’armure sont comptés. ':'La santé, les boucliers et l’armure de ce compagnon dépendent de ses pièces : ils ne sont pas affichés. ')+'L’arme du compagnon et ses griffes ne sont pas encore gérées.';
 }else{
  const mode=getMode(), base=crit.baseFor(e,mode,verifiedModes()), payload=crit.inputsFromAtelier(E,state,mode);
  const rivenMod=state.slots.find(s=>s.mod?.riven)?.mod, rb=rivenMod?RB.bonuses(rivenMod,{bow:e.class==='Bow',heavy:mode?.key==='heavy-attack'}):null;
  if(rb){payload.riven=rb.bonuses;payload.ignored=payload.ignored.filter(t=>!t.startsWith('Riven'))}
  const known=crit.calculate(base,payload.mods,payload.riven), fmt=(v,u)=>v==null?'Non renseigné':u==='×'?u+n(v):n(v)+(u?' '+u:'');
  for(const [label,k,u] of [['Impact direct (hors critique)','damage',''],['Chance critique','chance','%'],['Multiplicateur critique','multiplier','×'],['Chance de statut','status','%'],['Tirs multiples','multishot',''],['Cadence nominale','cadence','/s'],['Recharge','reload','s'],['Chargeur','magazine',''],['Impact moyen (critiques compris)','average',''],['DPS direct nominal','dps','']]){
   const a=known.before[k],b=known.after[k]; if(a!=null||b!=null||['chance','multiplier','cadence','dps'].includes(k))stats.push([label,fmt(a,u),fmt(b,u),a!=null&&b!=null?Math.sign(Math.round((b-a)*1e6)):0]);
  }
  $('build-crit-open').hidden=false;
  $('build-crit-open').href='critique.html#atelier='+encodeURIComponent(JSON.stringify(payload));
  $('build-crit-context').textContent=(mode?mode.label+' · Données d’attaque WFCD distinctes de la fiche générale. '+(mode.cadence==null?'Cadence de cette attaque non vérifiée. ':''):('Fiche générale · export officiel, sans séparation des attaques. '+(crit.modesFor(e,verifiedModes()).length>1?'Choisis une attaque pour ses dégâts par impact. ':'')))+'Impact et DPS avant défenses, sans multishot, recharge, cycles de charge, procs ni effets conditionnels. '+(rb?'Riven compté'+(rb.skipped.length?', sauf : '+rb.skipped.join(', ')+' (affichés, pas calculés)':'')+'. ':'')+payload.ignored.join(' ');
 }
 $('build-analysis').innerHTML=stats.map(([l,base,end,up])=>`<div class="side-stat${up>0?' up':up<0?' down':''}"><dt>${html(l)}</dt><dd>${up?`<small><span class="atelier-sr">Base </span>${html(base)}</small>`:''}<strong>${html(end)}</strong></dd></div>`).join('');
 const effects=state.slots.filter(s=>s.mod).map(s=>({name:s.mod.name,rank:s.rank,fiche:s.mod.fiche,lines:Card.lines(s.mod,s.rank)})).concat(state.arcs.filter(a=>a.arc).map(a=>({name:a.arc.name,rank:a.rank,fiche:a.arc.fiche,lines:Card.lines(a.arc,a.rank)})));
 $('build-effect-list').innerHTML=effects.length?effects.map(a=>`<div class="effect-line"><h3>${a.fiche?`<a href="fiche.html?id=${encodeURIComponent(a.fiche)}" target="_blank" rel="noopener noreferrer">${html(a.name)}</a>`:html(a.name)} <small>rang ${a.rank}</small></h3><p>${a.lines.map(html).join('<br>')||'Effets non renseignés'}</p></div>`).join(''):'<p class="small">Ajoute des mods ou des arcanes pour afficher leurs effets.</p>';
}
function initExamples(){
 const X=window.CodexBuildExamples, container=$('build-examples');
 for(const ex of X.list){
  const article=document.createElement('article'), b=document.createElement('button'), desc=document.createElement('p');
  article.className='build-example';b.type='button';b.className='build-button';b.textContent='Charger '+ex.label;desc.className='small';desc.textContent=ex.description;
  b.addEventListener('click',()=>{
   const built=X.prepare(E,data,ex.key);
   if(!built){$('build-example-note').textContent='Cet exemple n’est plus compatible avec les données actuelles.';return;}
   if(Load.touched(loadout[built.e.type])&&!confirm('Remplacer « '+loadout[built.e.type].e.name+' » par cet exemple ? Le reste de ton build est conservé.'))return;
   setEquipment(built.e);state.slots=built.slots;
   if(ex.mode&&crit.modesFor(state.e,verifiedModes()).some(x=>x.key===ex.mode)){
    state.critMode=ex.mode;$('build-crit-mode').value=ex.mode;
   }
   $('build-example-note').textContent=ex.label+' chargé. Configuration modifiable.';
   render();
  });
  article.append(b,desc);container.append(article);
 }
 on('build-crit-mode','change',e=>{state.critMode=e.target.value;renderAnalysis()});
}
function exportOne(state){const e=state.e,t=E.totals(e,state.slots,state.reactor,state.rank);let out=[e.name+' · '+e.type,`Rang ${state.rank} | ${state.reactor?'Réacteur/Catalyseur activé':'Sans réacteur/catalyseur'} | Capacité ${t.used}/${t.total}`,`Formas estimés : ${t.formTotal} (classiques ${t.forms.normal}, Omni ${t.forms.omni}, Umbra ${t.forms.umbra}${t.extra?', supplémentaires rang '+t.extra:''})`,''];for(let s of state.slots)out.push(`${s.label} : ${s.mod?`${s.mod.name} [rang ${s.rank}, ${E.drain(s.mod,s.rank,s.pol)}]${s.mod.riven?' ('+Card.lines(s.mod,s.rank).join(' ; ')+')':''}`:'—'} | ${E.POL[s.pol]}`);if(state.arcs.length){out.push('','ARCANES');for(let a of state.arcs)out.push(`${a.label} : ${a.arc?a.arc.name+' R'+a.rank:'—'}`)}if(e.type==='Warframe'){const h=AB.forFrame(data.abilities,e,state.helminth).find(x=>x.infused);if(h)out.push('','HELMINTH : '+h.ability.n+' ('+h.ability.f+') à la place de '+h.replaced.n);out.push('','FRAGMENTS');for(let [i,s] of state.shards.entries()){let f=E.SHARDS[s.color]?.effects.find(x=>x[0]===s.effect);out.push(`${i+1}. ${f?E.SHARDS[s.color].name+(s.tau?' Tauforgé':'')+' · '+f[1]+' +'+n(f[s.tau?3:2])+f[4]:'—'}`)}}return out.join('\n')}
function makeExport(){$('build-export-text').value=['CODEX DU TENNO · ATELIER DE BUILDS',...Load.TABS.filter(([t])=>loadout[t]?.e).map(([t])=>exportOne(loadout[t])),'Configuration théorique · '+new URL('/build.html',location.origin).href].join('\n\n')}
function showPicker(kind,slot='') {picker={kind,slot,page:0};$('build-search').value='';$('build-picker-title').textContent=kind==='helminth'?'Helminth · remplacer '+(AB.forFrame(data.abilities,state.e)[Number(slot)]?.ability.n||''):kind==='arc'?'Choisir une arcane':`Choisir un mod · ${state.slots.find(s=>s.key===slot)?.label||''}`;let s=state.slots.find(s=>s.key===slot);$('build-riven-custom').hidden=!(kind==='mod'&&s?.kind==='mod'&&!['Warframe','Arch-Mêlée','Compagnon'].includes(state.e?.type));zoomer?.hide();renderPicker();let d=$('build-picker');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');$('build-search').focus()}
function closePicker(){zoomer?.hide();const d=$('build-picker');if(d.close)d.close();else d.removeAttribute('open')}
function renderPicker(){let q=E.norm($('build-search').value), all=[];if(picker.kind==='mod'){const slot=state.slots.find(s=>s.key===picker.slot);all=data.mods.filter(m=>Load.compatible(m,state.e,slot.kind,state.melee)&&!E.conflict(m,state.slots,slot.key))}else if(picker.kind==='helminth'){all=AB.options(data.abilities,state.e)}else{const s=state.arcs[Number(picker.slot)];all=data.arcanes.filter(a=>E.arcCompatible(a,state.e,s)&&!state.arcs.some((x,i)=>i!==Number(picker.slot)&&x.arc?.id===a.id))}
const terms=q.split(' ').filter(Boolean);if(terms.length){all=all.filter(a=>terms.every(t=>E.norm(a.name+' '+a.en).includes(t)));all.sort((a,b)=>Number(E.norm(b.name).startsWith(q))-Number(E.norm(a.name).startsWith(q))||a.name.localeCompare(b.name,'fr'))}results=all;const per=24,pages=Math.max(1,Math.ceil(all.length/per));picker.page=Math.min(pages-1,Math.max(0,picker.page));$('build-picker-count').textContent=`${all.length} résultat${all.length===1?'':'s'}${picker.kind==='mod'?' compatible(s)':''}`;$('build-picker-page').textContent=`Page ${picker.page+1} / ${pages}`;$('build-prev').disabled=picker.page===0;$('build-next').disabled=picker.page>=pages-1;$('build-picker-list').className='build-picker-list '+(picker.kind==='mod'?'pick-mods':'pick-arcs');$('build-picker-list').innerHTML=all.slice(picker.page*per,picker.page*per+per).map(a=>picker.kind==='mod'?`<button type="button" class="mod-card" data-rarity="${Card.rarity(a)}" data-pick-id="${html(a.id)}" data-mod-zoom="mod:${html(a.id)}" aria-label="${html(a.name)}. ${html(Card.lines(a,a.max).join('. '))}">${Card.face(a)}</button>`:picker.kind==='helminth'?`<button type="button" class="arc-choice" data-pick-id="${html(a.id)}"><span><strong>${html(a.name)}</strong><span>${html(a.en==='Helminth'?'Pouvoir de Helminth':'Pouvoir de '+a.en)} · ${html(a.ability.d)}</span></span></button>`:`<button type="button" class="arc-choice" data-pick-id="${html(a.id)}">${img(a.image,'arc-art')}<span><strong>${html(a.name)}</strong><span>${Card.lines(a,a.max).map(html).join('<br>')}</span></span></button>`).join('')||'<p class="small">Aucun résultat. Essaie un autre nom, en français ou en anglais.</p>'}
// Choix de l'équipement dans le panneau latéral, sans fenêtre.
let zoomer=null;
function toggleEquipment(open){$('build-chooser').hidden=!open;$('build-pick-equipment').hidden=open;$('build-selected').hidden=open&&!state.e;$('build-cancel-equipment').hidden=!state.e;if(open){renderEquipment()}}
function renderEquipment(){const terms=E.norm($('build-equip-search').value).split(' ').filter(Boolean),type=active,all=data.equipment.filter(e=>e.type===type&&terms.every(t=>E.norm(e.name+' '+e.en+' '+(subType(e)||'')).includes(t)));$('build-equip-count').textContent=all.length+(all.length===1?' résultat':' résultats');$('build-equip-list').innerHTML=all.map(e=>`<li><button type="button" data-equip-id="${html(e.id)}"${state.e?.id===e.id?' aria-current="true"':''}>${img(e.image,'equip-thumb')}<span>${html(e.name)}${subType(e)?`<small>${html(subType(e))}</small>`:''}</span></button></li>`).join('')||'<li class="small">Aucun résultat dans cette catégorie.</li>'}
function chooseEquipment(id){const a=data.equipment.find(e=>e.id===id);if(!a)return;if(state.e&&state.e.id!==a.id&&Load.touched(state)&&!confirm('Remplacer « '+state.e.name+' » effacera ses mods. Le reste de ton build est conservé. Continuer ?'))return;if(state.e?.id===a.id)toggleEquipment(false);else setEquipment(a);$('build-pick-equipment').focus({preventScroll:true})}
function zoomLookup(key){const i=key.indexOf(':'),kind=key.slice(0,i),id=key.slice(i+1);if(kind==='slot'){const s=state.slots.find(x=>x.key===id);return s?.mod?{mod:s.mod,opts:{rank:s.rank,cost:E.drain(s.mod,s.rank,s.pol),state:costState(s)}}:null}const mod=data.mods.find(m=>m.id===id);return mod?{mod,opts:{}}:null}
function place(m,slot){const s=state.slots.find(x=>x.key===slot);if(!s||!Load.compatible(m,state.e,s.kind,state.melee)||E.conflict(m,state.slots,slot)){notice('Ce mod n’est pas compatible ou un mod de la même famille est déjà équipé.');return false}if(s.kind==='exilus'&&!state.exilus)return false;s.mod=m;s.rank=m.max;notice();return true}
function pick(id){const a=results.find(v=>v.id===id);if(!a)return;if(picker.kind==='mod'){if(!place(a,picker.slot))return;render()}else if(picker.kind==='helminth'){state.helminth=AB.clean(data.abilities,state.e,{slot:Number(picker.slot),key:a.id});render()}else{const s=state.arcs[Number(picker.slot)];if(!E.arcCompatible(a,state.e,s))return;s.arc=a;s.rank=a.max;render()}closePicker()}
// Riven libre : traits au choix, chaque valeur tenue entre le minimum et le maximum du jeu.
let rv=null;
const rvNum=(v,b)=>new Intl.NumberFormat('fr-FR',{minimumFractionDigits:b.digits,maximumFractionDigits:b.digits}).format(v).replace('\u2212','-');
const rvLabel=i=>RB.negative(rv,i)?'Malus':'Bonus '+(i+1);
function rivenMod(){return RB.toMod({...rv,name:$('build-riven-name').value.trim()||'Riven '+state.e.name},state.e,E.TYPE[state.e.type])}
function rivenPreview(){const m=rivenMod(),s=state.slots.find(x=>x.key===rv.slot),probe={mod:m,rank:m.max,pol:s.pol};$('build-riven-preview').innerHTML=Card.zoom(m,{rank:m.max,cost:E.drain(m,m.max,s.pol),state:costState(probe)})}
function rivenQuality(i){const line=rv.lines[i],b=RB.bounds(rv,i),q=$('build-riven-lines').querySelector('[data-riven-q="'+i+'"]');if(q&&b)q.textContent='Qualité du jet : '+RB.quality(line.value,b)+' %'}
function rivenLines(){
 $('build-riven-lines').innerHTML=rv.lines.map((line,i)=>{
  const b=line.id?RB.bounds(rv,i):null,s=RB.R.get(line.id),groups={},label=rvLabel(i);
  for(const o of RB.options(rv,i))(groups[o.group]??=[]).push(o);
  const value=b?`<div class="riven-value"><button type="button" class="riven-bound" data-riven-set="${i}:min" aria-label="Mettre au minimum, ${html(RB.format(b.min,b.unit))}">${html(RB.format(b.min,b.unit))}</button><input type="range" data-riven-range="${i}" min="${b.min}" max="${b.max}" step="${b.step}" value="${line.value}" aria-label="${html(s.name)}, ${label.toLowerCase()}" aria-valuetext="${html(RB.format(line.value,b.unit))}"><button type="button" class="riven-bound" data-riven-set="${i}:max" aria-label="Mettre au maximum, ${html(RB.format(b.max,b.unit))}">${html(RB.format(b.max,b.unit))}</button><label class="riven-num"><span class="atelier-sr">Valeur exacte de ${html(s.name)}</span><input type="text" inputmode="decimal" autocomplete="off" data-riven-num="${i}" value="${rvNum(line.value,b)}"><span aria-hidden="true">${html(b.unit)}</span></label></div><p class="riven-quality"><span data-riven-q="${i}"></span>${s.note&&!(line.id==='crit'&&rv.family!==4)?' · '+html(s.note):''}</p>`:'';
  return `<fieldset class="riven-line${RB.negative(rv,i)?' neg':''}"><legend>${label}</legend><select data-riven-stat="${i}" aria-label="Trait, ${label.toLowerCase()}">${opt('','Choisir un trait…',line.id)}${Object.entries(groups).map(([g,list])=>`<optgroup label="${html(g)}">${list.map(o=>opt(o.id,o.name,line.id)).join('')}</optgroup>`).join('')}</select>${value}</fieldset>`}).join('');
 rv.lines.forEach((_,i)=>rivenQuality(i));rivenPreview();
}
function rivenSet(i,v,from){
 const line=rv.lines[i],b=RB.bounds(rv,i),box=$('build-riven-lines');line.value=RB.clamp(v,b);
 const range=box.querySelector('[data-riven-range="'+i+'"]'),num=box.querySelector('[data-riven-num="'+i+'"]');
 if(from!==range)range.value=line.value;range.setAttribute('aria-valuetext',RB.format(line.value,b.unit));num.value=rvNum(line.value,b);
 rivenQuality(i);rivenPreview();
}
function openRiven(slot){
 const s=state.slots.find(x=>x.key===slot),m=s?.mod?.custom?s.mod:null,fams=RB.familiesFor(state.e);if(!s||!fams.length)return;
 rv={slot,...RB.normalize({...(m?.riven||{}),name:m?.name,pol:m?.pol},state.e).spec};closePicker();
 $('build-riven-title').textContent=(m?'Modifier le Riven':'Créer un Riven')+' · '+state.e.name;$('build-riven-name').value=rv.name;
 $('build-riven-family').innerHTML=fams.map(f=>opt(f,RB.R.families[f],rv.family)).join('');$('build-riven-family-label').hidden=fams.length<2;
 $('build-riven-layout').innerHTML=RB.R.layouts.map(l=>opt(l.id,l.pos+' bonus'+(l.neg?' + 1 malus':''),rv.layout)).join('');
 $('build-riven-rank').innerHTML=Array.from({length:9},(_,i)=>opt(8-i,8-i===8?'8 · maximum':8-i,rv.rank)).join('');
 $('build-riven-pol').innerHTML=RB.POLS.map(p=>opt(p,E.POL[p],rv.pol)).join('');
 $('build-riven-add').textContent=m?'Mettre à jour le Riven':'Placer ce Riven';$('build-riven-note').textContent='';rivenLines();
 const d=$('build-riven');if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
}
function closeRiven(){const d=$('build-riven');if(d.close)d.close();else d.removeAttribute('open')}
function initRiven(){
 const lines=$('build-riven-lines'),reshape=change=>{rv={slot:rv.slot,...RB.reshape(rv,change)};$('build-riven-note').textContent='';rivenLines()};
 on('build-riven-family','change',e=>reshape({family:Number(e.target.value)}));on('build-riven-layout','change',e=>reshape({layout:e.target.value}));on('build-riven-rank','change',e=>reshape({rank:Number(e.target.value)}));
 on('build-riven-pol','change',e=>{rv.pol=e.target.value;rivenPreview()});on('build-riven-name','input',rivenPreview);
 lines.addEventListener('change',ev=>{const t=ev.target,d=t.dataset;
  if(d.rivenStat!==undefined){const i=Number(d.rivenStat);rv.lines[i]={id:t.value,value:null};if(t.value)rv.lines[i].value=RB.clamp(NaN,RB.bounds(rv,i));$('build-riven-note').textContent='';rivenLines();lines.querySelector('[data-riven-stat="'+i+'"]')?.focus()}
  else if(d.rivenNum!==undefined){const i=Number(d.rivenNum),b=RB.bounds(rv,i),raw=t.value.trim().replace(/\u2212/g,'-').replace(',','.').replace(/[×%\s]/g,'');let v=/^[+-]?(\d+\.?\d*|\.\d+)$/.test(raw)?Number(raw):NaN;
   if(Number.isNaN(v)){v=rv.lines[i].value;$('build-riven-note').textContent='Saisis un nombre, par exemple '+rvNum(b.max,b)+'.'}
   else{if(b.max<=0&&v>0)v=-v;$('build-riven-note').textContent=v<b.min||v>b.max?'Valeur ramenée dans la plage du jeu : de '+RB.format(b.min,b.unit)+' à '+RB.format(b.max,b.unit)+'.':''}
   rivenSet(i,v,t)}});
 // Entrée dans une valeur la valide sans poser le Riven.
 lines.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.dataset.rivenNum!==undefined){ev.preventDefault();ev.target.blur();ev.target.focus()}});
 lines.addEventListener('input',ev=>{const t=ev.target;if(t.dataset.rivenRange!==undefined){$('build-riven-note').textContent='';rivenSet(Number(t.dataset.rivenRange),Number(t.value),t)}});
 lines.addEventListener('click',ev=>{const t=ev.target.closest('[data-riven-set]');if(!t)return;const [i,side]=t.dataset.rivenSet.split(':');$('build-riven-note').textContent='';rivenSet(Number(i),RB.bounds(rv,Number(i))[side])});
 on('build-riven-close','click',closeRiven);on('build-riven-swap','click',()=>{const slot=rv.slot;closeRiven();showPicker('mod',slot)});
 $('build-riven-form').addEventListener('submit',ev=>{ev.preventDefault();
  const empty=rv.lines.findIndex(x=>!x.id);if(empty>=0){$('build-riven-note').textContent='Choisis un trait pour chaque ligne, ou passe à une configuration avec moins de traits.';lines.querySelector('[data-riven-stat="'+empty+'"]')?.focus();return}
  const slot=rv.slot;if(!place(rivenMod(),slot)){$('build-riven-note').textContent='Un seul Riven peut être installé sur une arme.';return}
  closeRiven();render();$('build-workspace').querySelector('[data-pick-slot="'+slot+'"]')?.focus()});
}
function events(){on('build-tabs','click',ev=>{const b=ev.target.closest('[data-tab]');if(!b)return;const t=b.dataset.tab;showSlot(t);$('build-tabs').querySelector('[data-tab="'+t+'"]')?.focus()});on('build-equip-search','input',renderEquipment);on('build-pick-equipment','click',()=>{toggleEquipment(true);$('build-equip-search').focus()});on('build-cancel-equipment','click',()=>{toggleEquipment(false);$('build-pick-equipment').focus()});on('build-equip-list','click',ev=>{const b=ev.target.closest('[data-equip-id]');if(b)chooseEquipment(b.dataset.equipId)});zoomer=Card.bind($('build-workspace'),zoomLookup);Card.bind($('build-picker'),zoomLookup);on('build-close-picker','click',closePicker);on('build-search','input',()=>{picker.page=0;renderPicker()});on('build-prev','click',()=>{picker.page--;renderPicker()});on('build-next','click',()=>{picker.page++;renderPicker()});on('build-picker-list','click',ev=>{let b=ev.target.closest('[data-pick-id]');if(b)pick(b.dataset.pickId)});on('build-reset','click',()=>{if(state.e&&confirm('Retirer tous les mods de « '+state.e.name+' » ?'))setEquipment(state.e)});on('build-reactor','change',e=>{state.reactor=e.target.checked;render()});on('build-rank','change',e=>{state.rank=Number(e.target.value);render()});on('build-exilus','change',e=>{state.exilus=e.target.checked;if(!state.exilus){let s=state.slots.find(s=>s.kind==='exilus');if(s){s.mod=null;s.pol=s.initial}}render()});on('build-melee','change',e=>{state.melee=e.target.value;let s=state.slots.find(s=>s.kind==='stance');if(s?.mod&&!Load.compatible(s.mod,state.e,'stance',state.melee)){s.mod=null}for(let s of state.slots){if(s.mod&&!Load.compatible(s.mod,state.e,s.kind,state.melee))s.mod=null}render()});on('build-match','click',()=>{for(const s of state.slots){if(!s.mod||!s.mod.pol||(s.kind==='exilus'&&!state.exilus))continue;let p=s.mod.pol;if(s.pol==='omni'&&p!=='umbra')continue;if(p==='omni'&&s.pol)continue;if(E.canUsePol(state.e,s.kind,p))s.pol=p}notice('Polarités adaptées aux mods installés. Tu peux modifier chaque emplacement manuellement.');render()});
$('build-workspace').addEventListener('click',ev=>{let t=ev.target.closest('button');if(!t)return;let d=t.dataset;if(d.pickSlot){let s=state.slots.find(s=>s.key===d.pickSlot);if(s.kind==='stance'&&!state.melee){notice('Choisis d’abord la famille de posture de cette arme.');return}if(s.mod?.custom)openRiven(s.key);else showPicker('mod',s.key)}else if(d.removeSlot){state.slots.find(s=>s.key===d.removeSlot).mod=null;notice();render()}else if(d.pickArc!==undefined){showPicker('arc',d.pickArc)}else if(d.helminth!==undefined){showPicker('helminth',d.helminth)}else if(d.helminthClear!==undefined){state.helminth=null;render()}else if(d.removeArc!==undefined){state.arcs[Number(d.removeArc)].arc=null;render()}});
$('build-workspace').addEventListener('change',ev=>{let t=ev.target,d=t.dataset;if(d.polSlot){const s=state.slots.find(s=>s.key===d.polSlot);if(E.canUsePol(state.e,s.kind,t.value)||t.value===s.initial)s.pol=t.value;render()}else if(d.rankSlot){const s=state.slots.find(s=>s.key===d.rankSlot);s.rank=Number(t.value);render()}else if(d.arcRank!==undefined){state.arcs[Number(d.arcRank)].rank=Number(t.value);render()}else if(d.shardColor!==undefined){let s=state.shards[Number(d.shardColor)];s.color=t.value;s.effect=E.shardEffects(state.e,s.color)[0]?.[0]||'';s.tau=false;render()}else if(d.shardEffect!==undefined){state.shards[Number(d.shardEffect)].effect=t.value;render()}else if(d.shardTau!==undefined){state.shards[Number(d.shardTau)].tau=t.checked;render()}});
on('build-riven-open','click',()=>{if(picker.kind==='mod'&&!$('build-riven-custom').hidden)openRiven(picker.slot)});initRiven();
on('build-copy','click',async()=>{try{await navigator.clipboard.writeText($('build-export-text').value);$('build-export-note').textContent='Build copié !'}catch{$('build-export-text').focus();$('build-export-text').select();$('build-export-note').textContent='Sélectionne et copie le texte.'}});on('build-download','click',()=>{let blob=new Blob([$('build-export-text').value],{type:'text/plain;charset=utf-8'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='Codex-build-'+(loadout.Warframe?.e||state.e).name.replace(/[^\p{L}\p{N}-]+/gu,'-')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)});}
// Builds enregistrés sur cet appareil.
function initBuilds(){
 let builds=load(KEY_BUILDS,[]);if(!Array.isArray(builds))builds=[];builds=builds.filter(b=>b&&typeof b.name==='string'&&b.data);
 const note=t=>{$('build-save-note').textContent=t};
 const list=sel=>{$('build-saved').innerHTML=builds.length?builds.map((b,i)=>opt(i,b.name,sel)).join(''):opt('','Aucun build enregistré','');for(const id of ['build-saved','build-open','build-delete'])$(id).disabled=!builds.length};
 const chosen=()=>builds[Number($('build-saved').value)];
 list();
 $('build-save-form').addEventListener('submit',ev=>{
  ev.preventDefault();
  if(!Load.TABS.some(([t])=>loadout[t])){note('Choisis d’abord une Warframe ou une arme.');return}
  const name=$('build-save-name').value.trim()||(loadout.Warframe?.e||state.e||Object.values(loadout)[0].e).name,at=builds.findIndex(b=>b.name===name);
  if(at>=0&&!confirm('Un build « '+name+' » existe déjà. Le remplacer ?'))return;
  const item={name,data:Load.pack(loadout)},next=at>=0?builds.map((b,i)=>i===at?item:b):builds.concat(item);
  if(!store(KEY_BUILDS,next)){note('Enregistrement impossible : le stockage de ce navigateur est plein ou désactivé.');return}
  builds=next;list(at>=0?at:builds.length-1);$('build-save-name').value='';note('« '+name+' » est enregistré sur cet appareil.');
 });
 on('build-open','click',()=>{
  const b=chosen();if(!b)return;
  if(Object.values(loadout).some(Load.touched)&&!confirm('Ouvrir « '+b.name+' » remplacera le build affiché. Continuer ?'))return;
  const r=Load.unpack(b.data,data);loadout=r.loadout;showSlot(Load.TABS.find(([t])=>loadout[t])?.[0]||'Warframe');
  note('« '+b.name+' » est ouvert.'+(r.dropped?' '+r.dropped+' élément(s) n’existent plus dans les données et ont été retirés.':''));
 });
 on('build-delete','click',()=>{const b=chosen();if(!b||!confirm('Supprimer « '+b.name+' » ?'))return;const next=builds.filter(x=>x!==b);if(store(KEY_BUILDS,next)){builds=next;list();note('« '+b.name+' » est supprimé.')}});
}
function start(){data=window.CODEX_BUILD_DATA;if(window.CodexTauPatch)window.CodexTauPatch.applyBuild(data);if(!data)throw Error('données manquantes');$('build-auth').hidden=true;$('build-tool').hidden=false;const C=window.CODEX_COMPANIONS;if(C)data={...data,equipment:data.equipment.concat(C.equipment),mods:data.mods.concat(C.mods)};data={...data,abilities:window.CODEX_ABILITIES||null};events();initExamples();initBuilds();const r=Load.unpack(load(KEY,{}),data);loadout=r.loadout;showSlot(Load.TABS.find(([t])=>loadout[t])?.[0]||'Warframe')}
async function auth(){try{let r=await fetch('/api/profile?mode=session',{credentials:'same-origin',cache:'no-store'});let s=r.ok?await r.json():null;if(!s?.authenticated){$('build-auth-note').textContent='Connecte-toi avec Discord pour ouvrir l’atelier de builds.';$('build-login').hidden=false;return}await Promise.all(['build-data-v27.js','companions-v51.js','abilities-v53.js'].map(src=>new Promise((ok,no)=>{const script=document.createElement('script');script.src=src;script.onload=ok;script.onerror=no;document.head.appendChild(script)})));start()}catch{$('build-auth-note').textContent='L’atelier est momentanément indisponible. Réessaie dans un instant.';$('build-login').hidden=false}}
auth();
})();
