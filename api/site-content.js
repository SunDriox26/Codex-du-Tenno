import {adminRepo} from '../lib/admin-storage.mjs';
import {emptyContent,publicContent} from '../lib/admin-schema.mjs';

// Public only: cache a valid published snapshot; never cache a storage failure.
// The two-second deadline includes the JSON read and schema validation.
export function createHandler(repository=adminRepo,{timeoutMs=2000}={}){return async function handler(req,res){
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Robots-Tag','noindex');
  if(req.method!=='GET'){res.setHeader('Allow','GET');res.setHeader('Cache-Control','no-store');res.statusCode=405;return res.end();}
  const format=new URL(req.url||'/api/site-content','https://example.invalid').searchParams.get('format');
  let content,available=false,timer;
  const controller=new AbortController();
  try{
    content=await Promise.race([
      Promise.resolve().then(()=>repository.published(controller.signal)).then(publicContent),
      new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('timeout'));},timeoutMs);})
    ]);
    available=true;
  }catch{content=emptyContent();}finally{clearTimeout(timer);}
  res.setHeader('Cache-Control',available?'public, max-age=0, must-revalidate':'no-store');
  res.setHeader('Vercel-CDN-Cache-Control',available?'public, s-maxage=60, stale-while-revalidate=300':'no-store');
  const script=format==='js';
  res.setHeader('Content-Type',script?'application/javascript; charset=utf-8':'application/json; charset=utf-8');
  // Escapes for script context, including line terminators, even for trusted keys.
  const serialized=JSON.stringify(content).replace(/[<>&\u2028\u2029]/gu,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  res.statusCode=200;
  res.end(script?'window.CODEX_ADMIN='+serialized+';\n':serialized);
};}
export default createHandler();
