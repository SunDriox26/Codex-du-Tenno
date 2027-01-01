'use strict';
// Corrections rapides de l'audit du 31/12 : lien Discord, aperçus de partage,
// mentions légales, page introuvable, sitemap.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const pages=fs.readdirSync(dist).filter(f=>f.endsWith('.html'));
const SITE='https://codexdutenno.vercel.app';
const meta=(h,re)=>(h.match(re)||[])[1];

test('le lien Discord est une invitation, sur toutes les pages',()=>{
  for(const f of pages){const h=read(f);
    assert(!h.includes('discord.com/channels'),f+' garde un lien de salon');
    assert(/class="footer-discord" href="https:\/\/discord\.gg\/[A-Za-z0-9]+"/.test(h),f);}
});

test('chaque page a un aperçu de partage et sa propre description',()=>{
  const seen=new Map();
  for(const f of pages){const h=read(f),d=meta(h,/<meta name="description" content="([^"]+)">/);
    assert(d&&d.length>=50&&d.length<=170,f+' : description absente ou hors gabarit');
    assert(!seen.has(d),f+' partage sa description avec '+seen.get(d));seen.set(d,f);
    assert.equal(meta(h,/<meta property="og:description" content="([^"]+)">/),d,f);
    assert(meta(h,/<meta property="og:title" content="([^"]+)">/),f);
    assert(h.includes('<meta name="twitter:card" content="summary_large_image">'),f);
    const img=meta(h,/<meta property="og:image" content="([^"]+)">/);
    assert(img&&img.startsWith(SITE+'/'),f);assert(fs.existsSync(path.join(dist,img.slice(SITE.length+1))),f+' : image absente');}
});

test('adresse canonique sans .html, sauf pour les pages à paramètre',()=>{
  for(const f of pages){const h=read(f),name=f.replace(/\.html$/,''),c=meta(h,/<link rel="canonical" href="([^"]+)">/);
    if(['fiche','build-public','404'].includes(name)){assert.equal(c,undefined,f);continue;}
    assert.equal(c,SITE+(name==='index'?'/':'/'+name),f);}
});

test('mentions légales liées dans chaque pied de page',()=>{
  assert(pages.includes('mentions-legales.html'));
  for(const f of pages)assert(/<p class="footer-copyright">[^]*?<a class="footer-legal" href="\/?mentions-legales\.html"/.test(read(f)),f);
  const h=read('mentions-legales.html');
  for(const id of ['editeur','hebergeur','donnees','credits'])assert(h.includes('id="'+id+'"'),id);
});

test('la page introuvable se charge depuis n’importe quelle adresse',()=>{
  const h=read('404.html');
  assert(h.includes('<meta name="robots" content="noindex">'));
  for(const m of h.matchAll(/(?:href|src)="([^"]+)"/g))assert(/^(?:\/|https:|#)/.test(m[1]),'adresse relative : '+m[1]);
  assert(/<form[^>]*action="\/"[^>]*>[^]*name="q"/.test(h));
});

