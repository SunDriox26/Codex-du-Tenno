'use strict';
const categories=['Ressources','Mécanique du jeu','Univers Warframe','Modifications','Arsenal','Collections','Farm'];
const slugs=['ressources','mecanique','univers','modifications','arsenal','collections','farm'];
const catalog=window.CODEX||[],guides=window.FICHES||[],data=[...catalog,...guides,...(window.CRAFT_GROUP_ITEMS||[])],counts=window.COUNTS||{},byId=new Map(data.map(r=>[r.id,r]));
// The underlying records and saved player identifiers remain intact. Only display identity is consolidated.
const audit=window.CODEX_CONSOLIDATIONS||{redirects:{},sections:{},aliases:{},passages:{},hide:[],related:{}};
const requestedAuditSection=typeof URLSearchParams==='undefined'?null:new URLSearchParams(location.search||'').get('id');
const auditHidden=new Set(audit.hide||[]),auditRedirects=audit.redirects||{},auditCollections=new Set(audit.collectionEditorial||[]);
// Retirés des listes (demande de Nony) : ces deux index répètent les filtres Warframe et Armes. Leur fiche reste ouverte aux anciens liens.
const listHidden=new Set(['codex-1581521480724779050','codex-1581597644755570781']);
// Sporelacer est une arme : sa fiche est rangée avec les armes secondaires et non plus dans « Guide ».
if(byId.has('codex-1581597024216682537'))byId.get('codex-1581597024216682537').type='Arme secondaire';
for(const [id,patch] of Object.entries(audit.patches||{})){const row=byId.get(id);if(row)Object.assign(row,patch);}
function canonicalId(id){const seen=new Set();while(auditRedirects[id]?.id&&!seen.has(id)){seen.add(id);id=auditRedirects[id].id;}return id;}
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[’'–—-]/g,' ').replace(/\s+/g,' ');
const allowedPaths=new Set(['/', '/index.html','/fiche.html','/maitrise.html','/profil.html','/favoris.html','/objectifs.html','/comparateur.html','/build-public.html','/arbitrages.html','/shield-gate.html','/progression-incarnon.html','/armes-a-conserver.html','/amplificateurs.html',...slugs.map(x=>'/'+x+'.html')]);
// Vercel removes .html from public routes. Keep both forms on the allowlist.
for(const path of [...allowedPaths])if(path.endsWith('.html'))allowedPaths.add(path.slice(0,-5));
function safeBack(raw){if(!raw||raw.length>1800)return null;try{const u=new URL(raw,location.origin);if(u.origin!==location.origin||!allowedPaths.has(u.pathname))return null;if(!['','#results','#recherche','#archives','#paliers','#equipements','#liste','#mods-augmentation','#mechanics-pathways'].includes(u.hash)&&!/^#augmentation-item-[\w-]+$/.test(u.hash)&&!/^#element-[a-z]+$/.test(u.hash)&&u.hash!=='#ordre-des-mods')u.hash='';return u.pathname+u.search+u.hash}catch{return null}}
let listingAddress=null;
function url(r){/* guideHrefV37 */const canonical=canonicalId(r.id);if(canonical!==r.id)r=byId.get(canonical)||r;if(['arbitrages.html','shield-gate.html','progression-incarnon.html','armes-a-conserver.html','amplificateurs.html','premiers-pas.html'].includes(r.guidePage))return r.guidePage;const origin=listingAddress||safeBack(location.pathname+location.search+location.hash);const q=new URLSearchParams({id:r.id});if(origin&&origin.length<=1700)q.set('back',origin);return 'fiche.html?'+q.toString()}

const qty=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:4});
const officialSrc='https://content.warframe.com/PublicExport/Manifest/ExportRecipes_en.json!00_IjkQrzzS88rNZeJpH6sHrQ';
const communitySrc='https://github.com/WFCD/warframe-items/tree/fb450c77c528ad3d5530ab389a05fb0292f6f169';
const selected=Number(document.body.dataset.category),isDetail=document.body.dataset.page==='detail';
const ingredientIcons=window.INGREDIENT_ICONS||{};
const warframeAugments=window.WARFRAME_AUGMENTS||{groups:{},redirects:{},hiddenIds:[]};
const augmentHidden=new Set(warframeAugments.hiddenIds||[]);
const atlas=window.CODEX_ELEMENT_ATLAS||{groups:{},items:{},redirects:{},pairings:[],tau:[]};
const atlasHidden=new Set(Object.keys(atlas.redirects||{}));
const byName=new Map();for(const r of data){if(/^[-–—]/.test(r.name)){r.name=r.name.replace(/^[-–—]\s*/,'')+' (objet non précisé)';r.ambiguous=true;}r.key=norm(r.name);r.enKey=norm(r.en);r.search=norm(r.name+' '+r.en+' '+r.type+' '+(r.family||'')+' '+(r.alias||'')+' '+(r.searchAliases||'')+' '+(r.arcaneEffect?.stats||[]).join(' ')+' '+(r.guideText||'')+' '+(r.body||[]).flat().join(' '));const k=r.key;let a=byName.get(k)||[];a.push(r);byName.set(k,a)}
for(const [id,names] of Object.entries(audit.aliases||{})){const r=byId.get(canonicalId(id));if(!r)continue;r.searchAliases=[...new Set([...(Array.isArray(r.searchAliases)?r.searchAliases:[r.searchAliases].filter(Boolean)),...names])];r.search=norm(r.search+' '+names.join(' '));}
// Catégories d'armes (« épée lourde », « katana »…), cherchables comme un nom.
const weaponClassNames=new Map();
for(const {names,ids} of window.CODEX_WEAPON_CLASSES||[])for(const id of ids){const r=byId.get(canonicalId(id));if(!r)continue;weaponClassNames.set(id,names);weaponClassNames.set(r.id,names);r.searchAliases=[...new Set([...(Array.isArray(r.searchAliases)?r.searchAliases:[r.searchAliases].filter(Boolean)),...names])];r.search=norm(r.search+' '+names.join(' '));}
// One canonical result per atlas while keeping historical records available for the integrated detail sections.
for(const [id,g] of Object.entries(atlas.groups||{})){
 const r=byId.get(id);if(!r)continue;
 r.name=g.title;r.key=norm(g.title);r.family=g.family;r.groupFamilies=g.families;r.searchAliases=g.aliases;
 const contents=g.keys.flatMap(k=>atlas.items[k]?.ids||[]).concat(g.overview||[]).map(id=>byId.get(id)?.search||'');
 r.search=norm(r.search+' '+g.title+' '+g.aliases.join(' ')+' '+contents.join(' '));
}
const craftGroups=window.CRAFT_GROUPS||[],craftByMember=new Map(),craftParts=new Set();
for(const group of craftGroups){
 group.parents=group.variants.map(v=>byId.get(v.parentId)).filter(Boolean);
 group.parts=group.variants.flatMap(v=>v.partIds.map(id=>byId.get(id)).filter(Boolean));
 group.editorial=group.guideIds.map(id=>byId.get(id)).filter(Boolean);
 group.members=[...group.parents,...group.parts,...group.editorial];
 for(const r of group.parts)craftParts.add(r.id);
 for(const r of group.members)craftByMember.set(r.id,group);
 craftByMember.set(group.id,group);
 const augment=warframeAugments.groups[group.id];
 group.augmentMods=(augment?.modIds||[]).map(id=>byId.get(id)).filter(Boolean);
 group.augmentSearch=norm(group.augmentMods.map(r=>[r.name,r.en,r.modCard?.stats].flat().join(' ')).join(' '));
 group.search=norm(group.members.map(r=>r.search).join(' ')+' '+(group.augmentMods.length?'Mods d’augmentation '+group.augmentSearch:''));
 group.types=[...new Set(group.parents.map(r=>r.type).concat(group.editorial.map(r=>r.type)))];
 group.families=[...new Set(group.members.map(r=>r.family).filter(Boolean).concat('Fabrication et composants',...(group.augmentMods.length?['Mods d’augmentation']:[])))];
}
function isWarframeGroup(group){return group.parents?.length>0&&group.parents.every(r=>r.type==='Warframe'&&window.WARFRAME_COMPARE_STATS?.[r.en]);}
function isPrimePair(group){return isWarframeGroup(group)&&group.parents.length===2&&group.parents.some(r=>/ Prime$/i.test(r.en))&&group.parents.some(r=>!/ Prime$/i.test(r.en));}
function warframeName(group){return isPrimePair(group)?group.parents.find(r=>!/ Prime$/i.test(r.en)).name+' — normal et Prime':group.parents[0].name;}
const DOSSIER_FAMILIES=new Set(['Composants et schémas','Fabrication et composants','Farm des Warframes','Farm des armes et équipements','Mods d’augmentation','Warframes et builds']);
function usefulFamilies(rows,type){
 const sets=new Map(),main=new Map(),keep=type==='Guide'||type==='Composant';
 for(const r of rows){main.set(r.family,(main.get(r.family)||0)+1);
  for(const f of new Set([r.family,...(r.groupFamilies||[])]))if(f&&(keep||!DOSSIER_FAMILIES.has(f)||(!type&&!r.grouped))){if(!sets.has(f))sets.set(f,[]);sets.get(f).push(r.id);}}
 // Deux noms pour exactement les mêmes fiches (« Armes de mêlée » et « Mods de mêlée ») : un seul suffit.
 const seen=new Set();
 let list=[...sets].sort(([a],[b])=>(main.get(b)||0)-(main.get(a)||0)).filter(([,ids])=>{if(ids.length<2)return true;const k=ids.join();if(seen.has(k))return false;seen.add(k);return true;}).map(([f,ids])=>[f,ids.length]);
 if(type){
  // « Armes principales » quand on affiche déjà les armes principales : même liste, donc inutile.
  const same=list.filter(([,n])=>n>=rows.length*.9).map(([f])=>f);
  if(same.length)list=list.filter(([f,n])=>!same.includes(f)&&n>1);
 }
 return list.map(([f])=>f).sort((a,b)=>a.localeCompare(b,'fr'));
}
function groupedListing(category){
 const ordinary=data.filter(r=>(category===-1||(category===5?(!r.guide&&!r.body)||auditCollections.has(r.id):r.cat===category||(audit.passages?.[r.id]||[]).includes(category)))&&!craftByMember.has(r.id)&&!augmentHidden.has(r.id)&&!atlasHidden.has(r.id)&&!auditHidden.has(r.id)&&!listHidden.has(r.id)&&!(r.id in auditRedirects));
 if(category===5){const seen=new Set(ordinary.map(r=>r.id));for(const r of catalog){if((auditHidden.has(r.id)&&!(r.id in auditRedirects))||craftByMember.has(r.id)||augmentHidden.has(r.id)||atlasHidden.has(r.id))continue;const id=canonicalId(r.id);const c=byId.get(id);if(id!==r.id&&c&&!seen.has(id)&&!craftByMember.has(id)){ordinary.push({...r, ...c, id, cat:c.cat, family:c.family||r.family, guide:!!c.guide, hiddenByGuide:false, image:c.image||r.image, modCard:c.modCard||r.modCard, search:norm(c.search+' '+r.search), collectionId:r.id});seen.add(id);}}}

 const merged=craftGroups.flatMap(group=>{
  const canonical=byId.get(group.id);
  if(!canonical)return [];
  if(category===0&&!group.parents.some(r=>r.cat===0)&&!group.editorial.some(r=>r.cat===0))return [];
  if(category!==-1&&category!==5&&!group.members.some(r=>r.cat===category)&&canonical.cat!==category)return [];
  let representative=canonical;
  if(category===0&&canonical.cat!==0)representative=group.editorial.find(r=>r.cat===0)||group.parents.find(r=>r.cat===0)||canonical;
  if(category===6&&canonical.cat!==6)representative=group.editorial.find(r=>r.cat===6)||group.parents.find(r=>r.cat===6)||canonical;
  if(category===4&&canonical.cat!==4)representative=group.parents.find(r=>r.cat===4)||canonical;
  if(category===5)representative=group.parents[0]||canonical;
  const cat=category===-1?canonical.cat:category;
  if(canonical.arcaneDetail&&category!==0){return [{...canonical,cat,hiddenByGuide:false,search:group.search}];}
  const family=category===0&&representative.cat!==0?'Fabrication et composants':representative.family||'Fabrication et composants';
  // A single card may be shown in several category views, all opening the same complete dossier.
  const displayName=isPrimePair(group)?warframeName(group):group.variants.length===1?group.parents[0].name:canonical.name;
  return [{...representative,name:displayName,key:norm(displayName),...(isPrimePair(group)?{enKey:norm(group.parents.find(r=>!/ Prime$/i.test(r.en)).en)}:{}),searchAliases:[...group.parents.flatMap(r=>[r.name,r.en,...(weaponClassNames.get(r.id)||[])]),...(Array.isArray(representative.searchAliases)?representative.searchAliases:[representative.searchAliases].filter(Boolean)),...group.augmentMods.flatMap(r=>[r.name,r.en])],augmentSearch:group.augmentSearch,augmentCount:group.augmentMods.length,id:group.id,cat,family,hiddenByGuide:false,guide:group.editorial.length>0,search:group.search,grouped:true,groupTypes:group.types,groupFamilies:group.families,partCount:group.parts.length,variantCount:group.variants.length}];
 });
 const explicitParts=data.filter(r=>craftParts.has(r.id)&&(category===-1||category===5||r.cat===category)).map(r=>({...r,explicitPart:true}));
 return [...new Map([...ordinary,...merged,...explicitParts].map(r=>[r.id,r])).values()];
}
function nameLink(n){const all=byName.get(norm(n))||[];const a=all.filter(r=>!r.guide);return a.length===1?'<a href="'+url(a[0])+'">'+esc(n)+'</a>':esc(n)}
function ingredientRow([n,c]){
 const m=ingredientIcons[n]||{src:'images/resource-icons/component.svg',kind:'symbol'};
 const r=m.id&&byId.get(m.id),label=esc(n);
 const source=m.kind==='symbol'?'Pictogramme de composant':'Visuel de jeu';
 const link=r?'<a href="'+esc(url(r))+'">'+label+'</a>':nameLink(n);
 return '<li class="recipe-row"><span class="recipe-ingredient"><figure class="game-image recipe-icon'+(m.kind==='symbol'?' resource-symbol':'')+'"><img src="'+esc(m.src)+'" data-fallback="'+esc(m.fallback||'images/resource-icons/component.svg')+'" data-fallback-source="Pictogramme de catégorie" alt="" title="'+source+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"></figure><span>'+link+'</span></span><strong>× '+qty(c)+'</strong></li>';
}
function weaponAugmentDetails(r){
 const a=r.weaponAugment;if(!a)return '';
 const desc=r.weaponAugmentDescription||[];
 return section('Augmentation d’arme','<p>Arme indiquée dans les données du jeu : <strong>'+esc(a.compat)+'</strong>.</p>'+desc.map(x=>'<p>'+esc(x)+'</p>').join('')+(a.note?'<p class="small">'+esc(a.note)+'</p>':'')+'<p class="small"><a href="'+esc(a.source)+'" target="_blank" rel="noopener noreferrer">Données officielles du mod</a></p>');
}
function weaponAugmentLinks(r){
 const items=(r.weaponAugmentIds||[]).map(id=>byId.get(id)).filter(Boolean);
 return items.length?section('Mods d’augmentation de cette arme','<div class="resource-gallery">'+items.map(x=>'<a class="resource-tile" href="'+esc(url(x))+'">'+imageHTML(x)+'<span>'+esc(x.name)+'</span></a>').join('')+'</div>'):'';
}
function section(title,html){return '<section class="section-data"><h2>'+esc(title)+'</h2>'+html+'</section>'}
function list(rows,formatter){return '<ul class="data-list">'+rows.map(formatter).join('')+'</ul>'}
function sources(src){return '<div class="source-list">'+src.map(([n,u])=>'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(n)+'</a>').join('')+'</div>'}
function arcaneEffects(r){
 const a=r.arcaneEffect;if(!a?.stats?.length)return '';
 const main='<div class="arcane-effect-main"><p class="arcane-effect-badge">Rang maximal '+esc(a.rank)+(a.rarityFr?' · '+esc(a.rarityFr):'')+'</p><ul class="arcane-stat-list">'+a.stats.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></div>';
 const levels=a.levels?.length>1?'<details class="arcane-ranks"><summary>Consulter les effets pour chaque rang</summary><div class="arcane-levels">'+a.levels.map((stats,i)=>'<div class="arcane-level"><strong>Rang '+i+'</strong><ul class="arcane-stat-list">'+stats.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></div>').join('')+'</div></details>':'';
 return section('Effet de l’arcane',main+levels+'<p class="small">Valeurs et conditions issues de l’export officiel français du jeu. <a href="'+esc(a.source)+'" target="_blank" rel="noopener noreferrer">Source officielle</a>.</p>');
}
function arcaneGuideLinks(r){const ids=r.arcaneIds||[];return ids.length?section('Fiches individuelles des arcanes','<p>Consulte les effets au rang maximal, la progression par rang et les lieux d’obtention de chaque arcane.</p><div class="arcane-link-grid">'+ids.map(id=>byId.get(id)).filter(Boolean).map(a=>'<a href="'+esc(url(a))+'">'+esc(a.name)+'</a>').join('')+'</div>'):''}
function frenchModStats(r){const m=r.modCard;if(!m?.stats?.length)return '';return '<div class="localized-mod-stats"><span class="local-stat-label">'+(m.statsFr?'Effets au rang maximal · données officielles FR':'Effets au rang maximal')+'</span><ul>'+m.stats.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul>'+(m.compat?'<p>'+esc(m.compat)+(m.rank!==undefined&&m.rank!==null?' · Rang '+esc(m.rank):'')+'</p>':'')+'</div>'}
function referenceNames(r){const names=[r.en,r.alias].filter((v,i,a)=>v&&norm(v)!==norm(r.name)&&a.indexOf(v)===i);return names.length?'<details class="reference-names"><summary>Autres noms de recherche</summary><p>'+names.map(esc).join(' · ')+'</p></details>':''}
function reconstructedCard(r,full=false){
 const m=r.modCard;if(!m)return '';
 const art=m.art?'<img class="mod-art" src="'+esc(m.art)+'" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'';
 return '<div class="recreated-card rarity-'+esc((m.rarity||'').toLowerCase())+'">'+art+'<div class="recreated-content"><strong>'+esc(r.name)+'</strong>'+((m.stats||[]).length?'<div class="mod-stats">'+m.stats.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+'<span class="mod-compat">'+esc(m.compat)+'</span>'+(m.rank!==undefined&&m.rank!==null?'<span class="mod-rank">Rang max. '+esc(m.rank)+'</span>':'')+'<small>Carte reconstituée</small></div></div>';
}
function imageHTML(r,full=false){
 const im=r.image,card=im?.kind==='card'||im?.kind==='card-fr';
 if(!im&&!r.modCard)return '';
 const classes='game-image '+(full?'detail-image':'thumb-image')+((card||r.modCard)?' mod-image':'')+(im?.kind==='symbol'?' resource-symbol':'');
 if(r.modCard&&!card)return '<figure class="'+classes+'">'+reconstructedCard(r,full)+(full?'<figcaption>Illustration et données WFCD / Digital Extremes · présentation reconstituée</figcaption>':'')+'</figure>';
 const fallback=im.fallback||((im.kind!=='symbol'&&r.imageFallback)?r.imageFallback:null);
 const fallbackSource=im.fallback?'WFCD / Digital Extremes · illustration originale':'Pictogramme du Codex (catégorie)';
 const label=im.label||r.name;
 return '<figure class="'+classes+'"><img src="'+esc(im.src)+'" '+(r.modCard?'data-mod-id="'+esc(r.id||'')+'" ':fallback?'data-fallback="'+esc(fallback)+'" data-fallback-source="'+esc(fallbackSource)+'" ':'')+(card?'data-card="1" ':'')+'alt="'+esc((card?'Carte du mod : ':im.kind==='symbol'?'Pictogramme de catégorie : ':'Visuel de jeu : ')+label)+'" loading="'+(full?'eager':'lazy')+'" decoding="async" referrerpolicy="no-referrer">'+(full?'<figcaption>'+esc((im.label?im.label+' · ':'')+im.source)+(im.kind==='card'?' · carte originale ; texte parfois en anglais':'')+'</figcaption>':'')+'</figure>';
}
function bindImages(container){
 container.querySelectorAll('.game-image > img').forEach(im=>{
  const fallback=()=>{const r=byId.get(im.dataset.modId)||galleryById.get(im.dataset.modId);const figure=im.closest('figure');if(!figure)return;
   if(r?.modCard){figure.innerHTML=reconstructedCard(r,figure.classList.contains('detail-image'))+(figure.classList.contains('detail-image')?'<figcaption>Carte reconstituée · données WFCD / Digital Extremes</figcaption>':'');bindArt(figure);}
   else if(im.dataset.fallback){const next=im.dataset.fallback;delete im.dataset.fallback;delete im.dataset.card;im.parentElement.classList.remove('mod-image');im.src=next;const cap=im.parentElement.querySelector('figcaption');if(cap)cap.textContent=im.dataset.fallbackSource||'WFCD / Digital Extremes · illustration originale';if(im.dataset.fallbackSource?.includes('Pictogramme')){im.parentElement.classList.add('resource-symbol');im.alt='Pictogramme de catégorie';}}
   else figure.remove();
  };
  const check=()=>{if(im.dataset.card&&im.naturalWidth&&!(im.naturalHeight>=180&&im.naturalWidth/im.naturalHeight>=.48&&im.naturalWidth/im.naturalHeight<=.85))fallback()};
  im.onerror=fallback;im.onload=check;if(im.complete){if(!im.naturalWidth)fallback();else check();}
 });bindArt(container);
}
function bindArt(container){container.querySelectorAll('.mod-art').forEach(im=>{im.onerror=()=>im.remove();if(im.complete&&!im.naturalWidth)im.remove()})}
const galleryById=new Map();for(const r of guides)for(const [i,m] of (r.modGallery||[]).entries()){m.id=r.id+'-mod-'+i;galleryById.set(m.id,m)}
function galleryHTML(r){return r.modGallery?.length?section('Cartes des mods', '<div class="mod-gallery">'+r.modGallery.map(m=>'<div class="mod-gallery-item">'+imageHTML(m,true)+'<p>'+esc(m.name)+'</p>'+frenchModStats(m)+'</div>').join('')+'</div>'):''}
// gameIcons : posé par mechanics-enrich-v50.js. Un id reprend le visuel du catalogue.
function gameIconsHTML(r){
 const g=r.gameIcons;if(!g?.items?.length)return '';
 return section(g.title,'<ul class="game-icon-list">'+g.items.map(x=>{const item=byId.get(x.id),target=item||byId.get(x.href),visual={name:x.name,image:x.image||item?.image,imageFallback:item?.imageFallback||'images/resource-icons/gear.svg'};
  const body=imageHTML(visual)+'<span class="game-icon-text"><strong>'+esc(x.name)+'</strong><span>'+esc(x.text)+'</span></span>';
  return '<li>'+(target?'<a href="'+esc(url(target))+'">'+body+'</a>':body)+'</li>';}).join('')+'</ul>');
}
function resourceGallery(r){
 const ids=r.resourceIds||[];
 const items=ids.map(id=>byId.get(id)).filter(Boolean);
 if(!items.length)return '';
 return section('Ressources illustrées','<p>Icônes de jeu des ressources citées dans ce dossier. Sélectionne une ressource pour ouvrir sa fiche.</p><div class="resource-gallery">'+items.map(x=>'<a class="resource-tile" href="'+esc(url(x))+'">'+imageHTML(x)+'<span>'+esc(x.name)+'</span></a>').join('')+'</div>');
}
function guideInline(input,weaponLinks=false){
 const pattern=/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|(?:fiche|ressources|farm|mecanique|univers|modifications|arsenal)\.html\?[^\s)]+)\)|<?(https?:\/\/[^\s<>\])]+|(?:fiche|ressources|farm|mecanique|univers|modifications|arsenal)\.html\?[^\s<>\])]+)>?/gi;
 const plain=x=>esc(x).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/\|\|([^|\n]+)\|\|/g,'<span class="spoiler" tabindex="0" role="button" aria-label="Afficher le spoiler">$1</span>');
 let out='',last=0;
 for(const m of input.matchAll(pattern)){out+=plain(input.slice(last,m.index));const raw=m[2]||m[3],label=m[1]||(/^https?:\/\//i.test(raw)?window.CodexWeaponFiches?.shortLink(raw)||raw:raw);let href=null;try{const u=new URL(raw,location.origin);if(u.origin===location.origin&&allowedPaths.has(u.pathname)){const target=byId.get(u.searchParams.get('id'));href=target?url(target):u.pathname+u.search;}else if(['http:','https:'].includes(u.protocol)&&!/(^|\.)discord\.com$/i.test(u.hostname))href=u.href;}catch{}out+=href?'<a href="'+esc(href)+'"'+(/^https?:\/\//i.test(href)?' target="_blank" rel="noopener noreferrer"':'')+'>'+esc(label)+'</a>':plain(label);last=m.index+m[0].length;}
 return out+plain(input.slice(last));
}
function guideHTML(raw,weaponLinks=false){let out='',listOpen=false,code=false,buffer=[];const close=()=>{if(listOpen){out+='</ul>';listOpen=false;}};
 for(const line of raw.split(/\r?\n/)){const t=line.trim();if(t.startsWith('```')){close();if(code){out+='<pre>'+esc(buffer.join('\n'))+'</pre>';buffer=[];}code=!code;continue;}if(code){buffer.push(line);continue;}if(!t){close();continue;}
 const h=t.match(/^#{1,6}\s+(.+)$/);const b=t.match(/^(?:[-*•]|\d+\.)\s+(.+)$/);if(h){close();out+='<h3>'+guideInline(h[1],weaponLinks)+'</h3>';}else if(b){if(!listOpen){out+='<ul>';listOpen=true;}out+='<li>'+guideInline(b[1],weaponLinks)+'</li>';}else{close();out+='<p>'+guideInline(t,weaponLinks)+'</p>';}}
 close();if(buffer.length)out+='<pre>'+esc(buffer.join('\n'))+'</pre>';return out;}
function bindSpoilers(){document.querySelectorAll('.spoiler').forEach(el=>{const show=()=>{el.classList.toggle('revealed');};el.onclick=show;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show();}};});}
function guideLinks(ids){return [...new Set((ids||[]).map(canonicalId))].filter(id=>id!==canonicalId(new URLSearchParams(location.search).get('id'))).map(id=>byId.get(id)).filter(Boolean).map(r=>'<p><a class="textlink" href="'+esc(url(r))+'">'+esc(r.name)+'</a></p>').join('');}
function relicItemBadge(r,parts){return window.CodexRelicStatus?.badgeForItem(r,parts)||'';}
function relicDropBadge(d,r){return window.CodexRelicStatus?.badgeForDrop(d,r)||'';}
function craftDropRow(d,r){
 return '<li><span>'+esc(d[0])+' '+relicDropBadge(d,r)+(d[2]?'<br><small>'+esc(d[2])+'</small>':'')+(d[3]||d[4]?'<details class="drop-reference"><summary>Référence de la table</summary><small>'+esc(d[3]||'')+(d[4]?'<br>'+esc(d[4]):'')+'</small></details>':'')+'</span><strong>'+qty(d[1])+' %</strong></li>';
}
function warframePartNote(r){return r.warframePartNote?'<p class="small">'+esc(r.warframePartNote)+'</p>'+(r.warframePartSources?.length?'<p class="small">'+r.warframePartSources.map((u,i)=>'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">Source '+(i+1)+'</a>').join(' · ')+'</p>':''):'';}
// Mods : tableaux d'obtention de mod-sources-v60.js, remplis après l'affichage de la fiche.
const modSources=(r,view)=>r.type==='Mod'&&r.en&&window.CodexModSources?window.CodexModSources.holder(r,view):'';
function craftWays(r){const ways=window.CodexAcquisition?.texts(r)||[];return ways.length?'<ul class="obtain-list">'+ways.slice(0,3).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'<p class="small">Lieu non confirmé par les tables officielles.</p>';}
function craftDropList(r){
 const priority={legends:0,farm:0,resurgence:1,unknown:2,vault:3};
 const rankDrop=d=>priority[window.CodexRelicStatus?.dropStatus(d,r)?.kind]??0;
 const drops=[...(r.drops||[])].sort((a,b)=>rankDrop(a)-rankDrop(b));
 const note=warframePartNote(r);
 if(!drops.length)return note||craftWays(r);
 const head=list(drops.slice(0,3),d=>craftDropRow(d,r));
 return head+(drops.length>3?'<details class="craft-more"><summary>Afficher les '+qty(drops.length-3)+' autres sources de butin</summary>'+list(drops.slice(3),d=>craftDropRow(d,r))+'</details>':'')+note;
}
// Public equipment pages keep parts and sources, not raw materials. Recipes
// themselves remain identical for dependency graphs, objectives and resource pages.
const equipmentRecipeTypes=new Set(['Warframe','Arme principale','Arme secondaire','Arme de mêlée','Arme de sentinelle','Arch-Fusil','Arch-Mêlée']);
const equipmentRecipeLimited=r=>equipmentRecipeTypes.has(r?.type);
const groupRecipeLimited=g=>Boolean(g?.parents?.length&&g.parents.every(equipmentRecipeLimited));
function keepEquipmentIngredient([name],r,group){
 const key=norm(name);
 if(/(?:^| )schema(?: |$)/.test(key))return true;
 if(group?.parts?.some(p=>norm(p.name)===key))return true;
 const looksLikePart=p=>p?.type==='Composant'||equipmentRecipeLimited(p);
 const id=ingredientIcons[name]?.id;
 if((id&&looksLikePart(byId.get(id)))||(byName.get(key)||[]).some(looksLikePart))return true;
 // Preserve named weapon parts even in older imports with no linked catalog ID.
 const parents=group?.parents||[r];
 return ['condensateur javlok','mandaccord'].includes(key)||parents.some(p=>norm(p.name)&&key.startsWith(norm(p.name)+' ')&&/(?:^| )(?:canon|culasse|crosse|poignee|garde|lame|manche|laniere|gantelet|neuroptiques|chassis|systemes|forme diurne|forme nocturne)$/.test(key));
}
const publicRecipeRows=(rows,r,group,limited)=>limited?(rows||[]).filter(row=>keepEquipmentIngredient(row,r,group)):(rows||[]);
function craftRecipe(r,group,limited=groupRecipeLimited(group)){
 const o=r.official;
 if(!o&&!r.recipe?.length)return '';
 const rows=publicRecipeRows(o?o.ingredients:r.recipe,r,group,limited);
 const parts=group?.parts||[];
 const renderRow=([n,c])=>{
  const part=parts.find(p=>norm(p.name)===norm(n));
  if(!part)return ingredientRow([n,c]);
  const html=ingredientRow([n,c]);
  const original=ingredientIcons[n]?.id&&byId.get(ingredientIcons[n].id);
  if(original?.id===part.id)return html.replace(esc(url(part)),'#piece-'+esc(part.id));
  return html.replace('<span>'+nameLink(n)+'</span>','<span><a href="#piece-'+esc(part.id)+'">'+esc(n)+'</a></span>');
 };
 const header=o?'<p>Coût : <strong>'+qty(o.credits)+' crédits</strong> · Quantité produite : <strong>'+qty(o.qty)+'</strong></p>'+(r.buildSeconds?'<p>Durée : '+qty(r.buildSeconds/3600)+' h</p>':'')+'<p class="small">Schéma '+(o.reusable?'réutilisable':'consommé')+'. Quantités pour une fabrication.</p>':'<p class="small">Recette communautaire à confirmer dans la fonderie.</p>';
 const missingBlueprint=o?(r.recipe||[]).filter(([n])=>/Schéma/i.test(n)&&!rows.some(([v])=>norm(v)===norm(n))):[];
 return '<section class="craft-recipe"><h4>Fabrication '+(o?'· export officiel':'· source communautaire')+'</h4>'+header+(rows.length?list(rows,renderRow):'')+(missingBlueprint.length?'<p class="small">Schéma référencé séparément dans le catalogue :</p>'+list(missingBlueprint,renderRow):'')+'</section>';
}
function craftGroupHTML(group){
 const note=groupRecipeLimited(group)?'Le schéma, les pièces et leurs lieux et taux de butin sont regroupés ici.':'Le schéma, les pièces, leurs lieux et taux de butin ainsi que les ingrédients sont regroupés ici.';
 return section('Fabrication et obtention','<p>'+note+' Les taux sont ceux du relevé disponible.</p>'+group.variants.map(v=>{
  const parent=byId.get(v.parentId);if(!parent)return '';
  const parts=v.partIds.map(id=>byId.get(id)).filter(Boolean);
  return '<article class="craft-variant"><div class="craft-variant-heading">'+imageHTML(parent)+'<div><h3>'+esc(parent.name)+'</h3><span class="small">'+esc(parent.type)+(parent.mr!==null&&parent.mr!==undefined?' · Palier de maîtrise '+qty(parent.mr):'')+'</span></div></div>'+relicItemBadge(parent,parts)+
   (parent.drops?.length?'<div class="craft-parent-drops"><h4>Obtention de l’objet complet</h4>'+craftDropList(parent)+'</div>':'')+
   (parts.length?'<h4>Schéma et pièces à obtenir · '+qty(parts.length)+'</h4><div class="craft-pieces">'+parts.map(part=>{
    const short=part.name.includes(' — ')?part.name.split(' — ').at(-1):part.name;
    return '<article class="craft-piece" id="piece-'+esc(part.id)+'"><div class="craft-piece-heading">'+imageHTML(part)+'<div><h5>'+esc(short)+'</h5><p class="small">'+(part.drops?.length?qty(part.drops.length)+' source(s) de butin':'Sans tirage au hasard')+'</p></div></div>'+craftDropList(part)+craftRecipe(part,group)+'</article>';
   }).join('')+'</div>':'')+craftRecipe(parent,group)+'</article>';
 }).join('')+'<p class="small"><a href="'+esc(officialSrc)+'" target="_blank" rel="noopener noreferrer">Recettes officielles</a> · <a href="https://www.warframe.com/droptables" target="_blank" rel="noopener noreferrer">Tables de butin officielles</a> · <a href="'+esc(communitySrc)+'" target="_blank" rel="noopener noreferrer">Catalogue de référence</a>.</p>');
}
function warframeCompareHTML(group){
 const variants=group.variants.map(v=>({r:byId.get(v.parentId),parts:v.partIds.map(id=>byId.get(id)).filter(Boolean)})).filter(v=>v.r).sort((a,b)=>Number(/ Prime$/i.test(a.r.en))-Number(/ Prime$/i.test(b.r.en)));
 const n=variants.length,cols='wf-cols wf-cols-'+n;
 const stats=window.WARFRAME_COMPARE_STATS||{};
 const grid=(make,extra='')=>'<div class="'+cols+' '+extra+'">'+variants.map((v,i)=>'<div class="wf-cell'+(/ Prime$/i.test(v.r.en)?' wf-prime':'')+'">'+make(v,i)+'</div>').join('')+'</div>';
 const names=grid(v=>'<div class="wf-version-head">'+imageHTML(v.r)+'<div><span class="wf-version-tag">'+(/ Prime$/i.test(v.r.en)?'VERSION PRIME':'VERSION '+(n===1?'ACTUELLE':'NORMALE'))+'</span><h3>'+esc(v.r.name)+'</h3>'+relicItemBadge(v.r,v.parts)+'</div></div>','wf-head');
 const statRows=[['Santé','health'],['Boucliers','shield'],['Armure','armor'],['Énergie','power'],['Vitesse de sprint','sprintSpeed'],['Palier de maîtrise','mr']];
 let html='<div class="wf-compare">'+names;
 html+='<h3 class="wf-section-title">Statistiques sans mods</h3>'+statRows.map(([label,key])=>'<div class="wf-data-row"><h4>'+label+'</h4>'+grid(v=>{const val=key==='mr'?v.r.mr:stats[v.r.en]?.[key];return '<strong>'+esc(val===undefined||val===null?'—':qty(val))+'</strong>';})+'</div>').join('')+'<p class="wf-footnote">Valeurs de l’export de jeu utilisé par l’Atelier de builds. Les effets des mods ne sont pas inclus.</p>';
 html+='<h3 class="wf-section-title">Obtention et fabrication</h3>';
 const acquire=(group.editorial||[]).filter(g=>g.cat===4&&g.type==='Warframe').map(g=>window.WarframeEditorial.extract(g));
 const method=k=>[...new Set(acquire.map(x=>x[k]).filter(Boolean))].join(' · ');
 if(method('normal')||method('prime'))html+='<div class="wf-data-row wf-acquisition"><h4>Méthode principale</h4>'+grid(v=>'<span>'+esc((/ Prime$/i.test(v.r.en)?method('prime'):method('normal'))||'Voir schémas et pièces')+'</span>')+'</div>';
 if(method('umbra')){const u=data.find(x=>x.type==='Warframe'&&x.en==='Excalibur Umbra');html+='<p class="wf-footnote">'+(u?'<a href="'+esc(url(u))+'">Excalibur Umbra</a>':'Excalibur Umbra')+' : '+esc(method('umbra'))+'</p>';}

 const slots=[['Schéma principal',/sch[ée]ma/i],['Neuroptiques',/neuroptique/i],['Châssis',/ch[âa]ssis/i],['Systèmes',/syst[èe]me/i]];
 const selectedParts=new Set();
 const pieceFor=(v,patt)=>v.parts.find(p=>patt.test(p.name)&&!(v.r.en==='Equinox'&&/(?:diurne|nocturne)/i.test(p.name)));
 const needed=(v,patt)=>(v.r.official?.ingredients||[]).some(([name])=>patt.test(name));
 const fallbackSystems=(v,label)=>v.r.en==='Ash'&&label==='Systèmes';
 const cellPiece=(v,patt)=>{const part=pieceFor(v,patt);if(part){selectedParts.add(part.id);return part;}return null;};
 const summaryOf=part=>part?imageHTML(part)+'<div><span class="wf-piece-caption">'+esc(part.name.includes(' — ')?part.name.split(' — ').at(-1):part.name)+'</span><small>'+(part.drops?.length?qty(part.drops.length)+' source(s) de butin':part.warframePartNote?'Obtention détaillée':'Taux non renseigné')+(part.official?' · Recette':'')+'</small></div>':'';
 const detailsRow=(label,summary,detail)=>'<details class="wf-data-row wf-expand"><summary><h4>'+esc(label)+'</h4>'+grid(summary,'wf-summary-grid')+'<span class="wf-expand-hint">Détails</span></summary><div class="wf-expanded">'+variants.map((v,i)=>'<article class="wf-expanded-cell'+(/ Prime$/i.test(v.r.en)?' wf-prime':'')+'"><h5>'+esc(v.r.name)+'</h5>'+detail(v,i)+'</article>').join('')+'</div></details>';
 for(const [label,patt] of slots){
  const found=variants.map(v=>cellPiece(v,patt));if(!found.some(Boolean)&&!variants.some(v=>needed(v,patt)))continue;
  html+=detailsRow(label,(v,i)=>found[i]?summaryOf(found[i]):fallbackSystems(v,label)?'<strong>Vénus Proxima</strong><small>Rotation A · 13,33 %</small>':'<span class="wf-muted">'+(needed(v,patt)?'Composant requis':'Non renseigné')+'</span>',(v,i)=>{const part=found[i];return part?'<div id="piece-'+esc(part.id)+'"><p><a href="'+esc(url(part))+'">Ouvrir la fiche du composant</a></p>'+craftDropList(part)+craftRecipe(part,group)+'</div>':fallbackSystems(v,label)?'<p><strong>Proxima Vénus</strong> · Falling Glory et Luckless Expanse, rotation A : 13,33 % chacun. Bifrost Echo, récompense de mission : 4,88 %.</p><p class="small"><a href="https://www.warframe.com/droptables" target="_blank" rel="noopener noreferrer">Tables officielles</a> · recette du composant non reliée dans le catalogue.</p>':'<p class="small">'+(needed(v,patt)?'Le composant figure dans la recette officielle, mais sa fiche de butin n’est pas reliée dans ce catalogue. Consulte le guide de farm ci-dessous.':'Pas de donnée distincte dans ce relevé.')+'</p>';});
 }
 // Special parts (such as Equinox day/night) remain visible rather than disappearing from the comparison.
 const extras=variants.map(v=>v.parts.filter(part=>!selectedParts.has(part.id)));
 if(extras.some(a=>a.length))html+=detailsRow('Autres pièces',(v,i)=>'<strong>'+qty(extras[i].length)+'</strong><span> pièce(s)</span>',(v,i)=>extras[i].length?extras[i].map(part=>'<div id="piece-'+esc(part.id)+'"><h5>'+esc(part.name)+'</h5>'+imageHTML(part)+craftDropList(part)+craftRecipe(part,group)+'</div>').join(''):'<p class="small">Aucune pièce supplémentaire renseignée.</p>');
 if(variants.some(v=>v.r.drops?.length||relicItemBadge(v.r,v.parts)))html+=detailsRow('Disponibilité',(v)=>relicItemBadge(v.r,v.parts)||'<span class="wf-muted">'+(v.r.drops?.length?qty(v.r.drops.length)+' source(s)':'Voir le guide')+'</span>',v=>craftDropList(v.r));
 html+=detailsRow('Fabrication finale',v=>v.r.official?'<strong>'+qty(v.r.official.credits)+' crédits</strong><small>'+qty(publicRecipeRows(v.r.official.ingredients,v.r,group,true).length)+' pièce(s) d’équipement</small>':v.r.recipe?.length?'<span>Recette communautaire</span>':'<span class="wf-muted">Non renseignée</span>',v=>craftRecipe(v.r,group)||'<p class="small">Aucune recette renseignée ; consulte le guide associé si disponible.</p>');
 html+='<p class="wf-footnote"><a href="'+esc(officialSrc)+'" target="_blank" rel="noopener noreferrer">Recettes officielles</a> · <a href="https://www.warframe.com/droptables" target="_blank" rel="noopener noreferrer">Tables de butin officielles</a> · <a href="'+esc(communitySrc)+'" target="_blank" rel="noopener noreferrer">Catalogue de référence</a>.</p></div>';
 return section(n===2?'Comparaison des versions':'Données de la Warframe',html);
}
function revealCraftAnchor(){const open=()=>{const id=decodeURIComponent(location.hash.slice(1));if(!id.startsWith('piece-'))return;const el=document.getElementById(id);if(!el)return;let d=el.closest('details');while(d){d.open=true;d=d.parentElement?.closest('details');}el.scrollIntoView({block:'start'});};window.addEventListener('hashchange',open);if(location.hash.startsWith('#piece-'))requestAnimationFrame(open);}
function warframeAugmentTable(group){
 const entry=warframeAugments.groups?.[group.id];if(!entry)return '';
 const mods=(entry.modIds||[]).map(id=>byId.get(id)).filter(Boolean),guide=byId.get(entry.guideId);
 const head='<h2 id="mods-augmentation">Mods d’augmentation</h2>';
 if(!mods.length)return '<section class="section-data wf-augment-section">'+head+'<p class="small">Aucun mod d’augmentation répertorié dans le relevé actuel.</p></section>';
 const rows=mods.map(mod=>{
  const card=mod.modCard||{},image=mod.image?.src||card.art,fallback=mod.image?.fallback||card.art;
  const icon=image?'<figure class="game-image wf-augment-icon"><img src="'+esc(image)+'" '+(fallback&&fallback!==image?'data-fallback="'+esc(fallback)+'" ':'')+'alt="'+esc(mod.name)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer"></figure>':'';
  const conclave=mod.drops?.length&&mod.drops.every(d=>/conclave/i.test(d[0]));
  const exclusive=card.compat==='Excalibur Umbra';
  return '<tr id="augmentation-'+esc(mod.id)+'"><th scope="row"><div class="wf-augment-name">'+icon+'<div><strong>'+esc(mod.name)+'</strong>'+(conclave?'<small>Source : Conclave</small>':'')+(exclusive?'<small>Umbra uniquement</small>':'')+'</div></div></th><td><div class="wf-augment-effect">'+(card.stats||[]).map(x=>'<p>'+esc(x)+'</p>').join('')+'</div><details class="wf-augment-obtain"><summary>Obtention</summary>'+(modSources(mod,'compact')||craftDropList(mod))+'</details></td></tr>';
 }).join('');
 const notes=guide?.guideText?.split('\n').filter(l=>l.trim()&&!/^💠/.test(l)&&!/^\s*[•*-]\s+\*\*/.test(l)&&!/^\s*\*\*Autre offre\s*:/i.test(l)).join('\n')||'';
 return '<section class="section-data wf-augment-section">'+head+'<p class="small">'+qty(mods.length)+' augmentation'+(mods.length===1?'':'s')+' · Effets au rang maximal (export officiel FR).</p><table class="wf-augment-table"><thead><tr><th scope="col">Mod</th><th scope="col">Explication / effet</th></tr></thead><tbody>'+rows+'</tbody></table>'+(notes?'<details class="wf-augment-notes"><summary>Obtention générale, conseils et sources</summary><div class="guide-content">'+guideHTML(notes)+'</div></details>':'')+'</section>';
}
function publicBuildLinks(guide){
 const published=window.PUBLIC_CODEX_BUILDS?.guides?.[guide.id];if(!published?.builds?.length)return '';
 return '<div class="codex-public-build-links"><p class="eyebrow">Configurations du Codex</p><div class="codex-public-build-grid">'+published.builds.map((b,i)=>'<a class="codex-build-link" href="build-public.html?'+new URLSearchParams({guide:guide.id,build:b.id||String(i)})+'"><span>'+esc(b.label||b.heading)+'</span><small>Voir les mods et arcanes</small></a>').join('')+'</div><p class="small">Configurations de référence, en lecture seule. Exemples théoriques à adapter en jeu.</p></div>';
}
// Editorial farm guides retain how and where to obtain the equipment and its
// pieces. Hide the handful of material lists embedded in the imported prose.
const equipmentMaterialNotes={
 'codex-1581239057818718250':[[' L’Hexenon est requis pour chaque composant (300 + 500 + 400 = 1 200).','']],
 'codex-1581242361998999655':[['Prépare les Tores Vega, Calda et Sola, des gemmes taillées de la Vallée Orbis et les autres matériaux requis par la Fonderie. ', ''],['### 💡 Ressources','### 💡 Autre obtention']],
 'codex-1581239390938726561':[[', puis utilise-les avec un Forma pour fabriquer Equinox.',', puis utilise-les pour fabriquer Equinox.']],
 'codex-1581269220812132392':[[' Prévoir aussi minerais et composants de pêche de Deimos.','']],
 'codex-1581268994479099945':[['## 🛠️ Fabrication\n10 Plumes du Néant - Rémiges, notamment. Rassembler les autres ressources de fabrication lors des missions du Zariman.','']],
 'codex-1581268991924633752':[['## 🛠️ Fabrication\n5 Plumes du Néant - Rémiges sont notamment nécessaires. Récolter les autres ressources du Zariman en parallèle de la progression du syndicat.','']],
 'codex-1581269607417782333':[['## 🛠️ Fabrication\nPrévoir notamment les ressources communes du Puy de Cambion (Pustulite et Ganglion) ainsi que les autres ingrédients de Fonderie.','']],
 'codex-1581268990129344593':[['## 🛠️ Fabrication\nPrévoir notamment 1 Plume du Néant - Rémige, obtenue en vainquant un Ange du Néant dormant. Les autres ingrédients sont disponibles en missions du Zariman.','']],
 'codex-1581269221667774605':[[', ainsi que des ressources de Deimos.','.']],
 'codex-1581268993107435530':[['## 🛠️ Fabrication\nPrévoir 15 Plumes du Néant - Rémiges et les autres composants du Zariman demandés dans la Fonderie.','']],
 'codex-1581268996404285452':[['## 🛠️ Fabrication\n15 Plumes du Néant - Rémiges et autres matériaux Zariman.','']],
 'codex-1581269603856814151':[['## 🛠️ Fabrication\nLes composants nécessitent des matériaux de Deimos ; le schéma principal exige notamment un Éclat de Sériglas. Depuis la MAJ 41, cet éclat coûte 10 Jetons de Grand-Mère.','']],
 'codex-1581241656731107388':[['### 💡 Matériaux\nLes plans demandent des ressources dont l’Oxium. Pour compléter les matériaux, farm notamment les Ospreys Oxium Corpus (tue-les avant leur autodestruction) puis assemble les composants. Les matériaux de recherche du Clan ne sont pas les coûts de fabrication individuels.','']],
 'codex-1581288974759235676':[[' + 7 Cellules Orokin','']]
};
function omitEquipmentMaterialNotes(text,id){
 for(const [from,to] of equipmentMaterialNotes[id]||[])text=text.replace(from,to).replace(from.replaceAll('’',"'"),to);
 return text;
}
function editorialContent(guide,frameComparison=false,weaponLayout=false,suppressWeaponFields=false){
 let lines=frameComparison&&guide.cat===4&&guide.type==='Warframe'?window.WarframeEditorial.suppress(guide):String(guide.guideText||'').split('\n');
 const published=window.PUBLIC_CODEX_BUILDS?.guides?.[guide.id];
 if(published?.builds?.length){
  // Removal is guarded by exact source headings and valid original line ranges.
  const ranges=published.builds.map(b=>[b.startLine,b.endLineExclusive,b.heading]).filter(([a,z,h])=>Number.isInteger(a)&&Number.isInteger(z)&&a>=0&&z>a&&z<=lines.length&&lines[a].trim()===String(h||'').trim());
  if(ranges.length===published.builds.length){const exclude=new Set(ranges.flatMap(([a,z])=>Array.from({length:z-a},(_,i)=>a+i)));lines=lines.filter((_,i)=>!exclude.has(i));}
 }
 if(suppressWeaponFields)lines=lines.filter(l=>!/^\s*\*\*(?:Statistiques sans mods|Obtention)\s*:\*\*/i.test(l));
 return guideHTML(omitEquipmentMaterialNotes(lines.join('\n'),guide.id),weaponLayout)+(weaponLayout?'':publicBuildLinks(guide));
}
function atlasToken(key,role=''){
 const e=atlas.items[key];return '<span class="atlas-token '+esc(role)+'" style="--element:'+esc(e.color)+'"><span class="atlas-icon" aria-hidden="true">'+esc(e.icon)+'</span><span>'+esc(e.name)+'</span></span>';
}
function atlasFormula(pair){
 const [a,b,result]=pair,e=atlas.items[result];return '<article class="atlas-fusion"><div class="atlas-formula" aria-label="'+esc(atlas.items[a].name+' + '+atlas.items[b].name+' = '+e.name)+'"><div class="atlas-inputs">'+atlasToken(a)+'<span class="atlas-plus" aria-hidden="true">+</span>'+atlasToken(b)+'</div><svg class="atlas-join" viewBox="0 0 56 100" preserveAspectRatio="none" aria-hidden="true"><path d="M1 22 H20 Q26 22 26 30 V43 Q26 50 34 50 H51 M1 78 H20 Q26 78 26 70 V57 Q26 50 34 50 H51" fill="none" stroke="#c7ac75" stroke-width="2"/><path d="M46 44 L54 50 L46 56" fill="none" stroke="#eacb87" stroke-width="2.5"/></svg><a class="atlas-result" href="#element-'+esc(result)+'" aria-label="'+esc('Voir le statut '+e.name)+'">'+atlasToken(result,'atlas-output')+'</a></div><p class="atlas-quick">'+esc(e.summary)+'</p><p class="atlas-maximum">'+esc(e.maximum)+'</p><p class="atlas-mini-stats">'+esc(e.duration)+' · '+esc(/^\d+$/.test(e.stacks)?e.stacks+' cumuls':'Cumuls '+e.stacks.toLowerCase())+'</p></article>';
}
function atlasSummary(e){
 return '<a class="atlas-summary-card" href="#element-'+esc(e.key)+'">'+atlasToken(e.key)+'<p>'+esc(e.summary)+'</p><span>'+esc(e.maximum)+'</span><small class="atlas-mini-stats">'+esc(e.duration)+' · '+esc(/^\d+$/.test(e.stacks)?e.stacks+' cumuls':'Cumuls '+e.stacks.toLowerCase())+'</small></a>';
}
function atlasDetail(e){
 const detail=e.ids.map((id,i)=>{const old=byId.get(id);return old?'<section class="atlas-source-detail"><h4>'+ (i===0?'Fonctionnement du statut':'Dégâts directs et interactions')+'</h4><div class="guide-content">'+guideHTML(String(old.guideText||'').trim())+'</div></section>':'';}).join('');
 return '<details class="atlas-element-detail" id="element-'+esc(e.key)+'"><summary>'+atlasToken(e.key)+'<span class="atlas-detail-description">'+esc(e.summary)+'</span><span class="atlas-detail-chevron" aria-hidden="true">+</span></summary><div class="atlas-stats"><div><span>Durée normale</span><strong>'+esc(e.duration)+'</strong></div><div><span>Cumuls</span><strong>'+esc(e.stacks)+'</strong></div><div class="atlas-stat-major"><span>Effet clé</span><strong>'+esc(e.maximum)+'</strong></div></div><div class="atlas-detail-body">'+detail+'</div></details>';
}
function renderAtlas(g){
 let html='<section class="section-data atlas-intro"><h2>Types de dégâts et statuts</h2><p>Un type de dégâts et le statut qu’il déclenche sont deux choses distinctes. Les chiffres ci-dessous concernent le déclenchement du statut, sauf indication contraire.</p>';
 if(g.id===atlas.elementPage){
  html+='<h3>Les quatre éléments simples</h3><div class="atlas-simple-grid">'+['feu','glace','electricite','poison'].map(k=>atlasSummary(atlas.items[k])).join('')+'</div><h3>Les six fusions classiques</h3><p class="small">Associe deux éléments compatibles. Sélectionne le résultat pour lire le détail du statut.</p><div class="atlas-fusion-grid">'+atlas.pairings.map(atlasFormula).join('')+'</div>';
  html+='<h3 id="ordre-des-mods">Ordre des mods</h3><p>Les mods élémentaires sont lus de gauche à droite sur la première rangée, puis sur la seconde. Les deux premiers éléments distincts compatibles fusionnent ; les suivants peuvent créer une nouvelle combinaison. Les éléments innés ont des règles particulières : vérifie la composition affichée dans l’Arsenal.</p>';
  html+='<p class="atlas-example-extra"><strong>Exemple :</strong> Glace + Poison + Feu dans cet ordre = Viral + Feu.</p>';
  html+='<h3>Combinaisons spéciales Tau</h3><p>Depuis la MAJ 45, Tau peut former trois nouvelles fusions avec les dégâts physiques. Il faut monter un mod Tau et un mod du type physique voulu sur une arme qui possède des dégâts physiques de base. Les dégâts physiques innés seuls ne suffisent pas.</p><div class="atlas-tau-base">'+atlasSummary(atlas.items.tau)+'</div><div class="atlas-fusion-grid">'+atlas.tau.map(atlasFormula).join('')+'</div><p class="small">Les dégâts physiques eux-mêmes sont expliqués dans la <a href="fiche.html?id='+esc(atlas.ipsPage)+'">fiche IPS séparée</a>.</p>';
 }else{
  html+='<h3>Impact, Perforation, Tranchant</h3><p>Les dégâts physiques sont les dégâts de base disponibles sur de nombreuses armes. Les mods IPS renforcent le type physique déjà présent. Depuis Tau, certains mods IPS ont été améliorés.</p><div class="atlas-simple-grid atlas-ips-grid">'+g.keys.map(k=>atlasSummary(atlas.items[k])).join('')+'</div><p class="small">Pour les fusions Tau, voir la <a href="fiche.html?id='+esc(atlas.elementPage)+'">fiche des éléments et combinaisons</a>.</p>';
 }
 html+='</section><section class="section-data atlas-details"><h2>Informations détaillées des statuts</h2><p class="small">Déplie chaque élément : durée, cumuls, multiplicateurs, dégâts directs, limites et synergies.</p>'+g.keys.map(k=>atlasDetail(atlas.items[k])).join('')+'</section>';
 if(g.overview?.length)html+='<section class="section-data"><details class="atlas-overview"><summary>Règles complémentaires et sources du Codex</summary>'+g.overview.map(id=>'<div class="guide-content">'+guideHTML(byId.get(id)?.guideText||'')+'</div>').join('')+'</details></section>';
 html+=section('Sources de référence',sources([['Mise à jour 36 : Les Ombres de Jade','https://www.warframe.com/fr/patch-notes/pc/36-0-0'],['Mise à jour 45 : Tau','https://www.warframe.com/fr/patch-notes/pc/45-0-0'],['Durée du statut Tau (MAJ 37)','https://forums.warframe.com/topic/1414770-update-37-koumei-the-five-fates/'],['Durée de Perforation (MAJ 27.2)','https://www.warframe.com/fr/patch-notes/switch/27-2-2'],['Tables de butin officielles','https://www.warframe.com/droptables']]));
 return html;
}
function revealAtlasAnchor(){const open=()=>{const id=decodeURIComponent(location.hash.slice(1));if(!id.startsWith('element-')&&id!=='ordre-des-mods')return;const el=document.getElementById(id);if(!el)return;if(el.tagName==='DETAILS')el.open=true;el.scrollIntoView({block:'start'});};window.addEventListener('hashchange',open);if(location.hash)requestAnimationFrame(open);}
// v37-step4 weapon fiches
function renderWeaponFront(r,group,isPart){
 const ui=window.CodexWeaponFiches;if(!ui||isPart)return {html:'',weaponGuideIds:new Set(),fieldsMoved:new Set(),sourceLinks:false};
 const parents=group?.parents||[r];
 const editorial=group?.editorial||[r,byId.get(r.catalogId),...(r.relatedGuideIds||[]).map(id=>byId.get(id))].filter(Boolean);
 const related=parents.flatMap(x=>(x.relatedGuideIds||[]).map(id=>byId.get(id)).filter(Boolean));
 const candidates=[...new Map([...editorial,...related].map(x=>[x.id,x])).values()];
 let html='',cards='';
 const weaponGuideIds=new Set(),fieldsMoved=new Set(),usedCards=new Set();
 const escInline=t=>guideInline(t,true);
 for(const row of parents.filter(ui.isWeapon)){
  const technical=row.guide?byId.get(row.catalogId):row;
  const exact=g=>g.guide&&ui.isWeapon(g)&&(g.id===row.id||g.catalogId===row.id||(g.en&&g.en===row.en&&g.type===row.type));
  const options=candidates.filter(exact).sort((a,b)=>Number(b.cat===4)-Number(a.cat===4));
  const guide=options.find(g=>ui.fieldIn(g,'stats')||ui.fieldIn(g,'obtain'))||options[0];
  if(guide&&(ui.fieldIn(guide,'stats')||ui.fieldIn(guide,'obtain'))){weaponGuideIds.add(guide.id);fieldsMoved.add(guide.id);}
  for(const g of options){
   if(usedCards.has(g.id))continue;
   const built=ui.buildCards(g);
   if(built){cards+=built;usedCards.add(g.id);weaponGuideIds.add(g.id);}
  }
  html+=ui.details(row,{technical,guide,renderInline:escInline,nested:parents.length>1});
 }
 return {html:cards+html,weaponGuideIds,fieldsMoved,sourceLinks:!!html};
}
function auditTechnical(r){
 const ids=new Set([r.catalogId,...(r.relatedCatalogIds||[]),...(audit.technical?.[r.id]||[])]);
 const sourceRows=[...ids].filter(Boolean).map(id=>byId.get(id)).filter(x=>x&&!x.guide&&x.id!==r.id);
 return sourceRows.map(x=>'<details class="section-data" '+(r.type==='Mod'&&x.en!==r.en?'open ':'')+'id="donnees-'+esc(x.id)+'"><summary><strong>Données du jeu : '+esc(x.name)+'</strong></summary>'+(!r.image?imageHTML(x):'')+(JSON.stringify(r.modCard?.stats||[])!==JSON.stringify(x.modCard?.stats||[])?frenchModStats(x):'')+weaponAugmentDetails(x)+relicItemBadge(x)+(x.type==='Mod'&&window.CodexModSources?(x.en===r.en?'':'<h3>Obtention</h3>'+modSources(x)):x.drops?.length?'<h3>Obtention et taux de butin</h3>'+list(x.drops,d=>craftDropRow(d,x)):'<p class="small">Aucun taux de butin chiffré dans ce relevé.</p>')+(x.warframePartNote?warframePartNote(x):'')+(x.official?'<h3>Fabrication</h3><p>Coût : '+qty(x.official.credits)+' crédits · Quantité : '+qty(x.official.qty)+'</p>'+list(publicRecipeRows(x.official.ingredients,x,null,equipmentRecipeLimited(x)),ingredientRow):x.recipe?.length?'<h3>Composants de référence</h3>'+list(publicRecipeRows(x.recipe,x,null,equipmentRecipeLimited(x)),ingredientRow):'')+'</details>').join('');
}
// Fiches de ressources : le lieu de farm du guide associé est repris sous le titre,
// pour ne pas le laisser tout en bas dans un bloc replié.
function farmBlock(raw){
 const lines=String(raw||'').split('\n'),start=lines.findIndex(l=>/^#{2,3}\s*[^\p{L}#]*(?:Où farmer|Farm)(?![\p{L}])/iu.test(l));
 if(start<0)return '';
 const depth=lines[start].match(/^#+/)[0].length;let end=lines.length;
 for(let i=start+1;i<lines.length;i++){const m=lines[i].match(/^(#+)\s/);if(m&&m[1].length<=depth){end=i;break;}}
 return lines.slice(start+1,end).join('\n').trim();
}
function farmFirst(r,group){
 if(r.cat!==0)return '';
 const known=new Set([r.id,...(group?.editorial||[]).map(x=>x.id)]);
 for(const x of (audit.sections?.[r.id]||[])){
  if(known.has(x.id))continue;
  const g=byId.get(x.id),block=farmBlock(g?.guideText);
  if(block)return '<section class="section-data farm-first" id="ou-farmer"><h2>Où farmer</h2><div class="guide-content">'+guideHTML(block)+'</div><p class="small"><a href="#'+esc(x.anchor||('complement-'+x.id))+'" data-farm-guide>Guide de farm complet, plus bas</a></p></section>';
 }
 return '';
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function')document.addEventListener('click',e=>{const a=e.target?.closest?.('[data-farm-guide]');if(!a)return;const d=document.getElementById(a.getAttribute('href').slice(1));if(d&&d.tagName==='DETAILS')d.open=true;});
function auditComplement(r,group){
 const known=new Set([r.id,...(group?.editorial||[]).map(x=>x.id)]),rows=(audit.sections?.[r.id]||[]).filter(x=>!known.has(x.id));
 let out=rows.map(x=>{const g=byId.get(x.id);if(!g?.guideText)return '';return '<details class="section-data" '+(x.open||requestedAuditSection===x.id?'open ':'')+'id="'+esc(x.anchor||('complement-'+x.id))+'"><summary><strong>'+esc(x.title||g.name)+'</strong></summary>'+galleryHTML(g)+section('Complément documentaire','<div class="guide-content">'+editorialContent(g)+'</div>')+'</details>';}).join('');
 const links=(audit.related?.[r.id]||[]).map(x=>typeof x==='string'?x:x.id).filter(id=>canonicalId(id)!==r.id);if(links.length)out+=section('À découvrir également',guideLinks(links));if(audit.notes?.[r.id])out+=section('Précision', '<p>'+esc(audit.notes[r.id])+'</p>');
 return out;
}
function renderDetail(){const params=new URLSearchParams(location.search),requestedId=params.get('id'),resolvedId=canonicalId(requestedId),auditTarget=byId.get(resolvedId),retiredAugment=warframeAugments.redirects?.[params.get('id')]||atlas.redirects?.[params.get('id')];if(retiredAugment){if(retiredAugment.listing){location.replace(retiredAugment.listing);return;}const q=new URLSearchParams({id:retiredAugment.pageId});const b=safeBack(params.get('back'));if(b)q.set('back',b);location.replace('fiche.html?'+q.toString()+'#'+encodeURIComponent(retiredAugment.anchor||'mods-augmentation'));return;}const original=auditTarget||byId.get(requestedId),group=original&&craftByMember.get(original.id),isPart=original&&craftParts.has(original.id),r=group&&!isPart?byId.get(group.id):original;const saved=safeBack(params.get('back'));const ret=$('return-link');if(saved){ret.href=saved;ret.textContent=(/^\/build-public(?:\.html)?(?:[?#]|$)/.test(saved))?'Retour au build':(/^\/fiche(?:\.html)?(?:[?#]|$)/.test(saved))?'Retour à la fiche précédente':'Retour aux résultats';}else if(r){ret.href=slugs[r.cat]+'.html';ret.textContent='Retour à '+categories[r.cat];}if(!r){const report=$('report-fiche');if(report){report.hidden=true;report.style.display='none';}const retired=window.CODEX_RETIRED?.[params.get('id')];if(retired){const explanation=retired.kind==='arcane-group'?'Les anciens dossiers ont été remplacés par des fiches individuelles. <a href="modifications.html?type=Arcane#results">Voir toutes les arcanes</a>.':retired.kind==='unreleased'?'Cette entrée correspond à une arcane non disponible en jeu, non publiée dans le catalogue.':'Cette entrée technique ou redondante ne correspond pas à une fiche utile pour les joueurs.';$('detail').innerHTML='<div class="empty"><h1>Fiche retirée du catalogue</h1><p>'+explanation+'</p>'+guideLinks(retired.targets)+'<p><a href="index.html#recherche">Retour à la recherche</a></p></div>';}else {document.title='Fiche introuvable | Le Codex du Tenno';$('detail').innerHTML='<div class="empty fiche-missing"><h1>Fiche introuvable</h1><p>Cette fiche n’existe pas, ou son adresse a changé.</p><ul><li><a href="index.html#recherche">Chercher dans le Codex</a></li><li><a href="arsenal.html">Arsenal</a></li><li><a href="ressources.html">Ressources</a></li><li><a href="farm.html">Farm</a></li></ul></div>';}return}
if(r.guidePage&&r.id!==requestedId&&r.guidePage==='amplificateurs.html'){location.replace(r.guidePage);return;}const reportLink=$('report-fiche');const reportURL='signalement.html?'+new URLSearchParams({id:r.reportTargetId||r.id});if(reportLink){reportLink.href=reportURL;reportLink.hidden=false;}const frameComparison=group&&!isPart&&isWarframeGroup(group);const heading=frameComparison?warframeName(group):group&&!isPart&&group.variants.length===1?group.parents[0].name:r.name;document.title=window.CodexCards.title(heading)+' | Le Codex du Tenno';$('back-cat').textContent=categories[r.cat];$('back-cat').href=slugs[r.cat]+'.html';
let html='<section class="page-head detail-header'+(frameComparison?' wf-page-head':'')+'">'+(frameComparison?'':imageHTML(r,true))+'<div class="detail-title"><p class="eyebrow">'+esc(categories[r.cat])+' · '+esc(r.family||r.type)+'</p><h1>'+window.CodexCards.icon(r.cat)+esc(window.CodexCards.title(heading))+'</h1>'+(r.name!==r.en?referenceNames(r):'<p class="sub">'+esc(r.type)+'</p>')+frenchModStats(r)+'</div></section>';
const weaponFront=renderWeaponFront(r,group,isPart),farming=farmFirst(r,group);
// « Où farmer » (guide complet) dit déjà tout : pas de second bloc au-dessus.
const obtain=farming?'':window.CodexAcquisition?.block(r,isPart?null:group,byId)||'';html+=obtain+weaponFront.html+farming;
if(group&&!isPart&&!r.arcaneDetail){
 html+=frameComparison?warframeCompareHTML(group)+warframeAugmentTable(group):craftGroupHTML(group);
 for(const item of group.parents){html+=arcaneEffects(item);html+=weaponAugmentLinks(item);}
 const editorial=group.editorial||[];
 for(const guide of editorial){
  html+=galleryHTML(guide);if(!groupRecipeLimited(group)&&!equipmentRecipeLimited(guide))html+=resourceGallery(guide);html+=arcaneGuideLinks(guide);
  html+=section(guide.cat===6?'Guide de farm · '+guide.name:'Fiche détaillée · '+guide.name,'<div class="guide-content">'+editorialContent(guide,frameComparison,weaponFront.weaponGuideIds.has(guide.id),weaponFront.fieldsMoved.has(guide.id))+'</div>');
 }
 // Do not lose other associated guides that are not equipment-specific.
 const other=[...new Set(group.parents.flatMap(x=>x.relatedGuideIds||[]))].filter(id=>!group.guideIds.includes(id)&&!augmentHidden.has(id));
 if(other.length)html+=section('Autres fiches du Codex',guideLinks(other));
 if(!editorial.length&&group.parents.some(x=>x.cat===4&&['Warframe','Arme principale','Arme secondaire','Arme de mêlée'].includes(x.type)))html+=section('Builds','<p>Les configurations Survie, DPS et niveau maximal seront ajoutées après vérification.</p>');
 html+='<p class="notice">Les schémas, composants et sources de butin sont regroupés ici. Disponibilité et taux susceptibles d’évoluer.</p>';
}
else if(r.arcaneDetail){
 const a=r.arcaneEffect;
 html+=section('Identification','<p>Type : Arcane · <strong>'+esc(r.arcaneClass||r.family)+'</strong></p><p>Rang maximal : <strong>'+qty(a.rank)+'</strong> · Rareté : <strong>'+esc(a.rarityFr)+'</strong></p><p>Exemplaires nécessaires pour le rang maximal : <strong>'+qty(r.arcaneCopies)+'</strong></p>'+(r.arcaneTradable===true?'<p>Échangeable entre joueurs.</p>':''));
 html+=arcaneEffects(r);
 if(r.arcaneNote)html+=section('À savoir','<p>'+esc(r.arcaneNote)+'</p>'+(r.arcaneCompatibilitySources?.length?sources(r.arcaneCompatibilitySources):''));
 if(r.arcanePaths?.length)html+=section('Autres méthodes d’obtention',r.arcanePaths.map(v=>'<h3>'+esc(v.title)+'</h3><p>'+esc(v.text)+'</p><p class="small"><a href="'+esc(v.source)+'" target="_blank" rel="noopener noreferrer">Source</a></p>').join(''));
 if(r.arcaneVendors?.length)html+=section('Marchands et échanges',r.arcaneVendors.map(v=>'<h3>'+esc(v.name)+(v.location?' · '+esc(v.location):'')+'</h3><p>'+(v.cost?'Coût : <strong>'+esc(v.cost)+'</strong>':'Coût à vérifier')+(v.rank?' · '+esc(v.rank):'')+'</p>'+(v.note?'<p class="small">'+esc(v.note)+'</p>':'')+'<p class="small"><a href="'+esc(v.source)+'" target="_blank" rel="noopener noreferrer">Source marchand</a>'+(v.official?' · <a href="'+esc(v.official)+'" target="_blank" rel="noopener noreferrer">Source officielle</a>':'')+'</p>').join(''));
 if(r.warframePartNote)html+=section('Méthode d’obtention',warframePartNote(r));
html+=section('Obtention et taux de butin',r.drops?.length?'<p class="small">Taux de butin par tirage (distincts des chances de déclenchement de l’effet).</p>'+list(r.drops,d=>craftDropRow(d,r)):'<p>Aucun taux de butin chiffré dans ce relevé ; consulte les méthodes d’obtention ci-dessus.</p>');
 if(group&&!isPart)html+=craftGroupHTML(group);
 html+=section('Sources et date','<p class="small">Données de jeu vérifiées le 14/12/2026. La disponibilité des marchands et les rotations peuvent évoluer.</p>'+sources([['Export officiel français',a.source],['Tables de butin officielles','https://www.warframe.com/droptables'],['Catalogue de référence WFCD',communitySrc]]));
}
else if(atlas.groups?.[r.id]){html+=renderAtlas(atlas.groups[r.id]);}
else if(r.guide){html+=gameIconsHTML(r)+galleryHTML(r);if(!equipmentRecipeLimited(r))html+=resourceGallery(r);html+=arcaneGuideLinks(r);html+=section('Fiche détaillée · '+r.family,'<div class="guide-content">'+editorialContent(r,false,weaponFront.weaponGuideIds.has(r.id),weaponFront.fieldsMoved.has(r.id))+'</div>');if(modSources(r))html+=section('Obtention du mod',modSources(r));if(r.catalogId)html+=weaponAugmentLinks(byId.get(r.catalogId)||{});if(r.catalogId||(audit.technical?.[r.id]||[]).length)html+=auditTechnical(r);html+='<p class="notice">Fiche intégrée du Codex, classement vérifié lors de l’import. Libellés francisés ; les sources et dates originales sont conservées ; les effets ou taux peuvent changer avec les mises à jour.</p>';}
else if(r.body){for(const [title,body] of r.body)html+=section(title,'<p>'+esc(body)+'</p>');html+=section('Sources',sources(r.sources));}
else{if(group&&isPart)html+=section('Fiche complète de l’équipement','<p>Retrouve cette pièce, son schéma et les sources d’obtention dans la <a href="'+esc(url(byId.get(group.id)))+'">fiche regroupée</a>.</p>');html+=arcaneEffects(r);html+=weaponAugmentDetails(r);html+=weaponAugmentLinks(r);if(r.relatedGuideIds?.length)html+=section('Fiches complètes du Codex',guideLinks(r.relatedGuideIds));html+=section('Identification','<p>Type : '+esc(r.type)+'</p>'+(r.mr!==null&&r.mr!==undefined?'<p>Palier de maîtrise : <strong>'+qty(r.mr)+'</strong></p>':'')+relicItemBadge(r)+((r.ambiguous||r.technicalName)?'<p>Libellé technique ou incomplet dans la source : l’objet exact ou sa disponibilité ne sont pas confirmés.</p>':'')+'<p class="small">Entrée issue des données de jeu ; une fiche éditoriale complète pourra être ajoutée.</p>');
if(r.warframePartNote)html+=section('Méthode d’obtention',warframePartNote(r));
if(r.modUnconfirmed)html+='<p class="notice">Présence en jeu non confirmée : ce mod est introuvable dans la liste actuelle des mods du jeu et du wiki. La fiche est conservée en attendant une vérification.</p>';
if(modSources(r))html+=section('Obtention du mod',modSources(r));
else html+=section('Obtention et taux de butin',r.drops?.length?'<p class="small">Taux par tirage, parfois arrondis. Noms français privilégiés ; noms de référence disponibles pour la vérification.</p>'+list(r.drops,d=>craftDropRow(d,r)):(r.warframePartNote?'<p>Consulte la méthode d’obtention ci-dessus ; aucun taux aléatoire n’est renseigné.</p>':(window.CodexAcquisition?.texts(r).length?'<p>Aucun tirage au hasard connu pour cet objet : suis la méthode indiquée en haut de la fiche.</p>':'<p>Aucun taux de butin dans les tables officielles.</p>')));
const limited=equipmentRecipeLimited(r), referenced=publicRecipeRows(r.recipe,r,group,limited);
if(r.official){let o=r.official;const visible=publicRecipeRows(o.ingredients,r,group,limited);html+=section('Fabrication — export officiel','<p>Coût : <strong>'+qty(o.credits)+' crédits</strong> · Quantité produite : <strong>'+qty(o.qty)+'</strong></p>'+(r.buildSeconds?'<p>Durée : '+qty(r.buildSeconds/3600)+' h</p>':'')+'<p>Schéma '+(o.reusable?'réutilisable':'consommé')+'. Quantités pour une fabrication.</p>'+(visible.length?list(visible,ingredientRow):''))}
if(r.official&&referenced.some(([n])=>/Schéma/i.test(n)))html+=section('Schéma et composants référencés','<p class="small">Sélectionne le nom d’une pièce pour consulter ses sources d’obtention si elles sont renseignées. Les quantités de fabrication de référence restent celles de l’export officiel ci-dessus.</p>'+list(referenced,ingredientRow));
else if(!r.official&&referenced.length)html+=section('Composants — source communautaire','<p class="small">Recette communautaire à confirmer en cas de divergence avec la fonderie.</p>'+list(referenced,ingredientRow));
else if(!r.official&&r.type!=='Mod')html+=section('Fabrication','<p>Aucune recette renseignée dans ce relevé.</p>');
if(r.cat===4&&!r.relatedGuideIds?.length&&['Warframe','Arme principale','Arme secondaire','Arme de mêlée'].includes(r.type))html+=section('Builds','<p>Les configurations Survie, DPS et niveau maximal seront ajoutées après vérification. Pas de build inventé.</p>');
html+=section('Sources et date','<p class="small">Catalogue communautaire : 12/12/2026. Recettes et localisation officielles : 13/12/2026. Une donnée absente n’est pas une preuve d’indisponibilité.</p>'+sources([['Données communautaires WFCD — version utilisée',communitySrc],['Tables de butin officielles de Warframe','https://www.warframe.com/droptables'],['Localisation du jeu (export officiel FR)','https://content.warframe.com/PublicExport/index_fr.txt.lzma'],...(r.official?[['Export officiel des recettes',officialSrc]]:[])]));}
if(auditHidden.has(r.id)&&!auditRedirects[r.id])html+='<p class="notice">Entrée technique ou ambiguë conservée seulement pour les anciens liens ; elle n’est plus proposée dans les résultats.</p>';if(!r.guide&&!group&&(audit.technical?.[r.id]||[]).length)html+=auditTechnical(r);html+=auditComplement(r,group);
if(html.includes('class="relic-state '))html+=window.CodexRelicStatus?.legendHTML()||'';
/* La fiche peut déjà être affichée par le serveur : garder ouverts les blocs que le joueur a dépliés. */const opened=[...$('detail').querySelectorAll('details')].map(d=>d.open);$('detail').innerHTML=html+'<section class="section-data report-bottom"><div><h2>Une erreur dans cette fiche ?</h2><p>Envoie un signalement à l’équipe du Codex.</p></div><a class="back-button report-fiche" href="'+esc(reportURL)+'">Signaler cette fiche</a></section>';const blocks=[...$('detail').querySelectorAll('details')];if(opened.length===blocks.length)blocks.forEach((d,i)=>{if(opened[i])d.open=true;});bindImages($('detail'));bindSpoilers();window.CodexModSources?.mount($('detail'));if(atlas.groups?.[r.id])revealAtlasAnchor();if(group&&!isPart)revealCraftAnchor();if(frameComparison){if(location.hash.startsWith('#augmentation-')||location.hash==='#mods-augmentation'){requestAnimationFrame(()=>document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({block:'start'}));}}}
if(isDetail){renderDetail();}
else{
const base=groupedListing(selected),search=window.CodexSearch;// Arsenal : les deux guides restants ont déjà leur lien en haut de page, le type « Guide » n'apporte rien.
const types=search.actualTypeOptions(base).filter(t=>selected!==4||t!=='Guide');
function searchableSelect(select){
 if(!select)return;
 const wrap=document.createElement('span');wrap.className='search-select';select.before(wrap);wrap.append(select);select.hidden=true;
 const trigger=document.createElement('button');trigger.type='button';trigger.className='search-select-trigger select';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
 const dropdown=document.createElement('div');dropdown.className='search-select-dropdown';dropdown.hidden=true;
 const field=document.createElement('input');field.type='search';field.placeholder='Rechercher…';field.autocomplete='off';field.setAttribute('aria-label','Rechercher un filtre');
 const listbox=document.createElement('div');listbox.className='search-select-options';listbox.setAttribute('role','listbox');listbox.id=select.id+'-options';trigger.setAttribute('aria-controls',listbox.id);
 dropdown.append(field,listbox);wrap.append(trigger,dropdown);
 const label=document.querySelector('label[for="'+select.id+'"]');trigger.id=select.id+'-trigger';if(label)label.htmlFor=trigger.id;
 const sync=()=>{trigger.textContent=select.selectedOptions[0]?.textContent||'Toutes les options';};
 const close=(focus=false)=>{if(dropdown.hidden)return;if(dropdown.contains(document.activeElement))document.activeElement.blur();dropdown.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus)trigger.focus({preventScroll:true})};
 const choose=value=>{select.value=value;sync();close(true);select.dispatchEvent(new Event('change',{bubbles:true}));};
 const draw=()=>{let q=norm(field.value);listbox.replaceChildren();let options=[...select.options].filter(o=>!q||norm(o.textContent).includes(q));if(!options.length){const empty=document.createElement('p');empty.className='small';empty.textContent='Aucun résultat';listbox.append(empty);}
 for(const o of options){const b=document.createElement('button');b.type='button';b.textContent=o.textContent;b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===select.value));b.onclick=()=>choose(o.value);listbox.append(b);}};
 trigger.onclick=()=>{if(!dropdown.hidden){close();return;}dropdown.hidden=false;trigger.setAttribute('aria-expanded','true');field.value='';draw();if(!window.matchMedia('(pointer:coarse)').matches&&!window.matchMedia('(max-width:720px)').matches)field.focus({preventScroll:true});};
 field.addEventListener('input',draw);select.addEventListener('change',sync);
 wrap.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close(true);}else if(e.key==='ArrowDown'&&!dropdown.hidden){e.preventDefault();const buttons=[...listbox.querySelectorAll('button')];buttons[Math.min(buttons.length-1,buttons.indexOf(document.activeElement)+1)]?.focus();}else if(e.key==='ArrowUp'&&!dropdown.hidden){e.preventDefault();const buttons=[...listbox.querySelectorAll('button')];const i=buttons.indexOf(document.activeElement);if(i<=0)field.focus();else buttons[i-1].focus();}else if(e.key==='Enter'&&document.activeElement===field){e.preventDefault();listbox.querySelector('button')?.click();}});
 document.addEventListener('click',e=>{if(!wrap.contains(e.target))close();});
 sync();
}
const fam=$('family'),typeSelect=$('type'),input=$('query');
const matchesFamily=search.familyMatches;
/* search-intent-v41 */
const visibleRow=r=>!r.hiddenByGuide||selected===5;
const lexical=s=>search.normalize(s).replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
// V42: search translations are linked by the existing canonical object ID, not guessed.
const nameCache=new WeakMap(),identityCache=new Map(),oldNames=new Map();
for(const r of catalog){if(auditHidden.has(r.id)&&!auditRedirects[r.id])continue;const id=canonicalId(r.id);if(id!==r.id){const names=oldNames.get(id)||[];names.push(r.name,r.en);oldNames.set(id,names);}}
function identityNames(r){
 const key=r.id+'|'+r.name+'|'+r.en;
 if(identityCache.has(key))return identityCache.get(key);
 const group=craftByMember.get(r.id),members=group&&!r.explicitPart?[...(group.parents||[]),...(group.augmentMods||[])]:[];
 const list=[r.name,r.en,r.alias,...(oldNames.get(r.id)||[]),...members.flatMap(x=>[x.name,x.en,x.alias,...(oldNames.get(x.id)||[])])];
 const names=[...new Set(list.map(lexical).filter(Boolean))];identityCache.set(key,names);return names;
}
function searchNames(r){
 const existing=nameCache.get(r);if(existing)return existing;
 const titles=identityNames(r);
 const aliases=(Array.isArray(r.searchAliases)?r.searchAliases:[r.searchAliases]).map(lexical).filter(Boolean);
 const names={titles,aliases};nameCache.set(r,names);return names;
}
function parseUserSearch(raw){
 const q=search.normalize(raw), actual=lexical(raw);
 const farm=actual.match(/^(?:(?:ou|comment)\s+)?(?:farmer|farm)(?=\s|$)(?:\s+(?:de|du|des))?\s*(.*)$/)||actual.match(/^(.+?)\s+farm$/);
 let topic=farm?farm[1].trim():actual;
 let preferred='';
 const status=topic.match(/^(?:statut|effet de statut|type de degats) (.+)$/)?.[1];
 if(status&&Object.values(atlas.items||{}).some(e=>lexical(e.name)===status)){preferred='status';topic=status;}
 if(/^(?:mod|mods) riven(?:s)?$/.test(topic))preferred='riven';
 if(/^(?:amp|amps|amplificateur|amplificateurs)$/.test(topic)){topic='amplificateur';preferred='amp';}
 if(topic==='arcane energie')topic='arcane energetique';
 // « mr 5 », « armes pm 8 » : rang de maîtrise demandé, retiré du texte cherché.
 let mr=null;
 const rank=topic.match(/(?:^| )(?:mr|pm|rang de maitrise) ?(\d{1,2})(?= |$)/);
 if(rank){mr=Number(rank[1]);topic=topic.replace(rank[0],' ').replace(/ +/g,' ').trim();}
 // « formas » : un pluriel inconnu qui correspond à un nom au singulier.
 if(/^[a-z]{4,}s$/.test(topic)&&!byName.has(topic)&&byName.has(topic.slice(0,-1)))topic=topic.slice(0,-1);
 const parsed=search.parse(topic||'');
 return {...parsed,q,topic,preferred,farm:!!farm,mr};
}
function masteryMatches(r,mr){return r.mr===mr||!!craftByMember.get(r.id)?.parents?.some(x=>x.mr===mr);}
function preferredGuide(r,i){
 if(i.preferred==='riven'&&r.guide&&(r.id==='codex-1581404438986358894'||/^mods riven guide complet\b/.test(lexical(r.name))))return true;
 if(i.preferred==='status')return r.id===(['impact','perforation','tranchant'].includes(i.topic)?atlas.ipsPage:atlas.elementPage);
 return i.preferred==='amp'&&r.guidePage==='amplificateurs.html';
}
function nameRank(r,i){
 if(!i.topic)return 8;
 if(preferredGuide(r,i))return -2;
 const terms=new Set([lexical(i.topic),lexical(i.term)]);terms.delete('');
 const {titles,aliases}=searchNames(r);
 if(titles.some(n=>terms.has(n)))return 0;
 if(aliases.some(n=>terms.has(n)))return 1;
 const has=(n,q)=>(' '+n+' ').includes(' '+q+' ');
 if(titles.some(n=>[...terms].some(q=>n.startsWith(q+' '))))return 2;
 if(titles.some(n=>[...terms].some(q=>has(n,q))))return 3;
 if(aliases.some(n=>[...terms].some(q=>has(n,q))))return 4;
 if([...titles,...aliases].some(n=>[...terms].some(q=>n.includes(q))))return 5;
 return 8;
}
function belongsToFarm(r){
 const hasAcquisition=x=>x.cat===6||x.drops?.length||x.warframePartNote||/^(?:farm|obtention)\b|\bfarm(?: actualise)?$/.test(lexical(x.name))||/^\s*\*\*Obtention\s*:\s*\*\*/im.test(x.guideText||'');
 if(hasAcquisition(r)||craftByMember.get(r.id)?.members.some(hasAcquisition)||[r.catalogId,...(audit.technical?.[r.id]||[]),...(audit.sections?.[r.id]||[]).map(x=>x.id)].map(id=>byId.get(id)).filter(Boolean).some(hasAcquisition))return true;
 return (r.relatedGuideIds||[]).some(id=>byId.get(id)?.cat===6)
  ||/^(?:farm|obtention)\b|\bfarm(?: actualise)?$/.test(lexical(r.name));
}
function exactRequestedPart(r,i){
 return !!r.explicitPart && /\b(?:neuroptique[s]?|chassis|systeme[s]?|schema|canon|culasse|crosse|poignee|lame|forme diurne|forme nocturne)$/.test(lexical(i.term))&&nameRank(r,i)<=1;
}
// Nombre de mots de la recherche présents dans le nom : sert à classer les résultats du repli.
function nameWords(r){const {titles,aliases}=searchNames(r),names=' '+[...titles,...aliases].join(' ');return search.looseWords(intent.term).filter(w=>names.includes(' '+w)).length;}
function betterSearchRank(r,i){
 const n=nameRank(r,i);if(n<8)return n;
 return 10+search.rank(r,i)-nameWords(r)/10;
}
function tightenNamedResults(hits,i){
 if(!i.topic)return hits;
 const preciseSingle=!i.preferred&&!i.farm&&!i.label&&!lexical(i.term).includes(' ')&&lexical(i.term).length>=3;
 if(preciseSingle){const exact=hits.filter(r=>nameRank(r,i)===0);if(exact.length)return exact;return hits;}
 if(!hits.some(r=>nameRank(r,i)<=1))return hits;
 // For a precise known name, keep title matches (and matched aliases), not
 // unrelated paragraphs mentioning the term. Free-text searches still work
 // when no exact phrase is indexed, e.g. a mechanic or an arcane effect.
 const namedParents=new Set(hits.filter(r=>exactRequestedPart(r,i)).map(r=>craftByMember.get(r.id)?.id).filter(Boolean));
 return hits.filter(r=>nameRank(r,i)<=4||namedParents.has(r.id));
}
let intent=parseUserSearch('');
function rowsForType(t,withText=false,loose=false){
 return base.map(r=>{
  const modQuery=intent.term&&(intent.types.includes('Mod')||t==='Mod');
  if(modQuery&&r.augmentCount&&(r.augmentSearch.includes(intent.term)||/^(augment|augmentation|augmentations)$/.test(intent.term)))return {...r,groupTypes:[...new Set([...(r.groupTypes||[]),'Mod'])]};
  return r;
 }).filter(r=>(!r.explicitPart||t==='Composant'||intent.types.includes('Composant')||exactRequestedPart(r,intent))&&visibleRow(r)&&search.typeMatches(r,t)&&search.intentMatches(r,intent)&&search.familyMatches(r,intent.family)
  &&(!intent.farm||belongsToFarm(r))&&(intent.mr===null||masteryMatches(r,intent.mr))&&(!withText||(!intent.topic&&intent.mr!==null)||nameRank(r,intent)<=5||(loose?search.looseMatches(r,intent):search.queryMatches(r,intent))));
}
// Only names are eligible for typo correction. Full-text search remains independent.
function typoDistance(a,b,max){
 if(Math.abs(a.length-b.length)>max)return max+1;
 let prev2=null,prev=Array.from({length:b.length+1},(_,x)=>x);
 for(let x=1;x<=a.length;x++){const cur=[x];for(let y=1;y<=b.length;y++){
  let v=Math.min(prev[y]+1,cur[y-1]+1,prev[y-1]+(a[x-1]===b[y-1]?0:1));
  if(x>1&&y>1&&a[x-1]===b[y-2]&&a[x-2]===b[y-1])v=Math.min(v,prev2[y-2]+1);cur[y]=v;
 }prev2=prev;prev=cur;}return prev[b.length];
}
function suggestionMatches(rows,i,allowFuzzy=true){
 const terms=[...new Set([lexical(i.topic),lexical(i.term)])].filter(t=>t.length>=2);
 if(!terms.length||i.label&&!i.term)return [];
 const direct=[],near=[];
 for(const row of rows){let best=Infinity;const names=identityNames(row);
 for(const term of terms)for(const name of names){
  if(name===term)best=0;
  else if(name.startsWith(term))best=Math.min(best,1);
  else if(name.split(' ').some(word=>word.startsWith(term)))best=Math.min(best,2);
  else if(term.length>=3&&name.includes(term))best=Math.min(best,3);
 }
 if(best<Infinity)direct.push({row,score:best});
 }
 const cmp=(a,b)=>a.score-b.score||Number(!!b.row.guide)-Number(!!a.row.guide)||a.row.name.localeCompare(b.row.name,'fr');
 if(direct.length){const exact=direct.filter(x=>x.score===0);return (exact.length?exact:direct).sort(cmp).slice(0,6);}
 if(!allowFuzzy)return [];
 for(const row of rows){let dist=Infinity;for(const term of terms){
  if(term.length<4||term.length>70)continue;const limit=term.length<6?1:2;
  for(const name of identityNames(row)){if(name.length>72||Math.abs(term.length-name.length)>limit)continue;const d=typoDistance(term,name,limit);if(d<=limit)dist=Math.min(dist,d);}
 }if(dist<Infinity)near.push({row,score:4+dist});}
 return near.sort(cmp).slice(0,6);
}
function setOptions(select,defaultLabel,options,requested){
 if(!select)return;
 select.innerHTML='<option value="">'+esc(defaultLabel)+'</option>'+options.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');
 select.value=options.some(([value])=>value===requested)?requested:'';
 const trigger=$(select.id+'-trigger');if(trigger)trigger.textContent=select.selectedOptions[0].textContent;
}
// Sous-catégories qui rangent autrement des fiches déjà affichées : la fiche d'une arme ou d'une Warframe
// contient déjà son farm, ses composants, ses builds et ses augmentations. On ne garde que celles qui trient vraiment.
function updateCascade(requestedFamily=fam?.value||'',requestedType=typeSelect.value){
 intent=parseUserSearch(input.value);
 const options=intent.types.length?types.filter(t=>search.typeMembers(t).some(type=>intent.types.includes(type))):types;
 const detectedLabel=intent.label?'Type détecté : '+intent.label:'Tous les types';
 setOptions(typeSelect,detectedLabel,options.map(t=>[t,t]),requestedType);
 const chosenType=typeSelect.value;
 // Keep the search topic first; subcategories are drawn only from its actual rows.
 // A selected family within a valid type still narrows a specific keyword to zero when it does not match.
 const scoped=!!(intent.label||chosenType);
 const candidates=rowsForType(chosenType,!scoped);
 // Comme sur l'accueil, la sous-catégorie n'apparaît qu'après un type ou une recherche.
 // Une Warframe a tout sur sa propre page : pas de sous-catégorie.
 const warframeOnly=(chosenType||intent.label)==='Warframe';
 const shouldShow=!warframeOnly&&!!(scoped||intent.q||requestedFamily);
 const families=shouldShow?usefulFamilies(candidates,chosenType||intent.label):[];
 // A category included in the typed phrase is the starting family selection.
 const defaultFamily=intent.family?'Sous-catégorie détectée : '+intent.family:'Toutes les sous-catégories';
 const choices=warframeOnly?[]:intent.family?families.filter(f=>f===intent.family):families;
 setOptions(fam,defaultFamily,choices.map(f=>[f,(f==='Pistolet'&&(intent.types.includes('Arcane')||chosenType==='Arcane')?'Pistolet / armes secondaires':f)]),requestedFamily);
 if(fam?.closest('.family-control'))fam.closest('.family-control').hidden=!choices.length;
}
const ng=$('n-guides');if(ng)ng.textContent=qty(guides.length);
document.querySelectorAll('[data-count]').forEach(el=>{const i=Number(el.dataset.count);const detailed=guides.filter(r=>r.cat===i).length;el.textContent=i===5?qty(catalog.length)+' entrées':i===1||i===2?qty(detailed)+' fiches':qty(detailed)+' fiches · '+qty(i===0||i===6?catalog.filter(r=>r.cat===i).length:counts[i]||0)+' entrées'});
let pageSize=24,lastCount=0;const p=new URLSearchParams(location.search);let current=Math.max(1,Math.min(10000,parseInt(p.get('page'),10)||1));input.value=p.get('q')||(document.activeElement===input?input.value:'');updateCascade(p.get('family')||'',p.get('type')||'');
const weaponCardStats=new Map((window.CODEX_WEAPON_STATS?.weapons||[]).flatMap(w=>[[norm(w.en),w],[norm(w.name),w]]));
function renderResultCard(r){
 const group=craftByMember.get(r.id),guide=r.guideText?r:group?.editorial?.find(x=>x.cat===4)||byId.get(r.relatedGuideIds?.[0]);
 const weapon=weaponCardStats.get(norm(r.en))||weaponCardStats.get(norm(r.name))||weaponCardStats.get(norm(group?.parents?.[0]?.en));
 // Sur une carte, seulement le lieu d'obtention. En plus : l'effet d'un mod ou d'un Arcane, le critique d'une arme de sentinelle.
 // Sans lieu connu, la description reste, sauf si elle ne fait que répéter le type.
 const c=window.CodexCards,place=window.CodexAcquisition?.card(r,craftParts.has(r.id)?null:group,byId)||'',kept=r.type==='Mod'||r.type==='Arcane'||!place;
 const sentinel=r.type==='Arme de sentinelle'&&weapon?.criticalChance,text=sentinel?qty(Math.round(weapon.criticalChance*1000)/10)+' % crit · dégâts critiques ×'+qty(weapon.criticalMultiplier):kept?c.summary(r,guide,weapon):'',note=!place&&text.split(' · ')[0]===r.type?'':text;
 return '<a class="entry" href="'+esc(url(r))+'">'+imageHTML(r)+'<span class="meta">'+c.icon(r.cat)+esc(categories[r.cat])+' · '+esc(r.family||r.type)+'</span><h3>'+esc(c.title(r.name))+'</h3>'+(note?'<p class="entry-summary">'+esc(note)+'</p>':'')+(place?'<p class="entry-summary"><span class="entry-obtain">Où l’obtenir :</span> '+esc(place)+'</p>':'')+(r.type==='Relique'?relicItemBadge(r):'')+'</a>';
}
// The suggestion list consists of regular links, accessible by finger, tab and arrows.
// Titre de niveau 2 lu par les lecteurs d'écran : les cartes sont des titres de niveau 3.
if(document.body.dataset.page!=='home'&&!$('results-title')){const heading=document.createElement('h2');heading.id='results-title';heading.className='sr-only';heading.textContent='Résultats';$('results').before(heading);}
const suggestionHost=document.createElement('div');suggestionHost.id='search-suggestions';suggestionHost.className='search-suggestions';suggestionHost.hidden=true;
const searchBox=input.closest('.searchbox');searchBox.after(suggestionHost);input.setAttribute('aria-controls',suggestionHost.id);
input.setAttribute('aria-describedby','search-language-help');
const languageHelp=$('search-language-help')||document.createElement('p');languageHelp.id='search-language-help';languageHelp.className='search-language-help';languageHelp.textContent='Recherche en français ou en anglais, même avec une petite faute.';suggestionHost.after(languageHelp);
let suggestions=[];
function presentSuggestions(){
 const hasFocus=document.activeElement===input||suggestionHost.contains(document.activeElement);
 suggestionHost.hidden=!hasFocus||!suggestions.length;
 if(suggestionHost.hidden)return;
 suggestionHost.innerHTML='<p class="suggestion-heading">'+(suggestions[0].score>=5?'Vouliez-vous dire…':'Suggestions')+'</p>'+suggestions.map(({row})=>'<a class="search-suggestion" href="'+esc(url(row))+'"><strong>'+esc(window.CodexCards.title(row.name))+'</strong><span>'+esc(categories[row.cat]+' · '+(row.family||row.type))+'</span></a>').join('');
}
input.addEventListener('focus',presentSuggestions);
input.addEventListener('focusout',e=>{if(!suggestionHost.contains(e.relatedTarget))setTimeout(()=>{if(document.activeElement!==input&&!suggestionHost.contains(document.activeElement))suggestionHost.hidden=true;},160);});
suggestionHost.addEventListener('focusout',e=>{if(e.relatedTarget!==input&&!suggestionHost.contains(e.relatedTarget))suggestionHost.hidden=true;});
input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'&&!suggestionHost.hidden){e.preventDefault();suggestionHost.querySelector('a')?.focus();}else if(e.key==='Escape'){suggestionHost.hidden=true;}});
suggestionHost.addEventListener('keydown',e=>{const links=[...suggestionHost.querySelectorAll('a')],at=links.indexOf(document.activeElement);if(e.key==='ArrowDown'){e.preventDefault();links[Math.min(at+1,links.length-1)]?.focus();}else if(e.key==='ArrowUp'){e.preventDefault();if(at<=0)input.focus();else links[at-1]?.focus();}else if(e.key==='Escape'){input.focus();suggestionHost.hidden=true;}});
function render(){const q=intent.q,type=typeSelect.value,famVal=fam?.value||'';
// v37-step6: group only the unfiltered Mécanique overview; filters keep their existing paginated results.
const mechanicsOverview=selected===1&&!q&&!type&&!famVal&&!!$('mechanics-pathways');
const searchOnly=document.body.dataset.page==='home',showResults=!searchOnly||!!q||!!type||!!famVal;
let hits=showResults?tightenNamedResults(rowsForType(type,true).filter(r=>matchesFamily(r,famVal)),intent):[];if(showResults&&!hits.length&&intent.term)hits=rowsForType(type,true,true).filter(r=>matchesFamily(r,famVal)).filter((r,i,all)=>all.length<=400||nameWords(r)>0);const rank=r=>corrected?suggestions.find(x=>x.row.id===r.id)?.score??99:betterSearchRank(r,intent);
 suggestions=q?suggestionMatches(rowsForType(type,false).filter(r=>matchesFamily(r,famVal)),intent):[];
 const corrected=!hits.length&&suggestions.length&&suggestions[0].score>=5;
 if(corrected)hits=suggestions.map(x=>x.row);
hits.sort((a,b)=>(q?rank(a)-rank(b):0)||(!intent.label?Number(!!b.guide)-Number(!!a.guide):0)||norm(a.alias||a.name).localeCompare(norm(b.alias||b.name),'fr'));lastCount=hits.length;const pages=Math.max(1,Math.ceil(hits.length/pageSize));current=Math.max(1,Math.min(current,pages));
const state=new URLSearchParams();if(input.value.trim())state.set('q',input.value.trim());if(type)state.set('type',type);if(famVal)state.set('family',famVal);if(current>1)state.set('page',String(current));const qs=state.toString(),basePath=location.pathname==='/'?'/index.html':location.pathname;listingAddress=basePath+(qs?'?'+qs:'')+'#results';const address=basePath+(qs?'?'+qs:'')+location.hash;if(address!==location.pathname+location.search+location.hash)history.replaceState(null,'',address);
presentSuggestions();
if(searchOnly){if(!showResults)document.body.classList.remove('home-search-active');$('count').hidden=!showResults;$('results').hidden=!showResults;document.querySelector('.pagination').hidden=!showResults||hits.length<=pageSize;if(!showResults){$('count').textContent='';$('results').replaceChildren();return;}}
document.querySelector('.pagination').hidden=mechanicsOverview||hits.length<=pageSize;$('count').textContent=qty(hits.length)+' résultat'+(hits.length===1?'':'s')+(corrected?' · noms proches de la recherche':'');$('paging').textContent='sur '+pages;const jump=$('page-jump');if(jump.options.length!==pages)jump.innerHTML=Array.from({length:pages},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');jump.value=String(current);jump.disabled=pages<=1;$('prev').disabled=current<=1;$('next').disabled=current>=pages;
$('results').innerHTML=hits.length?(mechanicsOverview?hits:hits.slice((current-1)*pageSize,current*pageSize)).map(renderResultCard).join(''):'<div class="empty">Aucun résultat pour cette recherche et ces filtres. Essaie un autre mot-clé ou réinitialise les filtres.</div>';
if(mechanicsOverview&&hits.length){
 const directory=$('results'),cards=[...directory.children],families=new Map();
 hits.forEach((row,i)=>{
  const name=row.family||'Autres mécaniques';
  if(!families.has(name))families.set(name,[]);
  families.get(name).push(cards[i]);
 });
 const order=['Dégâts élémentaires','Dégâts combinés','Altérations d’état','Statuts et multiplicateurs','Coups critiques','Factions et faiblesses','Armure et résistances','Formules et calculs','Focus et Opérateurs','Mécaniques avancées'];
 const orderOf=name=>order.includes(name)?order.indexOf(name):order.length;
 const fragment=document.createDocumentFragment();
 [...families].sort(([a],[b])=>orderOf(a)-orderOf(b)||a.localeCompare(b,'fr')).forEach(([name,entries],index)=>{
  const section=document.createElement('section'),title=document.createElement('h2'),grid=document.createElement('div');
  title.id='mechanics-family-'+index; title.textContent=name;
  section.className='mechanics-family'; section.setAttribute('aria-labelledby',title.id);
  grid.className='results'; grid.append(...entries); section.append(title,grid); fragment.append(section);
 });
 directory.replaceChildren(fragment);
}
$('results').classList.toggle('mechanics-directory',mechanicsOverview&&!!hits.length);
bindImages($('results'));}
// Home news derives solely from the current data and repository history.
function renderHomeNews(){const host=$('codex-news-list');if(!host)return;const entries=(window.CODEX_NEWS||[]).map(n=>({...n,row:base.find(r=>r.id===n.id&&!r.explicitPart&&visibleRow(r))})).filter(n=>n.row).slice(0,4);if(!entries.length)return;host.innerHTML=entries.map(n=>'<a class="news-tile" href="'+esc(url(n.row))+'"><span class="news-date">'+esc(n.label)+' · '+esc(new Date(n.date).toLocaleDateString('fr-FR'))+'</span><strong>'+esc(window.CodexCards.title(n.row.name))+'</strong><span>'+esc(categories[n.row.cat])+'</span></a>').join('');$('home-news').hidden=false;}
if(document.body.dataset.page==='home'){renderHomeNews();if(p.get('q')||p.get('type')||p.get('family')){document.body.classList.add('home-search-active');requestAnimationFrame(()=>$('recherche').scrollIntoView({block:'start',behavior:'instant'}));}}
const reset=()=>{current=1;render()};input.addEventListener('input',()=>{updateCascade();reset()});typeSelect.addEventListener('change',()=>{updateCascade();reset()});fam?.addEventListener('change',reset);const resetFilters=$('reset-filters');if(resetFilters)resetFilters.onclick=()=>{input.value='';updateCascade('','');reset()};$('clear').onclick=()=>{input.value='';updateCascade();reset();input.focus()};
$('page-jump').onchange=()=>{current=Number($('page-jump').value);render();$('count').scrollIntoView({block:'start'})};$('prev').onclick=()=>{current--;render();$('count').scrollIntoView({block:'start'})};$('next').onclick=()=>{current++;render();$('count').scrollIntoView({block:'start'})};searchableSelect(typeSelect);searchableSelect(fam);render();if(location.hash==='#results')requestAnimationFrame(()=>$('results').scrollIntoView({block:'start'}));}
