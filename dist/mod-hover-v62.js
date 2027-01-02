/* Carte de mod agrandie au survol, au focus clavier ou à l'appui long, comme dans l'Atelier.
   Fonctionne sur toute vignette de mod (carte du wiki ou carte reconstituée) : fiches, listes,
   augmentations des fiches de Warframe. */
(function(){
  'use strict';
  if(typeof document==='undefined'||!document.addEventListener)return;
  const d=document;let box=null,timer=0,current=null,held=false,start=null;
  const SEL='.game-image.mod-image,.game-image.wf-augment-icon';
  const fig=t=>t&&t.closest?t.closest(SEL):null;
  const ensure=()=>{if(box)return box;box=d.createElement('div');box.id='mod-hover';box.setAttribute('aria-hidden','true');if('popover'in box)box.popover='manual';d.body.append(box);return box;};
  const hide=()=>{clearTimeout(timer);timer=0;current=null;if(!box)return;box.classList.remove('open');if(box.popover&&box.matches(':popover-open'))box.hidePopover();};
  function show(el,touch){
    if(!el.isConnected)return;
    const src=el.querySelector('img:not(.mod-art)'),card=el.querySelector('.recreated-card');
    if(!card&&!(src&&src.naturalWidth))return;
    ensure();
    const copy=d.createElement('figure');copy.className='game-image detail-image mod-image';
    if(card)copy.append(card.cloneNode(true));
    else{const im=d.createElement('img');im.src=src.currentSrc||src.src;im.alt='';im.referrerPolicy='no-referrer';copy.append(im);}
    box.replaceChildren(copy);
    if(box.popover&&!box.matches(':popover-open'))box.showPopover();
    const r=el.getBoundingClientRect(),w=box.offsetWidth,W=d.documentElement.clientWidth,H=d.documentElement.clientHeight,gap=12;
    const ratio=card?0:(src.naturalHeight/src.naturalWidth),h=card?box.offsetHeight:Math.round(w*ratio);
    if(r.width>=w-24){hide();return;}
    let x,y;
    if(touch||W<700){x=r.left+r.width/2-w/2;y=r.top-h-gap;if(y<8)y=Math.min(r.bottom+gap,H-h-8);}
    else{x=r.left-gap-w>=8?r.left-gap-w:r.right+gap;y=r.top+r.height/2-h/2;}
    box.style.left=Math.max(8,Math.min(x,W-w-8))+'px';box.style.top=Math.max(8,Math.min(y,H-h-8))+'px';
    current=el;box.classList.add('open');
  }
  d.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const el=fig(e.target);if(!el||el===current)return;clearTimeout(timer);timer=setTimeout(()=>show(el),current?0:90);});
  d.addEventListener('pointerout',e=>{if(e.pointerType==='touch')return;const el=fig(e.target);if(el&&!el.contains(e.relatedTarget))hide();});
  d.addEventListener('focusin',e=>{const t=e.target;if(!t.matches||!t.matches(':focus-visible'))return;const el=t.querySelector&&t.querySelector(SEL);if(el)show(el);});
  d.addEventListener('focusout',hide);
  d.addEventListener('pointerdown',e=>{held=false;if(e.pointerType!=='touch'){hide();return;}const el=fig(e.target);if(!el)return;start=[e.clientX,e.clientY];clearTimeout(timer);timer=setTimeout(()=>{held=true;show(el,true);},350);});
  d.addEventListener('pointermove',e=>{if(start&&!held&&Math.hypot(e.clientX-start[0],e.clientY-start[1])>10){clearTimeout(timer);start=null;}});
  for(const ev of ['pointerup','pointercancel'])d.addEventListener(ev,e=>{if(e.pointerType==='touch'){start=null;hide();}});
  d.addEventListener('contextmenu',e=>{if((held||start)&&fig(e.target))e.preventDefault();});
  d.addEventListener('click',e=>{if(held&&fig(e.target)){held=false;e.preventDefault();e.stopPropagation();}},true);
  d.addEventListener('scroll',()=>{if(current)hide();},{capture:true,passive:true});
  d.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
})();
