'use strict';
/* « Où l'obtenir » : la planète, la mission, le marchand ou la relique, dès la carte et en haut de chaque fiche.
   Textes : acquisition-data.js (généré par scripts/generate-acquisition.py) ; taux : butins du catalogue. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.CodexAcquisition=api;})(typeof window==='object'?window:globalThis,function(root){
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const number=n=>Number(n).toLocaleString('fr-FR',n<1?{maximumSignificantDigits:3}:{maximumFractionDigits:2});
 const ITEMS=new Set(['Warframe','Arme principale','Arme secondaire','Arme de mêlée','Arme de sentinelle','Arch-Fusil','Arch-Mêlée','Lame de Zaw','Amplificateur','Archwing','Necramech','Compagnon','Sentinelle','Composant','Équipement','Ressource','Objet','Relique','Arcane','Poisson']);
 const RELIC=/^Relique /,READY=/^Marché du vaisseau : (?:tout prêt à )?[\d\s\u202f]+ platines/,GENERIC=/^Reliques du Néant : chaque pièce/;
 const turning=t=>/offre tournante|rotation hebdomadaire/.test(t);
 const isPrime=r=>/ Prime$/i.test(r.en||'');
 function texts(r){const a=root.CODEX_ACQUISITION,rows=a?.r?.[r.id]||[];const list=rows.map(i=>a.s[i]).filter(Boolean);return r.guide&&list.every(t=>READY.test(t)||turning(t)||GENERIC.test(t))?[]:list;}
 const kinds=['farm','legends','resurgence','unknown','vault'];
 const kindOf=(d,r)=>{const k=root.CodexRelicStatus?.dropStatus?.(d,r)?.kind;return kinds.includes(k)?k:'unknown';};
 const available=k=>k==='farm'||k==='legends'||k==='resurgence';
 const rank=k=>kinds.indexOf(k);
 const labels={farm:'Farm',legends:'Légendes de Perita',resurgence:'Résurgence Prime (Varzia, Aya)',unknown:'À vérifier',vault:'Vaultée'};
 const relicName=s=>String(s).replace(RELIC,'').replace(/^Meso /,'Méso ').replace(/^Neo /,'Néo ');
 const varzia='Résurgence Prime : chez Varzia au Bazar de Maroo (Mars), contre de l’Aya.';
 const unknownRelic='À vérifier : disponibilité actuelle non établie.';
 const relicMethods=r=>{
  if(r.type!=='Relique')return null;
  const k=root.CodexRelicStatus?.relicStatus?.(r.en||r.name,{record:r})?.kind;
  const known=texts(r);
  if(k==='resurgence')return [varzia];
  if(k==='unknown')return [unknownRelic,...known.filter(t=>!/^Vaultée/.test(t)).slice(0,3).map(t=>'Dernier relevé : '+t)];
  if(k==='vault')return ['Vaultée : échange entre joueurs ou future rotation chez Varzia.'];
  return null;
 };
 const cap=w=>w.replace(/[\p{L}’']+/gu,x=>x===x.toUpperCase()&&x.length>2?x[0]+x.slice(1).toLowerCase():x);
 // Les tables de butin nomment la faction ou l'ennemi sans dire où il se trouve.
 const SELLERS=[[/^Ostron/,'Cetus (Terre)'],[/^The Quills/,'Onkko, Cetus (Terre)'],[/^Operational Supply/,'Nakak, Cetus (Terre), pendant l’opération Fléau Céleste'],[/^Solaris United/,'Fortuna (Vénus)'],[/^Vox Solaris/,'Little Duck, Fortuna (Vénus)'],[/^Ventkids/,'Roky, Fortuna (Vénus)'],[/^(?:Entrati|NecraLoid)/i,'Necralisk (Deimos)'],[/^The Holdfasts/,'Chrysalithe (Zariman)'],[/^Cavia/,'Sanctum Anatomica (Deimos)'],[/^The Hex/,'Höllvanie'],[/^Kahl/,'Camp du Vagabond (Terre)'],[/^Conclave/,'Teshin, dans un relais'],[/^(?:Steel Meridian|Arbiters of Hexis|Cephalon Suda|The Perrin Sequence|Red Veil|New Loka|Cephalon Simaris)/,'dans un relais']];
 const SPOTS=[[/Thumper/,'Plaines d’Eidolon (Terre)'],[/^Eidolon (?:Tera|Gantu|Hydro)lyst/,'Plaines d’Eidolon (Terre), la nuit'],[/^(?:Exploiter|Profit)/,'Vallée Orbis (Vénus)'],[/Void Angel|^Thrax/,'Zariman'],[/Scaldra|Techrot|^H-09|^Temporal Archimedea/,'Höllvanie'],[/Whisper$|^The Fragmented|^(?:Deep|Elite) Archimedea/,'Laboratoires d’Albrecht (Deimos)'],[/^(?:Angst|Malice|Mania|Misery|Torment|Violence)\b/,'acolyte de la Route de l’Acier'],[/^Jordas Golem/,'Naglfar (Éris)'],[/Sanctuary Onslaught/,'Céphalon Simaris, dans un relais'],[/^Nokko/,'mines sous la Vallée Orbis (Vénus)']];
 const spot=(list,en)=>list.find(([x])=>x.test(en))?.[1]||'';
 // « Phobos/Memphis (Défection), Rotation C » devient « Phobos, Memphis (Défection), rotation C ».
 const place=d=>{const fr=String(d[0]),en=String(d[3]||'');
  if(RELIC.test(fr))return fr.replace(/\s*\([^)]*\)$/,'');
  const seller=spot(SELLERS,en);
  if(seller){const [who,...rank]=fr.replace(/, Complete The .*/,'').split(', ');return cap(who.replace("Kahl's Garrison (Chipper)",'Chipper'))+', '+seller+(rank.length?', rang '+cap(rank.join(', ')):'');}
  const text=fr.replace('Éris Mortem','Éris').replace(/ Proxima \//,' Proxima/').replace(/(\S)\/(?=\S)/,'$1, ').replace(/,? Rotation (\w)\b/,', rotation $1').replace(/ \(Caches\)/g,' (caches à trouver)').replace('Sans fin: Échelon','Le Circuit, palier').replace('Endless: Repeated Rewards (Le Circuit)','Le Circuit, récompenses répétées').replace('Sans fin: Récompenses répétées','Le Circuit, récompenses répétées').replace(/ \(Niveau\s+(\d+) - (\d+)(?: WF1999)?(?: (.*?))?\)/,(m,x,y,z)=>' ('+(z?z[0].toLowerCase()+z.slice(1)+', ':'')+'niveau '+(x===y?x:x+' à '+y)+')').replace(/ \(niveau 0 à 100\)/,'').replace(/ and /,' et ').replace(/^Extended (.*?Granum)/,'$1 prolongé').replace(/Sister Of Parvos \(Ascension Mode ?(.*)\)/,(m,x)=>'Sœur de Parvos, Ascension (Jupiter)'+(x?', '+x:'')).replace(' Silver ',' argent ').replace(' Gold ',' or ').replace(/ Récompenses\b/,'').replace(/^Ravenous Néant Angel/,'Ange du Néant vorace').replace(/Néant Storm/,'Tempête du Néant').replace(/Albrecht's Laboratories \(entrati Lab Mise/,'Laboratoires d’Albrecht (Mise').replace(/\((?:zariman |WF1999 )?Mise à prix/,'(mise à prix').replace(' / ',', ').replace(/(\S): /,'$1 : ').replace(/ {2,}/g,' ');
  const where=spot(SPOTS,en)||root.CODEX_ACQUISITION?.p?.[fr]||'';
  return where&&!text.includes(where)?text+', '+where:text;
 };
 function drops(r){
  const all=(r.drops||[]).filter(d=>d&&d[0]),bare=s=>norm(String(s||'').replace(/^[\d.,]+\s*X\s+/i,'').replace(/ Blueprint$/,'')),en=bare(r.en);
  const own=all.filter(d=>{const x=bare(d[4]);return x===en||x.endsWith(' '+en);}),seen=new Set(),out=[];
  // Seuls les composants ont un nom anglais trop court (« Blueprint ») pour être comparé ; ailleurs, un autre nom = un autre objet.
  for(const d of [...(own.length||r.type!=='Composant'?own:all)].sort((a,b)=>RELIC.test(a[0])-RELIC.test(b[0])||(RELIC.test(a[0])&&RELIC.test(b[0])?rank(kindOf(a,r))-rank(kindOf(b,r)):0)||b[1]-a[1])){
   const where=place(d);if(seen.has(where))continue;seen.add(where);
   const relic=RELIC.test(d[0]),kind=relic?kindOf(d,r):null;
   out.push({where,chance:d[1],relic,kind,open:relic&&available(kind),seller:Boolean(spot(SELLERS,String(d[3]||'')))});
  }
  return out;
 }
 const line=d=>d.where+(d.relic&&d.kind!=='farm'?' ('+labels[d.kind]+')':'')+(d.chance>0&&d.chance<100?' : '+number(d.chance)+'\u00a0%':'');
 const WATERS=[[/^(?:Ostron|Operational)/,'Plaines d’Eidolon (Terre)','la Pêcheuse Hai-Luk, Cetus'],[/^Solaris/,'Vallée Orbis (Vénus)','le Bizness, Fortuna'],[/^Entrati/,'Puy de Cambion (Deimos)','la Fille, Necralisk']];
 function fish(r){const d=r.drops||[],w=WATERS.find(([x])=>d.some(y=>x.test(y[3]||'')));return w?['Pêche : '+w[1],...(d.some(y=>/ Bait/.test(y[4]||''))?['Appât dédié vendu par '+w[2]]:[])]:[];}
 const short=p=>p.name.includes(' — ')?p.name.split(' — ').at(-1):p.name;
 function arcane(r){return (r.arcaneVendors||[]).map(v=>v.name+(v.location?', '+v.location:'')+(v.cost?' : '+v.cost:'')).concat((r.arcanePaths||[]).map(v=>v.title));}
 /* Une fiche d'équipement : ses méthodes, puis la meilleure source de chaque pièce. */
 function entry(r,parts=[]){
  const special=relicMethods(r);if(special)return {r,methods:special,pieces:[]};
  const known=texts(r).filter(t=>!(parts.some(p=>p.drops?.length)&&GENERIC.test(t))),free=known.filter(t=>!READY.test(t)),bought=known.filter(t=>READY.test(t));
  // Le même marchand figure souvent dans les deux relevés : on garde celui qui donne le prix.
  const own=r.type==='Poisson'?fish(r):drops(r).filter(d=>!(d.seller&&free.length)).slice(0,3).map(line);
  const methods=[...new Set(r.type==='Arcane'?[...own,...arcane(r)]:r.type==='Ressource'||r.type==='Objet'?[...free.filter(t=>!turning(t)).slice(0,3),...own,...free.filter(turning),...bought]:[...own,...free,...bought])].slice(0,6);
  let pieces=[];
  for(const p of parts){
   const best=drops(p).filter(d=>!(d.seller&&methods.some(t=>/schéma/.test(t))));
   let list=best.slice(0,1);
   if(best[0]?.relic){
    const relics=best.filter(d=>d.relic),useful=relics.filter(d=>available(d.kind)),pool=useful.length?useful:relics;
    const first=kinds.map(k=>pool.find(d=>d.kind===k)).filter(Boolean);
    list=[...first,...pool.filter(d=>!first.includes(d))].slice(0,3).sort((a,b)=>rank(a.kind)-rank(b.kind));
   }
   const names=list.map(d=>relicName(d.where)),groups=kinds.map(k=>({kind:k,names:list.filter(d=>d.kind===k).map(d=>relicName(d.where))})).filter(g=>g.names.length);
   const text=list.length?(list[0].relic?groups.map(g=>(g.kind==='farm'&&groups.length===1?'':labels[g.kind]+' : ')+g.names.join(', ')).join(' ; '):line(list[0])):texts(p).find(t=>!READY.test(t))||'';
   if(text&&!methods.includes(text))pieces.push({name:short(p),text,relic:Boolean(list[0]?.relic),open:Boolean(list[0]?.open),names,groups});
  }
  // Toutes les pièces au même endroit : une ligne suffit.
  if(pieces.length>1&&new Set(pieces.map(p=>p.text)).size===1&&!pieces[0].relic){const text=pieces[0].text;pieces=[];methods.unshift('Pièces : '+text);}
  return {r,methods,pieces};
 }
 function variants(r,group,byId){
  if(!group)return [entry(r)];
  return group.variants.map(v=>entry(byId.get(v.parentId)||r,v.partIds.map(id=>byId.get(id)).filter(Boolean))).sort((a,b)=>isPrime(a.r)-isPrime(b.r));
 }
 // Guides de farm (« Ferrite — farm ») : la première piste de leur rubrique « Où chercher ? » ou « Farm ».
 function guided(r){
  // « Rauta Prime — reliques et probabilités » : les reliques citées dans sa rubrique « Composants et reliques ».
  if(/ — reliques et probabilités$/.test(r.name)){const names=[...new Set((String(r.guideText).split('Composants et reliques')[1]||'').split('\n###')[0].match(/(?:Lith|Meso|Neo|Axi) [A-Z]\d+/g)||[])];return names.length?'Reliques '+names.join(', '):'';}
  if(r.type!=='Ressource'&&r.type!=='Objet')return '';
  const m=String(r.guideText||'').match(/(?:^|\n)#+\s*🎯\s*(?:Où chercher ?\?|Farm)[^\n]*\n+([^\n]+)/u),text=m?m[1].replace(/^\s*[•-]\s*/,'').replace(/\*\*/g,'').trim():'';
  return text.length>130?text.slice(0,131).replace(/\s+\S*$/,'')+'…':text;
 }
 // Version courte : deux lignes maximum sur un téléphone. Le détail complet est en haut de la fiche.
 function brief(t){
  t=t.replace(/ : schéma à recopier une fois la recherche terminée$/,'').replace(/^Vaultée : elle ne tombe plus.*/,'échange ou Varzia').replace(/ \((?:offre tournante|rotation hebdomadaire)\)$/,'');
  if(t.length>60)t=t.replace(/\((mise à prix|caveau)[^)]*\)/i,'($1)').replace(/, rotation [A-C]\b/,'');
  if(t.length>60)t=t.replace(/(dans un relais|Relais), salle d[^:,]*?(?= ?[:,]|$)/,'$1').replace(/, rang [^:,]*?(?= ?[:,]|$)/,'');
  if(t.length>85)t=t.replace(/, dernier passage.*/,'').replace(/\. (?=\p{Lu}).*/u,'').replace(/ \([^()]{25,}\)/,'').replace(/ : arme portée par la \S+, à vaincre/,' : arme à lui prendre');
  // « mise à prix » dit deux fois ; un nombre ne se coupe pas en fin de ligne.
  t=t.replace(/(mise à prix.*) \(mise à prix\)/i,'$1').replace(/(\d) (?=\d{3}(?!\d))/g,'$1\u00a0');
  return t&&t[0].toUpperCase()+t.slice(1);
 }
 const card=(r,group,byId)=>brief(pick(r,group,byId));
 /* Une seule phrase pour la carte : là où on va jouer, sinon le marchand. */
 function pick(r,group,byId){
  if(r.guide&&!group&&!texts(r).length)return guided(r);
  const all=variants(r,group,byId),main=all.find(v=>v.methods.length||v.pieces.length);if(!main)return '';
  const relics=main.pieces.filter(p=>p.relic);
  if(relics.length&&(isPrime(main.r)||!main.methods.length)){
   const groups=relics.flatMap(p=>p.groups),named=k=>[...new Set(groups.filter(g=>g.kind===k).flatMap(g=>g.names.slice(0,1)))];
   const farm=named('farm'),legends=named('legends'),resurgence=named('resurgence'),unknown=named('unknown'),vault=named('vault');
   const parts=[];
   if(farm.length)parts.push('Reliques '+farm.slice(0,4).join(', ')+(farm.length>4?'…':''));
   if(legends.length)parts.push('Perita : '+legends.slice(0,4).join(', '));
   if(resurgence.length)parts.push('Varzia (Aya) : '+resurgence.slice(0,4).join(', '));
   if(unknown.length)parts.push('autres reliques à vérifier');
   if(vault.length)parts.push('reliques vaultées, échange ou future rotation');
   return parts.join(' ; ').replace(/^autres reliques/,'Reliques');
  }
  const spots=new Map((main.methods.length&&!READY.test(main.methods[0])&&main.pieces.every(p=>p.name==='Schéma')?[]:main.pieces).map(p=>[p.text.split(' (')[0],p.text.replace(/ : [\d.,]+\s%$/,'')])),places=[...spots.values()];
  if(places.length&&!/^Dojo/.test(main.methods[0]||''))return 'Pièces : '+places[0]+(places.length>1?' et '+(places.length-1)+' autre'+(places.length>2?'s lieux':' lieu'):'');
  return main.methods[0]||'';
 }
 const unknown='Méthode non confirmée : ni les tables de butin officielles ni le wiki ne donnent de lieu sûr pour cet objet.';
 function block(r,group,byId){
  if(r.type==='Mod'||(!group&&r.guide&&!texts(r).length)||!(group||ITEMS.has(r.type)||texts(r).length))return '';
  const all=variants(r,group,byId).filter((v,i,l)=>v.methods.length||v.pieces.length||l.length===1),many=all.length>1;if(!all.length)return '';
  const body=all.map(v=>'<div class="obtain-item">'+(many?'<h3>'+esc(v.r.name)+'</h3>':'')+
   (v.methods.length?'<ul class="obtain-list">'+v.methods.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')+
   (v.pieces.length?'<h'+(many?4:3)+' class="obtain-pieces-title">'+(v.pieces.some(p=>p.relic)?'Reliques à ouvrir, pièce par pièce':'Pièce par pièce')+'</h'+(many?4:3)+'><dl class="obtain-pieces">'+v.pieces.map(p=>'<div><dt>'+esc(p.name)+'</dt><dd>'+esc(p.text)+'</dd></div>').join('')+'</dl>':'')+
   (!v.methods.length&&!v.pieces.length?'<p>'+unknown+'</p>':'')+'</div>').join('');
  return '<section class="section-data obtain" id="ou-obtenir"><h2>Où l’obtenir</h2><div class="obtain-grid'+(many?' obtain-many':'')+'">'+body+'</div><p class="small">Relevé du '+esc(root.CODEX_ACQUISITION?.date||'')+'. Les offres tournantes et les événements changent.</p></section>';
 }
 return {card,block,entry,drops,texts};
});
