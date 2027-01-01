import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const origin='https://codex-test.example', host=new URL(origin).host;
// Synthetic identities, no real Discord account or connection to a provider.
const admin='100000000000000001', editor='100000000000000002', stranger='100000000000000003', generation='G'.repeat(43);
Object.assign(process.env,{CODEX_ORIGIN:origin,PROFILE_SESSION_SECRET:'0'.repeat(64),PROFILE_STORAGE_KEY:'1'.repeat(64)});
const {seal,SESSION}=await import('../lib/security.mjs');
const {createHandler:adminHandler,roleFor}=await import('../api/admin.js');
const {createHandler:publicHandler}=await import('../api/site-content.js');
const {createAdminRepository,STATE_PATH,HISTORY_PREFIX}=await import('../lib/admin-storage.mjs');
const revision=(n)=>String(n).padStart(43,'0');
const cookie=async(id,gen=generation)=>SESSION+'='+await seal({sub:id,generation:gen,name:id===admin?'Admin test':'Éditeur test'},'session','10m');
const auth=await cookie(admin), ed=await cookie(editor), unknown=await cookie(stranger);
const other=await cookie(admin,'X'.repeat(43));
function fakeSDK(){
  const files=new Map(),puts=[];let serial=0;
  const sdk={files,puts,async get(path,opts){
    assert.equal(opts.access,'private');assert.equal(opts.useCache,false);
    if(sdk.failRead)throw Error('storage unavailable');
    if(sdk.hangRead)return new Promise(()=>{});
    const f=files.get(path);if(!f)return null;
    return {statusCode:200,blob:{etag:f.etag,size:Buffer.byteLength(f.payload)},stream:new Response(f.payload).body};
  },async put(path,payload,opts){
    assert.equal(opts.access,'private');assert.equal(opts.addRandomSuffix,false);
    assert.ok(path.startsWith('admin/v1/'));puts.push(path);
    if(sdk.failPath&&path.startsWith(sdk.failPath))throw Error('failed write');
    if(sdk.barrier&&path===STATE_PATH)await sdk.barrier();
    const f=files.get(path);
    if((f&&(opts.allowOverwrite!==true||opts.ifMatch!==f.etag))||(!f&&opts.ifMatch))throw Object.assign(Error('conflict'),{name:'BlobPreconditionFailedError'});
    files.set(path,{payload,etag:'etag-'+(++serial)});
  }};return sdk;
}
function setup(env={ADMIN_DISCORD_IDS:admin,EDITOR_DISCORD_IDS:editor}){
  const sdk=fakeSDK();let n=0, checks=0;
  const repository=createAdminRepository(sdk,{newId:()=>revision(++n),now:()=> '2027-01-01T22:00:00.000Z'});
  const profiles={async authenticated(id,gen){checks++;if(gen!==generation)throw Object.assign(Error('expired'),{code:401});return {data:{generation,mastered:['private-test-value']}};}};
  return {sdk,repository,admin:adminHandler(repository,profiles,env),public:publicHandler(repository),checks:()=>checks};
}
async function invoke(fn,{method='GET',url='/api/admin',session=auth,headers={},body}={}){
  const out={headers:{}};const res={setHeader(k,v){out.headers[k.toLowerCase()]=v;},set statusCode(v){out.status=v;},end(v){out.raw=v;if(v&&out.headers['content-type']?.includes('application/json'))out.body=JSON.parse(v);}};
  await fn({method,url,headers:{host,...(session?{cookie:session}:{}),...(method==='POST'?{origin,'content-type':'application/json'}:{}),...headers},body},res);
  return out;
}
const save=(h,revision,changes,session=auth)=>invoke(h,{method:'POST',session,body:{action:'save',revision,changes}});
const publish=(h,revision,session=auth)=>invoke(h,{method:'POST',session,body:{action:'publish',revision}});
const restore=(h,revision,target,session=auth)=>invoke(h,{method:'POST',session,body:{action:'restore',revision,target}});
const page=(v)=>({pages:{index:{texts:{'hero.titre':v}}}});
const publicGet=h=>invoke(h,{url:'/api/site-content',session:null});

