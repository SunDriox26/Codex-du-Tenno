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
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v56.js'),'utf8');
 for(const [,id] of js.matchAll(/(?:\$|on)\('(build-[\w-]+)'/g))assert(page.includes('id="'+id+'"'),id);
});
test('chaque mod a une illustration et une rareté connues',()=>{
 const w={};vm.runInNewContext(fs.readFileSync(path.join(dist,'mod-art-v50.js'),'utf8'),{window:w});
 for(const m of D.mods){const a=w.CODEX_MOD_ART[m.id];assert(a?.[0],m.en);assert('curl'.includes(a[1]),m.en)}
});
const Lw={};vm.runInNewContext(fs.readFileSync(path.join(dist,'companions-v51.js'),'utf8'),{window:Lw});
const C2=Lw.CODEX_COMPANIONS,RB=require('../dist/riven-build-v52.js'),AB=require('../dist/build-abilities-v53.js'),L=require('../dist/build-loadout-v56.js')(E,RB,AB),all={equipment:[...D.equipment,...C2.equipment],mods:[...D.mods,...C2.mods],arcanes:D.arcanes};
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
 assert(page.indexOf('riven-calcul-v25.js')<page.indexOf('riven-build-v52.js')&&page.indexOf('riven-build-v52.js')<page.indexOf('build-loadout-v56.js'));
 assert(!page.includes('build-riven-effect'));
});

