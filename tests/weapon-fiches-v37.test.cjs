'use strict';
// Run after applying the patch: node v37-step4.test.cjs <checkout>.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dist=path.resolve(process.argv[2]||path.resolve(__dirname,'..'),'dist');
const read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const code={};
function source(f) {return code[f]||=(new vm.Script(read(f),{filename:f}));}
function run(id){
  const window={addEventListener(){}}, els={};
  const getElementById=k=>els[k]||=( {style:{}, querySelectorAll:()=>[]} );
  const url='https://codexdutenno.vercel.app/fiche.html?id='+id;
  const ctx=vm.createContext({window,location:new URL(url),URL,URLSearchParams,document:{body:{dataset:{page:'detail'}},getElementById,querySelectorAll:()=>[]},requestAnimationFrame:()=>{}});
  for(const name of ['catalog-v33','craft-groups-v33','fiches-v30','retired-v30','search-engine-v31','warframe-editorial-v33','public-builds-v33','weapon-stats','weapon-damage-v24','weapon-fiche-v37','discovery-cards-v37','app']) source(name+'.js').runInContext(ctx);
  return {html:els.detail.innerHTML,window};
}
const {html,window}=run('codex-1581587871507288174');
for(const s of ['Tir parfait','Tir chargé','Tir rapide','60 %','50 %','×2,4','×2,2','Données officielles d’usage','Statistiques communauté','WFCD','Tables de drop','Survie','DPS','Niveau maximal','Maîtrise requise','Récompense La Nouvelle Guerre','Simaris','Perforation 648','Tranchant 252','>900<','>450<']){
  assert(html.includes(s),s);
}
assert(html.indexOf('Choisir un build')<html.indexOf('Statistiques sans mods'));
assert.equal([...html.matchAll(/class="weapon-build-card"/g)].length,3);
assert(!html.includes('>20 %<'),'Nataruk general official aggregate must not be used as alternate mode crit');
assert(!html.includes('>https://www-static.warframe.com/repos/WarframeUsageData2025.json<'));
assert(!html.includes('>https://www.warframe.com/fr/community/stats<'));
assert(!html.includes('Mods : Dentelure'));
assert(html.includes('Vérifié le 13/12/2026'));
const catalog=run('item-3229').html;
assert(catalog.includes('Choisir un build'));
assert(catalog.includes('>60 %<'));
const grouped=run('codex-1581499655580287188').html;
assert(!grouped.includes('weapon-dossier'),'Do not change Warframe dossiers');
const generic=run('item-713').html;
assert(generic.includes('>12 %<')&&generic.includes('>24<')&&generic.includes('Forme Incarnon'));
const kitgun=run('codex-1581597024216682537').html;
assert(kitgun.includes('Choisir un build'));
assert(kitgun.includes('Pas de statistiques chiffrées structurées'));
const a=window.CodexWeaponFiches;
const weapons=window.CODEX_WEAPON_STATS.weapons;
assert.equal(weapons.length,623);
const exact=new Map(window.CODEX.filter(a.isWeapon).map(r=>[r.type+'\0'+r.en,r]));
assert(weapons.every(w=>a.find(exact.get(w.type+'\0'+w.en))?.key===w.key));
const labels=read('fiche.html');
assert(labels.indexOf('weapon-fiche-v37.js')<labels.indexOf('app-v35.js')||labels.indexOf('weapon-fiche-v37.js')<labels.indexOf('app-v38-1.js')||labels.indexOf('weapon-fiche-v37.js')<labels.indexOf('app-v41.js')||labels.indexOf('weapon-fiche-v37.js')<labels.indexOf('app-v42.js'));
assert(read('weapon-fiche-v37.css').includes('@media(max-width:640px)'));
console.log('Step 4: Nataruk modes and stats, reordered builds, short labels, raw/catalog URL parity, Braton, Kitgun fallback, 623 exact joins and mobile breakpoints checked.');
