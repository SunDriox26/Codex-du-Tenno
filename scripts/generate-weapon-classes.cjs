// Génère dist/weapon-classes-v62.js : la catégorie d'arme (« épée lourde », « katana »…) de chaque
// fiche, tirée des données de l'Atelier, pour que la recherche la comprenne.
// Usage : node scripts/generate-weapon-classes.cjs
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'..','dist');
const WORDS={
 'Heavy Blade':['Lame lourde','Épée lourde','Grande épée'],'Sword':['Épée'],'Dual Swords':['Épées doubles','Doubles épées'],'Sword and Shield':['Épée et bouclier'],
 'Nikana':['Nikana','Katana'],'Two-Handed Nikana':['Nikana à deux mains','Katana à deux mains'],'Dual Nikanas':['Nikanas doubles'],
 'Dagger':['Dague'],'Dual Daggers':['Dagues doubles','Doubles dagues'],'Polearm':['Arme d’hast','Lance de mêlée'],'Staff':['Bâton'],
 'Scythe':['Faux'],'Heavy Scythe':['Faux lourde'],'Hammer':['Marteau'],'Fist':['Poings'],'Sparring':['Combat à mains nues'],
 'Claws':['Griffes'],'Tonfa':['Tonfa'],'Nunchaku':['Nunchaku'],'Warfan':['Éventail de guerre'],'Whip':['Fouet'],'Blade and Whip':['Lame et fouet'],
 'Rapier':['Rapière'],'Machete':['Machette'],'Glaive':['Glaive'],'Gunblade':['Lame-fusil','Pistolame'],'Bayonet':['Baïonnette'],'Assault Saw':['Scie d’assaut'],
 'Rifle':['Fusil'],'Shotgun':['Fusil à pompe','Shotgun'],'Bow':['Arc'],'Crossbow':['Arbalète'],'Sniper Rifle':['Fusil de sniper','Sniper'],
 'Speargun':['Fusil-lance'],'Launcher':['Lanceur'],'Thrown':['Arme de jet'],'Pistol':['Pistolet'],'Dual Pistols':['Doubles pistolets'],
 'Shotgun Sidearm':['Pistolet à pompe'],'Dual Shotguns':['Doubles pistolets à pompe'],'Tome':['Tome']
};
function build(){
 const w={};vm.runInNewContext(fs.readFileSync(path.join(dist,'build-data-v27.js'),'utf8'),{window:w});
 const out={};
 for(const e of w.CODEX_BUILD_DATA.equipment){
  if(!/^(Arme|Arch)/.test(e.type)||!WORDS[e.class]||!e.fiche)continue;
  (out[e.class]??={names:WORDS[e.class],ids:[]}).ids.push(e.fiche);
 }
 for(const g of Object.values(out))g.ids=[...new Set(g.ids)].sort();
 return '/* Généré par scripts/generate-weapon-classes.cjs, ne pas modifier à la main. */\nwindow.CODEX_WEAPON_CLASSES='+JSON.stringify(Object.values(out))+';\n';
}
module.exports={build};
if(require.main===module)fs.writeFileSync(path.join(dist,'weapon-classes-v62.js'),build());