test('sitemap et robots pointent vers des pages qui existent',()=>{
  const urls=[...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
  assert(urls.length>=20);
  for(const u of urls){assert(u.startsWith(SITE+'/'),u);const name=u.slice(SITE.length+1)||'index';assert(pages.includes(name+'.html'),u);}
  for(const priv of ['profil','favoris','404'])assert(!urls.includes(SITE+'/'+priv),priv);
  assert(read('robots.txt').includes('Sitemap: '+SITE+'/sitemap.xml'));
});

test('le simulateur de slam est dans le menu et dans Outils',()=>{
  for(const f of pages)assert(/<a href="\/slam"[^>]*>Simulateur de slam<\/a>/.test(read(f)),f);
  assert(read('outils.html').includes('href="slam.html"'));
});

test('une cadence nulle n’est pas affichée et Réinitialiser vide la recherche',()=>{
  assert(read('weapon-fiche-v38.js').includes('numeric(base.fireRate)&&base.fireRate>0'));
  assert(/resetFilters\.onclick=\(\)=>\{input\.value='';/.test(read('app-v46.js')));
  const conf=JSON.parse(fs.readFileSync(path.join(__dirname,'..','vercel.json'),'utf8'));
  assert.equal(conf.trailingSlash,false);
});

test('Premiers pas : page reliée au menu, à l’accueil et à la recherche',()=>{
  assert(pages.includes('premiers-pas.html'));
  for(const f of pages)assert(/<a href="\/?premiers-pas\.html"[^>]*>Premiers pas<\/a>/.test(read(f)),f);
  assert(read('index.html').includes('<a class="discovery-tile" href="premiers-pas.html">'));
  const h=read('premiers-pas.html');
  for(const m of h.matchAll(/href="([a-z-]+\.html)[#"?]/g))assert(pages.includes(m[1]),'page absente : '+m[1]);
  const ctx={window:{FICHES:[]}};new Function('window',read('catalog-v41.js')+';'+read('fiches-v41.js')+';'+read('guide-index-v59.js'))(ctx.window);
  const ids=new Set([...ctx.window.CODEX,...ctx.window.FICHES].map(r=>r.id));
  for(const m of h.matchAll(/fiche\.html\?id=([a-z0-9-]+)/g))assert(ids.has(m[1]),'fiche absente : '+m[1]);
  const g=ctx.window.FICHES.find(r=>r.id==='guide-v59-premiers-pas');
  assert.equal(g.guidePage,'premiers-pas.html');
  for(const mot of ['premiers pas','débuter','nouveau joueur','commencer','tutoriel'])assert(g.searchAliases.includes(mot),mot);
  assert(read('app-v46.js').includes("'premiers-pas.html'].includes(r.guidePage)"));
  for(const f of pages){const s=read(f);if(s.includes('src="guide-index-v38.js"'))assert(s.includes('src="guide-index-v59.js"'),f);}
});

test('fiches de ressources : le lieu de farm du guide associé passe en tête',()=>{
  const app=read('app-v46.js');
  assert(app.includes('html+=weaponFront.html;html+=farmFirst(r,group);'));
  const src=app.slice(app.indexOf('function farmBlock'),app.indexOf('function farmFirst'));
  const farmBlock=new Function(src+';return farmBlock')();
  assert.equal(farmBlock('## Titre\n### 🎯 Où farmer ?\n• A\n• B\n### 📚 Sources\nx'),'• A\n• B');
  assert.equal(farmBlock('### Farm\nligne\n## Autre\nx'),'ligne');
  assert.equal(farmBlock('### Farmer autrement\nx'),'');
  assert.equal(farmBlock('## Rien\nx'),'');
});

test('petits défauts : signalement tolérant, limites des simulateurs, fiche inconnue, en-têtes',()=>{
  const rep=read('report-v42.js');
  const near=new Function(rep.slice(rep.indexOf('function near'),rep.indexOf('let chosen'))+';return {near,fuzzy}')();
  assert(near.fuzzy('exalibur',['excalibur']));assert(near.fuzzy('orokn',['orokin']));
  assert(!near.fuzzy('ash',['ask']),'trois lettres : pas de tolérance');assert(!near.fuzzy('zzzzqq',['excalibur']));
  assert(read('signalement.html').includes('src="report-v42.js"')&&read('signalement.html').includes('(10 minimum)'));
  for(const f of ['simulateur.html','slam.html'])assert(read(f).includes('src="sim-limits-v59.js" defer'),f);
  assert(read('app-v46.js').includes('<h1>Fiche introuvable</h1>'));
  const conf=JSON.parse(fs.readFileSync(path.join(__dirname,'..','vercel.json'),'utf8'));
  const all=conf.headers.find(h=>h.source==='/(.*)').headers.map(h=>h.key);
  for(const k of ['X-Content-Type-Options','Referrer-Policy','X-Frame-Options'])assert(all.includes(k),k);
});
