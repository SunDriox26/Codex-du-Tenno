/* Simulateur de build (mêlée), interface. Dépend de CodexSimEngine, CODEX_CRIT_ARSENAL, CODEX_CRIT_MODES, CODEX_WEAPON_DAMAGE. */
(function(){
'use strict';
const doc=typeof document==='object'?document:null;
const E=typeof window==='object'?window.CodexSimEngine:null;
if(!doc||!E||!doc.getElementById||!doc.getElementById('sim-out'))return;
const $=id=>doc.getElementById(id);
const arsenal=(window.CODEX_CRIT_ARSENAL||[]);
const damage=window.CODEX_WEAPON_DAMAGE||{};
const modes=window.CODEX_CRIT_MODES?.modes||{};
const weapons=arsenal.filter(w=>/mêlée/i.test(w.type||'')&&damage[w.id]?.attacks?.length).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fmt=(n,d=0)=>n==null||!Number.isFinite(n)?'—':n.toLocaleString('fr-FR',{maximumFractionDigits:d,minimumFractionDigits:0});
const el=(tag,props={},kids=[])=>{const n=doc.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='text')n.textContent=v;else if(k==='class')n.className=v;else n.setAttribute(k,v)}for(const c of [].concat(kids))if(c!=null)n.append(c);return n};

const state={weapon:'',attack:'a0',mods:[]};
const fields=['combo','status-count','slam-bonus','external','violet','violet-tau','red','red-tau','faction','level','base-level','health','shield','armor','strip'];
const checks=['energy','sp'];
const DEFAULTS={combo:'1','status-count':'0','slam-bonus':'0',external:'0',violet:'0','violet-tau':'0',red:'0','red-tau':'0',faction:'grineer',level:'100','base-level':'1',health:'300',shield:'0',armor:'500',strip:'0'};

// Factions
for(const [k,f] of Object.entries(E.FACTIONS))$('sim-faction').append(el('option',{value:k,text:f.label}));

// Armes
function fillWeapons(){
 const q=norm($('sim-search').value).trim(),sel=$('sim-weapon'),cur=state.weapon;
 sel.textContent='';
 const list=weapons.filter(w=>!q||norm(w.name).includes(q)||norm(w.en).includes(q));
 for(const w of list)sel.append(el('option',{value:w.id,text:w.name}));
 if(!list.length)sel.append(el('option',{value:'',text:'Aucune arme trouvée'}));
 if(list.some(w=>w.id===cur))sel.value=cur;
 else if(list.length){sel.value=list[0].id;if(state.weapon!==list[0].id){state.weapon=list[0].id;state.attack='a0'}}
}

function currentWeapon(){return weapons.find(w=>w.id===state.weapon)||null}
function currentAttacks(){const w=currentWeapon();return w?E.attacksFor(w.id,damage,modes):[]}

function attackLabel(a){
 if(a.slam&&a.heavy)return 'Frappe au sol lourde';
 if(a.slam)return 'Frappe au sol';
 return a.label;
}
function renderAttacks(){
 const box=$('sim-attacks');box.textContent='';
 const list=currentAttacks();
 if(!list.some(a=>a.key===state.attack))state.attack=list[0]?.key||'a0';
 for(const a of list){
  const id='sim-att-'+a.key;
  const input=el('input',{type:'radio',name:'sim-attack',id,value:a.key});
  input.checked=a.key===state.attack;
  input.addEventListener('change',()=>{state.attack=a.key;update()});
  box.append(el('label',{class:'sim-chip',for:id},[input,el('span',{text:attackLabel(a)})]));
 }
}