const Aw={};vm.runInNewContext(fs.readFileSync(path.join(dist,'abilities-v53.js'),'utf8'),{window:Aw});const AD=Aw.CODEX_ABILITIES,allA={...all,abilities:AD};
test('pouvoirs : chaque Warframe a ses pouvoirs en français, dans l’ordre du jeu',()=>{
 const frames=D.equipment.filter(e=>e.type==='Warframe'),none=frames.filter(e=>!AB.forFrame(AD,e).length).map(e=>e.en);
 assert.deepEqual([...none],['Brysko']);
 assert.deepEqual([...AB.forFrame(AD,eq('Ember')).map(x=>x.ability.n)],['Boule de Feu','Immolation','Souffle de Feu','Inferno']);
 assert.equal(AB.forFrame(AD,eq('Ember Prime')).map(x=>x.key).join(),AB.forFrame(AD,eq('Ember')).map(x=>x.key).join());
 for(const a of Object.values(AD.abilities)){assert(a.n&&typeof a.c==='number',a.n);for(const k of ['s','t','r'])for(const l of a[k]||[]){assert(l[1].every(Number.isFinite),a.n);assert(!/[<{|]/.test(l[3]),a.n+' '+l[3])}}
});
test('pouvoirs : valeurs recalculées avec la puissance, la durée, la portée et l’efficacité',()=>{
 const v=AB.view(AD.abilities.FireBall,{strength:230,duration:50,range:145,efficiency:130}),g=Object.fromEntries(v.groups.map(x=>[x.stat,x]));
 assert.deepEqual(g.strength.lines[0],{base:'800',value:'1\u202f840',label:'dégâts de Feu à l\'impact'});assert.equal(g.duration.lines[0].value,'0,75\u00a0s');assert.equal(g.range.lines[0].value,'4,35\u00a0m');assert.equal(g.duration.dir,-1);
 assert.deepEqual(v.cost,{base:25,value:17.5,dir:1});assert.equal(AB.cost(100,175),25);assert.equal(AB.cost(100,300),25);assert.equal(AB.cost(100,40),160);
 const same=AB.view(AD.abilities.RhinoRoar,{strength:100,duration:100,range:100,efficiency:100});assert.equal(same.cost.dir,0);assert.equal(same.groups[0].lines[0].value,'50\u00a0%');
});
test('Helminth : un seul pouvoir remplacé, jamais par un pouvoir de la même Warframe',()=>{
 const ember=eq('Ember'),rhino=eq('Rhino Prime'),opts=AB.options(AD,ember);
 assert(opts.some(o=>o.id==='RhinoRoar')&&opts.some(o=>o.en==='Helminth'));assert(opts.every(o=>o.ability.h&&o.ability.f!=='Ember'));
 assert(!AB.options(AD,rhino).some(o=>o.id==='RhinoRoar'));
 const shown=AB.forFrame(AD,ember,{slot:2,key:'RhinoRoar'});assert.deepEqual([...shown.map(x=>x.ability.n)],['Boule de Feu','Immolation','Rugissement','Inferno']);assert.equal(shown[2].replaced.n,'Souffle de Feu');
 assert.equal(AB.clean(AD,rhino,{slot:0,key:'RhinoRoar'}),null);assert.equal(AB.clean(AD,ember,{slot:7,key:'RhinoRoar'}),null);assert.equal(AB.clean(AD,ember,{slot:1,key:'FireBall'}),null);assert.equal(AB.clean(AD,ember,{slot:1,key:'__proto__'}),null);
});
test('Helminth : gardé dans la sauvegarde, retiré s’il n’est plus valable',()=>{
 const f=L.blank(eq('Ember'));f.helminth={slot:2,key:'RhinoRoar'};assert(L.touched(f));
 const saved=JSON.parse(JSON.stringify(L.pack({Warframe:f})));assert.deepEqual(saved.Warframe.p,[2,'RhinoRoar']);
 assert.deepEqual(L.unpack(saved,allA).loadout.Warframe.helminth,{slot:2,key:'RhinoRoar'});
 saved.Warframe.p=[2,'FireBall'];const r=L.unpack(saved,allA);assert.equal(r.loadout.Warframe.helminth,null);assert.equal(r.dropped,1);
 assert.equal(L.unpack(JSON.parse(JSON.stringify(L.pack({Warframe:L.blank(eq('Ember'))}))),allA).loadout.Warframe.helminth,null);
});
test('page : la section Pouvoirs et ses scripts sont branchés',()=>{
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v56.js'),'utf8');
 assert(page.includes('id="build-abilities"'));assert(page.includes('id="build-side-abilities"'));assert(Object.values(AD.abilities).every(x=>/^[\w.-]+\.png$/.test(x.i)));assert(page.indexOf('build-abilities-v53.js')<page.indexOf('build-loadout-v56.js'));assert(js.includes("'abilities-v53.js'"));
});

test('Choisir un mod : recherche par effet, polarité, tri et mods absents du jeu',()=>{
 const P=require('../dist/build-picker-v55.js'),art={};vm.runInNewContext(fs.readFileSync(path.join(dist,'mod-art-v50.js'),'utf8'),{window:art});
 const rarity=m=>art.CODEX_MOD_ART[m.id]?.[1]||'',frame=P.released(all.mods).filter(m=>m.type==='WARFRAME'&&m.compat==='WARFRAME');
 // « puissance » trouve Intensité par son effet, et les noms qui correspondent passent devant.
 const r=P.filter(frame,{q:'puissance',rarity}).map(m=>m.en);
 assert(r.includes('Intensify')&&r.includes('Blind Rage')&&r.includes('Transient Fortitude'));
 assert(r.indexOf('Power Drift')<r.indexOf('Intensify'),'nom avant effet');
 assert(P.byEffect(frame,'puissance')>0&&P.byEffect(frame,'')===0);
 assert.equal(P.filter(frame,{q:'PUISSANCE de pouvoir'}).length,P.filter(frame,{q:'puissance  pouvoir'}).length);
 assert(P.filter(frame,{q:'ability strength'}).some(m=>m.en==='Intensify'),'effet en anglais');
 assert.equal(P.filter(frame,{q:'zzzz'}).length,0);
 // Polarité : seules celles présentes, dans l'ordre du jeu, et le filtre ne garde qu'elle.
 const pols=P.polarities(frame);assert.deepEqual([...pols],P.POLS.filter(p=>pols.includes(p)));assert(pols.includes('naramon')&&pols.includes('vazarin'));
 const nar=P.filter(frame,{pol:'naramon'});assert(nar.length&&nar.every(m=>m.pol==='naramon'));
 assert(P.filter(frame,{q:'puissance',pol:'madurai'}).every(m=>m.pol==='madurai'));
 // Tris.
 const names=P.filter(frame).map(m=>m.name);assert.deepEqual(names,[...names].sort((a,b)=>a.localeCompare(b,'fr')));
 const dr=P.filter(frame,{sort:'drain'}).map(m=>m.drain+m.max);assert(dr.every((v,i)=>!i||dr[i-1]>=v));
 const rk=P.filter(frame,{sort:'rank'}).map(m=>m.max);assert(rk.every((v,i)=>!i||rk[i-1]>=v));
 const po=P.filter(frame,{sort:'pol'}).map(m=>P.POLS.indexOf(m.pol));assert(po.every((v,i)=>!i||po[i-1]<=v));
 const ra=P.filter(frame,{sort:'rarity',rarity}).map(rarity);assert.equal(ra[0],'l');assert(ra.indexOf('c')>ra.lastIndexOf('r'));
 assert.equal(P.filter(frame,{sort:'inconnu'}).length,frame.length);
 // Mods qui n'existent pas en jeu.
 for(const en of P.ABSENT)assert(!P.released(all.mods.concat(C2.mods)).some(m=>m.en===en),en);
 assert(all.mods.some(m=>m.en==='Primed Fast Deflection'),'les données de base ne sont pas modifiées');
 assert(P.released(all.mods).some(m=>m.en==='Primed Chamber')&&P.released(all.mods).some(m=>m.en==='Fast Deflection'));
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v56.js'),'utf8');
 assert(page.indexOf('build-picker-v55.js')<page.indexOf('build-v56.js'));
 for(const id of ['build-picker-quick','build-picker-pols','build-picker-sort'])assert(page.includes('id="'+id+'"')&&js.includes("'"+id+"'"),id);
 assert(js.includes('P.released(data.mods)'));
});

test('Déplacer un mod : échange, rang qui suit, emplacements refusés',()=>{
 const P=require('../dist/build-picker-v55.js'),fits=(m,s)=>!s.locked&&(m.only?m.only===s.kind:s.kind==='mod'||s.kind==='exilus'&&m.exilus);
 const A={id:'a'},B={id:'b'},X={id:'x',exilus:true},mk=()=>[{key:'1',kind:'mod',pol:'madurai',mod:A,rank:3},{key:'2',kind:'mod',pol:'',mod:B,rank:5},{key:'3',kind:'mod',pol:'',mod:null,rank:0},{key:'e',kind:'exilus',pol:'naramon',mod:null,rank:0},{key:'a',kind:'aura',pol:'',mod:{id:'au',only:'aura'},rank:5}];
 let s=mk();assert(P.moveMod(s,'1','2',fits));assert.deepEqual([s[0].mod,s[0].rank,s[1].mod,s[1].rank],[B,5,A,3]);assert.equal(s[0].pol,'madurai','la polarité reste à l\'emplacement');
 s=mk();assert(P.moveMod(s,'1','3',fits));assert.equal(s[0].mod,null);assert.equal(s[2].mod,A);assert.equal(s[2].rank,3);
 s=mk();assert(!P.canMove(s,'1','e',fits),'mod non Exilus');assert(!P.canMove(s,'1','1',fits));assert(!P.canMove(s,'3','1',fits),'emplacement vide');assert(!P.canMove(s,'1','a',fits));assert(!P.canMove(s,'a','1',fits));assert(!P.moveMod(s,'1','e',fits));assert.equal(s[0].mod,A);
 s=mk();s[0].mod=X;assert(P.moveMod(s,'1','e',fits));assert.equal(s[3].mod,X);assert(!P.canMove(s,'2','e',fits),'B ne peut pas aller en Exilus');assert(!P.canMove(s,'e','2',fits),'B ne peut pas prendre la place Exilus');assert(P.canMove(s,'e','3',fits));
 s=mk();s[3].locked=true;s[0].mod=X;assert(!P.canMove(s,'1','e',fits),'Exilus verrouillé');
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v56.js'),'utf8');
 assert(page.indexOf('mod-drag-v55.js')<page.indexOf('build-v56.js'));assert(js.includes('CodexModDrag?.bind'));
});

test('Ordre des blocs : mods, arcanes, fragments, pouvoirs',()=>{
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),at=s=>page.indexOf(s);
 assert(at('class="section-data build-mods"')<at('id="build-arcane-section"')&&at('id="build-arcane-section"')<at('id="build-shard-section"')&&at('id="build-shard-section"')<at('id="build-ability-section"'));
 assert(at('id="build-ability-section"')<at('id="build-effect-list"'));
});

