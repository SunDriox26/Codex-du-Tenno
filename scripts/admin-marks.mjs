#!/usr/bin/env node
// Pose les repères de l'admin dans dist/*.html et écrit lib/admin-manifest.mjs.
//   node scripts/admin-marks.mjs          ajoute ce qui manque, garde l'existant
//   node scripts/admin-marks.mjs --check  échoue si un fichier n'est plus à jour
// Une clé posée ne change jamais : les textes publiés y sont rattachés.
// Repères : data-blocs, data-bloc, data-zone + data-accepte, data-sous-bloc, data-texte.
// data-masque (posé à la main, avec style="display:none!important") : masqué tant que l'admin ne l'affiche pas.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT=fileURLToPath(new URL('..',import.meta.url)),DIST=path.join(ROOT,'dist');
const MANIFEST=path.join(ROOT,'lib/admin-manifest.mjs');
// Absentes exprès : fiche et build-public (contenu dynamique), 404, admin,
// mentions-legales (texte juridique, à modifier par pull request).
export const PAGES={
  index:'Accueil',actualites:'Actualités',outils:'Outils',guides:'Guides',
  'premiers-pas':'Premiers pas',arbitrages:'Arbitrages','shield-gate':'Shield gate','progression-incarnon':'Du build pas cher à l’Incarnon',amplificateurs:'Amplificateurs','armes-a-conserver':'Armes à conserver',maitrise:'Paliers de maîtrise',
  arsenal:'Arsenal',mecanique:'Mécanique du jeu',ressources:'Ressources',modifications:'Modifications',farm:'Farm',collections:'Collections',univers:'Univers',
  build:'Atelier de builds',simulateur:'Simulateur de mêlée',slam:'Simulateur de slam',critique:'Calculateur critique','arcane-energie':'Arcane et énergie',comparateur:'Comparateur d’armes',rivens:'Comparateur de Rivens',objectifs:'Objectifs de farm',favoris:'Favoris',profil:'Profil',signalement:'Signalement',
};
const LAYER='<script src="/api/site-content?format=js"></script><script src="admin-apply-v61.js"></script>';

