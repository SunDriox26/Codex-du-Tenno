'use strict';
// Bouton « Retour en haut » : seulement sur les pages de plus de 3 écrans, visible après 1,5 écran de défilement.
(()=>{
  if(typeof document.createElement!=='function'||!document.body||typeof matchMedia!=='function')return;
  const btn=document.createElement('button');
  btn.type='button';btn.className='back-to-top';btn.setAttribute('aria-label','Retour en haut de la page');btn.tabIndex=-1;
  btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(btn);
  let ticking=false;
  const update=()=>{ticking=false;const tall=document.documentElement.scrollHeight>innerHeight*3;const show=tall&&scrollY>innerHeight*1.5;btn.classList.toggle('is-visible',show);btn.tabIndex=show?0:-1};
  addEventListener('scroll',()=>{if(!ticking){ticking=true;requestAnimationFrame(update)}},{passive:true});
  addEventListener('resize',update);
  btn.addEventListener('click',()=>{
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollTo({top:0,behavior:reduce?'auto':'smooth'});
    document.querySelector('main')?.focus({preventScroll:true});
  });
  update();
})();
