const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window={};
require('../dist/build-data-v27.js');require('../dist/weapon-damage-v24.js');require('../dist/crit-modes-v37.js');
const E=require('../dist/simulateur-engine-v50.js');
const D=window.CODEX_BUILD_DATA,W=window.CODEX_WEAPON_DAMAGE,M=window.CODEX_CRIT_MODES.modes;
const near=(x,v,eps=1e-9)=>assert(Math.abs(x-v)<=eps*Math.max(1,Math.abs(v)),`${x} ≠ ${v}`);
const mod=en=>{const m=D.mods.find(x=>x.en===en);assert(m,en+' absent des données');return m};
const weapon=en=>{const w=D.equipment.find(x=>x.en===en&&x.type==='Arme de mêlée');assert(w,en+' absente des données');return w};
const slot=(en,extra={})=>({mod:mod(en),rank:mod(en).max,...extra});
const attack=(w,kind)=>{const a=E.attacksFor(w.id,W,M).find(x=>E.attackKind(x)===kind);assert(a,w.en+' : pas d’attaque '+kind);return a};
const fx=(en,rank)=>E.modLines(mod(en),rank??mod(en).max).map(l=>l.fx);
const target=e=>{const p=E.ENEMIES.find(x=>x.id===e.preset);assert(p,e.preset+' absent des cibles');return {...p,level:e.level,steelPath:e.steelPath}};
const NEUTRAL={faction:'neutral',health:1};
// Entrée du moteur pour un build d'exemple, comme la page la construit.
function build(ex,over={}){
 const w=weapon(ex.weapon||'Hate');
 return {
  slots:ex.mods.map(en=>slot(en,over)),exilus:ex.exilus?slot(ex.exilus):null,
  nira:ex.nira||0,shards:ex.shards||{},combo:ex.combo||1,comboMax:E.comboMax(w),
  cadence:w.base.fireRate,range:w.base.range,enemy:ex.enemy?target(ex.enemy):NEUTRAL
 };
}

test('les lignes des mods conseillés par Nony sont lues dans les données du Codex',()=>{
 // Concentration d'Énergie : 60 % d'Électricité et 40 % d'efficacité d'attaque lourde.
 assert.deepEqual(fx('Focus Energy'),[{k:'heavyEff',v:40},{k:'elem',t:'electricity',v:60}]);
 assert.deepEqual(fx('Focus Energy',0),[{k:'heavyEff',v:10},{k:'elem',t:'electricity',v:15}]);
 assert.deepEqual(fx('Galvanized Reflex'),[{k:'heavyEff',v:50},{k:'stack',sk:'initialCombo',v:20,max:4}]);
 assert.deepEqual(fx('Galvanized Steel'),[{k:'critChance',v:110,heavyDouble:true},{k:'stack',sk:'critDamage',v:30,max:4}]);
 assert.deepEqual(fx('Seismic Wave'),[{k:'slam',v:200}]);
 assert.equal(E.maxStacks(mod('Galvanized Steel')),4);assert.equal(E.maxStacks(mod('Blood Rush')),0);
 // Le texte français reste affiché, y compris pour une ligne que le calcul ignore.
 const killing=E.modLines(mod('Killing Blow'),mod('Killing Blow').max);
 assert.deepEqual(killing[0].fx,{k:'heavyDamage',v:120});assert.equal(killing[1].fx,null);assert(killing[1].fr.length>0);
 assert.equal(E.parseLine('+12.5% Texte inconnu'),null);
});

