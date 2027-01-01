import {SESSION,canonical,getCookie,openToken,postOrigin,json} from '../lib/security.mjs';
import {repo as profileRepo} from '../lib/progress.mjs';
import {adminRepo} from '../lib/admin-storage.mjs';
import {parseAction} from '../lib/admin-schema.mjs';

const identityPattern=/^\d{17,20}$/;
function parseRoles(value){
  if(value===undefined||value.trim()==='')return new Set();
  const ids=value.split(',').map(v=>v.trim());
  return ids.every(v=>identityPattern.test(v))?new Set(ids):null;
}
export function roleFor(id,env=process.env){
  const admins=parseRoles(env.ADMIN_DISCORD_IDS),editors=parseRoles(env.EDITOR_DISCORD_IDS);
  if(!admins||!editors||!identityPattern.test(id))return null;
  return admins.has(id)?'admin':editors.has(id)?'editor':null;
}
export function createHandler(repository=adminRepo,profiles=profileRepo,env=process.env){return async function handler(req,res){
  if(!canonical(req))return json(res,403,{ok:false,message:'Hôte non autorisé.'});
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return json(res,405,{ok:false});}
  if(req.method==='POST'&&!postOrigin(req))return json(res,403,{ok:false,message:'Origine non autorisée.'});
  const session=await openToken(getCookie(req,SESSION),'session');
  if(!session||!identityPattern.test(session.sub??'')||typeof session.generation!=='string')return json(res,401,{ok:false,message:'Connexion requise.'});
  try{
    // Re-check the generation on every request; revoked sessions cannot edit.
    await profiles.authenticated(session.sub,session.generation);
    const role=roleFor(session.sub,env);
    if(!role)return json(res,403,{ok:false,message:'Accès réservé à l’équipe du Codex.'});
    if(req.method==='GET')return json(res,200,{ok:true,role,...await repository.get()});
    const action=parseAction(req.body);
    if(action.action!=='save'&&role!=='admin')return json(res,403,{ok:false,message:'Seul un administrateur peut publier ou restaurer.'});
    // Audit name is kept in private Blob; never serialize a Discord ID to the public endpoint.
    const actor=typeof session.name==='string'?session.name.replace(/[\u0000-\u001f\u007f-\u009f<>]/gu,'').trim().slice(0,100):'';
    return json(res,200,{ok:true,role,...await repository.change(action,actor||'Compte Discord')});
  }catch(e){
    const status=[400,401,409].includes(e.code)?e.code:503;
    return json(res,status,{ok:false,message:status===503?'Stockage admin temporairement indisponible.':status===401?'Session expirée.':e.message});
  }
};}
export default createHandler();