// Mods
const groups=[...new Set(E.MODS.map(m=>m.group))];
for(const g of groups){
 const wrap=el('div',{class:'sim-mod-group'},[el('p',{class:'sim-mod-title',text:g})]);
 for(const m of E.MODS.filter(x=>x.group===g)){
  const id='sim-mod-'+m.id;
  const input=el('input',{type:'checkbox',id,value:m.id});
  input.addEventListener('change',()=>{
   if(input.checked){if(!state.mods.includes(m.id))state.mods.push(m.id)}
   else state.mods=state.mods.filter(x=>x!==m.id);
   update();
  });
  wrap.append(el('label',{class:'sim-mod',for:id,title:m.en},[input,el('span',{text:m.fr}),el('small',{text:modSummary(m)})]));
 }
 $('sim-mods').append(wrap);
}
function modSummary(m){
 const p=[];const L=E.TYPE_LABELS;
 if(m.damage)p.push('+'+m.damage+' % dégâts');
 if(m.perStatus)p.push('+'+m.perStatus+' % par statut');
 if(m.heavyDamage)p.push('+'+m.heavyDamage+' % sur attaque lourde');
 if(m.critDamage)p.push('+'+m.critDamage+' % dégâts critiques');
 if(m.critChance)p.push('+'+m.critChance+' % chance critique');
 if(m.bloodRush)p.push('+'+m.bloodRush+' % chance critique par combo');
 if(m.weeping)p.push('+'+m.weeping+' % statut par combo');
 if(m.status)p.push('+'+m.status+' % statut');
 for(const [k,v] of Object.entries(m.elem||{}))p.push('+'+v+' % '+L[k]);
 for(const [k,v] of Object.entries(m.phys||{}))p.push('+'+v+' % '+L[k]);
 if(m.speed)p.push((m.speed>0?'+':'')+m.speed+' % vitesse');
 if(m.slam)p.push('+'+m.slam+' % frappe au sol');
 return p.join(' · ');
}
function syncModChecks(){for(const m of E.MODS){const c=$('sim-mod-'+m.id);if(c)c.checked=state.mods.includes(m.id)}}

function val(id){return $('sim-'+id).value}
function readInput(){
 const w=currentWeapon(),a=currentAttacks().find(x=>x.key===state.attack);
 if(!w||!a)return null;
 return {
  attack:{damage:a.damage,chance:a.chance??(w.base?.criticalChance!=null?w.base.criticalChance*100:0),multiplier:a.multiplier??w.base?.criticalMultiplier??1,status:a.status??(w.base?.procChance!=null?w.base.procChance*100:0),slam:a.slam,heavy:a.heavy},
  cadence:w.base?.fireRate??null,mods:state.mods,combo:val('combo'),statusCount:val('status-count'),slamBonus:val('slam-bonus'),external:val('external'),
  falloff:0,
  shards:{violet:val('violet'),violetTau:val('violet-tau'),red:val('red'),redTau:val('red-tau'),energyOver500:$('sim-energy').checked},
  enemy:{faction:val('faction'),level:val('level'),baseLevel:val('base-level'),health:val('health'),shield:val('shield'),armor:val('armor'),armorStrip:val('strip'),steelPath:$('sim-sp').checked},
  _weapon:w,_attack:a
 };
}

function stat(label,value,extra){return el('div',{class:'sim-stat'},[el('dt',{text:label}),el('dd',{},[value,extra?el('small',{text:extra}):null])])}