test('mods conseillés et builds d’exemple : tout existe, va sur l’arme et entre dans le calcul',()=>{
 const hate=weapon('Hate');
 for(const [kind,list] of Object.entries(E.RECOMMENDED)){
  assert.equal(new Set(list).size,list.length,kind+' : doublon');
  for(const en of list){
   const m=mod(en);
   assert(E.compatible(m,hate),en+' ne va pas sur une arme de mêlée');
   assert(E.modLines(m,m.max).some(l=>l.fx),en+' : aucun effet lu');
  }
 }
 for(const kind of ['slam','heavySlam'])for(const en of ['Seismic Wave','Galvanized Reflex','Focus Energy'])assert(E.RECOMMENDED[kind].includes(en),kind+' sans '+en);
 for(const ex of E.EXAMPLES){
  const w=weapon(ex.weapon||'Hate'),mods=ex.mods.map(mod);
  assert(mods.length<=E.MAX_MODS,ex.id);attack(w,ex.attack);
  mods.forEach((m,i)=>{
   assert(E.compatible(m,w),ex.id+' : '+m.en);
   for(const o of mods.slice(i+1))assert(!E.conflicts(m,o),ex.id+' : '+m.en+' et '+o.en+' ne se cumulent pas');
  });
  if(ex.stance)assert(E.compatible(mod(ex.stance),w,'stance'),ex.stance);
  if(ex.exilus)assert(E.compatible(mod(ex.exilus),w,'exilus'),ex.exilus);
  if(ex.arcane)assert(D.arcanes.some(a=>a.en===ex.arcane&&a.type===E.ARCANE_TYPE),ex.arcane);
  if(ex.enemy)target(ex.enemy);
 }
});

test('build Hate « Revenant SLAM » : mêmes stats que sa fiche Overframe, sans cumuls',()=>{
 const ex=E.EXAMPLES[0],hate=weapon(ex.weapon);
 const r=E.simulate({...build(ex,{stacks:0}),attack:attack(hate,'normal'),combo:1});
 near(r.crit.chance,63);          // Overframe : 63 %
 near(r.crit.multiplier,8.125);   // Overframe : 8,1x (Acier Galvanisé sans cumuls, 3 fragments violets Tauforgés doublés)
 near(r.status,20);               // Overframe : 20 %
 assert.equal(Math.round(r.speed*100)/100,0.92);near(r.range,2.8);
});

test('frappe au sol lourde du build d’exemple contre un Thrax Centurion niveau 155, Route de l’Acier',()=>{
 const ex=E.EXAMPLES[0],hate=weapon(ex.weapon),input={...build(ex),attack:attack(hate,'heavySlam')};
 const r=E.simulate(input);
 // 690 d'Explosion ; Électricité 60 % + Poison 165 % = Corrosif, Glace 90 % seule ; Point de Pression Accru +165 % ;
 // Onde Sismique +200 % et 2 mods Nira +300 % ; combo ×12.
 const hit=(690+690*(0.6+1.65)+690*0.9)*(1+1.65)*(1+2+3)*12;
 near(r.hit.nonCrit,hit);near(r.slamBonus,500);near(r.damageBonus,165);
 assert.deepEqual(r.rows.map(x=>x.type),['corrosive','blast','cold']);
 // Acier Galvanisé compte double sur attaque lourde, Coup de Sang × (combo − 1) ; 4 cumuls + fragments sur le multiplicateur.
 near(r.crit.chance,30*(1+(110*2+40*11)/100));near(r.crit.multiplier,2.5*(1+(30*4+37.5*3*2)/100));
 assert.deepEqual([r.crit.minTier,r.crit.maxTier],[2,3]);
 // Cible : santé 3 600 sur la courbe des factions non affiliées, ×2,5 en Route de l'Acier ; Garde renforcée 15 ; armure plafonnée.
 const q=154,health=3600*(1+10.7332*Math.sqrt(q))*2.5,overguard=15*(1+260*q**0.9);
 near(r.enemy.health,health);near(r.enemy.overguard,overguard);assert.equal(r.enemy.armor,2700);near(r.enemy.dr,0.9);
 assert.equal(Math.round(r.enemy.health),1207760);assert.equal(Math.round(r.enemy.overguard),362954);
 const mean=1+2.28*(11.125-1);
 near(r.vsEnemy.average,hit*0.1*mean);near(r.vsEnemy.max,hit*0.1*(1+3*(11.125-1)));
 near(r.vsEnemy.overguardAverage,hit*mean);   // la Garde renforcée ignore l'armure
 assert.equal(r.hits,1);assert.deepEqual(r.hitsRange,[1,2]);
 near(E.simulate({...input,falloff:1}).vsEnemy.average,hit*0.7*0.1*mean);
 // Réflexe Galvanisé (4 cumuls) : 80 points de combo initial, soit ×5 ; efficacité 50 + 40 = 90 %, il reste ×10.
 assert.deepEqual([r.combo.initial,r.combo.min,r.combo.heavyEff,r.combo.retained],[80,5,90,10]);
 assert.equal(r.dps,null);assert.equal(r.ttk,null);
});