test('admin : rôle refusé par défaut, listes mal formées refusées et admin prioritaire',()=>{
  assert.equal(roleFor(admin,{}),null);
  assert.equal(roleFor(admin,{ADMIN_DISCORD_IDS:admin+',bad',EDITOR_DISCORD_IDS:admin}),null);
  assert.equal(roleFor(admin,{ADMIN_DISCORD_IDS:' '+admin+' ',EDITOR_DISCORD_IDS:admin}),'admin');
  assert.equal(roleFor(editor,{EDITOR_DISCORD_IDS:editor}),'editor');
  assert.equal(roleFor(stranger,{ADMIN_DISCORD_IDS:admin,EDITOR_DISCORD_IDS:editor}),null);
});
test('admin : session, génération, origine et hôte contrôlés à chaque appel',async()=>{
  const s=setup();
  assert.equal((await invoke(s.admin,{session:null})).status,401);
  assert.equal((await invoke(s.admin,{session:unknown})).status,403);
  assert.equal((await invoke(s.admin,{session:other})).status,401);
  assert.equal((await invoke(setup({}).admin)).status,403);
  assert.equal((await invoke(s.admin,{headers:{host:'other.example','x-forwarded-host':host}})).status,403);
  assert.equal((await invoke(s.admin,{method:'POST',headers:{origin:'https://other.example'},body:{action:'publish',revision:'initial'}})).status,403);
  assert.equal((await invoke(s.admin,{method:'POST',headers:{'content-type':'text/plain'},body:{action:'publish',revision:'initial'}})).status,403);
  assert.equal((await invoke(s.admin,{method:'DELETE'})).status,405);
  assert.equal(s.sdk.files.size,0);
  assert.equal((await invoke(s.admin)).status,200);
  assert.equal(s.checks(),3);
});
test('rédacteur : brouillon isolé, pas de publication/restauration sans admin',async()=>{
  const s=setup();const first=await invoke(s.admin,{session:ed});
  assert.equal(first.body.role,'editor');assert.equal(first.body.revision,'initial');
  assert.match(first.headers['cache-control'],/no-store/);
  const saved=await save(s.admin,'initial',page('Titre privé'),ed);
  assert.equal(saved.status,200);assert.equal(saved.body.draft.updatedBy,'Éditeur test');
  assert.equal((await publish(s.admin,saved.body.revision,ed)).status,403);
  assert.equal((await restore(s.admin,saved.body.revision,'initial',ed)).status,403);
  assert.deepEqual((await publicGet(s.public)).body.pages,{});
  assert.equal(s.sdk.puts.length,1);
});
test('publication : instantané écrit avant état, réponse publique sans auteur/brouillon',async()=>{
  const s=setup();const saved=await save(s.admin,'initial',page('Titre public & test'),ed);
  const result=await publish(s.admin,saved.body.revision);
  assert.equal(result.status,200);const publishedRevision=result.body.publishedRevision;
  assert.deepEqual(s.sdk.puts.slice(-2),[HISTORY_PREFIX+publishedRevision+'.json',STATE_PATH]);
  const next=await save(s.admin,result.body.revision,page('Brouillon secret'),ed);
  assert.equal(next.status,200);
  const live=await publicGet(s.public);
  assert.deepEqual(Object.keys(live.body).sort(),['version','revision','pages','fiches','banner'].sort());
  assert.equal(live.body.pages.index.texts['hero.titre'],'Titre public & test');
  assert.equal(live.body.revision,publishedRevision);
  assert.doesNotMatch(live.raw,/Admin test|Éditeur test|Brouillon secret|private-test-value|10000000000000000/);
  assert.match(live.headers['vercel-cdn-cache-control'],/s-maxage=60/);assert.equal(live.headers.vary,undefined);
  const script=await invoke(s.public,{url:'/api/site-content?format=js',session:null});
  assert.match(script.headers['content-type'],/application\/javascript/);
  assert.doesNotMatch(script.raw,/&/);
  const context={window:{}};vm.runInNewContext(script.raw,context);assert.equal(context.window.CODEX_ADMIN.pages.index.texts['hero.titre'],'Titre public & test');
});
test('rollback : l’ancienne publication et l’état initial sont restaurés en brouillon seulement',async()=>{
  const s=setup();const a=await save(s.admin,'initial',page('A'));const pa=await publish(s.admin,a.body.revision);
  const b=await save(s.admin,pa.body.revision,page('B'));const pb=await publish(s.admin,b.body.revision);
  const rollback=await restore(s.admin,pb.body.revision,pa.body.publishedRevision);
  assert.equal(rollback.status,200);assert.equal(rollback.body.draft.pages.index.texts['hero.titre'],'A');
  assert.equal((await publicGet(s.public)).body.pages.index.texts['hero.titre'],'B');
  const publishA=await publish(s.admin,rollback.body.revision);
  assert.equal((await publicGet(s.public)).body.pages.index.texts['hero.titre'],'A');
  const reset=await restore(s.admin,publishA.body.revision,'initial');assert.deepEqual(reset.body.draft.pages,{});
  await publish(s.admin,reset.body.revision);assert.deepEqual((await publicGet(s.public)).body.pages,{});
});
test('validation stricte : champs inconnus, HTML, prototypes, blocs protégés et données futures',async()=>{
  const s=setup();
  for(const changes of [page('<img src=x onerror=alert(1)>'),page('x'.repeat(121)),{pages:{index:{texts:{unknown:'x'}}}},{pages:{other:{}}},{pages:{index:{order:['recherche','recherche']}}},{pages:{index:{hidden:['recherche']}}},{pages:{index:{hidden:['footer']}}},{fiches:{'item-0':{guideText:'x'}}},{banner:{text:'x'}},JSON.parse('{"pages":{"index":{"texts":{"__proto__":"x"}}}}'),{unrecognized:1}]){
    assert.equal((await save(s.admin,'initial',changes)).status,400,JSON.stringify(changes));
  }
  assert.equal((await invoke(s.admin,{method:'POST',body:' '.repeat(65001)})).status,400);
  assert.equal((await invoke(s.admin,{method:'POST',body:{action:'publish',revision:'initial',extra:true}})).status,400);
  assert.equal(s.sdk.files.size,0);
});
test('modification partielle : conservation des autres champs et null supprime une surcharge',async()=>{
  const s=setup();const a=await save(s.admin,'initial',{pages:{index:{order:['explorer','recherche'],hidden:['nouveautes'],texts:{'hero.titre':'A','hero.intro':'Introduction'}}}});
  const b=await save(s.admin,a.body.revision,{pages:{index:{texts:{'hero.titre':null}}}});
  assert.deepEqual(b.body.draft.pages.index,{order:['explorer','recherche'],hidden:['nouveautes'],texts:{'hero.intro':'Introduction'}});
  const c=await save(s.admin,b.body.revision,{pages:{index:null}});assert.deepEqual(c.body.draft.pages,{});
});
test('révision périmée et restauration inconnue refusées sans écriture',async()=>{
  const s=setup();const a=await save(s.admin,'initial',page('A'));
  assert.equal((await save(s.admin,'initial',page('B'))).status,409);
  assert.equal((await publish(s.admin,'initial')).status,409);
  assert.equal((await restore(s.admin,a.body.revision,revision(999))).status,400);
  assert.equal(s.sdk.puts.length,1);assert.equal((await invoke(s.admin)).body.draft.pages.index.texts['hero.titre'],'A');
});
test('édition réellement concurrente : une seule écriture gagne, y compris au premier enregistrement',async()=>{
  const s=setup();let n=0,release;const gate=new Promise(r=>release=r);
  s.sdk.barrier=async()=>{if(++n===2)release();await gate;};
  const results=await Promise.all([save(s.admin,'initial',page('A')),save(s.admin,'initial',page('B'))]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const winner=results.find(r=>r.status===200);assert.equal((await invoke(s.admin)).body.revision,winner.body.revision);
});
test('publication contre sauvegarde simultanée : une seule révision validée',async()=>{
  const s=setup();const a=await save(s.admin,'initial',page('A'));
  let n=0,release;const gate=new Promise(r=>release=r);s.sdk.barrier=async()=>{if(++n===2)release();await gate;};
  const [p,d]=await Promise.all([publish(s.admin,a.body.revision),save(s.admin,a.body.revision,page('B'))]);
  assert.deepEqual([p.status,d.status].sort(),[200,409]);
  const view=(await invoke(s.admin)).body,live=(await publicGet(s.public)).body;
  if(p.status===200){assert.equal(live.pages.index.texts['hero.titre'],'A');assert.equal(view.history.length,1);}
  else{assert.deepEqual(live.pages,{});assert.equal(view.history.length,0);assert.equal(view.draft.pages.index.texts['hero.titre'],'B');}
});
test('historique indisponible : publication non modifiée ; panne de stockage publique : contenu d’origine non mis en cache',async()=>{
  const s=setup();const a=await save(s.admin,'initial',page('A'));
  s.sdk.failPath=HISTORY_PREFIX;assert.equal((await publish(s.admin,a.body.revision)).status,503);
  assert.deepEqual((await publicGet(s.public)).body.pages,{});
  s.sdk.failPath=STATE_PATH;assert.equal((await publish(s.admin,a.body.revision)).status,503);assert.deepEqual((await publicGet(s.public)).body.pages,{});
  assert.equal((await invoke(s.admin)).body.history.length,0);
  s.sdk.failRead=true;const fallback=await publicGet(s.public);assert.equal(fallback.status,200);assert.deepEqual(fallback.body.pages,{});assert.equal(fallback.headers['cache-control'],'no-store');
});
test('route publique : lecture lente bornée, retour JS vide, méthode refusée',async()=>{
  const s=setup();s.sdk.hangRead=true;
  const publicFast=publicHandler(s.repository,{timeoutMs:15});
  const r=await invoke(publicFast,{url:'/api/site-content?format=js',session:null});
  assert.equal(r.status,200);assert.match(r.raw,/window\.CODEX_ADMIN=/);assert.equal(r.headers['vercel-cdn-cache-control'],'no-store');
  assert.equal((await invoke(publicFast,{method:'POST'})).status,405);
});

test('suppression du rôle et données expirées : la session seule ne suffit pas',async()=>{
  const env={ADMIN_DISCORD_IDS:admin,EDITOR_DISCORD_IDS:editor};const s=setup(env);
  assert.equal((await invoke(s.admin)).status,200);
  env.ADMIN_DISCORD_IDS='';
  assert.equal((await invoke(s.admin)).status,403);
  assert.equal((await save(s.admin,'initial',page('interdit'))).status,403);
  assert.equal(s.sdk.files.size,0);
});
