const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../dist/build-engine-v49.js');
const dist=path.join(__dirname,'../dist');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(dist,'build-data-v27.js'),'utf8'),{window});
const {equipment,mods}=window.CODEX_BUILD_DATA;
const find=(list,en)=>{const entry=list.find(x=>x.en===en);assert(entry,en);return entry};

test('les griffes de compagnon ne sont pas des armes de mêlée de Warframe',()=>{
 const petMods=mods.filter(m=>m.type==='MELEE'&&/^(?:(?:Kavat|Kubrow|Helminth) )?Claws$/i.test(m.compat));
 assert(petMods.length>=3);
 for(const en of ['Keratinos','Ripkas','Venka','Venka Prime']){
  const w=find(equipment,en);
  for(const name of ['Bite','Shock Collar','Brute Conditioning','Maul'])assert(petMods.includes(find(mods,name)),name);
  for(const m of petMods){
   assert(!E.compatible(m,w,'mod'),en+' : '+m.en);
   assert(!E.compatible(m,w,'exilus'),en+' : '+m.en);
  }
  for(const name of ['Balanced Posture','Assassin Posture','Protector Posture'])assert(!E.compatible(find(mods,name),w,'stance'),name);
  for(const name of ['Four Riders','Malicious Raptor','Vermillion Storm'])assert(E.compatible(find(mods,name),w,'stance'),name);
  assert(E.compatible(find(mods,'Pressure Point'),w,'mod'));
  assert(E.compatible(find(mods,'Dispatch Overdrive'),w,'exilus'));
 }
});
test('les contrôles de classe et le chargement du nouvel Atelier restent en place',()=>{
 const hate=find(equipment,'Hate');
 assert(!E.compatible(find(mods,'Four Riders'),hate,'stance'));
 assert(E.compatible(find(mods,'Reaping Spiral'),hate,'stance'));
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8');
 assert(page.indexOf('build-engine-v49.js')>=0);
 assert(page.indexOf('build-engine-v49.js')<page.indexOf('build-v50.js'));
 assert(!page.includes('src="build-engine-v37.js"'));
});
