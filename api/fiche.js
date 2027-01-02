import path from 'node:path';
import fs from 'node:fs';
import codex from '../lib/codex-render.cjs';

// Fiche écrite par le serveur : visible tout de suite sur téléphone, et titre, résumé et image
// corrects quand on partage le lien. Au moindre problème, la page d'origine est renvoyée telle quelle.
const dist=path.join(process.cwd(),'dist');
let fiches=null;
export function respond(id){
  if(!fiches)fiches=codex.createFiches(dist);
  return fiches.render(id);
}
export default function handler(req,res){
  res.setHeader('Content-Type','text/html; charset=utf-8');
  if(req.method!=='GET'&&req.method!=='HEAD'){res.statusCode=405;res.setHeader('Allow','GET, HEAD');return res.end();}
  let page;
  try{
    const id=new URL(req.url,'https://codexdutenno.vercel.app').searchParams.get('id')||'';
    page=/^[a-z0-9-]{1,80}$/i.test(id)?respond(id):{status:200,html:fs.readFileSync(path.join(dist,'fiche.html'),'utf8')};
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=86400, stale-while-revalidate=604800');
  }catch(error){
    console.error('fiche',error?.message);
    page={status:200,html:fs.readFileSync(path.join(dist,'fiche.html'),'utf8')};
    res.setHeader('Cache-Control','no-store');
  }
  res.statusCode=page.status;
  return res.end(req.method==='HEAD'?undefined:page.html);
}