test('Armes exaltées : onglets à part, mods de leur catégorie, sans Riven',()=>{
 const Xw={};vm.runInNewContext(fs.readFileSync(path.join(dist,'exalted-v56.js'),'utf8'),{window:Xw});
 const X=Xw.CODEX_EXALTED.equipment,d={...all,equipment:[...all.equipment,...X]},by=en=>d.equipment.find(e=>e.en===en),mod=en=>d.mods.find(m=>m.en===en);
 assert.equal(X.length,34);assert(X.every(e=>e.exalted&&e.owner&&e.image.startsWith('https://cdn.warframestat.us/img/')&&e.max===30&&e.base&&E.TYPE[e.type]));
 // Chaque arme appartient à une Warframe de l'Atelier.
 for(const e of X)assert(d.equipment.some(f=>f.type==='Warframe'&&f.en===e.owner),e.owner);
 assert.deepEqual(L.exaltedOf(d.equipment,by('Titania Prime')).map(e=>e.en).sort(),['Dex Pixia Prime','Diwata Prime']);
 assert.deepEqual(L.exaltedOf(d.equipment,by('Excalibur Umbra')).map(e=>e.en),['Exalted Umbra Blade']);
 assert.equal(L.exaltedOf(d.equipment,by('Rhino')).length,0);assert.equal(L.exaltedOf(d.equipment,null).length,0);
 assert.deepEqual([...L.tabsOf(by('Dex Pixia Prime'))],[...L.EXALTED]);assert.deepEqual([...L.tabsOf(by('Lato'))],['Arme secondaire']);
 // Mods : ceux de la catégorie, pas ceux des autres, pas de Riven.
 const dex=by('Dex Pixia Prime'),diw=by('Diwata Prime'),bow=by('Artemis Bow'),blade=by('Exalted Blade'),whip=by('Whipclaw'),talons=by('Garuda Talons');
 assert(L.compatible(mod('Hornet Strike'),dex,'mod'));assert(!L.compatible(mod('Serration'),dex,'mod'));assert(!L.compatible(mod('Pressure Point'),dex,'mod'));
 assert(L.compatible(mod('Pressure Point'),diw,'mod'));assert(!L.compatible(mod('Hornet Strike'),diw,'mod'));
 assert(L.compatible(mod('Serration'),bow,'mod'));assert(L.compatible(mod('Pressure Point'),blade,'mod'));
 const riven={id:'r',custom:true,riven:true,type:'SECONDARY',compat:dex.en,max:8,drain:10};assert(!L.compatible(riven,dex,'mod'));assert(L.compatible({...riven,compat:'Lato'},by('Lato'),'mod'));
 // Emplacements : Exilus sauf pseudo-exaltées, posture au choix seulement pour les Serres de Garuda.
 const kinds=e=>L.slotsFor(e).map(s=>s.kind);
 assert(kinds(dex).includes('exilus')&&!kinds(dex).includes('stance'));assert(!kinds(whip).includes('exilus'));assert(!kinds(blade).includes('stance'));assert(kinds(talons).includes('stance'));
 assert.equal(kinds(dex).filter(k=>k==='mod').length,8);
 // Sauvegarde : les deux armes de Titania dans les deux onglets, avec la Warframe et une vraie secondaire.
 const lo={Warframe:L.blank(by('Titania Prime')),'Arme secondaire':L.blank(by('Lato')),'Arme exaltée':L.blank(dex),'Arme exaltée 2':L.blank(diw)};
 lo['Arme exaltée'].slots.find(s=>s.key==='m3').mod=mod('Hornet Strike');lo['Arme exaltée'].slots.find(s=>s.key==='m3').rank=10;lo['Arme exaltée'].reactor=false;
 const back=L.unpack(JSON.parse(JSON.stringify(L.pack(lo))),d);assert.equal(back.dropped,0);
 assert.equal(back.loadout['Arme exaltée'].e.en,'Dex Pixia Prime');assert.equal(back.loadout['Arme exaltée 2'].e.en,'Diwata Prime');assert.equal(back.loadout['Arme secondaire'].e.en,'Lato');
 assert.equal(back.loadout['Arme exaltée'].slots.find(s=>s.key==='m3').mod.en,'Hornet Strike');assert.equal(back.loadout['Arme exaltée'].reactor,true,'catalyseur toujours installé');
 // Une arme normale ne se range pas dans un onglet exalté.
 assert.equal(L.unpack({'Arme exaltée':{e:by('Lato').id}},d).dropped,1);
 const page=fs.readFileSync(path.join(dist,'build.html'),'utf8'),js=fs.readFileSync(path.join(dist,'build-v56.js'),'utf8');
 assert(js.includes("'exalted-v56.js'"));assert(page.includes('build-loadout-v56.js'));
});

test('Onglets : les armes exaltées suivent la mêlée',()=>{
 const t=L.TABS.map(x=>x[0]);assert.deepEqual(t.slice(t.indexOf('Arme de mêlée'),t.indexOf('Arme de mêlée')+4),['Arme de mêlée','Arme exaltée','Arme exaltée 2','Compagnon']);
});

test('Aura et Exilus : même grille que les mods sur téléphone',()=>{
 const css=fs.readFileSync(path.join(dist,'atelier-v57.css'),'utf8');
 assert.match(css,/@media\(max-width:760px\)\{\.build-page #build-special,\.build-page #build-exilus-slot\{grid-template-columns:repeat\(2,/);
 assert(fs.readFileSync(path.join(dist,'build.html'),'utf8').includes('atelier-v57.css'));
});