test('cibles Thrax : valeurs de base du wiki, mises à l’échelle du niveau',()=>{
 const c=E.ENEMIES.find(p=>p.id==='thrax-centurion'),l=E.ENEMIES.find(p=>p.id==='thrax-legatus');
 assert.deepEqual([c.faction,c.baseLevel,c.health,c.shield,c.armor,c.overguard],['zariman',1,3600,0,200,15]);
 assert.deepEqual([l.faction,l.baseLevel,l.health,l.shield,l.armor,l.overguard],['zariman',1,3200,0,200,10]);
 const at=(p,level,steelPath)=>E.enemyStats({...p,level,steelPath});
 const base=at(c,1,false);near(base.health,3600);near(base.armor,200);near(base.overguard,15);
 // Niveau 55 : courbes basses pour la santé et l'armure, courbe haute pour la Garde renforcée (au-delà de 50).
 const l55=at(c,55,false);
 near(l55.health,3600*(1+0.015*54**2));near(l55.armor,200*(1+0.005*54**1.75));near(l55.overguard,15*(1+260*54**0.9));
 near(l55.dr,0.9*Math.sqrt(l55.armor/2700));
 // Route de l'Acier : santé ×2,5, ni l'armure ni la Garde renforcée.
 near(at(c,155,true).health,at(c,155,false).health*2.5);near(at(c,155,true).overguard,at(c,155,false).overguard);
 assert.equal(at(c,155,true).armor,2700);
 near(at(c,9999,true).health,3600*(1+10.7332*Math.sqrt(9998))*2.5);near(at(c,9999,true).overguard,15*(1+260*9998**0.9));
 near(at(l,155,true).health,3200*(1+10.7332*Math.sqrt(154))*2.5);
 // Raccord progressif entre les deux courbes, de 70 à 80 niveaux au-dessus du niveau de base.
 const lo=q=>0.015*q**2,hi=q=>10.7332*q**0.5;
 near(E.curve([lo,hi],70),1+lo(70));near(E.curve([lo,hi],80),1+hi(80));near(E.curve([lo,hi],75),1+(lo(75)+hi(75))/2);
 assert.equal(E.curve([lo,hi],0),1);
});

test('ennemi : armure, retrait d’armure, faiblesse de faction et Garde renforcée',()=>{
 near(E.armorDR(2700),0.9);near(E.armorDR(675),0.45);assert.equal(E.armorDR(0),0);
 // Wiki (Armor) : l'armure de départ d'un ennemi blindé est bornée entre 200 et 2 700, le retrait d'armure passe sous 200.
 assert.equal(E.enemyStats({faction:'grineer',level:1,health:300,armor:100}).armor,200);
 assert.equal(E.enemyStats({faction:'grineer',level:1,health:300,armor:0}).armor,0);
 assert.equal(E.enemyStats({faction:'grineer',level:200,health:300,armor:500}).armor,2700);
 near(E.enemyStats({faction:'grineer',level:200,health:300,armor:500,armorStrip:50}).armor,1350);
 assert.equal(E.enemyStats({faction:'grineer',level:200,health:300,armor:500,armorStrip:100}).dr,0);
 near(E.enemyStats({faction:'corpus',level:1,health:300,shield:100,steelPath:true}).shield,250);
 // Impact : ×1,5 sur un Grineer. La Garde renforcée prend le dégât brut.
 const r=E.simulate({attack:{damage:{impact:100},chance:0,multiplier:1},enemy:{faction:'grineer',level:1,health:300,armor:0,overguard:200}});
 near(r.vsEnemy.nonCrit,150);near(r.vsEnemy.overguardAverage,100);assert.equal(r.hits,4);
 near(E.simulate({attack:{damage:{heat:100},chance:0,multiplier:1},enemy:{faction:'kuva',level:1,health:300}}).vsEnemy.nonCrit,50);
 // Mods de faction : seulement contre la bonne faction.
 const sentient=E.simulate({attack:{damage:{slash:100},chance:0,multiplier:1},slots:[slot('Sacrificial Steel')],enemy:{faction:'sentient',level:1,health:1}});
 near(sentient.multipliers.faction,1.33);
 near(E.simulate({attack:{damage:{slash:100},chance:0,multiplier:1},slots:[slot('Sacrificial Steel')],enemy:NEUTRAL}).multipliers.faction,1);
});

