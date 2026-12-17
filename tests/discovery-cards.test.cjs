const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const c=require('../dist/discovery-cards-v38.js');
test('titles remove emoji, normalize uppercase without losing key acronyms',()=>{assert.equal(c.title('🌌 NÉANT — Attraction des projectiles'),'Néant — Attraction des projectiles');assert.equal(c.title('🎯 DÉGÂTS IPS'),'Dégâts IPS')});
test('Nataruk displays verified perfect shot critique and acquisition',()=>{const ctx={window:{}};for(const f of ['fiches-v30','weapon-stats'])vm.runInNewContext(fs.readFileSync('dist/'+f+'.js','utf8'),ctx);const r=ctx.window.FICHES.find(r=>r.name==='Nataruk'),w=ctx.window.CODEX_WEAPON_STATS.weapons.find(w=>w.name==='Nataruk');assert.match(c.summary(r,r,w),/Arc · 60 % crit · Récompense La Nouvelle Guerre/);});
test('no fabricated summary fields for unknown guide',()=>{assert.equal(c.summary({type:'Ressource'}),'Ressource')});
test('news entries generated from version data',()=>{const w={window:{}};vm.runInNewContext(fs.readFileSync('dist/codex-news-v38.js','utf8'),w);assert.ok(w.window.CODEX_NEWS.length>=4);assert.ok(w.window.CODEX_NEWS.some(x=>x.id==='codex-1581323065734856724'));});
