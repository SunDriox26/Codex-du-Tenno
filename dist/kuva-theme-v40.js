/* Easter egg: hold the existing profile link for 2 seconds. Theme is tab-local,
   survives ordinary page navigation, and resets on a reload. No server state. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else api.init(root);})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const KEY='codex-theme-tab-v40',HOLD=2000;
 function canRestore(navigationType){return navigationType!=='reload';}
 function themeForNavigation(navigationType,stored){return canRestore(navigationType)&&stored==='kuva'?'kuva':'orokin';}
 function init(w){
  const d=w.document,el=d.documentElement;
  const read=()=>{try{return w.sessionStorage.getItem(KEY)}catch{return null}};
  const write=theme=>{try{if(theme==='kuva')w.sessionStorage.setItem(KEY,'kuva');else w.sessionStorage.removeItem(KEY)}catch{}};
  const paint=theme=>{if(theme==='kuva')el.dataset.codexTheme='kuva';else delete el.dataset.codexTheme;const title=d.querySelector('.brand b');if(title)title.textContent=theme==='kuva'?'Les archives Kuva':'Les archives Orokin';};
  const nav=w.performance?.getEntriesByType?.('navigation')?.[0]?.type||(w.performance?.navigation?.type===1?'reload':'navigate');
  const initial=themeForNavigation(nav,read());if(!canRestore(nav))write('orokin');paint(initial);
  w.addEventListener('pageshow',e=>{if(e.persisted)paint(read()==='kuva'?'kuva':'orokin')});
  const delay=ms=>new Promise(resolve=>w.setTimeout(resolve,ms));
  let busy=false;
  async function toggle(){
   if(busy)return;busy=true;const next=el.dataset.codexTheme==='kuva'?'orokin':'kuva';const change=()=>{write(next);paint(next)};
   if(w.matchMedia?.('(prefers-reduced-motion: reduce)').matches){change();busy=false;return;}
   el.classList.add('kuva-transforming');
   try{
    if(typeof d.startViewTransition==='function'){
     el.classList.add('kuva-view-transition');const t=d.startViewTransition(change);await t.finished.catch(()=>{});if((el.dataset.codexTheme||'orokin')!==next)change();
    }else{
     const veil=d.createElement('div');veil.className='kuva-transition-veil';veil.setAttribute('aria-hidden','true');d.body.append(veil);w.requestAnimationFrame(()=>w.requestAnimationFrame(()=>veil.classList.add('show')));await delay(680);change();veil.classList.remove('show');await delay(700);veil.remove();
    }
   }finally{el.classList.remove('kuva-transforming','kuva-view-transition');busy=false;}
  }
  function bind(){paint(el.dataset.codexTheme==='kuva'?'kuva':'orokin');const link=d.querySelector('.codex-header-actions .profile-nav-link');if(!link)return;
   let timer=null,active=null,fired=false,suppressUntil=0,keyboard=false;
   const clear=()=>{if(timer!==null)w.clearTimeout(timer);timer=null;active=null;keyboard=false};
   function arm(){clear();fired=false;timer=w.setTimeout(()=>{timer=null;fired=true;suppressUntil=Infinity;void toggle()},HOLD);}
   link.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;arm();active={id:e.pointerId,x:e.clientX,y:e.clientY};suppressUntil=0;});
   d.addEventListener('pointermove',e=>{if(active&&e.pointerId===active.id&&Math.hypot(e.clientX-active.x,e.clientY-active.y)>14)clear()},{passive:true});
   const end=e=>{if(active&&e.pointerId===active.id){if(fired)suppressUntil=w.performance.now()+1200;clear();}};
   for(const event of ['pointerup','pointercancel'])d.addEventListener(event,end,{passive:true});
   // The long press must not open Safari’s link-preview menu or navigate to Profile.
   link.addEventListener('contextmenu',e=>{if(active||fired)e.preventDefault()});
   link.addEventListener('click',e=>{if(fired||w.performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();fired=false;suppressUntil=0;}},true);
   // Keyboard equivalent: a held Space on the focused Profile link. Enter remains normal navigation.
   link.addEventListener('keydown',e=>{if(e.code!=='Space')return;e.preventDefault();if(!e.repeat){arm();keyboard=true;suppressUntil=0;}});
   link.addEventListener('keyup',e=>{if(e.code==='Space'){e.preventDefault();if(keyboard){fired=false;suppressUntil=0;clear()}}});
   link.addEventListener('blur',()=>{if(keyboard)clear()});
   w.addEventListener('pagehide',clear);d.addEventListener('visibilitychange',()=>{if(d.hidden)clear()});
  }
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
 }
 return {init,themeForNavigation,HOLD,KEY};
});
