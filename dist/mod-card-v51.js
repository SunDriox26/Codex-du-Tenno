/* Carte de mod façon Arsenal : illustration, nom, coût, rang. S'agrandit avec sa description
   au survol, au focus clavier ou à l'appui long. Réutilisable : CodexModCard.html() + bind(). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CodexModCard=api})(typeof window==='object'?window:globalThis,function(){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const POL={madurai:'M5 5l7 14L19 5',vazarin:'M8 4v16c12-1 12-15 0-16',naramon:'M4 12h16',zenurik:'M4 9h16M4 15h16',unairu:'M6 6h12v12M6 6l6 6',penjaga:'M5 5l7 7 7-7M12 12v8',umbra:'M6 20h4c-9-8-3-16 2-16s11 8 2 16h4',omni:'M12 4l8 8-8 8-8-8z'};
const POL_NAME={madurai:'Madurai',vazarin:'Vazarin',naramon:'Naramon',zenurik:'Zenurik',unairu:'Unairu',penjaga:'Penjaga',umbra:'Umbra',omni:'Omni'};
const polIcon=p=>POL[p]?`<svg class="mod-pol" viewBox="0 0 24 24" role="img" aria-label="Polarité ${POL_NAME[p]}"><path d="${POL[p]}"/></svg>`:'';
// Certaines lignes sont répétées dans l'export : « A\nB » puis « B ». On n'affiche chaque ligne qu'une fois.
function lines(record,rank){return [...new Set((record?.levels?.[rank]||[]).flatMap(t=>String(t).split('\n')).map(t=>t.trim()).filter(Boolean))]}
const dots=(rank,max)=>max?`<span class="mod-dots" aria-hidden="true">${Array.from({length:max},(_,i)=>`<i${i<rank?' class="on"':''}></i>`).join('')}</span>`:'';
// Illustration seule si elle est connue ; sinon l'image de la carte entière, recadrée en CSS.
const known=m=>(typeof window==='object'&&window.CODEX_MOD_ART||{})[m.id];
const rarity=m=>m.custom?'riven':known(m)?.[1]||m.rarity||'';
function art(m){const a=known(m),src=a?'https://cdn.warframestat.us/img/'+encodeURIComponent(a[0]):m.image;return `<span class="mod-art${a||m.rarity!=null?'':' whole'}">${src?`<img src="${esc(src)}" alt="" loading="lazy" decoding="async" onerror="this.hidden=true">`:''}</span>`}
function face(m,{rank=m.max,cost=null,state=''}={}){
 const shown=cost??(m.bonus?-1:1)*(m.custom?m.drain:m.drain+rank);
 return `${art(m)}<span class="mod-cost ${esc(state)}">${shown<0?'+'+-shown:shown}${polIcon(m.pol)}</span><span class="mod-name">${esc(m.name)}</span>${dots(rank,m.max)}`;
}
function zoom(m,opts={}){
 const rank=opts.rank??m.max,l=lines(m,rank);
 return `<div class="mod-card mod-card-full" data-rarity="${rarity(m)}">${face(m,{...opts,rank})}<div class="mod-text">${l.map(t=>`<p>${esc(t)}</p>`).join('')||'<p>Effets non renseignés</p>'}</div><div class="mod-compat">${esc(m.compatFr||m.compat||'')}${m.max?` · rang ${rank}/${m.max}`:''}</div></div>`;
}
/* lookup(id-de-carte) -> {mod, opts}. Les cartes portent data-mod-zoom. */
function bind(container,lookup){
 const d=container.ownerDocument;let box=d.getElementById('mod-zoom');
 if(!box){box=d.createElement('div');box.id='mod-zoom';box.setAttribute('aria-hidden','true');if('popover'in box)box.popover='manual';d.body.append(box)}
 let timer=0,held=false,start=null,current=null;
 const hide=()=>{clearTimeout(timer);timer=0;current=null;box.classList.remove('open');if(box.matches(':popover-open'))box.hidePopover()};
 const show=(el,touch)=>{
  const found=lookup(el.dataset.modZoom);if(!found?.mod||!el.isConnected)return;
  current=el;box.innerHTML=zoom(found.mod,found.opts);
  if(box.popover&&!box.matches(':popover-open'))box.showPopover();
  const r=el.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight,W=d.documentElement.clientWidth,H=d.documentElement.clientHeight,gap=10;
  let x,y;
  if(touch||W<700){x=r.left+r.width/2-w/2;y=r.top-h-gap;if(y<8)y=Math.min(r.bottom+gap,H-h-8)}
  else{x=r.right+gap+w<=W-8?r.right+gap:r.left-gap-w;y=r.top+r.height/2-h/2}
  box.style.left=Math.max(8,Math.min(x,W-w-8))+'px';box.style.top=Math.max(8,Math.min(y,H-h-8))+'px';
  box.classList.add('open');
 };
 const card=t=>t.closest?.('[data-mod-zoom]');
 container.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const el=card(e.target);if(!el||el===current)return;clearTimeout(timer);timer=setTimeout(()=>show(el),current?0:90)});
 container.addEventListener('pointerout',e=>{if(e.pointerType==='touch')return;const el=card(e.target);if(el&&!el.contains(e.relatedTarget))hide()});
 container.addEventListener('focusin',e=>{const el=card(e.target);if(el&&e.target.matches(':focus-visible'))show(el)});
 container.addEventListener('focusout',hide);
 container.addEventListener('pointerdown',e=>{held=false;if(e.pointerType!=='touch'){hide();return}const el=card(e.target);if(!el)return;start=[e.clientX,e.clientY];clearTimeout(timer);timer=setTimeout(()=>{held=true;show(el,true)},350)});
 container.addEventListener('pointermove',e=>{if(start&&!held&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10){clearTimeout(timer);start=null}});
 for(const ev of ['pointerup','pointercancel'])container.addEventListener(ev,e=>{if(e.pointerType==='touch'){start=null;hide()}});
 container.addEventListener('contextmenu',e=>{if((held||start)&&card(e.target))e.preventDefault()});
 // Un appui long montre la carte : il ne doit pas aussi l'ouvrir ou la choisir.
 container.addEventListener('click',e=>{if(held&&card(e.target)){held=false;e.preventDefault();e.stopPropagation()}},true);
 d.addEventListener('scroll',()=>{if(current)hide()},{capture:true,passive:true});
 d.addEventListener('keydown',e=>{if(e.key==='Escape')hide()});
 return {hide};
}
return {face,zoom,lines,polIcon,rarity,bind};
});