test('sets : Nira +150 % au sol par mod, Gladiateur +10 % par mod et par palier, paire Sacrificielle ×1,25',()=>{
 const slam={damage:{impact:100},chance:0,multiplier:1,slam:true};
 near(E.simulate({attack:slam,nira:2,enemy:NEUTRAL}).hit.nonCrit,400);                               // le « +300 % »
 near(E.simulate({attack:slam,nira:2,slots:[slot('Seismic Wave')],enemy:NEUTRAL}).hit.nonCrit,600);  // +500 % avec Onde Sismique
 near(E.simulate({attack:slam,nira:9,enemy:NEUTRAL}).slamBonus,300);                                 // 2 mods de Warframe au plus
 near(E.simulate({attack:slam,nira:1,slots:[slot("Nira's Contempt")],enemy:NEUTRAL}).slamBonus,300); // le mod du set posé sur un fouet compte
 near(E.simulate({attack:{...slam,slam:false},nira:2,slots:[slot('Seismic Wave')],enemy:NEUTRAL}).hit.nonCrit,100);
 const a={damage:{slash:100},chance:20,multiplier:2};
 near(E.simulate({attack:a,combo:5,gladiator:3,enemy:NEUTRAL}).crit.chance,20*(1+0.1*3*4));
 near(E.simulate({attack:a,combo:5,gladiator:2,slots:[slot('Gladiator Might')],enemy:NEUTRAL}).crit.chance,20*(1+0.1*3*4));
 near(E.simulate({attack:a,combo:1,gladiator:3,enemy:NEUTRAL}).crit.chance,20);
 const alone=E.simulate({attack:a,slots:[slot('Sacrificial Steel')],enemy:NEUTRAL});
 const pair=E.simulate({attack:a,slots:[slot('Sacrificial Steel'),slot('Sacrificial Pressure')],enemy:NEUTRAL});
 near(alone.crit.chance,20*(1+2.2));near(pair.crit.chance,20*(1+2.2*1.25));near(pair.damageBonus,110*1.25);
});

