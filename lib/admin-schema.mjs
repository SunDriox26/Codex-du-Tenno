// Server-side allowlist. Extend this together with Claude's page attributes.
// Lot 1 intentionally excludes fiche, banner, HTML, and arbitrary CSS/URLs.
export const invalid = (message='Contenu invalide.') => Object.assign(new Error(message), {code:400});
export const conflict = () => Object.assign(new Error('Le brouillon a changé. Recharge avant de continuer.'), {code:409});
export const blocks = Object.freeze(['recherche','explorer','nouveautes']);
export const hideable = Object.freeze(['explorer','nouveautes']);
const fieldLimits = Object.freeze({
  'hero.titre':120,'hero.intro':600,
  'recherche.titre':120,'recherche.description':600,
  'explorer.titre':120,'explorer.arsenal.titre':120,'explorer.arsenal.description':600,
  'explorer.mecanique.titre':120,'explorer.mecanique.description':600,
  'explorer.ressources.titre':120,'explorer.ressources.description':600,
  'explorer.farm.titre':120,'explorer.farm.description':600,
  'explorer.debuter.titre':120,'explorer.debuter.description':600,
  'nouveautes.titre':120,
});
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
function textValue(key,value){
  if(!own(fieldLimits,key)||typeof value!=='string'||value.length>fieldLimits[key]||!value.trim()||/[<>\u0000-\u001f\u007f-\u009f]/u.test(value))throw invalid('Texte invalide. Texte simple uniquement.');
  return value;
}
export const emptyContent = () => ({version:1,revision:'initial',pages:{},fiches:{},banner:null});
// Only the explicitly allowed text values are written. Null clears an override.
export function applyChanges(content,changes){
  keys(changes,['pages','fiches','banner']);
  if(own(changes,'fiches')&&(!record(changes.fiches)||Object.keys(changes.fiches).length))throw invalid('Édition des fiches réservée au lot 3.');
  if(own(changes,'banner')&&changes.banner!==null)throw invalid('Bandeau réservé au lot 4.');
  const next=structuredClone(content);
  if(own(changes,'pages')){
    keys(changes.pages,['index']);
    if(own(changes.pages,'index')){
      const p=changes.pages.index;
      if(p===null){delete next.pages.index;return next;}
      keys(p,['order','hidden','texts']);
      const page=next.pages.index??{};
      for(const field of ['order','hidden'])if(own(p,field)){
        if(p[field]===null)delete page[field];else page[field]=stringList(p[field],field==='order'?blocks:hideable);
      }
      if(own(p,'texts')){
        const texts=p.texts;
        if(texts===null)delete page.texts;
        else{
          keys(texts,Object.keys(fieldLimits));
          const out=page.texts??{};
          for(const [key,value] of Object.entries(texts)){
            if(value===null)delete out[key];else out[key]=textValue(key,value);
          }
          if(Object.keys(out).length)page.texts=out;else delete page.texts;
        }
      }
      if(Object.keys(page).length)next.pages.index=page;else delete next.pages.index;
    }
  }
  return next;
}
// Never forward arbitrary properties from stored JSON to a public response.
export function publicContent(content){
  if(!record(content)||content.version!==1||!revisionValid(content.revision))throw Error('invalid content');
  const clean=applyChanges(emptyContent(),{pages:content.pages,fiches:content.fiches,banner:content.banner});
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
