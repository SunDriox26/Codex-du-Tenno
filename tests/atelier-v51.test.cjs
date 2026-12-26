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
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v51.js'),'utf8');
 for(const [,id] of js.matchAll(/(?:\$|on)\('(build-[\w-]+)'/g))assert(page.includes('id="'+id+'"'),id);
});
test('chaque mod a une illustration et une rareté connues',()=>{
 const w={};vm.runInNewContext(fs.readFileSync(path.join(dist,'mod-art-v50.js'),'utf8'),{window:w});
 for(const m of D.mods){const a=w.CODEX_MOD_ART[m.id];assert(a?.[0],m.en);assert('curl'.includes(a[1]),m.en)}
});
const Lw={};vm.runInNewContext(fs.readFileSync(path.join(dist,'companions-v51.js'),'utf8'),{window:Lw});
const C2=Lw.CODEX_COMPANIONS,L=require('../dist/build-loadout-v51.js')(E),all={equipment:[...D.equipment,...C2.equipment],mods:[...D.mods,...C2.mods],arcanes:D.arcanes};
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
