// Affiche les pages du Codex côté serveur avec le code du site lui-même (app-*.js),
// pour que le contenu soit visible avant le téléchargement du catalogue.
// Rien n'est recopié : les scripts sont ceux que liste la page HTML.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const SITE='https://codexdutenno.vercel.app';
// Scripts sans effet sur le contenu affiché (menus, thème, compte, survol). Les adresses /api/ sont aussi ignorées.
const SKIP=/^(?:kuva-theme|codex-menu|profile-nav|personal-tools|mod-hover|back-to-top|admin-|pathways|prerendu)/;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Un DOM minuscule : juste ce que le code d'affichage utilise.
class Node{
 constructor(tag=''){this.tag=tag;this.chunks=[];this.attrs={};this.style={};this.dataset={};this.options=[];this.value='';this.hidden=false;this.className='';
  const names=new Set();this.classList={add:c=>names.add(c),remove:c=>names.delete(c),contains:c=>names.has(c),toggle:(c,on=!names.has(c))=>{on?names.add(c):names.delete(c);return on;}};this.classes=names;}
 set innerHTML(v){this.chunks=[String(v)];if(/^<option/.test(v))this.options=[...String(v).matchAll(/<option value="([^"]*)">([^<]*)/g)].map(m=>({value:m[1],textContent:m[2]}));}
 get innerHTML(){return this.chunks.map(c=>typeof c==='string'?c:c.outerHTML).join('');}
 set textContent(v){this.chunks=v===''?[]:[esc(v)];} get textContent(){return this.innerHTML.replace(/<[^>]+>/g,'');}
 get selectedOptions(){return [this.options.find(o=>o.value===this.value)||this.options[0]||{textContent:''}];}
 get outerHTML(){const a={...(this.id?{id:this.id}:{}),...(this.className?{class:this.className}:{}),...this.attrs};return '<'+this.tag+Object.entries(a).map(([k,v])=>' '+k+'="'+esc(v)+'"').join('')+'>'+this.innerHTML+'</'+this.tag+'>';}
 get children(){return this.innerHTML.split(/(?=<a class="entry")/).filter(Boolean);}
 append(...n){for(const x of n){if(x instanceof Node&&x.tag==='#fragment')this.chunks.push(...x.chunks);else this.chunks.push(x);}}
 replaceChildren(...n){this.chunks=[];this.append(...n);}
 setAttribute(k,v){this.attrs[k]=String(v);} getAttribute(k){return this.attrs[k]??null;} removeAttribute(k){delete this.attrs[k];}
 closest(){return new Node('div');} querySelector(){return null;} querySelectorAll(){return [];} contains(){return false;}
 addEventListener(){} before(){} after(){} focus(){} blur(){} scrollIntoView(){} remove(){}
}

function readPage(dist,page){
 const html=fs.readFileSync(path.join(dist,page+'.html'),'utf8');
 const scripts=[...html.matchAll(/<script[^>]+src="([^"?]+)[^"]*"/g)].map(m=>m[1]).filter(s=>/^[\w.-]+\.js$/.test(s)&&!SKIP.test(s));
 return {html,scripts};
}
function open(dist,page){
 const {html,scripts}=readPage(dist,page),els=new Map();
 const element=id=>{if(!els.has(id)){if(!html.includes('id="'+id+'"'))return null;const e=new Node('div');e.id=id;els.set(id,e);}return els.get(id);};
 const attr=n=>html.match(new RegExp('<body[^>]*data-'+n+'="([^"]*)"'))?.[1];
 const body=new Node('body');body.dataset={page:attr('page'),category:attr('category')};
 const document={body,title:'',activeElement:null,getElementById:element,querySelector:()=>new Node('div'),querySelectorAll:()=>[],createElement:t=>new Node(t),createDocumentFragment:()=>new Node('#fragment'),addEventListener(){}};
 const location={origin:SITE,pathname:'/'+page+'.html',search:'',hash:'',redirected:null,replace(s){this.redirected=s;}};
 const history={replaceState(){},pushState(){}};
 const window={addEventListener(){},matchMedia:()=>({matches:false,addEventListener(){}}),location,document,history};
 const context=vm.createContext({window,document,location,history,URL,URLSearchParams,console,requestAnimationFrame(){},setTimeout(){},matchMedia:window.matchMedia});
 const app=scripts.find(s=>/^app-v/.test(s));
 for(const s of scripts)if(s!==app)vm.runInContext(fs.readFileSync(path.join(dist,s),'utf8'),context,{filename:s});
 return {html,context,location,document,element,runApp:()=>vm.runInContext(fs.readFileSync(path.join(dist,app),'utf8'),context,{filename:app}),evaluate:code=>vm.runInContext(code,context)};
}

// Adresse unique par version de fichier : un joueur ne garde jamais un ancien script en cache.
function versioner(dist){
 const known=new Map();
 const hash=f=>{if(!known.has(f)){let h='';try{h=crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,f))).digest('hex').slice(0,10);}catch{}known.set(f,h);}return known.get(f);};
 return html=>html.replace(/(<(?:script|link)\b[^>]*?\b(?:src|href)=")(\/?[\w.-]+\.(?:js|css))(?:\?[^"]*)?(")/g,(all,a,f,z)=>{const h=hash(f.replace(/^\//,''));return h?a+f+'?v='+h+z:all;});
}
const fill=(html,id,content,extra='')=>{const re=new RegExp('(<(\\w+)[^>]*\\bid="'+id+'"[^>]*>)(</\\2>)');return html.replace(re,(m,open,tag,close)=>(extra?open.replace('>',extra+'>'):open)+content+close);};
const setMeta=(html,kind,name,value)=>html.replace(new RegExp('(<meta '+kind+'="'+name+'" content=")[^"]*'),(m,a)=>a+esc(value));

