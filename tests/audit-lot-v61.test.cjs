const test=require('node:test');const assert=require('node:assert');const fs=require('fs');const path=require('path');const vm=require('vm');
const dist=path.join(__dirname,'..','dist');const read=f=>fs.readFileSync(path.join(dist,f),'utf8');
function run(win){vm.runInNewContext(read('data-fixes-v61.js'),{window:win});return win;}
test('les lignes de butin « undefined » sont retirées, les autres gardées',()=>{
  const w=run({CODEX:[{id:'a',drops:[['Relique Requiem IV',25.33,'Kuva','Requiem IV Relic','Kuva'],['Relique Requiem undefined',25.33,'Kuva','Requiem undefined Relic','Kuva']]}],FICHES:[]});
  assert.deepStrictEqual(w.CODEX[0].drops.map(r=>r[0]),['Relique Requiem IV']);
});
test('les parenthèses des adresses sont encodées, pas celles du texte',()=>{
  const w=run({CODEX:[],FICHES:[{id:'g',content:'Voir (ici) <https://wiki.warframe.com/w/Vox_Solaris_(Quest)> • fin',tags:['a (b)']}]});
  assert.strictEqual(w.FICHES[0].content,'Voir (ici) <https://wiki.warframe.com/w/Vox_Solaris_%28Quest%29> • fin');
  assert.deepStrictEqual(w.FICHES[0].tags,['a (b)']);
});
test('les vraies données ne contiennent plus « undefined » après correctif',()=>{
  const win={};vm.runInNewContext(read('catalog-v41.js')+';'+read('fiches-v41.js'),{window:win});run(win);
  const bad=win.CODEX.filter(r=>(r.drops||[]).some(d=>d.some(c=>/undefined/.test(String(c)))));
  assert.strictEqual(bad.length,0);
  assert.ok(!JSON.stringify(win.FICHES).includes('Vox_Solaris_(Quest)'));
});
test('fiche.html charge le correctif avant l’application',()=>{
  const h=read('fiche.html');assert.ok(h.indexOf('data-fixes-v61.js')>0&&h.indexOf('data-fixes-v61.js')<h.search(/app-v\d+\.js/));
  assert.ok(h.indexOf('data-fixes-v61.js')>h.indexOf('fiches-v41.js'));
});
test('simulateurs : feuille de correctifs chargée, barre de résultat sans étiquette divergente',()=>{
  for(const f of ['simulateur.html','slam.html']){const h=read(f);assert.ok(h.includes('sim-fixes-v61.css'));assert.ok(!/id="(sim|slam)-bar"[^>]*aria-label/.test(h));}
});
test('étiquettes : flèche avec rôle, résultats de signalement avec rôle, rang légendaire lisible',()=>{
  assert.ok(read('armes-a-conserver-v61.js').includes('class="keep-arrow" role="img" aria-label='));
  assert.ok(read('signalement.html').includes('id="report-matches" role="group" aria-label='));
  assert.ok(read('mastery.js').includes("'L'+(r-30)+', rang '"));
});
