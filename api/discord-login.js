import {begin} from '../lib/discord.mjs';
import {STATE,canonical,signInAvailable,cookie,redirect,json} from '../lib/security.mjs';
export default async function handler(req,res){if(req.method!=='GET'||!canonical(req))return json(res,403,{ok:false});if(!signInAvailable())return redirect(res,'/profil.html?connexion=configuration');try{let start=await begin();res.setHeader('Set-Cookie',cookie(STATE,start.flow,600));return redirect(res,start.url)}catch{return redirect(res,'/profil.html?connexion=indisponible')}}
