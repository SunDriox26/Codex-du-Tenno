'use strict';

(() => {
  const d=window.WEAPON_KEEP_GUIDE;
  const byId=id=>document.getElementById(id);
  const count=byId('keep-count');
  if(!d?.chains?.length){
    count.textContent='Les recettes n’ont pas pu être chargées. Recharge la page ou reviens à l’Arsenal.';
    return;
  }
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const chainIndex=d.chains.map(c=>c.ids.map(id=>d.nodes[id]).flatMap(n=>[norm(n.name),norm(n.en)]));
  const usage=new Map();
  for(const chain of d.chains)for(const step of chain.steps)for(const i of step.ingredients)usage.set(i.source,(usage.get(i.source)||0)+1);
  function card(id,qty=1,output=false) {
    const n=d.nodes[id];
    const qs=new URLSearchParams({id:n.id,back:'/armes-a-conserver.html'});
    const img=n.image&&/^(https:\/\/|images\/)/i.test(n.image)?'<img src="'+esc(n.image)+'" alt="" width="62" height="48" loading="lazy" decoding="async" referrerpolicy="no-referrer">':'';
    const branch=!output&&usage.get(id)>1?' <small>'+esc(usage.get(id))+' débouchés</small>':'';
    return '<a class="keep-weapon'+(output?' keep-target':'')+'" href="fiche.html?'+esc(qs.toString())+'"><span class="keep-image" aria-hidden="true">'+img+'</span><span class="keep-weapon-text"><strong>'+esc(n.name)+'</strong>'+branch+'</span>'+(qty>1?'<span class="keep-qty" aria-label="'+qty+' exemplaires">×'+qty+'</span>':'')+'</a>';
  }
  const arrow='<span class="keep-arrow" role="img" aria-label="sert à fabriquer"><svg aria-hidden="true" width="36" height="26" viewBox="0 0 36 26"><path d="M3 13 H30 M23 6 L30 13 L23 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  function recipeHTML(s) {
    return '<li class="keep-recipe"><ul class="keep-inputs" aria-label="Armes consommées">'+s.ingredients.map(i=>'<li>'+card(i.source,i.qty)+'</li>').join('')+'</ul>'+arrow+card(s.target,s.yield,true)+'</li>';
  }
  function dependenciesHTML(chain) {
    if(chain.steps.length<2)return '';
    const steps=new Map(chain.steps.map(s=>[s.target,s]));
    const tree=(node,qty=1)=>{
      const step=steps.get(node);
      return '<li>'+card(node,qty)+(!step?'':'<ul>'+step.ingredients.map(i=>tree(i.source,i.qty*qty)).join('')+'</ul>')+'</li>';
    };
    return '<details class="keep-dependencies"><summary>Voir les branches complètes</summary><p class="small">Chaque arbre part de l’arme finale, puis remonte jusqu’aux armes de départ. Les quantités tiennent compte de tous les niveaux de la branche.</p><ul class="keep-dependency-tree">'+chain.finals.map(v=>tree(v)).join('')+'</ul></details>';
  }
  const nav=new Map(d.examples.map(x=>[x.chain,x]));
  byId('keep-examples').innerHTML=d.examples.map(({target,leaves,chain})=>'<article class="keep-example"><h3>'+esc(d.nodes[target].name)+'</h3><p class="small">Si tu pars de zéro, il te faut :</p><ul>'+leaves.map(q=>'<li>'+card(q.id,q.qty)+'</li>').join('')+'</ul><a href="#chaine-'+(chain+1)+'" class="back-button keep-view-chain">Voir la chaîne complète</a></article>').join('');
  byId('keep-quick').hidden=false;
  const box=byId('keep-chains');
  box.innerHTML=d.chains.map((c,i)=>{
    const label=c.leaves.map(id=>d.nodes[id].name).join(' · ');
    const finals=c.finals.map(id=>d.nodes[id].name).join(' · ');
    return '<details class="keep-chain" id="chaine-'+(i+1)+'"'+(nav.has(i)?' open':'')+'><summary><span><strong>'+esc(label)+'</strong><span>Vers '+esc(finals)+'</span></span><span class="keep-chain-count">'+c.steps.length+' recette'+(c.steps.length>1?'s':'')+'</span></summary><ol class="keep-steps" aria-label="Chemins de fabrication">'+c.steps.map(recipeHTML).join('')+'</ol>'+dependenciesHTML(c)+'</details>';
  }).join('');
  for(const img of document.querySelectorAll('.weapon-keep .keep-image img')){const drop=()=>img.remove();img.addEventListener('error',drop,{once:true});if(img.complete&&!img.naturalWidth)drop();}
  const panels=[...box.children];
  const query=byId('keep-search'),clear=byId('keep-clear'), filter=byId('keep-filter');
  const update=()=>{
    const s=norm(query.value), words=s.split(' ').filter(Boolean);
    let shown=0;
    for(const [i,panel] of panels.entries()){
      panel.hidden=!!s&&!chainIndex[i].some(n=>words.every(w=>n.includes(w)));
      if(!panel.hidden){shown++;if(s)panel.open=true;}
      if(!s)panel.open=nav.has(i);
    }
    clear.disabled=!query.value;
    count.textContent=shown===0?'Aucune famille trouvée. Essaie le nom d’une arme ou de sa variante.':
      s?shown+' famille'+(shown>1?'s trouvées':' trouvée')+' sur '+d.chains.length+'.':
        Object.keys(d.nodes).length+' armes · '+d.chains.reduce((sum,c)=>sum+c.steps.length,0)+' recettes · '+d.chains.length+' familles.';
  };
  const reveal=()=>{
    const hash=location.hash.match(/^#chaine-(\d+)$/);
    if(!hash)return;
    const target=panels[Number(hash[1])-1];
    if(!target)return;
    if(target.hidden){query.value='';update();}
    target.open=true;
  };
  query.addEventListener('input',update);
  clear.addEventListener('click',()=>{query.value='';update();query.focus();});
  window.addEventListener('hashchange',reveal);
  if(/^https:\/\/content\.warframe\.com\/PublicExport\//.test(d.source)){
    byId('keep-origin').innerHTML='Ce guide reprend les recettes d’un <a href="'+esc(d.source)+'" target="_blank" rel="noopener noreferrer">export officiel des recettes</a> (relevé du '+esc(d.date)+'). Il ne couvre que les dépendances arme vers arme rattachées à une fiche du catalogue.';
  }
  filter.hidden=false;
  update();
  reveal();
})();