test('combo : réservé aux attaques lourdes, plancher du combo initial, efficacité plafonnée à 90 %',()=>{
 const normal={damage:{slash:100},chance:20,multiplier:2},heavy={...normal,heavy:true};
 near(E.simulate({attack:heavy,combo:6,enemy:NEUTRAL}).hit.nonCrit,600);
 near(E.simulate({attack:normal,combo:6,enemy:NEUTRAL}).hit.nonCrit,100);
 // Charge Corrompue : 30 points de combo initial, soit ×2 dès le premier coup.
 const floor=E.simulate({attack:heavy,combo:1,slots:[slot('Corrupt Charge')],enemy:NEUTRAL});
 assert.deepEqual([floor.combo.initial,floor.combo.min,floor.combo.effective],[30,2,2]);near(floor.hit.nonCrit,200);
 const eff=E.simulate({attack:heavy,combo:12,slots:[slot('Reflex Coil'),slot('Focus Energy')],enemy:NEUTRAL});
 assert.equal(eff.combo.heavyEff,E.HEAVY_EFF_CAP);assert.equal(eff.combo.retained,10);
 assert.equal(E.simulate({attack:heavy,combo:12,enemy:NEUTRAL}).combo.retained,1);
 assert.deepEqual([E.comboTier(0),E.comboTier(19),E.comboTier(20),E.comboTier(219),E.comboTier(220),E.comboTier(999)],[1,1,2,11,12,12]);
 assert.equal(E.comboMax(weapon('Venka Prime')),13);assert.equal(E.comboMax(weapon('Hate')),12);
 assert.equal(E.simulate({attack:heavy,combo:13,comboMax:13,enemy:NEUTRAL}).combo.effective,13);
 // Dex Nikana : un palier tous les 11 coups, ×11 au plus ; 30 points de combo initial valent alors ×3.
 const dex=weapon('Dex Nikana');assert.deepEqual([E.comboMax(dex),E.comboStep(dex),E.comboStep(weapon('Hate'))],[11,11,20]);
 assert.deepEqual([E.comboTier(110,11,11),E.comboTier(10,11,11)],[11,1]);
 assert.equal(E.simulate({attack:heavy,combo:1,comboMax:11,comboStep:11,slots:[slot('Corrupt Charge')],enemy:NEUTRAL}).combo.effective,3);
 assert.equal(E.simulate({attack:heavy,combo:13,enemy:NEUTRAL}).combo.effective,12);
 // Acier Véritable : chance critique doublée sur attaque lourde. Coup de Sang : × (combo − 1).
 near(E.simulate({attack:normal,slots:[slot('True Steel')],enemy:NEUTRAL}).crit.chance,20*(1+1.2));
 near(E.simulate({attack:heavy,slots:[slot('True Steel')],enemy:NEUTRAL}).crit.chance,20*(1+2.4));
 near(E.simulate({attack:normal,combo:12,slots:[slot('Blood Rush')],enemy:NEUTRAL}).crit.chance,20*(1+0.4*11));
 // Cumuls « sur élimination » réglables de 0 au maximum (maximum par défaut).
 near(E.simulate({attack:normal,slots:[slot('Galvanized Steel',{stacks:2})],enemy:NEUTRAL}).crit.multiplier,2*(1+0.6));
 near(E.simulate({attack:normal,slots:[slot('Galvanized Steel')],enemy:NEUTRAL}).crit.multiplier,2*(1+1.2));
});

test('éléments : combinés deux par deux dans l’ordre des emplacements, élément de l’arme en dernier',()=>{
 assert.deepEqual(E.combineElements(['cold','electricity'],{cold:1,electricity:2}),{magnetic:3});
 assert.deepEqual(E.combineElements(['heat','toxin','cold'],{heat:1,toxin:1,cold:5}),{gas:2,cold:5});
 assert.deepEqual(E.combineElements(['toxin','toxin','cold'],{toxin:2,cold:1}),{viral:3});
 const types=(damage,slots)=>E.simulate({attack:{damage,chance:0,multiplier:1},slots,enemy:NEUTRAL}).rows.map(x=>x.type).sort();
 assert.deepEqual(types({slash:100},[slot('Focus Energy'),slot('Primed Fever Strike'),slot('North Wind')]),['cold','corrosive','slash']);
 assert.deepEqual(types({slash:100},[slot('North Wind'),slot('Focus Energy'),slot('Primed Fever Strike')]),['magnetic','slash','toxin']);
 assert.deepEqual(types({slash:50,heat:50},[slot('North Wind')]),['blast','slash']);
 // Un emplacement vide ne décale rien, un Riven saisi à la main compte comme un mod.
 const riven=E.simulate({attack:{damage:{slash:100},chance:20,multiplier:2},slots:[null,{riven:[{stat:'damage',value:'150'},{stat:'critDamage',value:'90,5'},{stat:'toxin',value:'-10'}]}],enemy:NEUTRAL});
 near(riven.damageBonus,150);near(riven.crit.multiplier,2*(1+0.905));assert.equal(riven.totals.count,1);
});

