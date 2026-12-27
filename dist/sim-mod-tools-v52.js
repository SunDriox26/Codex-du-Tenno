/* Outils de choix d'un mod communs aux simulateurs de mêlée et de slam : filtre par polarité, tri, recherche, place de la fenêtre.
   La recherche et le tri viennent de build-picker-v55.js (Atelier), les symboles et la rareté de mod-card-v51.js. */
(function(){
'use strict';
if(typeof window!=='object'||typeof document!=='object')return;
const P=window.CodexModPicker,Card=window.CodexModCard;
if(!P||!Card)return;
const POL_NAME={madurai:'Madurai',vazarin:'Vazarin',naramon:'Naramon',zenurik:'Zenurik',unairu:'Unairu',penjaga:'Penjaga',umbra:'Umbra',omni:'Omni'};
/** Mods voulus. query et pol filtrent ; sort vaut 'use' pour garder l'ordre reçu, sinon une clé de SORTS. */
function filter(items,{query='',pol='',sort='name'}={}){
 const found=P.filter(items,{q:query,pol,sort:sort==='use'?'name':sort,rarity:Card.rarity});
 if(sort!=='use'||P.norm(query))return found;
 const keep=new Set(found);return items.filter(m=>keep.has(m));
}
/** Barre d'outils dans host. view porte pol et sort ; change() est appelé après chaque réglage. */
function bar(host,view,change){
 const pols=document.createElement('div'),label=document.createElement('label'),select=document.createElement('select');
 pols.className='sim-pols';pols.setAttribute('role','group');pols.setAttribute('aria-label','Filtrer par polarité');
 label.className='sim-sort';label.append('Trier par',select);host.className='sim-mod-tools';host.append(pols,label);
 pols.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;view.pol=view.pol===b.dataset.pol?'':b.dataset.pol;change()});
 select.addEventListener('change',()=>{view.sort=select.value;change()});
 let shown='';
 return {
  /** pool : mods possibles ici. found : ceux que garde la recherche, pour les nombres. byUse : la liste a un ordre conseillé. */
  sync(pool,found,byUse){
   const list=P.polarities(pool),key=list.join();
   if(!list.includes(view.pol))view.pol='';
   // Les boutons ne sont refaits que si les polarités changent : le focus du clavier reste en place.
   if(key!==shown){
    shown=key;pols.textContent='';
    for(const p of ['',...list]){
     const b=document.createElement('button');b.type='button';b.className='sim-pol';b.dataset.pol=p;
     if(p){b.title=POL_NAME[p];b.innerHTML=Card.polIcon(p);b.append(document.createElement('span'))}else b.textContent='Tout';
     pols.append(b);
    }
   }
   for(const b of pols.children){b.setAttribute('aria-pressed',String(b.dataset.pol===view.pol));if(b.dataset.pol)b.lastChild.textContent=found.filter(m=>m.pol===b.dataset.pol).length}
   const sorts=byUse?[['use','Utilité'],...P.SORTS]:P.SORTS,want=!byUse&&view.sort==='use'?'name':view.sort;
   if(select.options.length!==sorts.length){select.textContent='';for(const [v,t] of sorts)select.append(new Option(t,v))}
   select.value=want;return want;
  }
 };
}
/** Nombre de résultats, et combien ont été trouvés par leur effet plutôt que par leur nom. */
function count(list,query){
 const s=list.length>1?'s':'',n=P.byEffect(list,query);
 return list.length+' résultat'+s+(n?', dont '+n+' trouvé'+(n>1?'s':'')+' par '+(n>1?'leur':'son')+' effet':'')+'.';
}
/** Place la fenêtre à côté de l'emplacement ; sur mobile, elle reste la feuille du bas. */
function anchor(picker,card){
 const p=picker.style;p.left=p.top=p.transformOrigin='';
 if(!card||window.innerWidth<700)return;
 const r=card.getBoundingClientRect(),w=picker.offsetWidth,h=picker.offsetHeight,vw=document.documentElement.clientWidth,vh=window.innerHeight,gap=10;
 let left=r.right+gap;
 if(left+w>vw-gap)left=r.left-gap-w;
 if(left<gap)left=Math.min(Math.max(gap,r.left),vw-w-gap);
 const top=Math.min(Math.max(gap,r.top-24),Math.max(gap,vh-h-gap));
 p.left=left+'px';p.top=top+'px';
 p.transformOrigin=(r.left+r.width/2-left)+'px '+(r.top+r.height/2-top)+'px';
}
/** Illustration seule du mod, comme dans l'Atelier. Le wiki refuse que ses images de cartes s'affichent sur un autre site. */
function art(mod){const a=(window.CODEX_MOD_ART||{})[mod?.id];return a?'https://cdn.warframestat.us/img/'+encodeURIComponent(a[0]):''}
window.CodexModTools={art,filter,bar,count,anchor,released:P.released};
})();
