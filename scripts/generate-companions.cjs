/* Génère dist/companions-v51.js (compagnons et leurs mods) depuis WFCD/warframe-items.
   Usage : node scripts/generate-companions.cjs <dossier contenant Sentinels.json, Pets.json, Mods.json, i18n.json> */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=process.argv[2],read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const I=read('i18n.json'),id=(p,s)=>p+crypto.createHash('sha1').update(s).digest('hex').slice(0,16);
const clean=t=>String(t).replace(/<[^>]+>/g,'').replace(/\\n/g,'\n').replace(/[ \t]+/g,' ').trim();
const fr=x=>clean(I[x.uniqueName]?.fr?.name||x.name),pic=f=>f?'https://cdn.warframestat.us/img/'+f:'';
function kind(x){
 if(x.type==='Sentinel')return 'Sentinel';
 for(const k of ['Kubrow','Kavat','Vulpaphyla','Predasite','Moa','Hound'])if(x.name.endsWith(k))return k;
 return x.name==='Helminth Charger'?'Kubrow':'';
}
// Venari et Laika dépendent d'une Warframe : hors sélection.
const equipment=[...read('Sentinels.json'),...read('Pets.json')].filter(x=>x.masterable&&kind(x)).map(x=>({
 id:id('eq-',x.uniqueName),name:fr(x),en:x.name,family:x.name.replace(/^Prisma | Prime$/g,''),class:kind(x),type:'Compagnon',image:pic(x.imageName),
 polarities:x.polarities||[],max:30,...(x.health?{base:{health:x.health,shield:x.shield,armor:x.armor}}:{})
})).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const R={Common:'c',Uncommon:'u',Rare:'r',Legendary:'l'},best=new Map();
for(const m of read('Mods.json')){
 if(m.type!=='Companion Mod'||!m.levelStats?.length||!m.compatName||/^Flawed /.test(m.name)||/Claws$/i.test(m.compatName))continue;
 const old=best.get(m.name);if(!old||m.fusionLimit>old.fusionLimit)best.set(m.name,m);
}
const mods=[...best.values()].map(m=>{
 const en=m.levelStats.map(l=>l.stats.map(clean)),f=I[m.uniqueName]?.fr?.levelStats?.map(l=>l.stats.map(clean));
 return {id:id('m-',m.uniqueName),name:fr(m),en:m.name,type:'COMPANION',compat:m.compatName,compatFr:{COMPANION:'Compagnon',ROBOTIC:'Robotique',BEAST:'Bête',Sentinel:'Sentinelle',VULPAPHYLA:'Vulpaphyla',PREDASITE:'Predasite'}[m.compatName]||m.compatName,
  pol:m.polarity==='universal'?'omni':m.polarity||'',drain:Math.abs(m.baseDrain),max:en.length-1,bonus:false,exilus:false,image:pic(m.imageName),rarity:R[m.rarity]||'',
  levels:f?.length===en.length?f:en,levelsEn:en,group:m.name.toLowerCase().replace(/^primed /,'')};
}).sort((a,b)=>a.name.localeCompare(b.name,'fr'));
const out=`/* Compagnons et mods de compagnon. Généré par scripts/generate-companions.cjs depuis WFCD/warframe-items. */\nwindow.CODEX_COMPANIONS=${JSON.stringify({equipment,mods})};\n`;
fs.writeFileSync(path.join(__dirname,'../dist/companions-v51.js'),out);
console.log(equipment.length,'compagnons,',mods.length,'mods,',mods.filter(m=>m.levels===m.levelsEn).map(m=>m.en),out.length);
