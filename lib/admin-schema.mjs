// Server-side allowlist. Pages, blocks, sub-blocks and texts come from
// admin-manifest.mjs, generated from the page attributes by scripts/admin-marks.mjs.
// Fiche, banner, HTML and arbitrary CSS are still excluded.
import {manifest} from './admin-manifest.mjs';
export const invalid = (message='Contenu invalide.') => Object.assign(new Error(message), {code:400});
export const conflict = () => Object.assign(new Error('Le brouillon a changé. Recharge avant de continuer.'), {code:409});
export const pages = Object.freeze(Object.keys(manifest));
const PROTECTED = ['recherche'];
export const hideable = page => [...manifest[page].blocks.filter(b=>!PROTECTED.includes(b)),...Object.values(manifest[page].zones).flatMap(z=>z.items)];
// Hidden in the code itself (data-masque): only listed in `shown` once an editor displays them.
export const masked = page => manifest[page].masques??[];
// L'accueil garde les limites du lot 1 ; les guides ont des paragraphes plus longs.
export const limit = (page,key) => /\.(?:sur)?titre(?:-|$)/.test(key)?(page==='index'?120:160):page==='index'?600:1500;
// https or a page of the site, nothing else. Same rule as dist/admin-apply-v61.js.
export const LINK = /^(?:https:\/\/[^\s()<>"'\\*]+|(?:[a-z0-9-]+\.html)?(?:[?#][^\s()<>"'\\*]*)?)$/;
export const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
export const record = x => x !== null && typeof x === 'object' && !Array.isArray(x) && (Object.getPrototypeOf(x)===Object.prototype || Object.getPrototypeOf(x)===null);
export function keys(x, allowed){
  if(!record(x)||Object.keys(x).some(k=>!allowed.includes(k)))throw invalid('Champ non autorisé.');
}
export const revisionValid = x => x==='initial'||(typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x));
function stringList(value, allowed){
  if(!Array.isArray(value)||value.length>allowed.length||new Set(value).size!==value.length||value.some(v=>!allowed.includes(v)))throw invalid('Bloc invalide ou protégé.');
  return [...value];
}
function textValue(page,key,value){
  if(!manifest[page].texts.includes(key)||typeof value!=='string'||value.length>limit(page,key)||!value.trim()||/[<>\u0000-\u001f\u007f-\u009f]/u.test(value))throw invalid('Texte invalide. Texte simple uniquement.');
  for(const [,href] of value.matchAll(/\]\(([^)]*)\)?/g))if(!href||!LINK.test(href))throw invalid('Lien refusé : une adresse https ou une page du Codex.');
  return value;
}
// Sub-blocks only move between zones of the same kind, and appear at most once.
function zonesValue(page,value){
  const zones=manifest[page].zones;keys(value,Object.keys(zones));
  const seen=new Set(),out={};
  for(const [name,list] of Object.entries(value)){
    const allowed=Object.values(zones).filter(z=>z.accepte===zones[name].accepte).flatMap(z=>z.items);
    out[name]=stringList(list,allowed);
    for(const item of list){if(seen.has(item))throw invalid('Sous-bloc placé deux fois.');seen.add(item);}
  }
  return out;
}
export const emptyContent = () => ({version:1,revision:'initial',pages:{},fiches:{},banner:null});
// Only the explicitly allowed text values are written. Null clears an override.
export function applyChanges(content,changes){
  keys(changes,['pages','fiches','banner']);
  if(own(changes,'fiches')&&(!record(changes.fiches)||Object.keys(changes.fiches).length))throw invalid('Édition des fiches réservée au lot 3.');
  if(own(changes,'banner')&&changes.banner!==null)throw invalid('Bandeau réservé au lot 4.');
  const next=structuredClone(content);
  if(own(changes,'pages')){
    keys(changes.pages,pages);
    for(const [name,p] of Object.entries(changes.pages)){
      if(p===null){delete next.pages[name];continue;}
      keys(p,['order','hidden','shown','zones','texts']);
      const page=next.pages[name]??{};
      if(own(p,'order')){if(p.order===null)delete page.order;else page.order=stringList(p.order,manifest[name].blocks);}
      if(own(p,'hidden')){if(p.hidden===null)delete page.hidden;else page.hidden=stringList(p.hidden,hideable(name));}
      if(own(p,'shown')){if(p.shown===null)delete page.shown;else page.shown=stringList(p.shown,masked(name));}
      if(own(p,'zones')){if(p.zones===null)delete page.zones;else page.zones=zonesValue(name,p.zones);}
      if(own(p,'texts')){
        const texts=p.texts;
        if(texts===null)delete page.texts;
        else{
          keys(texts,manifest[name].texts);
          const out=page.texts??{};
          for(const [key,value] of Object.entries(texts)){
            if(value===null)delete out[key];else out[key]=textValue(name,key,value);
          }
          if(Object.keys(out).length)page.texts=out;else delete page.texts;
        }
      }
      if(Object.keys(page).length)next.pages[name]=page;else delete next.pages[name];
    }
  }
  return next;
}
// Never forward arbitrary properties from stored JSON to a public response.
// A page can lose a block or a text in a later version of the code: the stored
// value is then ignored, field by field, and never takes the other ones down.
export function publicContent(content){
  if(!record(content)||content.version!==1||!revisionValid(content.revision)||!record(content.pages))throw Error('invalid content');
  let clean=applyChanges(emptyContent(),{fiches:content.fiches,banner:content.banner});
  const attempt=(page,value)=>{try{clean=applyChanges(clean,{pages:{[page]:value}});return true;}catch(e){if(e.code!==400)throw e;return false;}};
  const strings=x=>Array.isArray(x)?x.filter(v=>typeof v==='string'):[];
  for(const name of pages){
    const p=own(content.pages,name)?content.pages[name]:null;if(!record(p)||attempt(name,p))continue;
    const {blocks,zones}=manifest[name],hide=hideable(name);
    if(own(p,'order'))attempt(name,{order:strings(p.order).filter(b=>blocks.includes(b))});
    if(own(p,'hidden'))attempt(name,{hidden:strings(p.hidden).filter(b=>hide.includes(b))});
    if(own(p,'shown'))attempt(name,{shown:strings(p.shown).filter(b=>masked(name).includes(b))});
    if(record(p.zones))attempt(name,{zones:Object.fromEntries(Object.entries(p.zones).filter(([z])=>own(zones,z)).map(([z,list])=>{
      const ok=Object.values(zones).filter(x=>x.accepte===zones[z].accepte).flatMap(x=>x.items);return [z,strings(list).filter(i=>ok.includes(i))];}))});
    if(record(p.texts))for(const [key,value] of Object.entries(p.texts))if(value!==null)attempt(name,{texts:{[key]:value}});
  }
  clean.revision=content.revision;
  return clean;
}
export function parseAction(raw){
  let body=raw;
  if(typeof raw==='string'){
    if(Buffer.byteLength(raw)>65000)throw invalid('Requête trop grande.');
    try{body=JSON.parse(raw)}catch{throw invalid('JSON invalide.');}
  }else if(Buffer.isBuffer(raw)){
    if(raw.length>65000)throw invalid('Requête trop grande.');
    try{body=JSON.parse(raw.toString('utf8'))}catch{throw invalid('JSON invalide.');}
  }
  if(!record(body)||Buffer.byteLength(JSON.stringify(body))>65000||!revisionValid(body.revision))throw invalid('Requête invalide.');
  if(body.action==='save'){keys(body,['action','revision','changes']);if(!record(body.changes)||!Object.keys(body.changes).length)throw invalid('Aucune modification.');}
  else if(body.action==='publish')keys(body,['action','revision']);
  else if(body.action==='restore'){keys(body,['action','revision','target']);if(!revisionValid(body.target))throw invalid('Publication invalide.');}
  else throw invalid('Action inconnue.');
  return body;
}
