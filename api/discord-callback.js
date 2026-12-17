import {finish} from '../lib/discord.mjs';
import {repo} from '../lib/progress.mjs';
import {ORIGIN,STATE,SESSION,canonical,signInAvailable,getCookie,cookie,clearCookie,seal,redirect,json} from '../lib/security.mjs';
export default async function handler(req,res){if(req.method!=='GET'||!canonical(req))return json(res,403,{ok:false});if(!signInAvailable())return redirect(res,'/profil.html?connexion=configuration');
 const flow=getCookie(req,STATE);res.setHeader('Set-Cookie',clearCookie(STATE));try{const url=new URL(req.url,ORIGIN);if(url.searchParams.get('error'))return redirect(res,'/profil.html?connexion=annulee');const user=await finish(url,flow);const data=await repo.ensure(user.id);const s=await seal({sub:user.id,name:user.name,generation:data.generation},'session','7d');res.setHeader('Set-Cookie',[clearCookie(STATE),cookie(SESSION,s,604800)]);return redirect(res,'/profil.html')}catch{return redirect(res,'/profil.html?connexion=indisponible')}}
