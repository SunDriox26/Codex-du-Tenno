const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window={};
require('../dist/build-data-v27.js');require('../dist/weapon-damage-v24.js');require('../dist/crit-modes-v37.js');
const E=require('../dist/simulateur-engine-v50.js'),S=require('../dist/slam-engine-v56.js');
const D=window.CODEX_BUILD_DATA,W=window.CODEX_WEAPON_DAMAGE,M=window.CODEX_CRIT_MODES.modes;
const near=(x,v,eps=1e-6)=>assert(Math.abs(x-v)<=eps*Math.max(1,Math.abs(v)),`${x} ≠ ${v}`);
const weapon=en=>D.equipment.find(x=>x.en===en&&x.type==='Arme de mêlée');
const slot=en=>{const mod=D.mods.find(m=>m.en===en);assert(mod,en);return {mod,rank:mod.max,stacks:E.maxStacks(mod)}};
const hate=weapon('Hate'),thrax=E.ENEMIES[0];
const sheet=(over={})=>({
 attack:S.heavySlam(hate.id,W,M),weaponClass:hate.class,comboMax:12,comboStep:20,combo:1,
 slots:[...['Galvanized Steel','Primed Pressure Point','Blood Rush','Seismic Wave'].map(slot),{riven:[{stat:'damage',value:160}]},...['Focus Energy','North Wind','Primed Fever Strike'].map(slot)],
 shards:{violetTau:3,energyOver500:true},strength:349,helminth:'xata',family:'Revenant',
 bonus:{crescendo:true,tenacious:true,hatred:true,anguish:true},
 evo:{chance:10,multiplier:0},enemy:{...thrax,level:9999,steelPath:true},auras:0,factor:1.083,...over
});

