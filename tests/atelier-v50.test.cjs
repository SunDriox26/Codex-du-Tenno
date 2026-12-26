const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('../dist/build-engine-v49.js'),S=require('../dist/build-stats-v50.js'),C=require('../dist/mod-card-v50.js');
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
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v50.js'),'utf8');
 for(const [,id] of js.matchAll(/(?:\$|on)\('(build-[\w-]+)'/g))assert(page.includes('id="'+id+'"'),id);
});
test('chaque mod a une illustration et une rareté connues',()=>{
 const w={};vm.runInNewContext(fs.readFileSync(path.join(dist,'mod-art-v50.js'),'utf8'),{window:w});
 for(const m of D.mods){const a=w.CODEX_MOD_ART[m.id];assert(a?.[0],m.en);assert('curl'.includes(a[1]),m.en)}
});