test('fragments d’Archonte : violet doublé au-delà de 500 d’énergie, pas l’écarlate',()=>{
 near(E.shardCritDamage({violet:5}).total,125);
 near(E.shardCritDamage({violet:5,energyOver500:true}).total,250);
 near(E.shardCritDamage({violetTau:3,energyOver500:true}).total,225);
 near(E.shardCritDamage({violetTau:2,red:1}).total,100);
 near(E.shardCritDamage({redTau:2,energyOver500:true}).total,75);
 assert.deepEqual(E.shardCritDamage({violet:3,red:3}),{red:0,violet:0,total:0,count:6});
 near(E.shardCritDamage({violet:2.9}).total,50);
});

test('compatibilité : familles d’armes, mods de compagnon écartés, mods qui ne se cumulent pas',()=>{
 const hate=weapon('Hate'),venka=weapon('Venka Prime');
 const melee=D.mods.filter(m=>m.type==='MELEE'),stances=D.mods.filter(m=>m.type==='STANCE');
 const names=(w,kind)=>stances.filter(s=>E.compatible(s,w,kind)).map(s=>s.en).sort();
 assert.deepEqual(names(hate,'stance'),['Reaping Spiral','Stalking Fan']);
 assert.deepEqual(names(venka,'stance'),['Four Riders','Malicious Raptor','Vermillion Storm']);
 // Les mods « Claws » des données sont ceux des compagnons : jamais proposés sur des griffes de mêlée.
 const claws=melee.filter(m=>/claws/i.test(m.compat));assert(claws.length>0);
 for(const m of claws)assert(!E.compatible(m,venka),m.en);
 assert(!E.compatible(mod('Reaping Spiral'),hate));assert(!E.compatible(mod('Blood Rush'),hate,'stance'));
 assert(E.compatible(mod('Dispatch Overdrive'),hate,'exilus'));assert(!E.compatible(mod('Blood Rush'),hate,'exilus'));
 assert(E.compatible(mod("Nira's Contempt"),weapon('Atterax')));assert(!E.compatible(mod("Nira's Contempt"),hate));
 // Chaque arme simulée reçoit au moins une posture, sauf l'Épée Noire Scindée qui change de famille selon sa forme.
 const without=D.equipment.filter(w=>w.type==='Arme de mêlée'&&W[w.id]?.attacks?.length&&!names(w,'stance').length).map(w=>w.en);
 assert.deepEqual(without,['Dark Split-Sword']);
 assert(E.conflicts(mod('True Steel'),mod('Galvanized Steel')));
 assert(E.conflicts(mod('Sacrificial Pressure'),mod('Primed Pressure Point')));
 assert(E.conflicts(mod('Galvanized Reflex'),mod('Reflex Coil')));
 assert(!E.conflicts(mod('Blood Rush'),mod('Organ Shatter')));
});

test('toutes les armes de mêlée du Codex se simulent sans valeur aberrante',()=>{
 const ex=E.EXAMPLES[0],slots=ex.mods.map(en=>slot(en)),enemy=target(ex.enemy);
 let count=0;
 for(const w of D.equipment.filter(x=>x.type==='Arme de mêlée')){
  const b=w.base||{};
  for(const a of E.attacksFor(w.id,W,M)){
   const r=E.simulate({attack:{damage:a.damage,chance:a.chance??(b.criticalChance??0)*100,multiplier:a.multiplier??b.criticalMultiplier??1,status:a.status??(b.procChance??0)*100,slam:a.slam,heavy:a.heavy},
    cadence:b.fireRate,range:b.range,slots:slots.filter(s=>E.compatible(s.mod,w)),combo:12,comboMax:E.comboMax(w),nira:2,shards:ex.shards,enemy});
   count++;
   assert(r.base.total>0,w.en+' · '+a.label+' : dégâts de base nuls');
   for(const v of [r.hit.nonCrit,r.hit.average,r.hit.max,r.vsEnemy.average,r.vsEnemy.max,r.crit.chance,r.crit.multiplier,r.status])
    assert(Number.isFinite(v)&&v>=0,w.en+' · '+a.label+' : '+v);
   assert(r.hit.max>=r.hit.average&&r.hit.average>=r.hit.nonCrit,w.en+' · '+a.label);
   assert(Number.isInteger(r.hits)&&r.hits>=1,w.en+' · '+a.label+' : coups '+r.hits);
  }
 }
 assert(count>500,'seulement '+count+' attaques simulées');
});

