'use strict';
/* Obtention des mods : tableaux Ennemis, Missions, Marchands, autres méthodes et farm recommandé.
   Les données (mod-sources-data.js, générées par scripts/generate-mod-sources.py) ne sont chargées
   que si la page affiche au moins un mod. */
(function(global){
 const DATA='mod-sources-data.js',OFFICIAL='https://www.warframe.com/droptables',WFCD='https://github.com/WFCD/warframe-drop-data';
 const MODES=['Normal','Route de l’Acier','Événement'],SHOWN=6;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
 const number=n=>n.toLocaleString('fr-FR',n<1?{maximumSignificantDigits:3}:{maximumFractionDigits:2});
 const percent=n=>n>0?number(n)+'\u00a0%':'Taux inconnu';
 // Ce que désigne la rotation dépend du type de mission.
 const ORDER={A:['1er','1re'],B:['2e','2e'],C:['3e','3e']};
 const ROTATION={
  'Espionnage':r=>ORDER[r][0]+' coffre de données piraté','Caches':r=>ORDER[r][1]+' cache trouvée','Course':r=>ORDER[r][0]+' transport détruit',
  'Survie':r=>({A:'5 et 10 min',B:'15 min',C:'20 min'}[r]),'Défense':r=>({A:'vagues 3 et 6',B:'vague 9',C:'vague 12'}[r]),
  'Interception':r=>({A:'manches 1 et 2',B:'manche 3',C:'manche 4'}[r]),'Excavation':r=>({A:'excavations 1 et 2',B:'3e excavation',C:'4e excavation'}[r]),
  'Récupération infestée':r=>({A:'manches 1 et 2',B:'manche 3',C:'manche 4'}[r]),
  'Sauvetage':r=>({A:'otage sauvé, alarme déclenchée',B:'sans alarme, ou tous les gardiens éliminés',C:'sans alarme et tous les gardiens éliminés'}[r]),
  'Perturbation':()=>'selon la manche et les conduits réussis','Mise à prix':()=>'table du moment, elle change toutes les 2\u00a0h\u00a030'
 };
 const NIGHTMARE={A:'Mercure, Vénus, Terre, Mars',B:'Phobos, Cérès, Jupiter, Europe, Saturne, Néant, Lua, Forteresse Kuva, Deimos',C:'Uranus, Neptune, Pluton, Éris, Sedna'};
 const rotationNote=p=>!p.rotation?'':p.name==='Missions en mode Cauchemar'?NIGHTMARE[p.rotation]||'':ROTATION[p.type]?.(p.rotation)||'';
 // Conseils du Codex, par type de mission.
 const LOOT='Nekros, Khora ou Hydroid, qui peuvent augmenter le butin des ennemis',HOLD='Frost, Gara ou Limbo pour protéger l’objectif',FAST='Volt, Gauss ou Titania pour aller vite';
 const ADVICE={
  'Espionnage':['Pirate les coffres sans déclencher l’alarme, puis rejoins l’extraction et relance.','Ivara, Loki ou Wukong pour rester discret'],
  'Survie':['Reste jusqu’à la rotation visée, puis extrais et relance si elle demande moins de 20 minutes.',LOOT],
  'Défense':['Tiens jusqu’à la vague visée, puis extrais et relance.',HOLD],'Interception':['Garde au moins trois points sur quatre jusqu’à la manche visée.',HOLD],
  'Excavation':['Alimente plusieurs foreuses à la fois pour atteindre plus vite la rotation visée.',HOLD],
  'Caches':['Cherche les trois caches avant de rejoindre l’extraction. Un mod ou compagnon qui détecte le butin aide beaucoup.',FAST],
  'Sauvetage':['Libère l’otage sans alarme et élimine les gardiens pour obtenir la meilleure rotation.','Ivara, Loki ou Wukong pour rester discret'],
  'Mise à prix':['Vérifie la table du moment auprès du donneur de mission avant de partir, puis termine l’étape indiquée.',FAST],
  'Capture':['Va droit à la cible, capture-la et extrais.',FAST],'Extermination':['Suis le marqueur et extrais dès le compte atteint.',FAST]
 };
 const DEFAULT=['Termine l’objectif, extrais et relance la mission.',FAST];
 let data=null,loading=null;
 const where=p=>p.planets.join(', ');
 function places(mod){
  return (mod.r||[]).map(([index,value,wiki])=>{
   const [kind,name,planets,...x]=data.places[index],base={kind,name,planets:planets.map(i=>data.planets[i])};
   if(kind==='m')return {...base,type:x[0],mode:x[1],rotation:x[2],cond:x[3],chance:value};
   return {...base,faction:x[0],spot:x[1],total:x[2],share:value,chance:x[2]*value/100,wiki};
  });
 }
 const cell=(label,html,cls='')=>'<td role="cell" data-label="'+label+'"'+(cls?' class="'+cls+'"':'')+'>'+(html||'<span class="ms-none">–</span>')+'</td>';
 const small=s=>s?'<small>'+esc(s)+'</small>':'';
 const unknown=s=>s?esc(s):'<span class="ms-unknown">Non précisé</span>';
 function table(caption,heads,rows){
  const body=list=>'<table class="ms-table" role="table" aria-label="'+esc(caption)+'"><thead role="rowgroup"><tr role="row">'+heads.map(h=>'<th role="columnheader" scope="col">'+h+'</th>').join('')+'</tr></thead><tbody role="rowgroup">'+list.join('')+'</tbody></table>';
  return body(rows.slice(0,SHOWN))+(rows.length>SHOWN?'<details class="ms-more"><summary>Afficher les '+(rows.length-SHOWN)+' autres lignes</summary>'+body(rows.slice(SHOWN))+'</details>':'');
 }
 const row=(cells,best)=>'<tr role="row"'+(best?' class="ms-best"':'')+'>'+cells+'</tr>';
 const rate=(chance,note)=>chance>0?'<strong>'+percent(chance)+'</strong>'+note:'<span class="ms-unknown">Taux inconnu</span>';
 function enemyTable(list){
  const lasting=e=>!/seulement pendant|absent/.test(e.spot),top=list.find(lasting)?.chance;
  return table('Ennemis qui lâchent ce mod',['Ennemi','Faction','Localisation','Chance par élimination'],list.map(e=>row(
   '<th role="rowheader" scope="row" data-label="Ennemi">'+esc(e.name)+'</th>'+cell('Faction',unknown(e.faction))+
   cell('Localisation',e.planets.length?esc(where(e))+small(cap(e.spot)):unknown(cap(e.spot)))+
   cell('Chance par élimination',rate(e.chance,(e.total<100?'<small>'+percent(e.total)+' × '+percent(e.share)+'</small>':'')+(e.wiki?'<small class="ms-gap">Écart : le wiki donne '+percent(e.wiki)+'</small>':'')),'ms-rate'),e.chance>0&&e.chance===top&&lasting(e))));
 }
 function missionTable(list){
  const top=list.find(m=>m.mode!==2)?.chance;
  return table('Missions qui donnent ce mod',['Planète','Nœud','Type','Mode','Rotation','Chance par récompense'],list.map(m=>row(
   cell('Planète',esc(where(m)))+'<th role="rowheader" scope="row" data-label="Nœud">'+esc(m.name)+small(cap(m.cond))+'</th>'+cell('Type',esc(m.type))+cell('Mode',MODES[m.mode])+
   cell('Rotation',m.rotation?esc(m.rotation)+small(rotationNote(m)):'')+cell('Chance par récompense',rate(m.chance,''),'ms-rate'),m.mode!==2&&m.chance===top)));
 }
 const sellerTable=list=>table('Marchands qui proposent ce mod',['Marchand','Localisation','Rang requis','Prix et monnaie'],list.map(([,name,place,rank,price,note])=>row(
  '<th role="rowheader" scope="row" data-label="Marchand">'+esc(name)+small(note)+'</th>'+cell('Localisation',unknown(cap(place)))+cell('Rang requis',rank?esc(cap(rank)):'Aucun rang indiqué')+cell('Prix et monnaie','<strong>'+esc(cap(price))+'</strong>'))));
 const otherList=list=>'<ul class="ms-other">'+list.map(([,title,text,place])=>'<li><strong>'+esc(title)+'</strong><span>'+esc(cap(text))+(place?' ('+esc(place)+')':'')+'.</span></li>').join('')+'</ul>';
 const missionName=p=>esc([p.name,where(p)].filter(Boolean).join(', '));
 const describe=p=>p.kind==='m'
  ?missionName(p)+(p.type?', '+esc(p.type):'')+(p.mode===1?', Route de l’Acier':'')+(p.rotation?', rotation '+esc(p.rotation):'')+' : '+percent(p.chance)+' par récompense'
  :esc(p.name)+(p.planets.length?' ('+esc(where(p))+')':'')+' : '+percent(p.chance)+' par élimination';
 const sellerText=s=>'acheter le mod, '+esc(s[1])+(s[2]?' ('+esc(s[2])+')':'')+', pour '+esc(s[4]);
 function farm(mod,list,ways){
  const tradable=mod.i?.[1],out=[],line=(k,v)=>{if(v)out.push('<div><dt>'+k+'</dt><dd>'+v+'</dd></div>');};
  const trade='l’acheter à un autre joueur, le mod est échangeable';
  const sure=ways.find(w=>w[0]==='v'&&!/temporaire/i.test(w[5]));
  if(!mod.f){
   if(!list.length&&!ways.length)return '';
   const guaranteed=ways.some(w=>/^(?:Fourni|Récompense de quête|Épreuve|Jonction|Tribut|Événement|Saison)/.test(w[1]));
   return '<p>'+(guaranteed&&!list.length?'Ce mod ne se farme pas : il s’obtient par la méthode indiquée plus bas.':'Aucun farm permanent ne peut être conseillé : les sources connues sont temporaires, ou leur taux ou leur lieu n’est pas publié.')+(tradable?' Entre deux disponibilités, tu peux '+trade+'.':'')+'</p>';
  }
  const [kind,index,minutes,other]=mod.f,spare=other>=0?list[other]:null;
  if(kind==='v'){
   const s=ways[index];
   line('Où',esc([s[1],s[2]].filter(Boolean).join(', ')));line('Cible','Achat direct'+(s[3]?', condition : '+esc(s[3]):''));line('Chance','Garantie');line('Prix','<strong>'+esc(s[4])+'</strong>');
   line('Pourquoi',spare?'L’achat est garanti, alors que la meilleure source au hasard connue reste peu rentable.':'L’achat est garanti et ne dépend d’aucun tirage.');
   line('Alternative',spare?describe(spare)+(tradable?'. Tu peux aussi '+trade:'')+'.':tradable?cap(trade)+'.':'');
  }else if(kind==='m'){
   const p=list[index],[plan,frames]=ADVICE[p.type]||DEFAULT,note=rotationNote(p);
   line('Planète',esc(where(p)));line('Mission','<strong>'+esc(p.name)+'</strong>'+(p.type?', '+esc(p.type):'')+(p.mode===1?', Route de l’Acier':''));
   line('Cible',[p.rotation?'Rotation '+esc(p.rotation)+(note?' ('+esc(note)+')':''):'Récompense de fin de mission',esc(p.cond)].filter(Boolean).join(', '));
   line('Chance','<strong>'+percent(p.chance)+'</strong> par récompense');
   line('Pourquoi','Meilleur rapport entre le taux et la durée parmi les missions permanentes comparées : environ '+minutes+' min de jeu en moyenne pour un exemplaire. Les durées de mission sont des estimations du Codex.');
   line('Stratégie',plan);line('Warframes',frames+'.');
   line('Alternative',spare?'Mission plus accessible, '+describe(spare)+'.':sure?cap(sellerText(sure))+'.':tradable?cap(trade)+'.':'');
  }else{
   const e=list[index];
   line('Planète',esc(where(e)));line('Cible','<strong>'+esc(e.name)+'</strong>'+(e.faction?', '+esc(e.faction):''));line('Lieu',esc(cap(e.spot)));
   line('Chance','<strong>'+percent(e.chance)+'</strong> par élimination');
   line('Pourquoi','Meilleur taux par élimination parmi les ennemis dont le lieu est connu. Leur fréquence d’apparition n’est pas publiée : il manque cette donnée pour comparer la rentabilité exacte.'+(list.some(p=>p.kind==='m'&&p.mode!==2)?' Les missions listées plus bas restent à tenter, mais leur durée varie trop pour être comparée.':''));
   line('Stratégie','Choisis une mission où cet ennemi apparaît sans limite de nombre, comme une Survie, si la zone en propose une. '+(e.planets.some(x=>/Proxima/.test(x))?'':'Sur la Route de l’Acier, la chance de mod des ennemis est doublée.'));
   line('Warframes',LOOT+'.');
   line('Alternative',spare?describe(spare)+'.':sure?cap(sellerText(sure))+'.':tradable?cap(trade)+'.':'');
  }
  return '<dl>'+out.join('')+'</dl>';
 }
 function split(mod){
  const list=places(mod),ways=mod.w||[];
  return {list,ways,enemies:list.filter(p=>p.kind==='e'),missions:list.filter(p=>p.kind==='m'),sellers:ways.filter(w=>w[0]==='v'),others:ways.filter(w=>w[0]==='o')};
 }
 function full(en){
  const mod=data.mods[en],wikiPage='https://wiki.warframe.com/w/'+encodeURIComponent(en.replace(/ /g,'_'));
  if(!mod||!mod.r&&!mod.w)return '<p><strong class="ms-unknown">Taux inconnu.</strong> Aucune source d’obtention vérifiable dans les tables officielles du '+esc(data.tables)+' ni sur le wiki.</p>';
  const s=split(mod),block=(title,html)=>'<h3>'+title+'</h3>'+html;let html='';
  if(mod.i)html+='<p class="ms-facts">'+[mod.i[0]&&'Polarité '+(mod.i[0]==='Universal'?'universelle':mod.i[0]),mod.i[1]?'Échangeable entre joueurs':'Non échangeable'].filter(Boolean).join(' · ')+'</p>';
  const advice=farm(mod,s.list,s.ways);
  if(advice)html+='<div class="ms-farm"><h3>Farm recommandé</h3>'+advice+'</div>';
  if(s.enemies.length)html+=block('Ennemis',enemyTable(s.enemies)+'<p class="ms-note">Chance réelle par élimination : chance que l’ennemi lâche un mod × part de ce mod. Sur la Route de l’Acier, la chance de mod des ennemis est doublée, sauf en Railjack.</p>');
  if(s.missions.length)html+=block('Missions',missionTable(s.missions)+'<p class="ms-note">Chance à chaque récompense de la rotation indiquée. Les boosters et la Route de l’Acier ne la changent pas.</p>');
  if(s.sellers.length)html+=block('Marchands',sellerTable(s.sellers));
  if(s.others.length)html+=block('Autres méthodes',otherList(s.others));
  return html+'<p class="ms-sources">Tables de butin officielles du '+esc(data.tables)+', recoupées avec le wiki le '+esc(data.verified)+'. En cas d’écart, le taux officiel est gardé et l’écart est signalé. Sources : <a href="'+OFFICIAL+'" target="_blank" rel="noopener noreferrer">tables officielles</a>, <a href="'+WFCD+'" target="_blank" rel="noopener noreferrer">relevé WFCD</a>, <a href="'+esc(wikiPage)+'" target="_blank" rel="noopener noreferrer">page du wiki</a>.</p>';
 }
 // Version courte, pour le tableau des augmentations d'une fiche Warframe.
 function compact(en){
  const mod=data.mods[en];if(!mod||!mod.r&&!mod.w)return '<p class="small ms-unknown">Taux inconnu : aucune source vérifiable.</p>';
  const s=split(mod),rows=s.sellers.map(w=>'<strong>'+esc(w[1])+'</strong>'+[w[2],w[3]&&(/^(?:après|accès|rang|Route)/.test(w[3])?w[3]:'Rang '+w[3]),w[4],w[5]].filter(Boolean).map(x=>'<small>'+esc(cap(x))+'</small>').join(''))
   .concat(s.list.map(p=>{const t=describe(p),at=t.lastIndexOf(' : '),a=t.slice(0,at),b=t.slice(at+3);return '<strong>'+a+'</strong><small>'+b+'</small>'+(p.cond?'<small>'+esc(cap(p.cond))+'</small>':'');}))
   .concat(s.others.map(w=>'<strong>'+esc(w[1])+'</strong><small>'+esc(cap(w[2]))+(w[3]?' ('+esc(w[3])+')':'')+'</small>'));
  const ul=a=>'<ul class="ms-compact">'+a.map(x=>'<li>'+x+'</li>').join('')+'</ul>';
  return ul(rows.slice(0,4))+(rows.length>4?'<details class="ms-more"><summary>Afficher les '+(rows.length-4)+' autres sources</summary>'+ul(rows.slice(4))+'</details>':'');
 }
 function load(){
  return loading??=new Promise((done,fail)=>{
   if(global.CODEX_MOD_SOURCES)return done();
   const s=global.document.createElement('script');s.src=DATA;s.onload=()=>global.CODEX_MOD_SOURCES?done():fail();s.onerror=fail;global.document.head.append(s);
  }).then(()=>{data=global.CODEX_MOD_SOURCES;});
 }
 const holder=(r,view='full')=>'<div class="mod-sources" data-mod="'+esc(r.en||'')+'" data-view="'+view+'"><p class="small">Chargement des sources d’obtention…</p></div>';
 function mount(root){
  const nodes=[...root.querySelectorAll('.mod-sources[data-mod]')];if(!nodes.length)return Promise.resolve();
  return load().then(()=>nodes.forEach(n=>{n.innerHTML=(n.dataset.view==='compact'?compact:full)(n.dataset.mod);}),
   ()=>nodes.forEach(n=>{n.innerHTML='<p class="small">Les sources d’obtention n’ont pas pu être chargées. Recharge la page, ou consulte les <a href="'+OFFICIAL+'" target="_blank" rel="noopener noreferrer">tables officielles</a>.</p>';}));
 }
 global.CodexModSources={holder,mount,render:(source,en,view)=>{data=source;return (view==='compact'?compact:full)(en);},percent};
})(window);
