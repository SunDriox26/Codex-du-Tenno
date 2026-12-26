/* Génère dist/abilities-v53.js (pouvoirs des Warframes et pouvoirs Helminth).
   Usage : node scripts/generate-abilities.cjs <dossier>
   Le dossier contient :
   - ability.lua : https://wiki.warframe.com/w/Module:Ability/data?action=raw
   - pages/<Nom%20encodé>.txt : https://wiki.warframe.com/w/<Nom>?action=raw pour chaque pouvoir du module
   - ExportWarframes.json et dict.fr.json : dépôt GitHub calamity-inc/warframe-public-export-plus
   - Warframes.json (facultatif) : WFCD/warframe-items, pour le nom de fichier des icônes
   Noms, descriptions et coûts viennent de l'export du jeu ; les valeurs par stat viennent du wiki.
   Les libellés du wiki sont traduits par scripts/ability-labels-fr.json. */
const fs=require('fs'),path=require('path');
const dir=process.argv[2];if(!dir){console.error('Usage : node scripts/generate-abilities.cjs <dossier>');process.exit(1)}
const read=f=>fs.readFileSync(path.join(dir,f),'utf8'),X=JSON.parse(read('ExportWarframes.json')),D=JSON.parse(read('dict.fr.json')),LABELS=require('./ability-labels-fr.json');
const ICONS=new Map();if(fs.existsSync(path.join(dir,'Warframes.json')))for(const x of JSON.parse(read('Warframes.json')))for(const a of x.abilities||[])if(a.imageName)ICONS.set(a.uniqueName,a.imageName);
global.window={};require('../dist/build-data-v27.js');const frames=window.CODEX_BUILD_DATA.equipment.filter(e=>e.type==='Warframe');
// 1. Module du wiki : nom, Warframe, touche, Helminth.
const wiki=[...read('ability.lua').matchAll(/\["([^"]+)"\] = \{\n([\s\S]*?)\n\t\t\}/g)].map(m=>{const o={key:m[1]};for(const f of m[2].matchAll(/^\t\t\t(\w+) = (.*?),?\s*$/gm)){let v=f[2].trim();if(/^".*"$/.test(v))v=v.slice(1,-1);else if(v==='true')v=true;else if(/^-?[\d.]+$/.test(v))v=Number(v);o[f[1]]=v}return o}).filter(o=>o.Powersuit&&o.InternalName);
// 2. Page de chaque pouvoir : lignes « strength », « duration », « range » du modèle AbilityU10.
const clean=t=>t.replace(/<!--[\s\S]*?-->/g,'').replace(/\{\{D\|([^}|]+)[^}]*\}\}/g,'$1').replace(/\{\{(?:A|M|WF|Icon\|[^|}]*|Stat|Faction|Weapon)\|([^}|]+)[^}]*\}\}/g,'$1').replace(/\{\{[^}]*\}\}/g,'').replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g,'$1').replace(/'''?|<\/?u>|<\/?small>|<\/?span[^>]*>|<ref[^>]*>[\s\S]*?<\/ref>|<ref[^>]*\/>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
const U='(?:%\\/s|%|x|m\\/s|\\/s|m|s|°)(?![A-Za-z])',V='[+x×≥~]?\\s*[\\d.,]+(?:\\s*[-–]\\s*[\\d.,]+)?',LINE=new RegExp('^('+V+'\\s*(?:'+U+')?(?:\\s*\\/\\s*'+V+'\\s*(?:'+U+')?)*)\\s*(.*)$');
const num=t=>Number(t.replace(/,(?=\d{3})/g,'').replace(',','.'));
const missing=new Set();
/* « 300 / 500 / 600 / 800 (Heat damage) » -> ['', [800], '', 'dégâts de Feu'] : valeur au rang maximum. */
function line(text){
 const m=text.match(LINE);if(!m)return null;
 const last=m[1].split('/').pop().trim(),p=last.match(new RegExp('^([+x×≥~]?)\\s*([\\d.,]+)(?:\\s*[-–]\\s*([\\d.,]+))?\\s*('+U+')?$'));
 // « %/s » ou « m/s » : le dernier morceau est l'unité, la valeur est juste avant.
 const tail=m[1].match(new RegExp('([+x×≥~]?)\\s*([\\d.,]+)(?:\\s*[-–]\\s*([\\d.,]+))?\\s*('+U+')?\\s*$'));
 const q=p||tail;if(!q)return null;
 const values=[num(q[2])];if(q[3])values.push(num(q[3]));if(values.some(Number.isNaN))return null;
 const raw=m[2].replace(/^\((.*)\)\.?$/,'$1').trim().toLowerCase();let label='';
 if(raw){label=LABELS[raw];if(label==null){missing.add(raw);return null}}
 let unit=q[4]||'',prefix=q[1]==='x'?'×':q[1];if(unit==='x'){unit='';prefix='×'}
 return [prefix,values,unit,label];
}
function page(w){
 const f=path.join(dir,'pages',encodeURIComponent(w.key)+'.txt');if(!fs.existsSync(f))return {};
 const t=fs.readFileSync(f,'utf8'),m=t.match(/\{\{AbilityU10[\s\S]*?\n\s*\|\s*info\s*=/i)||t.match(/\{\{AbilityU10[\s\S]*/i);if(!m)return {};
 const out={};
 for(const [k,short] of [['strength','s'],['duration','t'],['range','r']]){
  const r=m[0].match(new RegExp('\\n\\s*\\|\\s*'+k+'\\s*=([^\\n]*(?:\\n(?!\\s*\\|)[^\\n]*)*)','i'));if(!r)continue;
  const lines=r[1].split(/<br\s*\/?>|<hr\s*\/?>|\n/i).map(clean).filter(x=>x&&x!=='N/A'&&x!=='-').map(line).filter(Boolean);
  if(lines.length)out[short]=lines;
 }
 return out;
}
const byInternal=new Map(wiki.map(w=>[w.InternalName,w])),abilities={},frameMap={};
const short=id=>id.split('/').pop().replace(/Ability$/,'');
const text=k=>String(D[k]||'').replace(/<[^>]+>/g,'').replace(/\|[A-Z_]+\|/g,'').replace(/\r?\n/g,' ').replace(/\s+/g,' ').trim();
function add(id,entry){const k=short(id);if(abilities[k]&&abilities[k].id!==id)throw Error('identifiant en double : '+k);abilities[k]={...entry,...(ICONS.has(id)?{i:ICONS.get(id)}:{}),id};return k}
// 3. Pouvoirs de chaque Warframe de l'Atelier, dans l'ordre du jeu.
for(const f of frames){
 const x=X[f.sourceId];if(!x?.abilities?.length)continue;
 frameMap[f.sourceId]=x.abilities.map((a,i)=>{
  const k=short(a.uniqueName);if(abilities[k])return k;
  let w=byInternal.get(a.uniqueName);
  // Variante sans page propre (Excalibur Umbra) : valeurs de la Warframe de base si le pouvoir porte le même nom.
  if(!w){const base=frames.find(b=>b.family===f.family&&b!==f&&X[b.sourceId]?.abilities?.[i]&&text(X[b.sourceId].abilities[i].name)===text(a.name));if(base)w=byInternal.get(X[base.sourceId].abilities[i].uniqueName)}
  return add(a.uniqueName,{n:text(a.name),d:text(a.description),c:a.energyRequiredToActivate??w?.Cost??0,f:f.family,...(w?.Subsumable?{h:1}:{}),...(w?page(w):{})});
 });
}
// Warframes absentes de l'export (trop récentes) : pouvoirs d'une autre version de la même famille.
for(const f of frames)if(!frameMap[f.sourceId]){const other=frames.find(b=>b.family===f.family&&frameMap[b.sourceId]);if(other)frameMap[f.sourceId]=frameMap[other.sourceId]}
// 4. Pouvoirs propres à Helminth.
for(const w of wiki.filter(w=>w.Powersuit==='Helminth'&&w.Subsumable)){
 const key=short(w.InternalName),base='/Lotus/Language/Suits/'+({HelminthEfficiency:'HelminthAmmoEfficiency',HelminthStatus:'HelminthStatusRush'}[key]||key),n=text(base+'Name');if(!n){console.warn('Helminth sans nom français :',w.key);continue}
 add(w.InternalName,{n,d:text(base+'Description'),c:w.Cost||0,f:'Helminth',h:1,...page(w)});
}
for(const a of Object.values(abilities))delete a.id;
const out='/* Généré par scripts/generate-abilities.cjs : ne pas modifier à la main.\n   Noms, descriptions, coûts : export public du jeu. Valeurs au rang maximum : wiki.warframe.com.\n   Ligne de valeur : [préfixe, [valeur(s)], unité, libellé]. s = puissance, t = durée, r = portée, h = transférable par Helminth, i = icône (cdn.warframestat.us/img/). */\nwindow.CODEX_ABILITIES='+JSON.stringify({abilities,frames:frameMap})+';\n';
fs.writeFileSync(path.join(__dirname,'../dist/abilities-v53.js'),out);
const without=frames.filter(f=>!frameMap[f.sourceId]).map(f=>f.en),bare=Object.values(abilities).filter(a=>!a.s&&!a.t&&!a.r).length;
console.log(Object.keys(abilities).length+' pouvoirs, '+Object.values(abilities).filter(a=>a.h).length+' transférables, '+bare+' sans valeur chiffrée, '+Math.round(out.length/1024)+' Ko');
console.log('Warframes sans pouvoirs :',without.join(', ')||'aucune');
if(missing.size)console.log('Libellés non traduits (lignes ignorées) :',[...missing].join(' | '));
