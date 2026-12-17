const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const w={window:{}};
for(const name of ['catalog-v33','fiches-v30','craft-groups-v33','warframe-stats-v32','ingredients-v33'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const {CODEX,FICHES,CRAFT_GROUPS,CRAFT_GROUP_ITEMS,WARFRAME_COMPARE_STATS,INGREDIENT_ICONS}=w.window;
const by=new Map([...CODEX,...FICHES,...CRAFT_GROUP_ITEMS].map(x=>[x.id,x]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'–—-]/g,' ').replace(/\s+/g,' ').trim();
const frames=CRAFT_GROUPS.flatMap(g=>g.variants).filter(v=>WARFRAME_COMPARE_STATS[by.get(v.parentId)?.en]);
test('120 Warframe blueprint icons use the exact corresponding Warframe portrait',()=>{
 let n=0;for(const v of frames)for(const id of v.partIds){
  const r=by.get(id),parent=by.get(v.parentId);if(!/sch[ée]ma/i.test(r.name))continue;n++;
  assert.equal(r.image.src,parent.image.src,r.name);
  assert.equal(INGREDIENT_ICONS[r.name].src,parent.image.src,r.name);
 }
 assert.equal(n,120);
});
test('all nineteen repaired pieces have verified imagery, recipes and an acquisition path',()=>{
 const rows=CODEX.filter(x=>x.id.startsWith('item-warframe-'));
 assert.equal(rows.length,19);
 for(const r of rows){
  assert.ok(r.official?.ingredients.length,r.name);assert.ok(r.image?.src&&fs.existsSync('dist/'+r.image.src),r.name);
  assert.ok(r.drops.length||r.warframePartNote,r.name);
  const links=CRAFT_GROUPS.flatMap(g=>g.variants).filter(v=>v.partIds.includes(r.id));
  assert.equal(links.length,1,r.name);assert.ok(by.get(r.reportTargetId));
 }
 assert.equal(by.get('item-warframe-ashsystemes').drops.length,4);
 assert.equal(INGREDIENT_ICONS['Ash - Systèmes'].id,'item-warframe-ashsystemes');
 assert.equal(INGREDIENT_ICONS['Volt - Neuroptiques'].id,'item-warframe-voltneuroptiques');
 assert.equal(by.get('item-3').official.credits,15000);
});
test('no official build recipe is missing a standard component on its family dossier',()=>{
 for(const v of frames){
  const r=by.get(v.parentId),parts=v.partIds.map(id=>by.get(id));
  for(const [name] of r.official?.ingredients||[]){
   if(!/(?:syst[èe]mes|neuroptiques|ch[âa]ssis)/i.test(name))continue;
   if(parts.some(p=>norm(p.name)===norm(name)||(Array.isArray(p.searchAliases)&&p.searchAliases.some(s=>norm(s)===norm(name)))))continue;
   // Other Warframe's component (e.g. Volt Neuroptiques as an ingredient of Chroma) links to its own dossier.
   const icon=INGREDIENT_ICONS[name];assert.ok(icon?.id&&by.get(icon.id)?.official, r.name+' / '+name);
  }
 }
});
