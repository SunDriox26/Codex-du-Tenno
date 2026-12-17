(function(){
'use strict';
const root=document.getElementById('public-build-root'),back=document.getElementById('build-back');
const byId=new Map([...(window.CODEX||[]),...(window.FICHES||[])].map(r=>[r.id,r]));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'–—-]/g,' ').replace(/\s+/g,' ').trim();
const params=new URLSearchParams(location.search),id=params.get('guide'),g=window.PUBLIC_CODEX_BUILDS?.guides?.[id],guide=byId.get(id);
const buildId=params.get('build')||'0';
const route=(b,i)=>'build-public.html?'+new URLSearchParams({guide:id,build:b.id||String(i)});
const selected=g?.builds?.find((b,i)=>String(b.id||i)===buildId)||(!params.has('build')?g?.builds?.[0]:null);
if(!g||!guide||!selected){root.innerHTML='<section class="section-data"><h1>Build introuvable</h1><p>Cette configuration n’est pas publiée. <a href="index.html#recherche">Retour à la recherche</a>.</p></section>';return;}
const faceId=g.ficheId||g.guideId||id;
back.href='fiche.html?'+new URLSearchParams({id:faceId});
const gear=byId.get(guide.catalogId),gearName=g.equipmentName||gear?.name||g.name||guide.name;
const isFrame=guide.type==='Warframe'||g.type==='Warframe';const isMelee=guide.type==='Arme de mêlée'||g.type==='Arme de mêlée';
const thumb=gear?.image?.src||guide.image?.src||g.image||'';
const lookup=new Map();
for(const r of window.CODEX||[]){for(const k of [norm(r.name),norm(r.en)]){if(!k)continue;if(!lookup.has(k))lookup.set(k,[]);const a=lookup.get(k);if(!a.includes(r))a.push(r);}}
function itemRecord(item,type){
 if(!item)return null;
 const supplied=item.catalogId||item.itemId||item.id;
 const exact=byId.get(supplied);if(exact&&(!type||exact.type===type))return exact;
 const name=typeof item==='string'?item:item.name;const matches=(lookup.get(norm(name))||[]).filter(r=>!type||r.type===type);
 return matches.length===1?matches[0]:null;
}
function itemCard(item,index,type,label=''){
 const indexLine='<span class="build-slot-index">'+esc(label||('Emplacement '+index))+'</span>';
 if(!item)return '<div class="build-slot build-slot-empty">'+indexLine+'<span class="build-slot-name">Non renseigné</span></div>';
 const r=itemRecord(item,type),name=typeof item==='string'?item:item.name||item.label||'Nom non renseigné';
 const im=r?.image||item.image,src=typeof im==='string'?im:im?.src||r?.modCard?.art||item.modCard?.art;
 const card=im?.kind==='card'||im?.kind==='card-fr';
 const effects=(r?.modCard?.stats||r?.arcaneEffect?.stats||item.modCard?.stats||[]).map(esc);
 const fallback=r?.image?.fallback||r?.modCard?.art||'';const graphic=src?'<img class="build-slot-image'+(!card?' artwork':'')+'" src="'+esc(src)+'" '+(fallback&&fallback!==src?'data-fallback="'+esc(fallback)+'" ':'')+'alt="'+esc(name)+'" decoding="async" loading="lazy" referrerpolicy="no-referrer">':'';
 const shownName=r?.name||name;
 const content=indexLine+graphic+'<span class="build-slot-name">'+esc(shownName)+'</span>'+(r&&norm(shownName)!==norm(name)?'<small class="build-slot-effects">Nom du build : '+esc(name)+'</small>':'')+(effects.length?'<span class="build-slot-effects">'+effects.join('<br>')+'</span>':'')+(!r?' <small class="build-slot-effects">'+(type==='Mod'||type==='Arcane'?'Nom d’origine · fiche non identifiée':'Nom d’origine')+'</small>':'');
 if(!r)return '<div class="build-slot">'+content+'</div>';
 const origin='/build-public.html?'+new URLSearchParams({guide:id,build:selected.id||String(g.builds.indexOf(selected))});
 const integrated=window.WARFRAME_AUGMENTS?.redirects?.[r.id];const destination='fiche.html?'+new URLSearchParams({id:integrated?.pageId||r.id,back:origin})+(integrated?.anchor?'#'+encodeURIComponent(integrated.anchor):'');
 return '<a class="build-slot build-slot-link" href="'+esc(destination)+'">'+content+'</a>';
}
const asList=x=>Array.isArray(x)?x:x?[x]:[];
const slotMods=asList(selected.mods),arc=asList(selected.arcanes),shards=asList(selected.fragments),auras=asList(selected.auras?.length?selected.auras:selected.aura),exilus=selected.exilus||null,posture=selected.posture||null;
const roleNav='<nav class="public-build-role-nav" aria-label="Configurations">'+g.builds.map((b,i)=>'<a href="'+esc(route(b,i))+'"'+(b===selected?' aria-current="page"':'')+'>'+esc(b.label||b.heading)+'</a>').join('')+'</nav>';
const title=gearName+' · '+(selected.label||selected.heading);
document.title=title+' | Le Codex du Tenno';
let html='<section class="public-build-head">'+(thumb?'<img src="'+esc(thumb)+'" alt="'+esc(gearName)+'" referrerpolicy="no-referrer">':'')+'<div><span class="public-build-badge">Build du Codex · Lecture seule</span><h1>'+esc(title)+'</h1><p class="sub">Configuration publique de référence</p></div></section>'+roleNav;
if(isFrame||isMelee||posture||exilus||auras.length||guide.type.startsWith('Arme')){
 html+='<section class="public-build-panel"><h2>Emplacements spéciaux</h2><div class="build-top-grid">'+(isFrame?Array.from({length:Math.max(1,auras.length)},(_,i)=>itemCard(auras[i],i+1,'Mod',auras.length>1?'Aura '+(i+1):'Aura')).join(''):'')+(!isFrame&&(isMelee||posture)?itemCard(posture,1,'Mod','Posture'):'')+itemCard(exilus,1,'Mod','Exilus')+'</div></section>';
}
html+='<section class="public-build-panel"><h2>Mods</h2><div class="build-slot-grid">'+Array.from({length:Math.max(8,slotMods.length)},(_,i)=>itemCard(slotMods[i],i+1,'Mod')).join('')+'</div></section>';
html+='<section class="public-build-panel"><h2>Arcanes</h2><div class="build-arcane-grid">'+Array.from({length:Math.max(isFrame?2:1,arc.length)},(_,i)=>itemCard(arc[i],i+1,'Arcane','Arcane '+(i+1))).join('')+'</div></section>';
if(isFrame){
 html+='<section class="public-build-panel"><h2>Fragments d’Archonte</h2><div class="build-fragments-grid">'+Array.from({length:Math.max(5,shards.length)},(_,i)=>itemCard(shards[i],i+1,null,'Fragment '+(i+1))).join('')+'</div>'+(shards.length?'':'<p class="build-readonly-notice">Le build d’origine ne précise pas de fragments. Ces emplacements sont laissés vides plutôt que d’inventer une configuration.</p>')+'</section>';
}
if(selected.configuration)html+='<p class="build-readonly-notice">Configuration : '+esc(selected.configuration)+'</p>';
if(selected.alternatives?.length)html+='<section class="public-build-panel"><h2>Variantes facultatives</h2>'+selected.alternatives.map(a=>'<h3>'+esc(a.label||'Alternative')+'</h3><div class="build-top-grid">'+itemCard(a.replace,1,'Mod','À remplacer')+itemCard(a.with,1,'Mod','Remplacer par')+'</div>').join('')+'</section>';
if(selected.advice)html+='<section class="public-build-panel"><h2>Conseils de jeu</h2><p class="build-advice">'+esc(selected.advice)+'</p></section>';
html+='<section class="public-build-panel"><p class="build-readonly-notice">Configuration en lecture seule. Elle n’est pas testée en jeu : rangs de mods, polarités, capacité, Forma et fragments restent à vérifier selon ton équipement.</p><details class="build-source-text"><summary>Consulter le texte original du build</summary><pre>'+esc(selected.raw||'')+'</pre></details><p><a href="'+esc(back.href)+'">Retour à la fiche du Codex</a></p></section>';
root.innerHTML=html;root.querySelectorAll('img').forEach(im=>{const recover=()=>{if(im.dataset.fallback){const src=im.dataset.fallback;delete im.dataset.fallback;im.classList.add('artwork');im.src=src;}else im.remove();};im.onerror=recover;if(im.complete&&!im.naturalWidth)recover();});
})();