test('retrouve le tableur de slam de Nony, au dégât près',()=>{
 const r=S.simulate(sheet());
 near(r.crit.chance,304);near(r.crit.multiplier,12.325);assert.equal(r.combo.effective,12);
 near(r.damageMultiplier,2240585,1e-6);
 near(r.center.min.damage,78364465,1e-6);near(r.center.mean.damage,79379450,1e-6);near(r.center.max.damage,103739092,1e-6);
 near(r.ehp,112202539.52,1e-6);assert.equal(r.sure,false);
 [[1,67777081],[2,50051016],[3,40338526]].forEach(([auras,ehp])=>near(S.simulate(sheet({auras})).ehp,ehp,3e-5));
 assert.equal(S.simulate(sheet({auras:1})).sure,true);
});
test('dégât au bord : 70 % du centre ; portée du slam',()=>{
 const r=S.simulate(sheet({auras:1}));near(r.edge.min.damage,r.center.min.damage*.7);assert.deepEqual(r.radius,{base:9,high:13.5});
 assert.equal(r.sureEdge,false);assert.equal(r.edge.min.hits,2);
 const level=S.maxLevel(sheet({auras:1}),true);assert(level>1&&level<9999);
 assert.equal(S.simulate(sheet({auras:1,enemy:{...thrax,level,steelPath:true}})).sureEdge,true);
 assert.equal(S.simulate(sheet({auras:1,enemy:{...thrax,level:level+1,steelPath:true}})).sureEdge,false);
});
test('bonus cochés : chacun agit à sa place',()=>{
 const b=sheet().bonus,r0=S.simulate(sheet()),w=x=>S.simulate(sheet({bonus:{...b,...x}}));
 near(w({avenger:true}).crit.chance,349);near(w({tenacious:false}).crit.multiplier,11.125);
 const cr=w({crepuscular:true});near(cr.crit.multiplier,15.325);assert.equal(cr.strength,379);
 near(w({fury:true}).multipliers.damage,r0.multipliers.damage+1.8);
 assert.equal(S.simulate(sheet({combo:5,bonus:{...b,crescendo:false}})).combo.effective,5);assert.equal(S.simulate(sheet({combo:5})).combo.effective,12);
 near(w({exposure:true,crescendo:false}).multipliers.elements,4.15+2.4);
 near(w({anguish:false}).multipliers.slam,4.5);
 near(w({magus:true}).crit.multiplier,12.325); // Hate est une faux : sans effet
 near(S.simulate(sheet({weaponClass:'Hammer',bonus:{...b,magus:true}})).crit.multiplier,12.325+7.5);
 near(w({phoenix:true}).body,r0.body); // le slam de Hate est en Explosion : rien de physique
 near(w({dynaChance:true}).crit.chance,304); // il faut Voruna
 const v=S.simulate(sheet({family:'Voruna',strength:200,bonus:{...b,dynaChance:true,dynaDamage:true}}));near(v.crit.chance,404);near(v.crit.multiplier,16.325);
});
test('Warframe et Helminth : valeurs, puissance et exclusions',()=>{
 const x=o=>S.simulate(sheet({strength:200,...o}));
 near(x({helminth:'roar'}).multipliers.faction,1.6);near(x({helminth:null,family:'Rhino',ownActive:true}).multipliers.faction,2);
 near(x({helminth:'eclipse'}).multipliers.final,1.6);near(x({helminth:'nourish'}).multipliers.elements,4.15+.9);
 near(x({helminth:'wrathful'}).crit.chance,504);near(x({family:'Kullervo',ownActive:true,helminth:null}).crit.chance,704);
 near(x({helminth:'xata'}).multipliers.extra,1+.52*1.5);
 assert.equal(x({family:'Rhino',ownActive:true,helminth:'xata'}).multipliers.faction,1);
 assert(!S.helminthPowers('Rhino').includes('roar'));assert(!S.helminthPowers('Ash').includes('dynar'));
 // Revers Toxique : le bonus de faction compte deux fois sur le coup supplémentaire.
 near(x({family:'Saryn',ownActive:true,helminth:'roar'}).multipliers.extra,1+1.2*1.6);
});
test('sans bonus, le moteur de slam donne le même dégât que le simulateur de mêlée, pour toutes les armes',()=>{
 const slots=['Galvanized Steel','Primed Pressure Point','Seismic Wave','Primed Fever Strike','North Wind'].map(slot);let n=0;
 for(const w of D.equipment.filter(x=>x.type==='Arme de mêlée')){
  const attack=S.heavySlam(w.id,W,M);if(!attack)continue;n++;
  const enemy={...thrax,level:200,steelPath:true},c={comboMax:E.comboMax(w),comboStep:E.comboStep(w),combo:5,slots,attack,enemy};
  const s=S.simulate({...c,weaponClass:w.class,bonus:{hatred:true}}),e=E.simulate({...c,nira:1});
  near(s.center.mean.health,e.vsEnemy.average);near(s.crit.chance,e.crit.chance);assert.equal(s.center.mean.hits,e.hits);
 }
 assert(n>200);
});
test('mods d’augmentation : noms du jeu, valeurs et place dans le calcul',()=>{
 for(const [en,a] of Object.entries(S.AUGMENTS)){const m=D.mods.find(m=>m.en===en);assert(m,en);assert.equal(m.name,a.label);assert.equal(m.compat,a.frame)}
 const base=(family,augments,o={})=>S.simulate(sheet({family,strength:200,helminth:null,augments,...o})),off=base('Ash',{});
 near(base('Ash',{'Smoke Shadow':1}).crit.chance,off.crit.chance+40*1.5);
 near(base('Ember',{'Fireball Frenzy':1}).multipliers.elements,off.multipliers.elements+2);
 near(base('Excalibur',{'Furious Javelin':3}).body,off.body*1.9);
 near(base('Titania',{'Beguiling Lantern':1}).body,off.body*3);
 near(base('Inaros',{'Undying Rampage':99}).multipliers.damage,off.multipliers.damage+8);
 near(base('Jade',{'Blazing Glory':50}).multipliers.elements,off.multipliers.elements+2.5);
 near(base('Hydroid',{'Rousing Plunder':1}).multipliers.elements,off.multipliers.elements+5);
 near(base('Ivara',{'Empowered Quiver':1}).crit.multiplier,off.crit.multiplier+off.crit.baseMultiplier*2);
 assert.equal(base('Equinox',{'Peaceful Provocation':1}).strength,230);
 near(base('Trinity',{'Abating Link':1},{strength:100,auras:1}).enemy.armor,2700*.22);assert.equal(base('Mag',{'Fracturing Crush':1}).enemy.armor,0);
 near(base('Rhino',{'Smoke Shadow':1}).body,off.body); // augmentation d'une autre Warframe : ignorée
 near(base('Frost',{'Biting Frost':1}).crit.chance,off.crit.chance); // les Thrax ont de la Garde renforcée
 near(base('Frost',{'Biting Frost':1},{enemy:{...thrax,overguard:0,level:9999}}).crit.chance,off.crit.chance+80);
});
test('meilleur Riven : jets possibles en jeu, au moins aussi bon que tout autre Riven à deux bonus',()=>{
 const C=require('../dist/riven-calcul-v25.js'),input=sheet({auras:1}),t0=performance.now(),b=S.bestRiven(input,4,C);
 assert(performance.now()-t0<1500);assert(b.stats.length>=3&&b.stats.length<=4);assert.equal(b.stats.filter(s=>s.value<0).length,1);
 b.stats.forEach((s,i)=>{const g=E.rivenRange(b.stats,i,C);assert(s.value<=Math.max(g.min,g.max)+.06&&s.value>=Math.min(g.min,g.max)-.06,s.stat)});
 const put=riven=>{const slots=input.slots.slice();slots[4]={riven};return S.simulate({...input,slots}).center.min.damage};
 near(put(b.stats),b.result.center.min.damage);assert(b.result.center.min.damage>=S.simulate(input).center.min.damage);
 for(const two of [['critChance','critDamage'],['damage','slam'],['damage','critDamage'],['heat','toxin']]){
  const l=[...two.map(stat=>({stat,value:1})),{stat:'status',value:-1}],s=l.map((x,i)=>({stat:x.stat,value:E.rivenRange(l,i,C).max}));assert(put(s)<=b.result.center.min.damage*1.001,two.join())}
 assert.equal(S.bestRiven(input,4,null),null);
});
test('comparaison des mods critiques, Riven et Incarnon',()=>{
 const mods=S.usefulMods(D.mods,hate),list=S.compareCrit(sheet(),2,mods);
 assert.deepEqual(list.map(x=>x.mod.en).sort(),['Blood Rush','Gladiator Might']);assert.equal(list.filter(x=>x.current).length,1);
 assert(list.every((x,i)=>!i||x.result.center.min.damage<=list[i-1].result.center.min.damage));
 assert.deepEqual(S.compareCrit(sheet(),0,mods).map(x=>x.mod.en).sort(),['Galvanized Steel','Gladiator Might','Sacrificial Steel']);
 assert(!mods.some(m=>['True Steel','Amalgam Organ Shatter'].includes(m.en)),'mods sans intérêt pour un slam');
 const organ=mods.find(m=>m.en==='Organ Shatter');assert(organ,'Fracas d’Organes au choix');
 const base=sheet(),slots=base.slots.slice();slots[5]=null;const without=S.simulate({...base,slots});slots[5]={mod:organ,rank:organ.max,stacks:0};const withOrgan=S.simulate({...base,slots});
 near(withOrgan.crit.multiplier-without.crit.multiplier,2.5*.9);assert.equal(withOrgan.crit.chance,without.crit.chance);assert(withOrgan.center.min.damage>without.center.min.damage);
 const free=sheet();free.slots[0]=null;const names=(i,x)=>S.compareCrit(x,i,mods).map(c=>c.mod.en);
 assert(names(2,free).includes('Galvanized Steel'));
 assert(!mods.some(m=>m.en==='Condition Overload'),'bonus par statut écarté');
 assert(!S.RIVEN_STATS.includes('range')&&!S.RIVEN_STATS.includes('speed'));
 for(const en of Object.keys(S.INCARNON))if(en!=='Mk1-Bo')assert(weapon(en),en);
});
test('cibles : le Thrax puis un ennemi par faction, calculé sans le facteur Thrax',()=>{
 assert.equal(S.TARGETS[0],thrax);assert.equal(S.targetOf('zariman'),thrax);assert.equal(S.targetOf('neutral'),null);
 assert.equal(new Set(S.TARGETS.map(t=>t.id)).size,S.TARGETS.length);
 for(const f of Object.keys(E.FACTIONS).filter(f=>f!=='neutral')){
  const list=S.TARGETS.filter(t=>t.faction===f),t=S.targetOf(f);assert(t,f);assert(list.every(x=>x.health<=t.health),f);
  const r=S.simulate(sheet({enemy:{...t,level:9999,steelPath:true}}));
  assert(r.ehp>0&&Number.isFinite(r.center.min.share),f);assert.equal(r.multipliers.factor,f==='zariman'?S.THRAX_FACTOR:1,f);
  near(S.simulate(sheet({enemy:{...t,level:t.baseLevel}})).enemy.health,t.health);
 }
});
test('la page charge ses fichiers et possède les éléments utilisés',()=>{
 const dist=path.join(__dirname,'../dist'),html=fs.readFileSync(path.join(dist,'slam.html'),'utf8'),js=fs.readFileSync(path.join(dist,'slam-v58.js'),'utf8');
 for(const f of ['build-data-v27.js','weapon-damage-v24.js','crit-modes-v37.js','riven-calcul-v25.js','simulateur-engine-v50.js','slam-engine-v56.js','slam-v58.js','slam-v54.css','simulateur-v53.css','mod-art-v50.js','mod-card-v51.js','build-picker-v55.js','sim-mod-tools-v52.js','sim-builds-v53.js'])assert(html.includes('"'+f+'"')&&fs.existsSync(path.join(dist,f)),f);
 for(const [,id] of js.matchAll(/\$\('([\w-]+)'\)/g))assert(html.includes('id="'+id+'"'),id);
 assert(html.includes('href="/simulateur"'));assert(fs.readFileSync(path.join(dist,'simulateur.html'),'utf8').includes('href="/slam"'));
});
test('choix d’un mod : même recherche, même filtre et même tri dans les deux simulateurs',()=>{
 const run=require('node:vm').runInNewContext,win={CodexModPicker:require('../dist/build-picker-v55.js'),CodexModCard:{rarity:()=>'',polIcon:()=>''}};
 run(fs.readFileSync(path.join(__dirname,'../dist/sim-mod-tools-v52.js'),'utf8'),{window:win,document:{}});
 const T=win.CodexModTools,mods=S.usefulMods(T.released(D.mods),hate),en=l=>l.map(m=>m.en);
 const crit=en(T.filter(mods,{query:'chance critique'}));assert(['Galvanized Steel','Sacrificial Steel','Blood Rush'].every(n=>crit.includes(n))&&!crit.includes('Seismic Wave'));
 assert(T.filter(mods,{pol:'umbra'}).every(m=>m.pol==='umbra'));
 const back=mods.slice().reverse();assert.deepEqual(en(T.filter(back,{sort:'use'})),en(back),'ordre conseillé gardé');
 assert.notDeepEqual(en(T.filter(back,{sort:'name'})),en(back));
 const drain=T.filter(mods,{sort:'drain'}).map(m=>m.drain+m.max);assert(drain.every((x,i)=>!i||x<=drain[i-1]));
 require('../dist/mod-art-v50.js');win.CODEX_MOD_ART=window.CODEX_MOD_ART;
 for(const m of D.mods.filter(m=>['MELEE','STANCE'].includes(m.type)))assert(T.art(m).startsWith('https://cdn.warframestat.us/img/'),'illustration absente : '+m.name);
 for(const page of ['slam','simulateur']){const h=fs.readFileSync(path.join(__dirname,'../dist/'+page+'.html'),'utf8');for(const f of ['build-picker-v55.js','mod-card-v51.js','sim-mod-tools-v52.js'])assert(h.includes('"'+f+'"'),page+' '+f);
  assert(h.indexOf('build-picker-v55.js')<h.indexOf('sim-mod-tools-v52.js'))}
});

