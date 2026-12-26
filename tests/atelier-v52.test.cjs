const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('../dist/build-engine-v49.js'),S=require('../dist/build-stats-v51.js'),C=require('../dist/mod-card-v51.js');
const dist=path.join(__dirname,'../dist'),window={};
vm.runInNewContext(fs.readFileSync(path.join(dist,'build-data-v27.js'),'utf8'),{window});
const D=window.CODEX_BUILD_DATA,eq=en=>D.equipment.find(x=>x.en===en),mod=en=>{const m=D.mods.find(x=>x.en===en);assert(m,en);return m};
const slots=(...names)=>names.map((en,i)=>({key:'m'+i,mod:mod(en),rank:mod(en).max}));
const stats=(en,s=[],shards=[])=>Object.fromEntries(S.frameStats(eq(en),s,E.shardTotals(shards)).map(x=>[x.key,x]));

test('énergie : exemples du wiki pour Volt Prime (rang 30, mods puis fragment à plat)',()=>{
 assert.equal(stats('Volt Prime').power.base,300);
 assert.equal(stats('Volt Prime',slots('Flow')).power.value,600);
 assert.equal(stats('Volt Prime',slots('Primed Flow')).power.value,855);
 assert.equal(stats('Volt Prime',slots('Primed Flow'),[{color:'blue',effect:'energy',tau:true}]).power.value,930);
});
test('santé, armure et boucliers bougent avec les mods, y compris au rang choisi',()=>{
 const r=stats('Rhino',slots('Vitality','Steel Fiber'));
 assert.equal(r.health.base,370);assert.equal(r.health.value,740);assert.equal(r.armor.value,480);assert.equal(r.shield.value,555);
 assert.equal(stats('Rhino',[{key:'m0',mod:mod('Vitality'),rank:0}]).health.value<740,true);
 assert(stats('Rhino',slots('Catalyzing Shields')).shield.value<555);
});
test('les Warframes sans boucliers ou sans énergie n’affichent pas la ligne',()=>{
 assert.equal(stats('Inaros').shield,undefined);assert.equal(stats('Hildryn').power,undefined);assert(stats('Kullervo').armor.base>eq('Kullervo').base.armor);
});
test('un malus subi par les ennemis ne touche pas la Warframe',()=>{
 for(const en of ['Corrosive Projection','Shield Disruption'])assert.deepEqual(S.bonuses(slots(en)),S.bonuses([]));
});
test('toutes les exceptions de rang visent une Warframe des données',()=>{for(const en of Object.keys(S.RANK))assert(eq(en),en)});
test('chaque arcane a un effet lisible, sans ligne en double',()=>{
 for(const a of D.arcanes){const l=C.lines(a,a.max);assert(l.length,a.name);assert.equal(new Set(l).size,l.length)}
});
test('la carte échappe les textes et affiche coût, rang et effets',()=>{
 const h=C.zoom({...mod('Vitality'),name:'<b>x</b>'},{rank:3});
 assert(!h.includes('<b>x'));assert.match(h,/rang 3\/10/);assert.equal((h.match(/class="on"/g)||[]).length,3);
});
test('tous les identifiants utilisés par l’Atelier existent dans la page',()=>{
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v52.js'),'utf8');
 for(const [,id] of js.matchAll(/(?:\$|on)\('(build-[\w-]+)'/g))assert(page.includes('id="'+id+'"'),id);
});
test('chaque mod a une illustration et une rareté connues',()=>{
 const w={};vm.runInNewContext(fs.readFileSync(path.join(dist,'mod-art-v50.js'),'utf8'),{window:w});
 for(const m of D.mods){const a=w.CODEX_MOD_ART[m.id];assert(a?.[0],m.en);assert('curl'.includes(a[1]),m.en)}
});
const Lw={};vm.runInNewContext(fs.readFileSync(path.join(dist,'companions-v51.js'),'utf8'),{window:Lw});
const C2=Lw.CODEX_COMPANIONS,RB=require('../dist/riven-build-v52.js'),L=require('../dist/build-loadout-v52.js')(E,RB),all={equipment:[...D.equipment,...C2.equipment],mods:[...D.mods,...C2.mods],arcanes:D.arcanes};
const comp=en=>{const e=C2.equipment.find(x=>x.en===en);assert(e,en);return e},cmod=en=>{const m=C2.mods.find(x=>x.en===en);assert(m,en);return m};
test('compagnons : données complètes, 10 emplacements, identifiants uniques',()=>{
 assert.equal(new Set(all.equipment.map(e=>e.id)).size,all.equipment.length);assert.equal(new Set(all.mods.map(m=>m.id)).size,all.mods.length);
 for(const e of C2.equipment)assert.equal(L.slotsFor(e).length,10,e.en);
 for(const m of C2.mods){assert.equal(m.levels.length,m.max+1,m.en);assert(!/<|\bundefined\b/.test(JSON.stringify(m.levels)),m.en)}
});
test('compagnons : robotique, bête et préceptes propres à l’espèce',()=>{
 const ok=(m,e)=>L.compatible(cmod(m),comp(e),'mod');
 assert(ok('Ammo Case','Carrier Prime'));assert(!ok('Ammo Case','Helios'));assert(ok('Guardian','Nychus Moa'));assert(!ok('Guardian','Smeeta Kavat'));
 assert(ok('Fetch','Smeeta Kavat'));assert(!ok('Fetch','Carrier'));assert(ok('Charm','Smeeta Kavat'));assert(!ok('Charm','Vasca Kavat'));
 for(const m of C2.mods)assert(C2.equipment.some(e=>L.compatible(m,e,'mod')),m.en);
 assert(!L.compatible(mod('Vitality'),comp('Carrier'),'mod'));assert(!L.compatible(cmod('Fetch'),eq('Rhino'),'mod'));
});
test('compagnons : les mods comptent sur la santé, sans gain de rang',()=>{
 const e=comp('Carrier Prime'),m=cmod('Enhanced Vitality'),r=S.frameStats(e,[{mod:m,rank:m.max}]);
 assert.equal(r[0].base,650);assert.equal(r[0].value,2275);assert.deepEqual(S.frameStats(comp('Para Moa'),[]),[]);
});
test('build complet : aller-retour de sauvegarde sans perte',()=>{
 const f=L.blank(eq('Rhino')),w=L.blank(eq('Acceltra Prime')),c=L.blank(comp('Carrier'));
 Object.assign(f.slots.find(s=>s.key==='m0'),{mod:mod('Vitality'),rank:7,pol:'omni'});f.arcs[0].arc=D.arcanes.find(a=>a.en==='Arcane Energize');f.arcs[0].rank=3;f.shards[2]={color:'red',effect:'strength',tau:true};
 w.slots[0].mod={id:'custom-riven',group:'custom-riven',custom:true,name:'Mon Riven',type:'PRIMARY',pol:'naramon',max:8,drain:14,levels:Array.from({length:9},()=>['+100% de Dégâts'])};w.slots[0].rank=8;
 c.slots[9].mod=cmod('Ammo Case');c.slots[9].rank=2;
 const saved=JSON.parse(JSON.stringify(L.pack({Warframe:f,'Arme principale':w,Compagnon:c}))),r=L.unpack(saved,all);
 assert.equal(r.dropped,0);assert.deepEqual(JSON.parse(JSON.stringify(L.pack(r.loadout))),{...saved,'Arme principale':{...saved['Arme principale'],s:[['m0',saved['Arme principale'].s[0][1],{...saved['Arme principale'].s[0][2],compat:'Acceltra Prime'},8]]}});
});
test('sauvegarde abîmée ou périmée : ignorée sans erreur',()=>{
 for(const bad of [null,{},[],'x',{Warframe:null},{Warframe:{e:'absent'}},{Warframe:{e:eq('Rhino').id,s:[['m0','zzz','absent',99],null,['nope','','x',1]],a:'x',h:[['red','faux',1]]}}])assert.doesNotThrow(()=>L.unpack(bad,all));
 const r=L.unpack({Warframe:{e:eq('Rhino').id,s:[['m0','',mod('Serration').id,5]]}},all);assert.equal(r.loadout.Warframe.slots[1].mod,null);assert.equal(r.dropped,1);
});

const hate=eq('Hate'),braton=eq('Braton'),riven=(e,raw)=>RB.toMod(RB.normalize(raw,e).spec,e,E.TYPE[e.type]);
test('Riven libre : chaque valeur reste entre le minimum et le maximum de riven-calcul',()=>{
 const n=RB.normalize({layout:'31',rank:8,lines:[{id:'crit',value:9999},{id:'critd',value:-50},{id:'slam',value:130},{id:'finisher',value:0}]},hate);
 assert.equal(n.complete,true);
 n.spec.lines.forEach((line,i)=>{const r=RB.R.range(line.id,4,'31',8,i===3);assert(line.value>=r.min-.05&&line.value<=r.max+.05,line.id)});
 assert.equal(n.spec.lines[0].value,RB.bounds(n.spec,0).max);assert.equal(n.spec.lines[1].value,RB.bounds(n.spec,1).min);assert.equal(n.spec.lines[2].value,130);assert(n.spec.lines[3].value<0);
});
test('Riven libre : pas de doublon, un seul trait connecté, traits réservés à leur famille',()=>{
 const n=RB.normalize({layout:'30',lines:[{id:'crit',value:1},{id:'crit',value:1},{id:'multi',value:1}]},hate);
 assert.deepEqual(n.spec.lines.map(x=>x.id),['crit','','']);assert.equal(n.complete,false);
 const two=RB.normalize({layout:'30',lines:[{id:'slam',value:1},{id:'heavyDmg',value:1},{id:'range',value:1}]},hate);
 assert.deepEqual(two.spec.lines.map(x=>x.id),['slam','','range']);
 assert.deepEqual(RB.familiesFor(braton),[0,1]);assert.deepEqual(RB.familiesFor(eq('Rhino')),[]);assert.equal(RB.normalize({},eq('Rhino')),null);
 assert(!RB.options(RB.normalize({layout:'21'},hate).spec,2).some(s=>s.id==='damage'),'pas de malus de dégâts en mêlée');
});
test('Riven libre : changer de rang ou de configuration garde la qualité du jet',()=>{
 let s=RB.normalize({layout:'31',rank:8,lines:[{id:'crit',value:9999},{id:'critd',value:0},{id:'slam',value:0},{id:'finisher',value:-9999}]},hate).spec;
 s=RB.reshape(s,{rank:3});assert.equal(RB.quality(s.lines[0].value,RB.bounds(s,0)),100);assert.equal(RB.quality(s.lines[1].value,RB.bounds(s,1)),0);
 s=RB.reshape(s,{layout:'21'});assert.deepEqual(s.lines.map(x=>x.id),['crit','critd','finisher']);assert.equal(s.lines[0].value,RB.bounds(s,0).max);assert.equal(RB.quality(s.lines[2].value,RB.bounds(s,2)),0);
 s=RB.reshape(s,{layout:'30'});assert.deepEqual(s.lines.map(x=>x.id),['crit','critd','']);
});
test('Riven libre : coût, texte de la carte et bonus transmis au calcul',()=>{
 const m=riven(hate,{name:'Hate Critacan',pol:'naramon',layout:'21',rank:8,lines:[{id:'crit',value:250},{id:'critd',value:125},{id:'finisher',value:-60}]});
 assert.equal(m.drain,18);assert.equal(m.max,8);assert.equal(riven(hate,{rank:0}).drain,10);
 assert.deepEqual(C.lines(m,8),['+250,0 % Chance de critique','+125,0 % Dégâts critiques',RB.text(m.riven.lines[2])]);assert.equal(C.rarity(m),'riven');
 assert.deepEqual(RB.bonuses(m).bonuses,{critChance:250,critDamage:125});assert.deepEqual(RB.bonuses(m,{heavy:true}).bonuses,{critChance:500,critDamage:125});assert.deepEqual(RB.bonuses(m).skipped,['Dégâts de Coup de grâce']);
 const s=L.blank(hate).slots.filter(x=>x.kind==='mod');s[0].mod=m;s[0].rank=8;s[0].pol='naramon';
 assert.equal(E.drain(m,8,'naramon'),9);assert(E.conflict(riven(hate,{}),s,'m1'),'un seul Riven par arme');assert(!E.conflict(riven(hate,{}),s,s[0].key));
 const X=require('../dist/crit-engine-v37.js'),r=X.calculate({chance:30,multiplier:2.5},{},RB.bonuses(m).bonuses);
 assert.equal(Math.round(r.after.chance),105);assert.equal(r.after.multiplier,5.625);
});
test('Riven libre : sauvegarde compacte, relue et remise dans les bornes ; ancien Riven texte toujours lu',()=>{
 const w=L.blank(hate),m=riven(hate,{layout:'20',rank:5,pol:'vazarin',lines:[{id:'crit',value:150},{id:'range',value:1}]});w.slots.find(s=>s.key==='m0').mod=m;w.slots.find(s=>s.key==='m0').rank=5;
 const saved=JSON.parse(JSON.stringify(L.pack({'Arme de mêlée':w}))),ref=saved['Arme de mêlée'].s[0][2];
 assert.deepEqual(Object.keys(ref),['custom','name','pol','riven']);
 const back=L.unpack(saved,all).loadout['Arme de mêlée'].slots.find(s=>s.key==='m0');assert.deepEqual(back.mod,m);assert.equal(back.rank,5);
 ref.riven.t[0][1]=1e9;ref.riven.r=99;const fixed=L.unpack(saved,all).loadout['Arme de mêlée'].slots.find(s=>s.key==='m0').mod;
 assert.equal(fixed.riven.rank,8);assert.equal(fixed.riven.lines[0].value,RB.bounds(fixed.riven,0).max);
 const old=L.unpack({'Arme de mêlée':{e:hate.id,s:[['m0','',{custom:true,name:'Vieux',pol:'zenurik',max:8,drain:14,levels:Array.from({length:9},()=>['texte'])},8]]}},all).loadout['Arme de mêlée'].slots.find(s=>s.key==='m0').mod;
 assert.equal(old.name,'Vieux');assert.equal(old.riven,undefined);assert.equal(old.drain,14);
});
test('page : l’éditeur de Riven est branché et ses scripts chargés avant l’Atelier',()=>{
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8');
 for(const id of ['build-riven','build-riven-open','build-riven-lines','build-riven-preview','build-riven-layout','build-riven-rank'])assert(page.includes('id="'+id+'"'),id);
 assert(page.indexOf('riven-calcul-v25.js')<page.indexOf('riven-build-v52.js')&&page.indexOf('riven-build-v52.js')<page.indexOf('build-loadout-v52.js'));
 assert(!page.includes('build-riven-effect'));
});
