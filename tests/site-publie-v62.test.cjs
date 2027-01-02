'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.join(__dirname,'..'),dist=path.join(root,'dist'),out=fs.mkdtempSync(path.join(os.tmpdir(),'codex-site-'));
const {build,LISTS}=require('../scripts/build-site.cjs'),{createFiches}=require('../lib/codex-render.cjs');
const result=build(out),read=f=>fs.readFileSync(path.join(out,f),'utf8'),fiches=createFiches(dist);
test.after(()=>fs.rmSync(out,{recursive:true,force:true}));

test('les pages de liste contiennent déjà leurs premières cartes',()=>{
 for(const page of LISTS){
  const html=read(page+'.html');
  assert((html.match(/class="entry"/g)||[]).length>=24,page);
  assert.match(html,/id="count"[^>]*>[\d\s\u202f\u00a0]+résultats/,page);
  assert(html.indexOf('prerendu-v62.js')>html.indexOf('id="results"')&&html.indexOf('prerendu-v62.js')<html.indexOf('catalog-v'),page);
  assert.equal((html.match(/id="search-language-help"/g)||[]).length,1,page);
 }
 assert(!fs.existsSync(path.join(out,'fiche.html')),'/fiche doit venir de api/fiche.js');
});
test('chaque script et style publié existe et porte l’empreinte de son contenu',()=>{
 for(const file of fs.readdirSync(out).filter(f=>f.endsWith('.html')))for(const [,f,q] of read(file).matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="\/?([\w.-]+\.(?:js|css))(\?[^"]*)?"/g)){
  assert(fs.existsSync(path.join(out,f)),file+' : '+f);assert.match(q||'',/^\?v=[0-9a-f]{10}$/,file+' : '+f);
 }
});
test('aucun fichier encore cité par le site publié n’est laissé de côté',()=>{
 const unused=new Set(result.unused);
 for(const f of fs.readdirSync(out).filter(f=>/\.(?:html|js|css)$/.test(f)))for(const m of read(f).matchAll(/[\w.-]+\.(?:js|css)\b/g))assert(!unused.has(m[0]),f+' cite '+m[0]);
});
test('une fiche arrive avec son contenu, son titre, son résumé et son adresse',()=>{
 const {status,html}=fiches.render('item-1008');
 assert.equal(status,200);assert.match(html,/<title>Cellule Orokin \| Le Codex du Tenno<\/title>/);
 assert.match(html,/<div id="detail">[\s\S]*<h1/);assert.match(html,/og:title" content="Cellule Orokin"/);
 assert.match(html,/<link rel="canonical" href="https:\/\/codexdutenno\.vercel\.app\/fiche\?id=[\w-]+">/);
 assert.match(fiches.render('item-713').html,/og:image" content="https:\/\/cdn\.warframestat\.us\/img\/Braton\.png"/);
});
test('une fiche inconnue répond 404 et une ancienne adresse laisse le navigateur rediriger',()=>{
 assert.equal(fiches.render('nimporte').status,404);
 const old=fiches.render('item-1957');assert.equal(old.status,200);assert.match(old.html,/<div id="detail"><\/div>/);
});
test('l’ordre des visites ne change pas une fiche, et toutes celles du plan du site ont un contenu',()=>{
 const first=fiches.render('item-4817').html,ids=fiches.publicIds();
 assert(ids.length>4000);assert.equal((read('sitemap.xml').match(/\/fiche\?id=/g)||[]).length,ids.length);
 const bad=ids.filter(id=>{const r=fiches.render(id);return r.status!==200||r.html===fiches.template;});
 assert.deepEqual(bad.slice(0,10),[]);
 assert.equal(fiches.render('item-4817').html,first);
});
test('api/fiche.js refuse les identifiants étranges et garde la page de secours',async()=>{
 const before=process.cwd();process.chdir(root);
 try{
  const handler=(await import('../api/fiche.js')).default;
  const call=(url,method='GET')=>{const h={},res={statusCode:0,setHeader:(k,v)=>{h[k]=v;},end(b){this.body=b;}};handler({url,method},res);return {...res,h};};
  assert.match(call('/fiche?id=item-1008&back=%2Farsenal.html').body,/<h1/);
  assert.match(call('/api/fiche?id=item-1008').h['Cache-Control'],/s-maxage/);
  const odd=call('/fiche?id=%3Cscript%3E');assert.equal(odd.statusCode,200);assert(!odd.body.includes('<script>'));
  assert.equal(call('/fiche').statusCode,200);assert.equal(call('/fiche?id=item-1008','POST').statusCode,405);
 }finally{process.chdir(before);}
});
test('vercel.json publie le site préparé et protège les pages',()=>{
 const v=JSON.parse(fs.readFileSync(path.join(root,'vercel.json'),'utf8'));
 assert.equal(v.outputDirectory,'site');assert.deepEqual(v.rewrites,[{source:'/fiche',destination:'/api/fiche'}]);
 const csp=v.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value;
 const hash=require('node:crypto').createHash('sha256').update('this.hidden=true').digest('base64');
 assert(csp.includes("script-src 'self' 'unsafe-hashes' 'sha256-"+hash+"';"));
 // Seul gestionnaire écrit dans du HTML par les scripts : masquer une image absente.
 for(const f of fs.readdirSync(out).filter(f=>f.endsWith('.js')))for(const m of read(f).matchAll(/\son(?:error|load|click|input|change)="([^"]*)"/g))assert.equal(m[1],'this.hidden=true',f);
 for(const f of fs.readdirSync(out).filter(f=>f.endsWith('.html')))assert(!/<script(?![^>]*\bsrc=)|\son\w+="/.test(read(f)),f+' : script en ligne bloqué par la protection');
});
test('les scripts servis par /api/ sont laissés au navigateur',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'codex-page-'));
 fs.writeFileSync(path.join(dir,'p.html'),'<script src="/api/site-content?format=js"></script><script src="catalog-v41.js"></script>');
 assert.deepEqual(require('../lib/codex-render.cjs').readPage(dir,'p').scripts,['catalog-v41.js']);
 fs.rmSync(dir,{recursive:true,force:true});
});
