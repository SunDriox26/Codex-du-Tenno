/* Génère dist/exalted-v56.js : armes exaltées (et pseudo-exaltées) des Warframes, pour l'Atelier.
   Usage : node scripts/generate-exalted.cjs <dossier contenant ExportWeapons.json, dict.fr.json, dict.en.json
   (calamity-inc/warframe-public-export-plus) et Misc.json (WFCD/warframe-items)>
   Stats, noms : export public du jeu. Illustrations, polarités : WFCD. Warframe et catégorie de mods : tableau ci-dessous,
   repris de wiki.warframe.com/w/Exalted_Weapon. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=process.argv[2],read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const W=read('ExportWeapons.json'),FR=read('dict.fr.json'),EN=read('dict.en.json'),misc=new Map(read('Misc.json').map(x=>[x.uniqueName,x]));
const id=s=>'eq-'+crypto.createHash('sha1').update(s).digest('hex').slice(0,20);
// Dossier du jeu -> Warframe.
const FRAME={Wraith:'Sevagoth',Ranger:'Ivara',Pagemaster:'Dante',Pacifist:'Baruuk',Ninja:'Ash',MonkeyKing:'Wukong',Khora:'Khora',IronFrame:'Hildryn',Glass:'Gara',Garuda:'Garuda',Frumentarius:'Cyte-09',Fairy:'Titania',Excalibur:'Excalibur',Cowgirl:'Mesa',Choir:'Jade',Brawler:'Atlas',Berserker:'Valkyr'};
// Nom anglais sans variante -> [catégorie de mods, classe pour les mods de classe, pseudo-exaltée].
const KIND={
 'Neutralizer':['Arme principale','Sniper Rifle'],'Artemis Bow':['Arme principale','Bow'],
 'Noctua':['Arme secondaire','Tome'],'Balefire Charger':['Arme secondaire','Pistol'],'Glory':['Arme secondaire','Pistol'],'Regulators':['Arme secondaire','Dual Pistols'],'Dex Pixia':['Arme secondaire','Dual Pistols'],
 'Desert Wind':['Arme de mêlée','Exalted'],'Exalted Blade':['Arme de mêlée','Exalted'],'Garuda Talons':['Arme de mêlée','Claws'],'Shadow Claws':['Arme de mêlée','Exalted'],'Diwata':['Arme de mêlée','Exalted'],'Valkyr Talons':['Arme de mêlée','Exalted'],'Iron Staff':['Arme de mêlée','Exalted'],
 'Shadow Clones':['Arme de mêlée','Exalted',true],'Landslide Fists':['Arme de mêlée','Exalted',true],'Shattered Lash':['Arme de mêlée','Exalted',true],'Whipclaw':['Arme de mêlée','Exalted',true]
};
const plain=n=>n.replace(/ Prime\b| Umbra\b/g,'').replace('Garuda  Talons','Garuda Talons').replace(/\s+/g,' ').trim();
const equipment=[];
for(const [key,v] of Object.entries(W)){
 if(v.productCategory!=='SpecialItems')continue;
 const m=/^\/Lotus\/Powersuits\/([^/]+)\//.exec(key),frame=m&&FRAME[m[1]];if(!frame)continue; // Necramechs : hors Atelier
 const en=EN[v.name],base=plain(en),k=KIND[base];if(!k)throw Error('Arme exaltée inconnue : '+en);
 const variant=/Umbra/.test(en)?' Umbra':/Prime/.test(en)?' Prime':'',x=misc.get(key)||{},melee=k[0]==='Arme de mêlée';
 const b={totalDamage:v.totalDamage,criticalChance:v.criticalChance,criticalMultiplier:v.criticalMultiplier,procChance:v.procChance,fireRate:v.fireRate};
 if(melee){if(v.range)b.range=v.range}else{b.multishot=v.multishot||1;if(v.magazineSize)b.magazineSize=v.magazineSize;if(v.reloadTime)b.reloadTime=v.reloadTime}
 const pol=(x.polarities||[]).slice(0,8);while(pol.length<8)pol.push('');
 equipment.push({id:id(key),name:FR[v.name]||en,en,family:base,class:k[1],type:k[0],exalted:k[2]?'pseudo':'oui',owner:frame+variant,
  image:x.imageName?'https://cdn.warframestat.us/img/'+x.imageName:'',polarities:pol,max:30,sourceId:key,statSource:'Export officiel',base:b,
  // Les Serres de Garuda acceptent toute posture de griffes ; les autres armes de mêlée ont une posture fixe.
  ...(base==='Garuda Talons'?{stance:x.stancePolarity||'madurai'}:{}),...(k[2]?{}:{exilus:''})});
}
equipment.sort((a,b)=>a.owner.localeCompare(b.owner,'fr')||a.name.localeCompare(b.name,'fr'));
fs.writeFileSync(path.join(__dirname,'../dist/exalted-v56.js'),`/* Armes exaltées des Warframes. Généré par scripts/generate-exalted.cjs (export public du jeu + WFCD/warframe-items). */\nwindow.CODEX_EXALTED=${JSON.stringify({equipment})};\n`);
console.log(equipment.length+' armes exaltées');
