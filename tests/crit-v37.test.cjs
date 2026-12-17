const test=require('node:test'),assert=require('node:assert/strict');
global.window={};require('../dist/build-data-v27.js');require('../dist/crit-modes-v37.js');
const C=require('../dist/crit-engine-v37.js'),E=require('../dist/build-engine-v37.js'),X=require('../dist/build-examples-v37.js');
const D=window.CODEX_BUILD_DATA, M=window.CODEX_CRIT_MODES.modes, eq=en=>D.equipment.find(x=>x.en===en);
const near=(x,v)=>assert(Math.abs(x-v)<1e-8,`${x} ≠ ${v}`);
test('Nataruk reference: 180%, orange 80%, yellow 20%, ×5.28, mean ×8.704, base ×1.84',()=>{
 const e=eq('Nataruk'), m=C.defaultMode(e,M), base=C.modeBase(e,m);
 assert.equal(m.label,'Tir parfait');assert.equal(base.chance,60);assert.equal(base.multiplier,2.4);assert.equal(base.cadence,null);
 const {before,after}=C.calculate({...base,cadence:1},{critChance:200,critDamage:120,fireRate:-40}); // test cadence hypothetical
 near(after.chance,180);near(after.multiplier,5.28);near(after.mean,8.704);near(before.mean,1.84);
 assert.equal(after.tiers[0].tier,1);near(after.tiers[0].probability,.2);
 assert.equal(after.tiers[1].tier,2);near(after.tiers[1].probability,.8);near(after.tiers[1].multiplier,9.56);
 near(after.cadence,.6);near(after.average,7833.6);near(after.dps,4700.16);
});
test('arcane categories stay separate, Riven manually combines with mods and cadence is clamped',()=>{
 const r=C.calculate({chance:20,multiplier:2,damage:50,cadence:5},{critChance:100,critDamage:50,fireRate:-20},{critChance:20,fireRate:-15},[
  {target:'chance',type:'relative',value:30},{target:'chance',type:'flat',value:15},{target:'chance',type:'factor',value:2},
  {target:'multiplier',type:'flat',value:1},{target:'multiplier',type:'factor',value:1.5}
 ]);
 near(r.after.chance,130);near(r.after.multiplier,6);near(r.after.cadence,3.25);
 assert.equal(C.calculate({cadence:5},{fireRate:-180}).after.cadence,0);
});
test('tier 0, exact tier and higher red tiers preserve probability and multiplier',()=>{
 assert.deepEqual(C.distribution(0,2),[{tier:0,probability:1,multiplier:1}]);
 assert.deepEqual(C.distribution(300,3),[{tier:3,probability:1,multiplier:7}]);
 const r=C.distribution(425,2);
 assert.deepEqual(r,[{tier:4,probability:.75,multiplier:5},{tier:5,probability:.25,multiplier:6}]);
});
test('examples are legal, capacity-valid and import Nataruk modes and direct bonuses',()=>{
 for(const x of X.list)assert(X.prepare(E,D,x.key),x.key);
 const x=X.prepare(E,D,'nataruk-dps'),m=C.defaultMode(x.e,M),p=C.inputsFromAtelier(E,x,m);
 assert.equal(p.mods.critChance,200);assert.equal(p.mods.critDamage,120);assert.equal(p.mods.fireRate,-40);
 assert.equal(C.decodeImport(JSON.stringify(p)).mode,'perfect-shot');
 assert.equal(C.calculate(C.modeBase(x.e,m),p.mods).after.chance,180);
 assert.equal(C.decodeImport('{"v":1}'),null);
});
test('mode/attack values stay distinct and missing mode values are not invented',()=>{
 const modes=C.modesFor(eq('Nataruk'),M);
 assert.deepEqual(modes.map(x=>[x.chance,x.multiplier]),[[20,1.8],[50,2.2],[60,2.4]]);
 const s=C.modeBase(eq('Acceltra'), {chance:12});
 assert.equal(s.damage,null);assert.equal(s.multiplier,null);assert.equal(C.calculate(s).after.dps,null);
 const x=X.prepare(E,D,'nikana-critique');
 assert.equal(E.directBonuses(x.slots).critChance,120);
 assert.equal(E.directBonuses(x.slots,{heavy:true}).critChance,240);
});

test('no composite direct DPS from an official generic row with multiple known attacks',()=>{
 const b=C.baseFor(eq('Nataruk'),null,M);assert.equal(b.chance,20);assert.equal(b.damage,null);assert.equal(b.cadence,null);assert.equal(C.calculate(b).after.dps,null);
});
