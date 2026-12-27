/* Prendre et déplacer les mods de l'Atelier : à la souris dès quelques pixels, au doigt après un appui long
   (le défilement reste normal), au clavier avec Maj + flèches. Même geste que le simulateur de mêlée.
   bind(box,{accepts(from,to),move(from,to),lifted()}) ; les emplacements sont les éléments [data-pick-slot]. */
(function(root,factory){root.CodexModDrag=factory()})(typeof window==='object'?window:globalThis,function(){
'use strict';
const HOLD=350,SLOP=6,EDGE=84,FLIGHT=320,EASE='cubic-bezier(.23,1,.32,1)';
function bind(box,{accepts,move,lifted=()=>{}}){
 const doc=box.ownerDocument,win=doc.defaultView,reduced=()=>!!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const slotOf=k=>box.querySelector('[data-pick-slot="'+k+'"]'),slots=()=>[...box.querySelectorAll('[data-pick-slot]')];
 const inside=(r,x,y,m=0)=>x>=r.left-m&&x<=r.right+m&&y>=r.top-m&&y<=r.bottom+m;
 let press=null,drag=null;
 function endPress(){if(press)clearTimeout(press.timer);press=null;doc.removeEventListener('pointermove',onMove);doc.removeEventListener('pointerup',onUp);doc.removeEventListener('pointercancel',onCancel)}
 function onDown(e){
  if(e.button!==0||!e.isPrimary||drag)return;
  const node=e.target.closest?.('[data-pick-slot]');if(!node||!box.contains(node)||node.classList.contains('mod-empty')||node.disabled)return;
  endPress();
  press={node,key:node.dataset.pickSlot,id:e.pointerId,touch:e.pointerType!=='mouse',armed:false,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY};
  // Au doigt, l'appui long arme le déplacement ; bouger avant laisse la page défiler.
  if(press.touch)press.timer=setTimeout(()=>{if(press)press.armed=true},HOLD);
  doc.addEventListener('pointermove',onMove);doc.addEventListener('pointerup',onUp);doc.addEventListener('pointercancel',onCancel);
 }
 function onMove(e){
  if(!press||e.pointerId!==press.id)return;
  press.x=e.clientX;press.y=e.clientY;if(drag)return;
  const far=Math.hypot(press.x-press.x0,press.y-press.y0);
  if(press.touch){if(far<10)return;if(press.armed)lift();else endPress()}
  else if(far>=SLOP)lift();
 }
 function lift(){
  const p=press;if(!p||!p.node.isConnected){endPress();return}
  lifted();
  const rect=p.node.getBoundingClientRect(),ghost=p.node.cloneNode(true);
  for(const a of ['data-pick-slot','data-mod-zoom','aria-label','aria-describedby','id'])ghost.removeAttribute(a);
  ghost.classList.add('mod-ghost');ghost.setAttribute('aria-hidden','true');ghost.tabIndex=-1;
  ghost.style.cssText='width:'+rect.width+'px;height:'+rect.height+'px';
  if('popover'in ghost)ghost.popover='manual';
  // Dans la couche du dessus quand c'est possible, pour passer devant l'aperçu des cartes.
  doc.body.append(ghost);try{ghost.showPopover?.()}catch{}
  drag={...p,rect,ghost,dx:p.x0-rect.left,dy:p.y0-rect.top,over:null,targets:slots().filter(s=>s!==p.node&&accepts(p.key,s.dataset.pickSlot))};
  p.node.classList.add('is-lifted');doc.documentElement.classList.add('mod-dragging');
  for(const s of drag.targets)s.classList.add('is-target');
  follow();win.requestAnimationFrame(()=>ghost.classList.add('is-up'));
 }
 function follow(){
  if(!drag||!press)return;
  const {x,y,y0}=press,h=win.innerHeight,pull=y<EDGE&&y<y0-12?-(EDGE-y):y>h-EDGE&&y>y0+12?y-(h-EDGE):0;
  if(pull)win.scrollBy({top:pull/EDGE*18,behavior:'instant'});
  drag.ghost.style.transform='translate3d('+(x-drag.dx)+'px,'+(y-drag.dy)+'px,0)';
  const hit=drag.targets.find(s=>inside(s.getBoundingClientRect(),x,y))||drag.targets.find(s=>inside(s.getBoundingClientRect(),x,y,8))||null;
  if(hit!==drag.over){drag.over?.classList.remove('is-drop');hit?.classList.add('is-drop');drag.over=hit}
  drag.raf=win.requestAnimationFrame(follow);
 }
 /** Après le nouveau rendu, la carte part de l'endroit où elle a été lâchée (ou de son ancienne place) et se cale. */
 function fly(key,from){
  const card=slotOf(key);if(!card||!from||reduced()||!card.animate)return;
  const to=card.getBoundingClientRect();if(!to.width||!from.width)return;
  card.animate([{transform:'translate3d('+(from.left-to.left)+'px,'+(from.top-to.top)+'px,0) scale('+from.width/to.width+')',transformOrigin:'0 0',zIndex:3},{transform:'none',transformOrigin:'0 0',zIndex:3}],{duration:FLIGHT,easing:EASE});
 }
 function swap(from,to,fromRect){
  const a=fromRect||slotOf(from)?.getBoundingClientRect(),other=slotOf(to),b=other&&!other.classList.contains('mod-empty')?other.getBoundingClientRect():null;
  if(move(from,to)===false)return false;
  fly(to,a);if(b)fly(from,b);
  slotOf(to)?.focus({preventScroll:true});return true;
 }
 function drop(cancel){
  const d=drag,at=d.ghost.getBoundingClientRect();
  win.cancelAnimationFrame(d.raf);endPress();drag=null;
  doc.documentElement.classList.remove('mod-dragging');
  for(const s of slots())s.classList.remove('is-target','is-drop');
  // Le clic qui suit un glissement ne doit pas ouvrir la fenêtre de choix.
  const mute=e=>{e.stopPropagation();e.preventDefault()};
  doc.addEventListener('click',mute,true);win.setTimeout(()=>doc.removeEventListener('click',mute,true),60);
  const over=cancel?null:d.over;
  if(over){d.ghost.remove();if(!swap(d.key,over.dataset.pickSlot,at))d.node.classList.remove('is-lifted');return}
  // Lâchée ailleurs : la carte retourne d'où elle vient.
  const end=()=>{d.ghost.remove();d.node.classList.remove('is-lifted')};
  if(reduced()||!d.ghost.animate||!d.node.isConnected){end();return}
  const home=d.node.getBoundingClientRect();d.ghost.classList.remove('is-up');
  d.ghost.animate([{transform:d.ghost.style.transform},{transform:'translate3d('+home.left+'px,'+home.top+'px,0)'}],{duration:FLIGHT,easing:EASE,fill:'both'}).finished.then(end,end);
 }
 function onUp(e){if(!press||e.pointerId!==press.id)return;if(drag)drop(false);else endPress()}
 function onCancel(e){if(!press||e.pointerId!==press.id)return;if(drag)drop(true);else endPress()}
 box.addEventListener('pointerdown',onDown);
 // Une fois l'appui long armé, la page ne défile plus et le menu contextuel ne s'ouvre pas.
 box.addEventListener('touchmove',e=>{if((drag||press?.armed)&&e.cancelable)e.preventDefault()},{passive:false});
 box.addEventListener('contextmenu',e=>{if(press?.touch||drag)e.preventDefault()});
 doc.addEventListener('keydown',e=>{if(drag&&e.key==='Escape'){e.preventDefault();e.stopPropagation();drop(true)}},true);
 win.addEventListener('blur',()=>{if(drag)drop(true)});
 // Clavier : Maj + flèche déplace le mod vers l'emplacement compatible suivant dans ce sens.
 box.addEventListener('keydown',e=>{
  const node=e.target.closest?.('[data-pick-slot]');if(!node||!e.shiftKey||node.classList.contains('mod-empty'))return;
  const dir={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!dir)return;
  e.preventDefault();const all=slots(),from=node.dataset.pickSlot;
  for(let i=all.indexOf(node)+dir;i>=0&&i<all.length;i+=dir){const to=all[i].dataset.pickSlot;if(accepts(from,to)){lifted();swap(from,to,null);return}}
 });
 return {active:()=>!!drag};
}
return {bind};
});
