const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const w={window:{}};
for(const name of ['fiches-v30','report-index-v34'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const by=new Map(w.window.FICHES.map(r=>[r.id,r]));
const id=n=>'codex-'+n;
const items=[
 ['feu','Feu','🔥','#e76e42','Brûlure, panique et réduction progressive d’armure.','6 s','Sans plafond','50 % des dégâts de base modifiés par seconde · −50 % d’armure',[1581159716355047424n,1581325871220793515n]],
 ['glace','Glace','❄','#85c8ed','Ralentit, augmente le multiplicateur critique subi et peut geler.','6 s','10','90 % de ralentissement à 9 cumuls ; gel 3 s et +1 au multiplicateur critique à 10',[1581159372288168027n,1581325871917170809n]],
 ['electricite','Électricité','⚡','#c6bdff','Décharge périodique dans un rayon de 3 m, avec étourdissement.','6 s','Sans plafond normal','50 % des dégâts de base modifiés par seconde',[1581159718762582066n,1581325872575811596n]],
 ['poison','Poison','☠','#8ecb70','Empoisonnement qui traverse les boucliers, mais pas la Garde renforcée.','6 s','Sans plafond','50 % des dégâts de base modifiés par seconde',[1581159902611644477n,1581325874295476254n]],
 ['explosion','Explosion','✹','#f2a45e','Charges retardées ; détonation de zone à 10 cumuls ou à la mort.','1,5 s','10','30 % par charge ; rayon de 5 m à la détonation',[1581159368328487033n,1581326029484724351n]],
 ['radiations','Radiations','☢','#e3c56b','Confusion : les ennemis attaquent leurs anciens alliés.','12 s','10','+550 % de dégâts de la cible envers ses anciens alliés à 10 cumuls',[1581159904532627636n,1581326028700262541n]],
 ['gaz','Gaz','☁','#94c878','Nuage persistant qui touche les ennemis proches.','6 s','10','50 % des dégâts de base modifiés par seconde ; rayon jusqu’à environ 6 m',[1581159903009972368n,1581326226726060235n]],
 ['magnetique','Magnétique','🧲','#8da9f6','Amplifie les dégâts aux boucliers et à la Garde renforcée.','6 s','10','×4,25 contre les protections ; décharge au bris',[1581159374553092146n,1581326027999809566n]],
 ['viral','Viral','✣','#adce86','Amplifie les dégâts qui atteignent la Santé.','6 s','10','×2 au premier cumul ; ×4,25 au maximum',[1581159375891071187n,1581326026544386120n]],
 ['corrosif','Corrosif','◈','#c3ce66','Réduit temporairement l’armure de la cible.','8 s','10','−26 % au premier cumul ; −80 % au maximum',[1581159379078615192n,1581326024237514823n]],
 ['tau','Tau','◆','#e6cb81','Augmente la vulnérabilité aux chances de statut.','8 s','10','+10 % par cumul ; +100 % au maximum',[1581158927431897198n,1581326228206391370n]],
 ['attache','Attache','⟐','#efaa8a','À sa mort, la cible attire les ennemis voisins.','Durée non confirmée','10','Rayon de référence 5 m, +1 m par cumul',[1581158928090398782n]],
 ['moelle','Moelle','✦','#d8b7ef','Redirige une partie des dégâts reçus vers les cibles affectées.','Durée non confirmée','8','15 % au premier cumul ; plafond global 80 %',[1581158929985962050n]],
 ['dechirure','Déchirure','✚','#c5dc86','Favorise les orbes de santé et d’énergie à la mort.','Durée non confirmée','10','+20 % de chance d’orbe Santé et +5 % Énergie par cumul',[1581158931647045793n]],
 ['impact','Impact','✹','#d1b29b','Déséquilibre la cible et facilite les exécutions au Parazon.','6 s','5','+8 points de seuil de Miséricorde par cumul ; jusqu’à 80 % pour le seuil usuel de 40 %',[1581159709749158022n,1581325722046308352n]],
 ['perforation','Perforation','➶','#b9cee8','Réduit les dégâts ennemis et augmente la chance critique des armes.','6 s','5','−80 % de dégâts ennemis et +25 points de chance critique à 5 cumuls',[1581159711682597027n,1581325722943754350n]],
 ['tranchant','Tranchant','✂','#e38788','Saignement : ignore l’armure, pas les boucliers.','6 s','Sans plafond','35 % des dégâts de base modifiés par seconde',[1581159712898949200n,1581325870008897697n]]
].map(([key,name,icon,color,summary,duration,stacks,maximum,ids])=>({key,name,icon,color,summary,duration,stacks,maximum,ids:ids.map(id)}));
const elem=id(1581323065734856724n),ips=id(1581325722046308352n);
const groups={
[elem]:{id:elem,title:'Éléments et combinaisons',family:'Dégâts élémentaires',families:['Dégâts élémentaires','Dégâts combinés','Altérations d’état'],keys:items.slice(0,14).map(r=>r.key),overview:[elem,id(1581324280157831200n),id(1581324281445613609n)],aliases:['Éléments','Dégâts élémentaires','Combinaisons élémentaires','Statuts élémentaires','Tau']},
[ips]:{id:ips,title:'Dégâts physiques — IPS',family:'Dégâts physiques (IPS)',families:['Dégâts physiques (IPS)','Dégâts élémentaires','Altérations d’état'],keys:['impact','perforation','tranchant'],overview:[],aliases:['Impact','Perforation','Tranchant','IPS','IPT','Dégâts physiques']}
};
const pairings=[['poison','glace','viral'],['poison','electricite','corrosif'],['feu','poison','gaz'],['feu','glace','explosion'],['feu','electricite','radiations'],['glace','electricite','magnetique']];
const tau=[['tau','impact','attache'],['tau','perforation','moelle'],['tau','tranchant','dechirure']];
const redirects={};
for(const group of Object.values(groups)){
 for(const x of items.filter(x=>group.keys.includes(x.key))){
  for(const old of x.ids){assert.ok(by.get(old),old);if(old!==group.id)redirects[old]={pageId:group.id,anchor:'element-'+x.key};}
  group.aliases.push(x.name);
 }
 for(const old of group.overview){assert.ok(by.get(old),old);if(old!==group.id)redirects[old]={pageId:group.id,anchor:'ordre-des-mods'};}
}
assert.equal(Object.keys(redirects).length,32);
const atlas={items:Object.fromEntries(items.map(x=>[x.key,x])),groups,pairings,tau,redirects,elementPage:elem,ipsPage:ips};
fs.writeFileSync('dist/element-atlas-v35.js','window.CODEX_ELEMENT_ATLAS='+JSON.stringify(atlas)+';\n');
const report=w.window.REPORT_INDEX.filter(row=>!redirects[row[0]]).map(row=>groups[row[0]]?[row[0],groups[row[0]].title,'Mécanique du jeu',groups[row[0]].family,groups[row[0]].aliases.join(' ')]:row);
fs.writeFileSync('dist/report-index-v35.js','window.REPORT_INDEX='+JSON.stringify(report)+';\n');
console.log({removed:Object.keys(redirects).length,classic:pairings.length,tau:tau.length,ips:groups[ips].keys.length,retainedSources:items.flatMap(i=>i.ids).length+3});
