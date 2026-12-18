const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window={};
require('../dist/build-data-v27.js');require('../dist/weapon-damage-v24.js');require('../dist/crit-modes-v37.js');require('../dist/crit-arsenal-v37.js');
const S=require('../dist/simulateur-engine-v47.js');
const near=(x,v,eps=1e-6)=>assert(Math.abs(x-v)<eps,`${x} ≠ ${v}`);
const D=window.CODEX_BUILD_DATA,W=window.CODEX_WEAPON_DAMAGE,M=window.CODEX_CRIT_MODES.modes,A=window.CODEX_CRIT_ARSENAL;

test('chaque mod du simulateur reprend la valeur au rang max des données du Codex',()=>{
 const num=s=>Number(String(s).replace(',','.'));
 for(const m of S.MODS){
  const d=D.mods.find(x=>x.en===m.en);assert(d,m.en+' absent des données');
  const text=d.levels.at(-1).join(' ');
  const values=[...text.matchAll(/([+-]\d+(?:[.,]\d+)?)%/g)].map(x=>Math.abs(num(x[1])));
  const expected=[m.damage,m.perStatus,m.heavyDamage,m.critDamage,m.critChance,m.bloodRush,m.weeping,m.status,m.speed,m.slam,...Object.values(m.elem||{}),...Object.values(m.phys||{})].filter(v=>v!=null);
  for(const v of expected)assert(values.includes(Math.abs(v)),`${m.en} : ${v} introuvable dans « ${text} »`);
 }
});

test('combinaisons élémentaires dans l’ordre des mods',()=>{
 assert.deepEqual(S.combineElements(['cold','electricity'],{cold:1,electricity:2}),{magnetic:3});
 assert.deepEqual(S.combineElements(['heat','toxin','cold'],{heat:1,toxin:1,cold:5}),{gas:2,cold:5});
 assert.deepEqual(S.combineElements(['toxin','toxin','cold'],{toxin:2,cold:1}),{viral:3});
});

test('Gram Prime, attaque normale : dégâts, critique et paliers',()=>{
 const g=A.find(x=>x.en==='Gram Prime');const at=S.attacksFor(g.id,W,M);
 assert.deepEqual(at.map(a=>[a.slam,a.heavy]),[[false,false],[true,false],[true,true]]);
 const r=S.simulate({attack:at[0],cadence:1,mods:['primed-pressure-point','organ-shatter','blood-rush'],combo:12,enemy:{faction:'neutral',health:1}});
 near(r.base.total,300);near(r.hit.nonCrit,300*2.65);
 near(r.crit.chance,32*(1+0.4*11));near(r.crit.multiplier,2.6*1.9);
 assert.equal(r.crit.maxTier,2);near(r.crit.mean,1+1.728*(2.6*1.9-1));
});

test('frappe au sol : Onde Sismique et bonus de Warframe s’additionnent, uniquement au sol',()=>{
 const g=A.find(x=>x.en==='Gram Prime');const [normal,slam,heavySlam]=S.attacksFor(g.id,W,M);
 const base={mods:['seismic-wave'],slamBonus:300,enemy:{faction:'neutral',health:1}};
 near(S.simulate({...base,attack:slam}).hit.nonCrit,600*6);
 near(S.simulate({...base,attack:normal}).hit.nonCrit,300);
 near(S.simulate({...base,attack:slam,falloff:1}).hit.nonCrit,600*6*0.5);
 near(S.simulate({...base,attack:heavySlam,combo:4,falloff:1}).hit.nonCrit,900*6*4*0.7);
});

test('fragments d’Archonte : violet doublé au-delà de 500 d’énergie',()=>{
 near(S.shardCritDamage({violet:5}).total,125);
 near(S.shardCritDamage({violet:5,energyOver500:true}).total,250);
 near(S.shardCritDamage({violetTau:2,red:1}).total,100);
});

test('ennemi : faction, armure plafonnée et réduction',()=>{
 near(S.armorDR(2700),0.9);near(S.armorDR(675),0.45);assert.equal(S.armorDR(0),0);
 const e=S.enemyStats({faction:'grineer',level:1,baseLevel:1,health:300,armor:500});
 near(e.health,300);near(e.armor,500);
 assert.equal(S.enemyStats({faction:'grineer',level:200,health:300,armor:500}).armor,2700);
 assert(S.enemyStats({level:100,health:300}).health>S.enemyStats({level:50,health:300}).health);
 near(S.enemyStats({level:1,health:300,steelPath:true}).health,750);
 const r=S.simulate({attack:{damage:{impact:100,slash:100},chance:0,multiplier:1},enemy:{faction:'grineer',health:1000,armor:0}});
 near(r.vsEnemy.nonCrit,250);assert.equal(r.hits,4);
});

test('la page charge ses scripts et le simulateur figure dans les outils',()=>{
 const html=fs.readFileSync(path.join(__dirname,'../dist/simulateur.html'),'utf8');
 for(const f of ['simulateur-engine-v47.js','crit-modes-v37.js','crit-arsenal-v37.js','weapon-damage-v24.js','simulateur-v47.js','simulateur-v47.css'])
  assert(html.includes(f),f);
 assert(fs.readFileSync(path.join(__dirname,'../dist/outils.html'),'utf8').includes('href="simulateur.html"'));
});

test('le script d’interface ne casse pas sans page',()=>{
 assert.doesNotThrow(()=>{delete require.cache[require.resolve('../dist/simulateur-v47.js')];require('../dist/simulateur-v47.js')});
});