// L'aide sous la recherche est normalement ajoutée par le script : l'écrire d'avance évite que la page saute.
const HELP='<p id="search-language-help" class="search-language-help">Recherche en français ou en anglais, même avec une petite faute.</p>';
function withSearchHelp(html){const out=html.replace(/(<button id="clear"[^>]*>×<\/button><\/div>)/,(m,a)=>a+HELP);if(out===html)throw new Error('champ de recherche introuvable');return out;}
// Une page de liste (Arsenal, Ressources…) avec ses premières cartes déjà écrites.
function renderList(dist,page){
 const p=open(dist,page);p.runApp();
 const results=p.element('results'),cards=results.innerHTML;
 if(!/class="entry"/.test(cards))throw new Error(page+' : aucune carte à afficher');
 const cls=results.classes.has('mechanics-directory')?'results mechanics-directory':'results';
 let html=p.html.replace('class="results" id="results"></div>',()=>'class="'+cls+'" id="results">'+cards+'</div><script src="prerendu-v62.js"></script>');
 if(!html.includes('prerendu-v62.js'))throw new Error(page+' : emplacement des résultats introuvable');
 html=html.replace('<div class="'+cls+'" id="results">',m=>'<h2 id="results-title" class="sr-only">Résultats</h2>'+m);
 // Le repli du « Parcours conseillé » doit se faire avant l'affichage, pas après le catalogue.
 const fold=html.match(/<script src="pathways-toggle[^>]*><\/script>/)?.[0];
 if(fold)html=html.replace(fold,'').replace('<div class="searchbox">',m=>fold+m);
 return withSearchHelp(fill(html,'count',p.element('count').textContent));
}

// Les fiches : le catalogue est chargé une fois, puis chaque fiche est écrite à la demande.
function createFiches(dist){
 const p=open(dist,'fiche'),stamp=versioner(dist);p.runApp();
 const template=stamp(p.html),json=JSON.stringify;
 const info=id=>{const r=p.evaluate('(()=>{const o=byId.get(canonicalId('+json(id)+'));if(!o)return null;const g=craftByMember.get(o.id),r=g&&!craftParts.has(o.id)?byId.get(g.id)||o:o;const guide=r.guideText?r:g?.editorial?.find(x=>x.cat===4)||byId.get(r.relatedGuideIds?.[0]);return JSON.stringify({id:r.id,type:r.type,cat:categories[r.cat],summary:window.CodexCards.summary(r,guide,null)});})()');return r&&JSON.parse(r);};
 function render(id){
  const el=p.element('detail');el.innerHTML='';p.location.search='?id='+encodeURIComponent(id);p.location.redirected=null;p.document.title='';
  p.evaluate('renderDetail()');
  // Ancienne adresse : le navigateur fait lui-même la redirection, comme avant.
  if(p.location.redirected)return {status:200,html:template};
  const content=el.innerHTML,meta=info(id);
  if(!meta||!content)return {status:content.includes('introuvable')?404:200,html:template};
  const name=(p.document.title||'Fiche').replace(/\s*\|\s*Le Codex du Tenno$/,'');
  const description=(meta.summary&&meta.summary.length>25?meta.summary:name+' : '+(meta.summary?meta.summary+'. ':'')+'statistiques, obtention et conseils en français.').slice(0,200);
  const address=SITE+'/fiche?id='+encodeURIComponent(meta.id);
  let html=fill(template,'detail',content).replace(/<title>[^<]*/,()=>'<title>'+esc(name)+' | Le Codex du Tenno');
  html=setMeta(html,'name','description',description);html=setMeta(html,'property','og:title',name);html=setMeta(html,'property','og:description',description);
  const image=content.match(/<figure class="[^"]*detail-image[^"]*"[^>]*>\s*<img[^>]+src="(https:\/\/cdn\.warframestat\.us\/img\/[^"]+)"/)?.[1]||content.match(/^[\s\S]{0,1500}?<img[^>]+src="(https:\/\/cdn\.warframestat\.us\/img\/[^"]+)"/)?.[1];
  if(image)html=html.replace(/<meta property="og:image" content="[^"]*"><meta property="og:image:width"[^>]*><meta property="og:image:height"[^>]*><meta property="og:image:alt"[^>]*>/,()=>'<meta property="og:image" content="'+image+'"><meta property="og:image:alt" content="'+esc(name)+'">').replace('content="summary_large_image"','content="summary"');
  html=html.replace('<link rel="icon"',()=>'<link rel="canonical" href="'+esc(address)+'"><meta property="og:url" content="'+esc(address)+'"><link rel="icon"');
  return {status:200,html};
 }
 // Fiches proposées dans les résultats du site, sous leur adresse définitive.
 const publicIds=()=>JSON.parse(p.evaluate("JSON.stringify([...new Set(groupedListing(-1).concat(groupedListing(5)).filter(r=>!r.guidePage&&!r.explicitPart).map(r=>canonicalId(r.id)))])"));
 return {render,publicIds,template};
}
module.exports={SITE,renderList,withSearchHelp,createFiches,versioner,readPage,open,esc};
