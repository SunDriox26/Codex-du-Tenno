import {ORIGIN,SESSION,canonical,signInAvailable,getCookie,openToken,clearCookie,json,postOrigin} from '../lib/security.mjs';
import {repo,parseProfileChanges,view} from '../lib/progress.mjs';
export function createHandler(repository=repo){return async function handler(req,res){
 if(!canonical(req))return json(res,403,{ok:false});
 if(!['GET','POST'].includes(req.method))return json(res,405,{ok:false});
 const available=signInAvailable();
 if(req.method==='POST'&&!postOrigin(req))return json(res,403,{ok:false,message:'Requête non autorisée.'});
 const session=await openToken(getCookie(req,SESSION),'session');
 if(req.method==='GET'&&new URL(req.url||'/api/profile', ORIGIN).searchParams.get('mode')==='session')return json(res,200,{ok:true,authenticated:Boolean(session&&/^\d{17,20}$/.test(session.sub||'')&&typeof session.generation==='string'),loginAvailable:available});
 if(!session||!/^\d{17,20}$/.test(session.sub||'')||typeof session.generation!=='string')return json(res,req.method==='GET'?200:401,{ok:req.method==='GET',authenticated:false,loginAvailable:available});
 try{
 if(req.method==='GET'){const r=await repository.authenticated(session.sub,session.generation);return json(res,200,{ok:true,authenticated:true,name:session.name,loginAvailable:available,...view(r.data)});}
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body);}catch{return json(res,400,{ok:false,message:'Requête invalide.'});}}
 if(!body||typeof body!=='object'||Array.isArray(body)||JSON.stringify(body).length>65000)return json(res,400,{ok:false,message:'Requête invalide.'});
 if(body.action==='logout'){res.setHeader('Set-Cookie',clearCookie(SESSION));return json(res,200,{ok:true,authenticated:false})}
 if(body.action==='delete'){if(body.confirm!=='SUPPRIMER')return json(res,400,{ok:false,message:'Confirmation requise.'});await repository.remove(session.sub,session.generation);res.setHeader('Set-Cookie',clearCookie(SESSION));return json(res,200,{ok:true,deleted:true,authenticated:false});}
 if(body.action!=='save')return json(res,400,{ok:false,message:'Action invalide.'});
 const {changes,...extras}=parseProfileChanges(body);const data=await repository.save(session.sub,session.generation,changes,extras);
 return json(res,200,{ok:true,authenticated:true,...view(data)});
 }catch(e){if(e.code===401){res.setHeader('Set-Cookie',clearCookie(SESSION));return json(res,req.method==='GET'?200:401,{ok:req.method==='GET',authenticated:false,loginAvailable:available,message:'Session expirée.'});}return json(res,e.code===400?400:e.code===409||e.name==='BlobPreconditionFailedError'?409:503,{ok:false,message:e.code===400?e.message:'Sauvegarde temporairement indisponible. Réessaie.'});}
}
}
export default createHandler();
