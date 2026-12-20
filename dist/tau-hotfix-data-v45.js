'use strict';
/* Post-export corrections: Digital Extremes' Tau notes 45.0.3–45.0.5.1 and PC drop tables (16/12/2026). */
(function (global) {
 const patch3='https://forums.warframe.com/topic/1538570-tau-correctif-4503/';
 const patch4='https://www.warframe.com/en/patch-notes/psn/45-0-4';
 const patch5='https://www.warframe.com/en/patch-notes/psn/45-0-5';
 const drops='https://www.warframe.com/droptables';
 const chipflip=[
   'Toucher des points faibles avec 3 plombs : +150 % de chance critique pendant 5 s.',
   'Toucher hors des points faibles avec 3 plombs : +150 % de dégâts critiques pendant 5 s.'
 ];
 const causticNames=new Set(['Caustic Barillet','Caustic Induction','Caustic Bloodlust','Caustic Span','Caustic Ruinate','Caustic Severity','Caustic Fortuity']);
 const causticGuides=new Set(['codex-1581162188704583682','codex-1581360849245700106']);
 const aerios=['Drowner Aerofolis','Drowner Aeroglabe','Drowner Aerospira','Drowner Stevidact'];
 const clothos=['Alliance Clotholyst','Drowner Clotholyst'];
 const raknos=['Drowner Raknolyst'];
 const drownerAura=['Drowner Alkonost','Drowner Brachiolyst','Drowner Soldato'];
 const row=(names,conditional)=>Object.fromEntries(names.map(name=>[name,conditional]));
 const forNax={
   'Focus Fire':row(clothos,1.57),'Exploitation':row(clothos,1.57),'Final Mercy':row(clothos,1.57),
   'Overkill':row(aerios,1.61),'Point Attraction':row(aerios,1.61),
   'Crack Shot':row(raknos,1.60),'Death Sender':row(raknos,1.60),
   'Sensate Rounds':row(clothos,5.24),'Sensate Strike':row(clothos,5.24),
   'Sensate Shell':row(aerios,5.24),'Sensate Edge':row(aerios,5.24),
   'Sensate Barrel':row(raknos,5.33),'Sensate Shot':row(raknos,5.33),
   'Sensate Claws':Object.assign(row(clothos,1.57),row(aerios,1.61),row(raknos,1.60)),
   'Elemental Focus':row(drownerAura,5.23),'Sentient Training':row(drownerAura,5.23)
 };
 const perKill=(pool,conditional)=>Number((pool*conditional/100).toFixed(4));
 const pct=n=>String(n).replace('.',',')+' %';
 const guides={
   'codex-1581237837918113833':[
     'Distillat Chimérique : il en faut 100 pour le rang 5 de l’Alliance de Fornax. Les ennemis le lâchent plus souvent depuis le 45.0.5, sans nouveau pourcentage publié. Les conteneurs restent une source ; un repère au sol et une notification au ramassage aident à le repérer. Un gain de mise à prix n’est pas un taux de chute d’ennemi.',
     'Mises à Prix : le défi « Drown the Drowners » a été suspendu au 45.0.5 ; l’objectif demandant d’éliminer des Eximus a été suspendu séparément au 45.0.5.1. Aucun jour de retour n’a été annoncé.'
   ],
   'codex-1581331729946517747':['Rang 5 : prévois 100 Distillats Chimiériques. Ils restent récupérables en brisant des conteneurs et tombent plus fréquemment des ennemis depuis le 45.0.5, sans taux chiffré publié.'],
   'codex-1581248417185927188':['Le schéma du gantelet droit de Pluie & Soleil coûte 5 000 points de réputation chez Vyathan depuis le 45.0.5, contre 15 000 auparavant. Ce changement ne concerne pas le gantelet gauche.'],
   'codex-1581251748134265004':['Le schéma du gantelet droit de Pluie & Soleil coûte 5 000 points de réputation depuis le 45.0.5 (ancien prix : 15 000).'],
   'codex-1581251744023838801':['Depuis le 45.0.5, une Cascade du Néant à Fornax ne devrait plus empêcher l’apparition des ennemis dans les missions suivantes. En escouade, les points d’apparition sont réutilisés deux fois plus souvent ; ce n’est pas un doublement garanti du nombre d’ennemis.'],
   'codex-1581251928011309139':['Depuis le 45.0.3, des Eximus apparaissent plus souvent à mesure que les rotations avancent. La valeur des objets et des ennemis décroît au fil des rotations, et les petits objets destructibles rapportent moins. L’objectif Eximus retiré au 45.0.5.1 concerne les Mises à Prix, pas cette montée progressive en Chaos.'],
   'codex-1581233795745579105':['En Survie Tempête de Sable, le 45.0.3 corrige le comptage des spécimens ramassés et la cadence d’apparition liée à ce compteur. Un repère de ramassage signale aussi le spécimen rare lâché par l’Ancien Marteleur.'],
   'codex-1581248799672635515':['Le 45.0.3 confirme les quantités garanties à la mort du boss : 5 Lashalis Distillés en normal, 10 en Route de l’Acier. Un repère distingue le spécimen rare au sol.'],
   'codex-1581233795011711078':['Le correctif 45.0.3 a rétabli les quantités garanties à l’élimination de l’Ancien Marteleur sur Garnet : 5 en normal, 10 en Route de l’Acier.'],
   'codex-1581233794134843592':['Légendes Prime : le correctif 45.0.5 rétablit Lith N27, Lith O8 et Néo D11 dans le stock de Catulast, contre de la réputation. Ce stock est distinct des lots hebdomadaires d’Aya et de la rotation de Varzia.']
 };
 const notes={
   'item-1483':guides['codex-1581237837918113833'][0],
   'item-644':'Le schéma vaut 25 ducats depuis Tau 45.0.5, contre 15 avant le correctif.',
   'item-1786':'Le schéma vaut 25 ducats depuis Tau 45.0.5, contre 15 avant le correctif.',
   'item-4235':'Tau 45.0.5 : de nouveau disponible chez Catulast contre de la réputation (Légendes Prime).',
   'item-4247':'Tau 45.0.5 : de nouveau disponible chez Catulast contre de la réputation (Légendes Prime).',
   'item-4571':'Tau 45.0.5 : de nouveau disponible chez Catulast contre de la réputation (Légendes Prime).',
   'item-4507':'Retirée des tables d’obtention et remplacée par Meso V21. Une Meso V20 déjà possédée reste ouvrable : ses taux d’ouverture historiques ne sont pas ceux d’un farm actuel.'
 };
 const sourced=(s,url)=>s+'\n\nSource de l’actualisation : <'+url+'>.';
 function applyCatalogue(catalogue) {
   for(const r of catalogue||[]) {
     const rates=causticNames.has(r.en)?row(['Sump Captor','Sump Cataphract','Sump Grenadier'],14.29):forNax[r.en];
     const pool=causticNames.has(r.en)?6:3;
     if(rates && Array.isArray(r.drops)) r.drops=r.drops.map(d=>{
       const rate=rates[d[3]||d[0]];return rate===undefined?d:[d[0],perKill(pool,rate),...d.slice(2)];
     }).sort((a,b)=>b[1]-a[1]);
     if(r.id==='item-3582' && r.arcaneEffect) {
       r.arcaneEffect={...r.arcaneEffect,stats:[...chipflip],levels:[],source:patch4};
       r.arcaneNote='Effet revu au 45.0.4. Les notes officielles donnent les valeurs du rang maximal ; les valeurs des rangs intermédiaires ne sont pas renseignées ici.';
       r.arcaneCompatibilitySources=[['Correctif 45.0.4 (PlayStation)',patch4]];
     }
     if(r.id==='item-315') {
       r.arcaneNote='Depuis le 45.0.3, l’effet en jeu correspond aux valeurs affichées : 2 à 12 % de la santé maximale régénérée par seconde, selon le rang.';
       r.arcaneCompatibilitySources=[['Correctif 45.0.3',patch3]];
     }
     if(r.id==='item-4881' && r.modCard) {
       r.modCard={...r.modCard,stats:['+450 d’armure et jusqu’à 30 points de santé régénérés par seconde, pendant 5 s après une figure de parkour. Les manœuvres partagent le même cumul.']};
     }
   }
 }
 function applyGuides(fiches) {
   for(const r of fiches||[]) {
     if(!r.guideText) continue;
     if(causticNames.has(r.en)||causticGuides.has(r.id)) {
       r.guideText=sourced(r.guideText.replace(/(?<![\d,])3\s*%(?=[^.\n]*(?:14,29|par élimination|de chance de mod))/g,'6 %')
         .replace(/0,4287(?=\s*%)/g,'0,8574').replace(/0,43(?=\s*%)/g,'0,86'),patch4);
     }
     if(forNax[r.en]) {
       const rates=forNax[r.en], groups=new Map();
       for(const [enemy,n] of Object.entries(rates)) {
         if(!groups.has(n))groups.set(n,[]);
         groups.get(n).push(enemy);
       }
       const table=[...groups].map(([n,names])=>names.join(', ')+' : '+pct(perKill(3,n))+' par élimination (3 % × '+pct(n)+')').join(' ; ');
       const noWeekly=r.en==='Elemental Focus'||r.en==='Sentient Training'?' Aucune rotation hebdomadaire sur Perita n’a été confirmée pour cette aura.':'';
       const line='**Obtention :** Fornax, tables officielles PC relevées le 16/12/2026 (noms de référence) : '+table+'.'+noWeekly;
       r.guideText=sourced(r.guideText.replace(/^.*\*\*Obtention\s*:\*\*.*$/mi,line),drops);
     }
     if(r.id==='codex-1581360848054517900') {
       r.guideText=sourced(r.guideText.replace(/30 Santé pendant/,'jusqu’à 30 points de santé régénérés par seconde pendant')
          .replace('utile pour maintenir une protection mobile.','utile pour maintenir une protection mobile. Depuis le 45.0.5, roulade, saut propulsé et double saut partagent un même cumul, plafonné à 30 points de santé par seconde.'),patch5);
     }
     if(guides[r.id]) {
       const use3=['codex-1581251928011309139','codex-1581233795745579105','codex-1581248799672635515','codex-1581233795011711078'].includes(r.id);
       r.guideText=sourced(r.guideText+'\n\n### Repères actualisés\n'+guides[r.id].map(line=>'• '+line).join('\n'),use3?patch3:patch5);
     }
   }
 }
 function applyBuild(build) {
   const a=build?.arcanes?.find(record=>record.id==='a-b71d5ce1c084fc8f');
   if(a) a.levels=Array.from({length:6},(_,rank)=>rank===5?[...chipflip]:['Effet à ce rang non vérifié après le correctif 45.0.4 ; les notes officielles ne détaillent que le rang maximal.']);
   return build;
 }
 applyCatalogue(global.CODEX);
 applyGuides(global.FICHES);
 if(global.CODEX_CONSOLIDATIONS?.notes) Object.assign(global.CODEX_CONSOLIDATIONS.notes,notes);
 global.CodexTauPatch={applyBuild};
})(window);
