'use strict';
// Mécanique : sur mobile, le « Parcours conseillé » est replié par défaut pour laisser la recherche en haut.
// Il reste ouvert si on arrive par le lien #mechanics-pathways (tuile « Débuter ici », retour depuis une fiche).
(()=>{
  if(typeof document.createElement!=='function'||typeof document.getElementById!=='function')return;
  const section=document.getElementById('mechanics-pathways');
  const title=section&&section.querySelector('h2');
  const grid=section&&section.querySelector('.mechanics-pathways-grid');
  if(!section||!title||!grid)return;
  const label=title.textContent.trim();
  if(!grid.id)grid.id='mechanics-pathways-grid';
  title.innerHTML='<span class="pathways-title-text"></span><button type="button" class="pathways-toggle" aria-controls="'+grid.id+'"><span><span class="pathways-toggle-label"></span><small>Débutant, intermédiaire, endgame</small></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>';
  title.querySelector('.pathways-title-text').textContent=label;
  title.querySelector('.pathways-toggle-label').textContent=label;
  const btn=title.querySelector('.pathways-toggle');
  const set=open=>{section.classList.toggle('is-closed',!open);btn.setAttribute('aria-expanded',String(open))};
  section.classList.add('is-collapsible');
  set(location.hash==='#mechanics-pathways');
  btn.addEventListener('click',()=>set(section.classList.contains('is-closed')));
  addEventListener('hashchange',()=>{if(location.hash==='#mechanics-pathways')set(true)});
})();
