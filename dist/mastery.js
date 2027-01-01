'use strict';
(() => {
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const num=n=>new Intl.NumberFormat('fr-FR').format(n);
const labels=['Sans rang','Initié','Initié d’Argent','Initié d’Or','Novice','Novice d’Argent','Novice d’Or','Disciple','Disciple d’Argent','Disciple d’Or','Chercheur','Chercheur d’Argent','Chercheur d’Or','Chasseur','Chasseur d’Argent','Chasseur d’Or','Aigle','Aigle d’Argent','Aigle d’Or','Tigre','Tigre d’Argent','Tigre d’Or','Dragon','Dragon d’Argent','Dragon d’Or','Sage','Sage d’Argent','Sage d’Or','Maître','Maître Avancé','Maître Véritable'];
const tests=['Aucun test préalable. Termine le Trophée de Vor pour accéder aux épreuves.','Éliminer les vagues avec une arme principale.','Réussir le combat avec une arme secondaire.','Vaincre les ennemis uniquement en mêlée.','Tenir face aux ennemis jusqu’à la fin du chronomètre.','Pirater les consoles avant l’expiration du temps.','Toucher les cibles avec précision dans le délai.','Terminer plusieurs vagues dans le temps imparti.','Progresser de plateforme en plateforme grâce aux orbes.','Éliminer discrètement les ennemis en mêlée.','Combattre sur un plancher dont les cases disparaissent.','Parcourir un trajet d’obstacles chronométré.','Éliminer les cibles en surveillant les lasers du carrousel.','Combattre sur des plateformes temporaires et rester mobile.','Surmonter trois vagues de niveau plus élevé.','Contrôler et défendre les points d’interception.','Maintenir la cible de défense en vie sur plusieurs vagues.','Vaincre les ennemis tout en gérant le chronomètre.','Défendre l’objectif pendant cinq vagues.','Libérer puis escorter le prisonnier sans alerter les gardes.','Franchir le parcours aérien dans le temps imparti.','Éliminer les ennemis et récupérer du temps en frappant les orbes.','Remporter trois manches dans l’arène.','Capturer les points mobiles avant la fin du délai.','Détruire l’orbe avec l’Opérateur.','Utiliser l’Archwing pour terminer l’épreuve chronométrée.','Suivre et capturer les points mobiles du parcours avancé.','Remporter l’épreuve de collecte de points de l’Index.','Exploiter le Thermia pour rendre les ennemis vulnérables.','Éliminer les ennemis à temps, chaque élimination prolongeant le délai.','Survivre aux vagues et activer les capsules de survie à temps.'];
const sources={
 guide:['Guide officiel','https://www.warframe.com/fr/news/mastery-ranks-guide'],
 wiki:['Wiki Warframe','https://wiki.warframe.com/w/Mastery_Rank'],
 extract:['Support officiel · extracteurs','https://support.warframe.com/hc/fr/articles/200492204-Extracteurs'],
 trade:['Support officiel · échanges','https://support.warframe.com/hc/en-us/articles/37999066923533-Trading-FAQ-Safe-Trading-Tips'],
 quests:['Support officiel · quêtes','https://support.warframe.com/hc/fr/articles/218290327-Conseils-pour-les-Qu%C3%AAtes-jusqu-au-Second-R%C3%AAve-spoilers-minimaux'],
 questsAfter:['Support officiel · quêtes','https://support.warframe.com/hc/fr/articles/9503863772557-Conseils-pour-les-Qu%C3%AAtes-apr%C3%A8s-le-Second-R%C3%AAve-spoilers'],
 synd:['Guide officiel · Syndicats','https://www.warframe.com/fr/news/syndicates-guide'],
 patch35:['MAJ 35','https://www.warframe.com/en/patch-notes/pc/35-0-0'],
 patch39:['MAJ 39','https://www.warframe.com/fr/patch-notes/pc/39-0-0'],
 patch385:['MAJ 38.5','https://www.warframe.com/en/patch-notes/pc/38-5-0'],
 patch40:['MAJ 40','https://www.warframe.com/fr/patch-notes/pc/40-0-0'],
 patch29:['MAJ 29','https://www.warframe.com/en/patch-notes/switch/29-0-0'],
 patch30:['MAJ 29.3','https://www.warframe.com/fr/patch-notes/pc/29-3-0'],
 patch41:['MAJ 41','https://www.warframe.com/en/patch-notes/pc/41-0-0'],
 aya:['Correctif officiel 23.10.5','https://www.warframe.com/en/patch-notes/pc/23-10-5'],
 bounty:['Wiki · Mises à Prix','https://wiki.warframe.com/w/Bounty'],
 steel:['Wiki · Route d’Acier','https://wiki.warframe.com/w/Steel_Path'],
 riven:['Wiki · Rivens','https://wiki.warframe.com/w/Riven_Mods'],
 standing:['MAJ 30.3','https://www.warframe.com/en/patch-notes/pc/30-3-0'],
 traces:['Devstream 77','https://www.warframe.com/en/news/devstream-77-overview'],
 forma:['MAJ 30.9','https://www.warframe.com/fr/patch-notes/xbox/30-9-0']
};
const notes={
0:[
 ['Commencer l’aventure','Le PM 0 n’empêche pas de progresser dans les quêtes principales : les jonctions et les quêtes gardent leurs propres prérequis.','patch35'],
 ['Extracteur de ressources','Un drone peut être déployé sur une planète dont les nœuds ont été terminés.','extract'],
 ['Mises à Prix de départ','Le premier niveau de Mises à Prix n’impose pas de PM supplémentaire, après les prérequis locaux.','bounty']
],
1:[
 ['La Veillée de Saya','Après le Trophée de Vor, une Mise à Prix d’introduction à Cetus et la discussion avec Konzu.','quests'],
 ['Mises à Prix 10–30','Accès à ce niveau de difficulté dans les paysages concernés, une fois leur introduction terminée.','bounty'],
 ['Bazar de Maroo','Accès au Bazar et à la chasse hebdomadaire aux sculptures Ayatan lorsque le chemin vers Mars est ouvert.','wiki','codex-1581258748624900106']
],
2:[
 ['Échanges de joueur à joueur','Les échanges deviennent accessibles avec TennoGuard 2FA et les conditions du compte remplies.','trade'],
 ['Mises à Prix 20–40','Nouveau niveau de difficulté dans les paysages concernés.','bounty']
],
3:[
 ['Syndicats de faction','La console de l’Orbiteur permet de choisir une allégeance aux six factions, et de monter en réputation.','synd','codex-1581287792988655616'],
 ['La Surfeuse','Accès à la quête de Yareli après Vox Solaris.','patch35','codex-1581333654767018076'],
 ['Mises à Prix 30–50','Nouveau niveau de difficulté dans les paysages concernés.','bounty']
],
4:[['Protocole : Exclusion','Quête de Protea : atteins le PM 4, puis remplis les prérequis de Vox Solaris et de la progression.','quests','codex-1581333652158021764']],
5:[
 ['Deuxième extracteur','Possibilité de faire fonctionner deux drones de ressources simultanément.','extract'],
 ['Liches Kuva et Sœurs de Parvos','PM 5 et La Guerre Intérieure ; Marée Montante est également requise pour le cycle de Liche Kuva, ainsi que les prérequis propres aux Adversaires.','patch39','codex-1581258385687449661'],
 ['Sorties et siphons Kuva','PM 5 et La Guerre Intérieure terminée ; les Sorties demandent aussi un équipement répondant aux conditions de mission.','patch35','codex-1581284740156231731'],
 ['Conseiller Vay Hek','Accès au nœud d’assassinat Oro sur Terre si sa voie est ouverte.','wiki'],
 ['Les Sables d’Inaros','Permet l’achat de la clé de quête chez Baro Ki’Teer ; accès à Phobos nécessaire.','quests','codex-1581333427435601981'],
 ['Mises à Prix 40–60','Accès au niveau de difficulté ordinaire supérieur dans les paysages concernés.','bounty']
],
7:[['Le Bosquet d’Argent','Quête de Titania : PM 7 et Le Second Rêve terminé.','questsAfter','codex-1581333428127924298']],
8:[
 ['Helminth','Le segment d’Helminth devient achetable chez le Fils avec le rang 3 des Entrati. Il ouvre l’absorption et l’infusion de pouvoirs après installation.','patch29','codex-1581326686702542959'],
 ['Mods Riven','Le premier niveau des Rivens devient accessible ; chacun conserve son propre PM requis entre 8 et 16.','riven','codex-1581404438986358894'],
 ['Relais','Le PM ne bloque plus l’accès aux relais de palier supérieur ; les destinations doivent aussi être ouvertes dans la Carte Céleste.','wiki','codex-1581331129510658269']
],
10:[
 ['Troisième extracteur','Trois drones simultanément, hors bonus de fondateur ou Prime Access.','extract'],
 ['Sculptures Ayatan','Installation automatique des étoiles disponibles dans les sculptures.','aya','codex-1581258748624900106'],
 ['Configurations d’armes et d’apparence','Possibilité d’acheter des configurations supplémentaires pour les équipements compatibles.','wiki'],
 ['Mises à Prix de la Route d’Acier','Disponibles après avoir débloqué la Route d’Acier et terminé la progression propre au paysage.','steel']
],
11:[['Arcanes légendaires','Accès aux échanges des améliorations arcanes de rareté légendaire, si les conditions d’échange sont satisfaites.','wiki']],
12:[['Armes principales des Syndicats','Les principales des six factions atteignent leur PM requis ; leur achat reste lié au rang de réputation ou à un échange.','wiki','codex-1581288564417626146']],
16:[['Rivens de PM 16','Le prérequis de maîtrise le plus élevé des Rivens est atteint. Les autres conditions d’échange restent applicables.','riven','codex-1581404438986358894']],
17:[['Armes Coda','L’achat des armes Coda chez Eleanor exige le PM 17, la progression de 1999 et les monnaies correspondantes.','patch385']],
30:[
 ['Maître Véritable','Obtention de 3 Formas Umbra, 15 emplacements d’équipement supplémentaires, 30 emplacements Riven, des émojis, un geste et une décoration Sumdali.','patch30'],
 ['Bénédictions en relais','Le laraire du Maître Véritable permet de distribuer une bénédiction pendant trois heures : affinité, crédits, chances de ressources, dégâts, santé ou boucliers. Délais de réutilisation : 23 h.','patch30'],
 ['Équipement après Forma','Une Warframe ayant reçu au moins un Forma peut satisfaire certaines exigences de rang 30 des Sorties et Arbitrages même si elle vient d’être réinitialisée. Les autres conditions demeurent.','forma']
]
};
const max=36;
const items=window.MASTERY_EQUIPMENT||[];
const rankName=r=>r<=30?labels[r]:'Légendaire '+(r-30);
const rankCode=r=>r<=30?'PM '+r:'RL '+(r-30);
const mastery=r=>r<=30?2500*r*r:2250000+(r-30)*147500;
const sourceLink=key=>sources[key]?'<a class="mastery-source" href="'+esc(sources[key][1])+'" target="_blank" rel="noopener noreferrer">'+esc(sources[key][0])+'</a>':'';
const p=new URLSearchParams(location.search);
let rank=/^\d+$/.test(p.get('pm')||'')?Math.max(0,Math.min(max,Number(p.get('pm')))):0;
let page=1,pageSize=36;
function rankUrl(){const x=new URLSearchParams();x.set('pm',rank);return 'maitrise.html?'+x.toString();}
function fiche(id){return 'fiche.html?'+new URLSearchParams({id,back:'/maitrise.html?pm='+rank+'#equipements'});}
function stat(label,value,note=''){return '<div class="mastery-stat"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>'}
function renderRank(){
 $('rank-select').value=String(rank);$('rank-prev').disabled=rank===0;$('rank-next').disabled=rank===max;
 document.querySelectorAll('#rank-buttons button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.rank)===rank)));
 const active=notes[rank]||[];
 const legendary=rank>30;
 const gains=rank===0?'Valeurs de départ.':'Par rapport au palier précédent : +500 réputation quotidienne, +5 000 Focus quotidien, +50 Traces du Néant et +5 niveaux au Simulacre.'+(rank>=2?' Le quota d’échanges augmente d’une unité lorsque l’accès est débloqué.':'');
 const capacity=15+Math.floor(Math.min(rank,30)/2);
 const slots=rank===0?'1 emplacement initial':rank===30?'+1 emplacement de configuration ordinaire et les 15 supplémentaires du PM 30':legendary?'+1 emplacement de configuration':rank%2===0?'+1 emplacement de configuration':'Pas de nouvel emplacement de configuration gratuit à ce palier';
 const capChange=rank>0&&rank<=30&&rank%2===0?'+1 point de capacité initiale des mods sur un équipement ordinaire.':rank>30?'Pour les objets de rang maximal supérieur à 30, la capacité peut évoluer selon leur polarisation.':'';
 const details=active.map(([title,desc,src,id])=>'<article class="mastery-unlock"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><div>'+sourceLink(src)+(id?' · <a href="'+esc(fiche(id))+'">Voir la fiche du Codex</a>':'')+'</div></article>').join('');
 const special=legendary?'<article class="mastery-unlock legendary-reward"><h3>Cœur Légendaire</h3><p>Un Cœur Légendaire est attribué pour chaque rang légendaire, accompagné de la décoration de maîtrise correspondante.</p>'+sourceLink('guide')+'</article>':'';
 $('rank-content').innerHTML='<section class="section-data mastery-overview"><div class="mastery-rank-title"><span class="rank-medal">'+esc(rankCode(rank))+'</span><div><p class="eyebrow">Palier sélectionné</p><h2>'+esc(rankName(rank))+'</h2><p>'+num(mastery(rank))+' points de maîtrise cumulés'+(rank<max?' · '+num(mastery(rank+1)-mastery(rank))+' pour le prochain palier':'')+'</p></div></div><div class="mastery-stats">'+stat('Réputation quotidienne',num(16000+rank*500),'par syndicat, selon ses règles')+stat('Focus quotidien',num(250000+rank*5000),'acquis par lentilles')+stat('Traces du Néant',num(100+rank*50),'capacité de stockage')+stat('Échanges quotidiens',rank<2?'Verrouillés':num(rank),'fondateurs : +2')+stat('Capacité initiale des mods',num(capacity),'objet de rang 0, sans catalyseur')+stat('Extracteurs simultanés',String(Math.min(3,1+Math.floor(rank/5))),'hors bonus éventuels')+stat('Simulacre · niveau maximal',num(30+rank*5),'ennemis ordinaires')+'</div><p class="small">'+esc(gains)+' '+esc(slots)+'. '+esc(capChange)+' '+sourceLink('standing')+' · '+sourceLink('wiki')+' · '+sourceLink('patch385')+'</p></section>'+
 '<section class="section-data"><h2>Déblocages de ce palier</h2>'+(details||special?'<div class="mastery-unlocks">'+details+special+'</div>':'<p>Aucun nouveau système majeur spécifique n’est confirmé à ce palier. Tu gagnes les avantages de maîtrise et les équipements indiqués ci-dessous.</p>')+'</section>'+
 '<section class="section-data mastery-test"><p class="eyebrow">Épreuve de maîtrise</p><h2>'+esc(rankCode(rank))+'</h2><p>'+esc(rank<=30?tests[rank]:'Épreuve légendaire : consulte le test accessible depuis ton menu de profil. Chaque rang requiert 147 500 points de maîtrise en plus.')+'</p>'+sourceLink(rank===36?'patch41':'guide')+'</section>';
 $('equip-title').textContent=rank===0?'Équipements sans prérequis de maîtrise':'Équipements de ce palier';
 $('equip-note').textContent=rank===0?'Les objets ci-dessous n’exigent pas de PM supérieur. Beaucoup restent liés à des quêtes, des composants ou des récompenses ; ils ne sont pas obtenus automatiquement au début.':'Équipements dont le PM indiqué dans le jeu correspond au palier sélectionné.';
 const url=rankUrl()+location.hash;
 if(location.pathname+location.search+location.hash!=='/'+url)history.replaceState(null,'',url);
}
function getItems(){const up=$('equip-cumulative').checked;return items.filter(x=>up?x.rank<=rank:x.rank===rank);}
function filters(){
 const previous=$('equip-type').value,types=[...new Set(getItems().map(x=>x.type))].sort((a,b)=>a.localeCompare(b,'fr'));
 $('equip-type').innerHTML='<option value="">Tous les types</option>'+types.map(t=>'<option>'+esc(t)+'</option>').join('');
 if(types.includes(previous))$('equip-type').value=previous;
}
function renderEquipment(){
 const q=norm($('equip-query').value),type=$('equip-type').value;
 const all=getItems().filter(x=>(!type||x.type===type)&&(!q||norm(x.name+' '+x.en).includes(q))).sort((a,b)=>a.rank-b.rank||a.type.localeCompare(b.type,'fr')||a.name.localeCompare(b.name,'fr'));
 const pages=Math.max(1,Math.ceil(all.length/pageSize));page=Math.max(1,Math.min(page,pages));
 $('equip-count').textContent=num(all.length)+' équipement'+(all.length===1?'':'s')+' · '+($('equip-cumulative').checked?'jusqu’au '+rankCode(rank):rankCode(rank)+' uniquement');
 $('equip-prev').disabled=page===1;$('equip-next').disabled=page>=pages;
 $('equip-page').innerHTML=Array.from({length:pages},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');$('equip-page').value=String(page);$('equip-page').disabled=pages<=1;$('equip-pages').textContent='sur '+pages;
 $('equip-results').innerHTML=all.length?all.slice((page-1)*pageSize,page*pageSize).map(x=>'<a class="mastery-equip-card" href="'+esc(fiche(x.urlId))+'"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="'+esc(x.image||'images/resource-icons/gear.svg')+'"><div><span class="meta">'+esc(x.type)+' · '+esc(rankCode(x.rank))+'</span><h3>'+esc(x.name)+'</h3><small>'+esc(x.exception==='adversary'?'Adversaire : exception possible à la récupération':x.exception==='coda'?'Achat auprès d’Eleanor soumis au PM':x.vaulted?'Signalé hors rotation ordinaire':'Ouvrir la fiche')+'</small></div></a>').join(''):'<p class="empty">Aucun équipement avec ce prérequis dans le catalogue. Les autres avantages du palier restent valables.</p>';
 $('equip-results').querySelectorAll('img').forEach(img=>{const fallback=()=>{img.onerror=null;img.src='images/resource-icons/gear.svg'};img.onerror=fallback;if(img.complete&&!img.naturalWidth)fallback();});
}
function changeRank(r){rank=Math.max(0,Math.min(max,r));page=1;$('equip-query').value='';filters();renderRank();renderEquipment();}
$('rank-select').innerHTML=Array.from({length:max+1},(_,r)=>'<option value="'+r+'">'+esc(rankCode(r)+' — '+rankName(r))+'</option>').join('');
$('rank-buttons').innerHTML=Array.from({length:max+1},(_,r)=>'<button type="button" data-rank="'+r+'" aria-pressed="false" aria-label="'+esc(r<=30?rankCode(r)+' '+rankName(r):'L'+(r-30)+', rang '+rankName(r))+'" class="'+(r===30?'rank-special':r>30?'rank-legendary':'')+'">'+esc(r<=30?String(r):'L'+(r-30))+'</button>').join('');
$('rank-buttons').addEventListener('click',e=>{const b=e.target.closest('button[data-rank]');if(b)changeRank(Number(b.dataset.rank));});
$('rank-select').addEventListener('change',()=>changeRank(Number($('rank-select').value)));
$('rank-prev').onclick=()=>changeRank(rank-1);$('rank-next').onclick=()=>changeRank(rank+1);
$('equip-cumulative').onchange=()=>{page=1;filters();renderEquipment();};
$('equip-type').onchange=$('equip-query').oninput=()=>{page=1;renderEquipment();};
$('equip-clear').onclick=()=>{$('equip-query').value='';page=1;renderEquipment();$('equip-query').focus();};
const goPage=n=>{page=n;renderEquipment();$('equip-count').scrollIntoView({block:'start'});};
$('equip-prev').onclick=()=>goPage(page-1);$('equip-next').onclick=()=>goPage(page+1);$('equip-page').onchange=()=>goPage(Number($('equip-page').value));
filters();renderRank();renderEquipment();
})();