test('mes builds : enregistrer, mettre à jour, noms libres, recherche et données abîmées',()=>{
 const B=require('../dist/sim-builds-v53.js'),b=(id,name,x=1)=>({id,name,at:1,info:'Dégât sûr 78 · Thrax Centurion',data:{x}});
 let l=B.upsert(B.upsert([],b('a','Hate')),b('b','Révenant slam'));assert.deepEqual(l.map(x=>x.id),['b','a']);
 l=B.upsert(l,b('c','hate',2));assert.equal(l.length,2);assert.equal(l[0].id,'a');assert.equal(l[0].data.x,2);
 assert.equal(B.freeName(l,'Hate'),'Hate (2)');assert.equal(B.freeName(l,''),'Mon build');assert(B.freeName(B.upsert([],b('z','x'.repeat(60))),'x'.repeat(60)).length<=60);
 assert.deepEqual(B.search(l,'revenant thrax').map(x=>x.id),['b']);assert.equal(B.search(l,'').length,2);
 assert.deepEqual(B.parse('pas du json'),[]);assert.deepEqual(B.parse('{}'),[]);assert.equal(B.parse('[null,{"name":"A"},{"name":"B","data":{}}]').length,1);
 assert.deepEqual(B.parse(JSON.stringify(l)),l);
 for(const page of ['slam','simulateur']){const h=fs.readFileSync(path.join(__dirname,'../dist/'+page+'.html'),'utf8');assert(h.includes('id="mes-builds"')&&h.indexOf('sim-builds-v53.js')<h.indexOf(page==='slam'?'slam-v58.js"':'simulateur-v53.js"')&&h.includes('sim-builds-v53.js'),page)}
});