function render(r,input){
 const out=$('sim-out');out.textContent='';
 const a=input._attack;
 const target=input.enemy.faction?E.FACTIONS[input.enemy.faction]?.label:'';
 out.append(el('p',{class:'sim-context',text:input._weapon.name+' · '+attackLabel(a)+' · '+target+' niv. '+fmt(r.enemy.level)}));

 const main=el('dl',{class:'sim-key'});
 main.append(stat('Dégât moyen par coup',fmt(r.vsEnemy.average),'sur la santé, après armure'));
 main.append(stat('Dégât max par coup',fmt(r.vsEnemy.max),'palier critique '+r.crit.maxTier));
 main.append(stat('Coups pour tuer',r.hits==null?'—':fmt(r.hits)));
 main.append(stat('Temps pour tuer',r.ttk==null?'—':fmt(r.ttk,2)+' s',r.ttk==null?(a.slam||a.heavy?'cadence non simulée pour cette attaque':'cadence inconnue'):null));
 out.append(main);

 if(a.slam){
  const fall=E.simulate({...input,falloff:1});
  out.append(el('p',{class:'small',text:'Au bord de la zone ('+(a.radius?fmt(a.radius,1)+' m, ':'')+'atténuation) : '+fmt(fall.vsEnemy.average)+' en moyenne.'}));
 }

 const det=el('dl',{class:'sim-detail'});
 det.append(stat('Chance critique',fmt(r.crit.chance,1)+' %'));
 det.append(stat('Multiplicateur critique','×'+fmt(r.crit.multiplier,2)));
 det.append(stat('Chance de statut',fmt(r.status,1)+' %'));
 det.append(stat('Sans critique (brut)',fmt(r.hit.nonCrit)));
 det.append(stat('Moyen (brut)',fmt(r.hit.average)));
 det.append(stat('Max (brut)',fmt(r.hit.max)));
 det.append(stat('DPS (attaque normale)',r.dps==null?'—':fmt(r.dps)));
 det.append(stat('Vitesse d’attaque',r.speed==null?'—':fmt(r.speed,2)+' coups/s'));
 out.append(det);

 if(r.crit.tiers.length){
  const p=el('p',{class:'small sim-tiers'});
  p.append('Paliers : ');
  r.crit.tiers.forEach((t,i)=>{if(i)p.append(' · ');p.append(el('span',{class:'sim-tier sim-tier-'+Math.min(3,t.tier),text:fmt(t.probability*100,1)+' % au palier '+t.tier+' (×'+fmt(t.multiplier,2)+')'}))});
  out.append(p);
 }

 const table=el('table',{class:'sim-table'});
 table.append(el('caption',{text:'Répartition d’un coup sans critique'}));
 table.append(el('thead',{},el('tr',{},[el('th',{scope:'col',text:'Type'}),el('th',{scope:'col',text:'Brut'}),el('th',{scope:'col',text:'Faction'}),el('th',{scope:'col',text:'Sur la santé'})])));
 const tb=el('tbody');
 for(const row of r.rows)tb.append(el('tr',{},[el('th',{scope:'row',text:row.label}),el('td',{text:fmt(row.raw)}),el('td',{class:row.faction>1?'sim-up':row.faction<1?'sim-down':'',text:'×'+fmt(row.faction,1)}),el('td',{text:fmt(row.health)})]));
 table.append(tb);out.append(table);

 const en=el('dl',{class:'sim-detail sim-enemy'});
 en.append(stat('Santé',fmt(r.enemy.health)));
 en.append(stat('Bouclier',fmt(r.enemy.shield)));
 en.append(stat('Armure',fmt(r.enemy.armor)));
 en.append(stat('Réduction d’armure',fmt(r.enemy.dr*100,1)+' %'));
 out.append(el('h3',{text:'Ennemi au niveau '+fmt(r.enemy.level)}),en);

 const bar=$('sim-bar');if(bar){bar.textContent='';for(const [k,v] of [['Moyen',fmt(r.vsEnemy.average)],['Max',fmt(r.vsEnemy.max)],['Coups',r.hits==null?'—':fmt(r.hits)],['Temps',r.ttk==null?'—':fmt(r.ttk,1)+' s']])bar.append(el('span',{},[el('small',{text:k}),el('b',{text:v})]))}
 const notes=[];
 if(r.modsIgnored)notes.push('Plus de 8 mods cochés : seuls les 8 premiers comptent.');
 if(a.slam&&!(Number(input.slamBonus)>0)&&!input.mods.includes('seismic-wave'))notes.push('Aucun bonus de frappe au sol actif.');
 if(!a.slam&&Number(input.slamBonus)>0)notes.push('Le bonus de frappe au sol ne s’applique qu’aux attaques au sol.');
 if(r.shards.count>5)notes.push('Plus de 5 fragments saisis : une Warframe n’en porte que 5.');
 for(const n of notes)out.append(el('p',{class:'small sim-warn',text:n}));
}

