'use strict';
/* Montre le lien vers l'administration aux seules personnes autorisées.
   Simple confort : les droits sont vérifiés par /api/admin à chaque appel. */
(()=>{const link=document.getElementById('profile-admin');if(!link)return;
 const get=u=>fetch(u,{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():null);
 get('/api/profile?mode=session').then(s=>s?.authenticated?get('/api/admin'):null).then(a=>{if(a?.ok)link.hidden=false;}).catch(()=>{});
})();