/* --- Lecture du HTML : un arbre qui garde la position de chaque balise --- */
const VOID=new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const CLOSES_P=new Set('address article aside blockquote details div dl fieldset figure footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul'.split(' '));
export function parse(html){
  const root={tag:'#root',attrs:{},kids:[],parent:null};let at=root;
  const re=/<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<(\/?)([a-z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/gi;
  for(const m of html.matchAll(re)){
    if(m[5]!==undefined){at.kids.push({text:m[5],parent:at});continue;}
    if(!m[3])continue;
    const tag=m[3].toLowerCase();
    if(m[2]){let n=at;while(n!==root&&n.tag!==tag)n=n.parent;if(n!==root)at=n.parent;continue;}
    if(CLOSES_P.has(tag)&&at.tag==='p')at=at.parent;
    if(tag==='li'&&at.tag==='li')at=at.parent;
    const attrs={};for(const a of m[4].matchAll(/([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g))attrs[a[1].toLowerCase()]=a[2]??a[3]??a[4]??'';
    const closed=m[4].endsWith('/');
    const node={tag,attrs,kids:[],parent:at,at:m.index+m[0].length-(closed?2:1)};
    at.kids.push(node);if(!VOID.has(tag)&&!closed)at=node;
  }
  return root;
}
const els=n=>n.kids.filter(k=>k.tag);
const walk=function*(n){for(const k of els(n)){yield k;yield* walk(k);}};
const text=n=>n.text??n.kids.map(text).join('');
const plain=n=>text(n).replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#?\w+;/g,' ').replace(/\s+/g,' ').trim();
const has=(n,c)=>(n.attrs.class||'').split(/\s+/).includes(c);
const up=(n,test)=>{for(;n&&n.tag!=='#root';n=n.parent)if(test(n))return n;return null;};
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,32).replace(/-$/,'');

/* --- Règles de pose --- */
const CONTROLS=new Set(['form','input','select','button','textarea','dialog']);
const GRIDS={'discovery-grid':'tuiles','amp-recs':'conseils','news-grid':'cartes','mechanics-pathways-grid':'parcours','source-list':'liens'};
const INLINE={strong:[],em:[],a:['href','target','rel']};
// Un texte est modifiable s'il se réécrit sans perte avec **gras**, *italique* et [lien](adresse).
const LINK=/^(?:https:\/\/[^\s()<>"'\\*]+|(?:[a-z0-9-]+\.html)?(?:[?#][^\s()<>"'\\*]*)?)$/;
const linkable=h=>!!h&&LINK.test(h.replace(/\(/g,'%28').replace(/\)/g,'%29'));
function rewritable(n){
  if(!plain(n)||/[*[\]\\]|&lt;|&gt;/.test(text(n)))return false;
  return [...walk(n)].every(k=>INLINE[k.tag]&&Object.keys(k.attrs).every(a=>INLINE[k.tag].includes(a))&&plain(k)&&(k.tag!=='a'||(linkable(k.attrs.href)&&!up(k.parent,x=>x.tag==='a'))));
}
function scriptText(html){
  const out=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g)){
    const f=path.join(DIST,src.split('?')[0]);
    // Les gros fichiers sont des données, pas du code qui touche la page.
    if(!src.startsWith('/api')&&!src.startsWith('admin-')&&fs.existsSync(f)&&fs.statSync(f).size<400000)out.push(fs.readFileSync(f,'utf8'));
  }
  return out.join('\n');
}
export function mark(page,html){
  const tree=parse(html),main=[...walk(tree)].find(n=>n.tag==='main'),add=[];
  const set=(n,k,v)=>{if(k in n.attrs)return;n.attrs[k]=v;add.push([n.at,' '+k+(v===''?'':'="'+v+'"')]);};
  const code=scriptText(html);
  const driven=n=>!!n.attrs.id&&new RegExp('["\'`#]'+n.attrs.id.replace(/[^\w-]/g,'')+'(?![\\w-])').test(code);
  const live=n=>driven(n)||CONTROLS.has(n.tag)||'hidden' in n.attrs;
  const dynamic=n=>live(n)||[...walk(n)].some(live);
  const used=new Set();for(const n of walk(main))for(const a of ['data-bloc','data-zone','data-sous-bloc','data-texte'])if(n.attrs[a])used.add(n.attrs[a]);
  const free=k=>{if(!used.has(k)){used.add(k);return k;}let i=2;while(used.has(k+'-'+i))i++;used.add(k+'-'+i);return k+'-'+i;};
  // Empreinte du texte d'origine : un nouveau paragraphe n'hérite jamais d'une ancienne clé.
  const print=(name,n)=>name+'-'+createHash('sha256').update(plain(n)).digest('hex').slice(0,5);
  if(page!=='index'){
    const host=els(main).find(n=>has(n,'wrap')),head=els(host).find(n=>has(n,'page-head')),scopes=new Map([[head,'entete']]);
    set(host,'data-blocs','');
    const title=n=>{const h=[...walk(n)].find(k=>k.tag==='h2');return h?plain(h).replace(/^\d+\.\s*/,''):n.attrs['aria-label']||(has(n,'notice')?'avertissement':'bloc');};
    for(const b of els(host)){
      const kind=b.tag==='section'||b.tag==='details'||has(b,'notice')||has(b,'first-steps-toc');
      // La notice de confidentialité suit la même règle que les mentions légales.
      if(!kind||b===head||'hidden' in b.attrs||/confidentialit/i.test(b.attrs.id||title(b)))continue;
      if(!dynamic(b)){
        const key=b.attrs['data-bloc']||free(b.attrs.id||slug(title(b)));set(b,'data-bloc',key);scopes.set(b,key);
        if(!has(b,'notice')&&b.tag!=='nav'){
          // Titre et surtitre restent en haut du bloc ; le reste se déplace.
          const kids=els(b),first=kids.findIndex(k=>k.tag==='h2'||k.tag==='summary');
          set(b,'data-zone',key);set(b,'data-accepte','contenu');
          for(const k of kids.slice(first+1))if(!['script','noscript','style','template'].includes(k.tag)&&!k.attrs['data-sous-bloc'])
            set(k,'data-sous-bloc',free(key+'.'+print(/^h\d$/.test(k.tag)?'titre':k.tag==='p'?'p':k.tag==='ul'||k.tag==='ol'?'liste':'groupe',k)));
        }
      }else scopes.set(b,b.attrs.id||slug(title(b)));
    }
    const scope=n=>{const k=up(n.parent,x=>x.attrs['data-sous-bloc']||scopes.has(x));return k&&(k.attrs['data-sous-bloc']||scopes.get(k));};
    const inert=n=>up(n,x=>'hidden' in x.attrs||['form','fieldset','label','button','table','noscript','svg','dialog'].includes(x.tag));
    for(const n of walk(main)){
      if(inert(n)||driven(n)||!(scope(n)||n.attrs['data-bloc']))continue;
      const grid=Object.keys(GRIDS).find(c=>has(n,c)),list=n.tag==='ul'||n.tag==='ol',kids=els(n);
      if((grid||list)&&kids.length&&!kids.some(dynamic)&&(!list||kids.every(k=>k.tag==='li'))){
        const own=n.attrs['data-sous-bloc']||scope(n)+'.'+(list?'liste':GRIDS[grid]),c=n.attrs.class;
        // Une ligne ne va que dans une liste de même allure.
        set(n,'data-zone',n.attrs['data-zone']||(n.attrs['data-sous-bloc']||free(own)));set(n,'data-accepte',grid?GRIDS[grid]:'lignes'+(c?'-'+slug(c):''));
        for(const k of kids)if(!k.attrs['data-sous-bloc'])set(k,'data-sous-bloc',free(n.attrs['data-zone']+'.'+print(list?'ligne':'element',k)));
      }
      const tag=n.tag,leaf=/^(h[1-4]|p|li|summary)$/.test(tag)||has(n,'notice')||(tag==='a'&&has(n.parent,'source-list'));
      if(!leaf||n.attrs['data-texte']||!rewritable(n))continue;
      const mine=n.attrs['data-sous-bloc']||n.attrs['data-bloc'];
      set(n,'data-texte',mine||free(scope(n)+'.'+(/^h/.test(tag)||tag==='summary'?'titre':has(n,'eyebrow')?'surtitre':has(n,'sub')&&scope(n)==='entete'?'intro':up(n.parent,x=>x.attrs['data-sous-bloc']||scopes.has(x))?.tag==='a'||up(n.parent,x=>x.tag==='article')?'description':print('p',n))));
    }
  }
  let out=html;for(const [i,s] of add.sort((a,b)=>b[0]-a[0]||0))out=out.slice(0,i)+s+out.slice(i);
  if(!out.includes('src="/api/site-content?format=js"'))out=out.replace('</main>','</main>'+LAYER);
  return {html:out,entry:describe(main)};
}
function describe(main){
  const e={blocks:[],zones:{},texts:[],masques:[]};
  for(const n of walk(main)){const a=n.attrs;
    if(a['data-bloc'])e.blocks.push(a['data-bloc']);
    if('data-zone' in a)e.zones[a['data-zone']]={accepte:a['data-accepte'],items:els(n).map(k=>k.attrs['data-sous-bloc']).filter(Boolean)};
    if(a['data-texte'])e.texts.push(a['data-texte']);
    if('data-masque' in a)e.masques.push(a['data-sous-bloc']||a['data-bloc']);
  }
  return e;
}
export function build(){
  const files={},entries={};
  for(const page of Object.keys(PAGES)){const f=path.join(DIST,page+'.html'),r=mark(page,fs.readFileSync(f,'utf8'));files[f]=r.html;entries[page]=r.entry;}
  files[MANIFEST]='// Écrit par scripts/admin-marks.mjs à partir des repères de dist/*.html. Ne pas modifier à la main.\n// Seul ce qui figure ici peut être changé depuis /admin.\nexport const manifest={\n'+
    Object.entries(entries).map(([p,e])=>JSON.stringify(p)+':{label:'+JSON.stringify(PAGES[p])+',blocks:'+JSON.stringify(e.blocks)+',zones:{\n'+Object.entries(e.zones).map(([z,v])=>JSON.stringify(z)+':'+JSON.stringify(v)+',\n').join('')+'},texts:'+JSON.stringify(e.texts)+(e.masques.length?',masques:'+JSON.stringify(e.masques):'')+'},\n').join('')+'};\n';
  return files;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const check=process.argv.includes('--check'),stale=[];
  for(const [f,data] of Object.entries(build()))if(!fs.existsSync(f)||fs.readFileSync(f,'utf8')!==data){stale.push(path.relative(ROOT,f));if(!check)fs.writeFileSync(f,data);}
  console.log(stale.length?(check?'À mettre à jour : ':'Écrit : ')+stale.join(', '):'Tout est à jour.');
  if(check&&stale.length)process.exitCode=1;
}