function elementsLine(){
 const order=state.mods.map(id=>E.MOD_INDEX[id]).flatMap(m=>Object.keys(m?.elem||{}));
 const a=currentAttacks().find(x=>x.key===state.attack);
 for(const k of E.PRIMARY)if(a?.damage?.[k])order.push(k);
 const uniq=order.filter((k,i)=>order.indexOf(k)===i);
 const L=E.TYPE_LABELS,parts=[];
 for(let i=0;i<uniq.length;i+=2){const x=uniq[i],y=uniq[i+1];parts.push(y?L[x]+' + '+L[y]+' = '+L[E.COMBOS[x+'+'+y]||E.COMBOS[y+'+'+x]]:L[x])}
 $('sim-elements').textContent=parts.length?'Éléments : '+parts.join(' · '):'';
}

function update(){
 $('sim-combo-out').textContent='×'+fmt(Number(val('combo')),1);
 $('sim-mod-count').textContent=Math.min(state.mods.length,99)+'/8';
 $('sim-mod-count').classList.toggle('sim-over',state.mods.length>8);
 elementsLine();
 const input=readInput();
 if(!input){$('sim-out').textContent='';$('sim-out').append(el('p',{class:'small',text:'Choisis une arme pour lancer la simulation.'}));return}
 const a=input._attack;
 $('sim-attack-note').textContent=a.slam?('Zone de '+(a.radius?fmt(a.radius,1)+' m':'rayon inconnu')+'. Dégâts de base : '+fmt(Object.values(a.damage).reduce((s,v)=>s+v,0))+'.'):a.heavy?'Attaque lourde : dégâts multipliés par le combo.':'';
 render(E.simulate(input),input);
 saveHash();
}

// Lien partageable
function snapshot(){const o={w:state.weapon,a:state.attack,m:state.mods};for(const f of fields)if(val(f)!==DEFAULTS[f])o[f]=val(f);for(const c of checks)if($('sim-'+c).checked)o[c]=1;return o}
function saveHash(){try{const h='#b='+encodeURIComponent(JSON.stringify(snapshot()));if(location.hash!==h)history.replaceState(null,'',h)}catch{}}
function loadHash(){
 try{
  const m=/^#b=(.+)$/.exec(location.hash||'');if(!m)return;
  const o=JSON.parse(decodeURIComponent(m[1]));if(!o||typeof o!=='object')return;
  if(typeof o.w==='string'&&weapons.some(w=>w.id===o.w))state.weapon=o.w;
  if(typeof o.a==='string'&&/^a\d{1,2}$/.test(o.a))state.attack=o.a;
  if(Array.isArray(o.m))state.mods=o.m.filter(id=>typeof id==='string'&&E.MOD_INDEX[id]).slice(0,12);
  for(const f of fields)if(typeof o[f]==='string'&&o[f].length<12)$('sim-'+f).value=o[f];
  for(const c of checks)$('sim-'+c).checked=!!o[c];
 }catch{}
}

$('sim-search').addEventListener('input',()=>{fillWeapons();renderAttacks();update()});
$('sim-weapon').addEventListener('change',e=>{state.weapon=e.target.value;state.attack='a0';renderAttacks();update()});
for(const f of fields)$('sim-'+f).addEventListener('input',update);
for(const c of checks)$('sim-'+c).addEventListener('change',update);
$('sim-slam-300').addEventListener('click',()=>{$('sim-slam-bonus').value=String((Number(val('slam-bonus'))||0)+300);update()});
$('sim-share').addEventListener('click',async()=>{
 saveHash();
 try{await navigator.clipboard.writeText(location.href);$('sim-share-note').textContent='Lien copié : il recharge exactement ce build.'}
 catch{$('sim-share-note').textContent='Copie impossible ici : copie l’adresse de la page, elle contient le build.'}
});
$('sim-reset').addEventListener('click',()=>{
 state.mods=[];for(const f of fields)$('sim-'+f).value=DEFAULTS[f];for(const c of checks)$('sim-'+c).checked=false;
 syncModChecks();$('sim-share-note').textContent='';update();
});

const gram=weapons.find(w=>w.en==='Gram Prime');
state.weapon=gram?gram.id:(weapons[0]?.id||'');
loadHash();
fillWeapons();syncModChecks();renderAttacks();update();
})();