test('la page charge ses fichiers v50 et tous les éléments que son script utilise',()=>{
 const dir=path.join(__dirname,'../dist'),html=fs.readFileSync(path.join(dir,'simulateur.html'),'utf8'),js=fs.readFileSync(path.join(dir,'simulateur-v53.js'),'utf8');
 for(const f of ['simulateur-v53.css','simulateur-engine-v50.js','build-data-v27.js','crit-modes-v37.js','weapon-damage-v24.js','riven-calcul-v25.js','simulateur-v53.js']){
  assert(html.includes('"'+f+'"'),f+' absent de la page');assert(fs.existsSync(path.join(dir,f)),f+' introuvable');
 }
 assert(!/simulateur(-engine)?-v49/.test(html));
 assert(html.indexOf('simulateur-engine-v50.js')<html.indexOf('simulateur-v53.js"'),'le moteur doit être chargé avant l’interface');
 const ids=new Set([...js.matchAll(/\$\('(sim-[a-z0-9-]+)'\)/g)].map(m=>m[1]));
 const list=name=>{const m=new RegExp('const '+name+'=\\[([^\\]]*)\\]').exec(js);assert(m,name);return [...m[1].matchAll(/'([^']+)'/g)].map(x=>'sim-'+x[1])};
 for(const id of [...list('fields'),...list('checks'),'sim-nira-0','sim-nira-1','sim-nira-2'])ids.add(id);
 assert(ids.size>40,'identifiants non relevés');
 for(const id of ids)assert(html.includes('id="'+id+'"'),'#'+id+' absent de la page');
 assert(fs.readFileSync(path.join(dir,'outils.html'),'utf8').includes('href="simulateur.html"'));
});

test('le script d’interface ne casse pas sans page',()=>{
 assert.doesNotThrow(()=>{delete require.cache[require.resolve('../dist/simulateur-v53.js')];require('../dist/simulateur-v53.js')});
});

test('un même mod ne compte pas deux fois entre emplacement normal et Exilus',()=>{
 const attack={damage:{slash:100},chance:20,multiplier:2};
 const exilus=slot('Dispatch Overdrive');
 const once=E.simulate({attack,slots:[exilus],enemy:NEUTRAL});
 const duplicate=E.simulate({attack,slots:[exilus,exilus],exilus,enemy:NEUTRAL});
 assert.deepEqual(duplicate,once);
 const ranged={mod:{en:'Exilus test',max:0,levelsEn:[['+2 Range']]},rank:0};
 assert.equal(E.simulate({attack,slots:[ranged],exilus:ranged,enemy:NEUTRAL}).totals.range,2);
});
test('attaque lourde : double uniquement le bonus critique dont le texte l’indique',()=>{
 const base={damage:{slash:100},chance:20,multiplier:2};
 const riven={riven:[{stat:'critChance',value:'100'}]};
 const modSlot=slot('Galvanized Steel',{stacks:0});
 const crit=(heavy,slots)=>E.simulate({attack:{...base,heavy},slots,enemy:NEUTRAL}).crit.chance;
 const ordinary={mod:{en:'Critique générique',max:0,levelsEn:[['+25% Critical Chance']]},rank:0};
 near(crit(false,[riven]),40); near(crit(true,[riven]),60);
 near(crit(false,[modSlot,riven,ordinary]),67); near(crit(true,[modSlot,riven,ordinary]),109);
 assert.deepEqual(E.parseLine('+25% Critical Chance'),{k:'critChance',v:25});
});

test('détail critique : les sources s’additionnent, avec et sans Riven, à chaque combo',()=>{
 const attack={damage:{slash:100},chance:20,multiplier:2},riven={riven:[{stat:'critChance',value:'150'},{stat:'critDamage',value:'100'}]};
 const slots=[slot('Blood Rush'),slot('True Steel'),riven];
 const d=E.critDetail({attack,slots,combo:5,gladiator:1,enemy:NEUTRAL});
 near(d.parts.base,20);near(d.parts.mods,24);near(d.parts.combo,20*.5*4);near(d.parts.riven,30);
 near(d.parts.base+d.parts.mods+d.parts.combo+d.parts.riven,d.result.crit.chance);
 near(d.without.crit.chance,84);near(d.without.crit.multiplier,2);near(d.result.crit.multiplier,4);
 // 114 % : palier 2 à 200 %, soit 86 points, ou +430 % sur le Riven (la moitié en attaque lourde, base 20 %).
 assert.equal(d.next.tier,2);near(d.next.missing,86);near(d.next.rivenStat,430);
 assert.equal(d.byCombo.length,12);near(d.byCombo[0].chance,74);near(d.byCombo[4].chance,114);assert(d.comboMatters);
 const h=E.critDetail({attack:{...attack,heavy:true},slots:[riven],enemy:NEUTRAL});
 near(h.parts.riven,60);near(h.next.rivenStat,(100-80)/20*100/2);assert(!h.comboMatters);
 // La valeur annoncée atteint bien le palier.
 const more={riven:[{stat:'critChance',value:String(150+h.next.rivenStat)}]};
 near(E.simulate({attack:{...attack,heavy:true},slots:[more],enemy:NEUTRAL}).crit.chance,100);
 assert.equal(E.critDetail({attack,enemy:NEUTRAL}).without,null);
});

test('plages du Riven de mêlée : configuration déduite des signes, unités du simulateur',()=>{
 const C=require('../dist/riven-calcul-v25.js'),two=[{stat:'critChance',value:'180'},{stat:'critDamage',value:'90'}];
 const a=E.rivenRange(two,0,C);near(a.min,213.84*.9);near(a.max,213.84*1.1);
 assert.equal(E.rivenLayout([...two,{stat:'speed',value:'50'},{stat:'slash',value:'-40'}]).id,'31');
 assert.equal(E.rivenLayout([{stat:'speed',value:'-1'},{stat:'slash',value:'-40'}]),null);
 assert.equal(E.rivenRange([...two,{stat:'heat',value:'-50'}],2,C),null);
 const f=E.rivenRange([{stat:'grineer',value:'45'},two[0]],0,C);assert(f.min>40&&f.max<65);
 for(const stat of Object.keys(E.RIVEN_STATS))assert(E.rivenRange([{stat,value:'1'},two[0]],0,C),stat);
});

test('calcul déroulé : les étapes retombent sur le résultat du simulateur, pour toutes les attaques',()=>{
 const ex=E.EXAMPLES[0],hate=weapon(ex.weapon),d=E.calcSteps({...build(ex),attack:attack(hate,'heavySlam')});
 assert.deepEqual(d.steps.map(s=>s.key),['base','types','damage','slam','combo','crit','armor']);
 near(d.steps[1].value,2863.5);near(d.steps[4].value,546355.8);near(d.steps.at(-1).value,d.result.vsEnemy.average);
 const enemies=[target(ex.enemy),{faction:'kuva',level:60,health:300,armor:500},{faction:'corpus',level:40,health:300,shield:200}];
 for(const w of D.equipment.filter(x=>x.type==='Arme de mêlée').slice(0,60))for(const at of E.attacksFor(w.id,W,M))for(const enemy of enemies){
  const x=E.calcSteps({attack:{...at,chance:at.chance??20,multiplier:at.multiplier??2},slots:[slot('Primed Fever Strike'),slot('Sacrificial Steel'),slot('Condition Overload')],statusCount:2,external:50,falloff:.5,combo:4,enemy});
  near(x.steps.at(-1).value,x.result.vsEnemy.average,1e-6);
 }
});
