const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const patch=JSON.parse(fs.readFileSync(process.argv[2]||'/tmp/codex-warframe-parts-v33.json','utf8'));
const w={window:{}};
for(const name of ['catalog-v31','fiches-v30','craft-groups-v32','warframe-stats-v32','ingredients'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const {CODEX,catalog,FICHES,CRAFT_GROUPS,CRAFT_GROUP_ITEMS,COUNTS,INGREDIENT_ICONS,WARFRAME_COMPARE_STATS}=w.window;
const by=new Map([...CODEX,...FICHES,...CRAFT_GROUP_ITEMS].map(x=>[x.id,x]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'–—-]/g,' ').replace(/\s+/g,' ').trim();
const updateIcon=(name,r)=>{if(!name)return;const old=INGREDIENT_ICONS[name]||{};INGREDIENT_ICONS[name]={...old,src:r.image.src,id:r.id,kind:r.image.kind||'art',fallback:r.image.fallback||old.fallback||'images/resource-icons/component.svg'};};
const localizedDrops=rows=>rows.map(d=>[String(d[0]).replace(/^Level 10 - 30 Orb Vallis Bounty/,'Vénus/Vallée Orbis — mise à prix niveau 10–30').replace(/Final Stage/g,'Étape finale').replace(/Luckless Expanse/g,'Étendue Désolée').replace(/Falling Glory/g,'Gloire perdue').replace(/Bifrost Echo/g,'Écho Bifrost').replace(/Beacon Shield Ring/g,'Protection de Balise').replace(/\bof\b/g,'sur').replace(/\band\b/g,'et'),...d.slice(1)]);
for(const row of patch.rows){
 assert.ok(!by.has(row.id),row.id);
 assert.ok(row.official?.ingredients?.length&&row.image?.src,row.id);
 if(row.image.src.startsWith('images/'))assert.ok(fs.existsSync('dist/'+row.image.src),row.image.src);
 const link=patch.links.find(l=>l.partId===row.id&&!l.asIngredient);assert.ok(link,row.id);
 row.reportTargetId=link.groupId;row.drops=localizedDrops(row.drops||[]);if(link.subParentId){row.warframePartNote='Depuis la mise à jour 42, un assassinat de Tyl Regor à Titania (Uranus) donne un schéma de chaque forme d’Equinox. Le taux vaut pour le tirage de sa forme (A diurne, B nocturne), sans rotation supplémentaire à déclencher.';row.warframePartSources=[...(row.warframePartSources||[]),'https://www.warframe.com/en/patch-notes/switch/42-0-0'];}
 CODEX.push(row);by.set(row.id,row);
 COUNTS[row.cat]=(COUNTS[row.cat]||0)+1;
 updateIcon(row.name,row);for(const n of row.searchAliases||[])if(norm(n)===norm(row.name))updateIcon(n,row);
}
for(const link of patch.links){
 const group=CRAFT_GROUPS.find(g=>g.id===link.groupId),r=by.get(link.partId);
 assert.ok(group&&r,JSON.stringify(link));const v=group.variants.find(v=>v.parentId===link.parentId);assert.ok(v,link.parentId);
 if(!link.asIngredient&&!v.partIds.includes(link.partId))v.partIds.push(link.partId);
 const sourceParent=by.get(link.subParentId||link.parentId);
 for(const [name] of sourceParent?.official?.ingredients||[]){if(norm(name)===norm(r.name)||(r.searchAliases||[]).some(a=>norm(a)===norm(name)&&norm(a)!==norm(r.name.split(' — ').at(-1))))updateIcon(name,r);}
}
const garuda=by.get(patch.existingGaruda.id);assert.ok(garuda);
const oldGarudaName=garuda.name;garuda.name=patch.existingGaruda.newName||garuda.name;garuda.official=patch.existingGaruda.official;garuda.drops=localizedDrops(patch.existingGaruda.drops);garuda.searchAliases=[...(Array.isArray(garuda.searchAliases)?garuda.searchAliases:[]),oldGarudaName,'Garuda Systems'];garuda.image=patch.existingGaruda.image;garuda.buildSeconds=43200;garuda.warframePartSources=['https://www.warframe.com/droptables','https://content.warframe.com/PublicExport/Manifest/ExportRecipes_fr.json!00_IjkQrzzS88rNZeJpH6sHrQ'];
updateIcon(oldGarudaName,garuda);updateIcon(garuda.name,garuda);
for(const b of patch.blueprints){const r=by.get(b.id);assert.ok(r);r.warframePartNote=b.note;r.warframePartSources=[b.source];if(b.drops?.length)r.drops=localizedDrops(b.drops);}
let countBlueprint=0;
const seen=new Set();
for(const g of CRAFT_GROUPS)for(const v of g.variants){
 const parent=by.get(v.parentId);
 if(!WARFRAME_COMPARE_STATS[parent?.en])continue;
 for(const id of v.partIds){
  const r=by.get(id);if(!r||!(/sch[ée]ma/i.test(r.name)))continue;
  assert.ok(parent.image?.src,parent.name);
  const old=r.image;
  r.image={...parent.image,kind:'art',label:'Portrait '+parent.name,source:parent.image.source||'WFCD / Digital Extremes'};
  if(old?.src&&old.src!==r.image.src)r.image.fallback=old.src;
  updateIcon(r.name,r);for(const key of Object.keys(INGREDIENT_ICONS))if(INGREDIENT_ICONS[key].id===r.id)updateIcon(key,r);
  countBlueprint++;seen.add(id);
 }
}
assert.equal(countBlueprint,120);assert.equal(seen.size,120);
const data='window.CODEX='+JSON.stringify(CODEX)+';\nwindow.COUNTS='+JSON.stringify(COUNTS)+';\n';
for(const f of ['catalog-v33.js','catalog.js'])fs.writeFileSync('dist/'+f,data);
const groups='window.CRAFT_GROUPS='+JSON.stringify(CRAFT_GROUPS)+';\nwindow.CRAFT_GROUP_ITEMS='+JSON.stringify(CRAFT_GROUP_ITEMS)+';\n';
for(const f of ['craft-groups-v33.js','craft-groups.js'])fs.writeFileSync('dist/'+f,groups);
const icons='window.INGREDIENT_ICONS='+JSON.stringify(INGREDIENT_ICONS)+';\n';
for(const f of ['ingredients-v33.js','ingredients.js'])fs.writeFileSync('dist/'+f,icons);
console.log({blueprints:countBlueprint,newPieces:patch.rows.length,links:patch.links.length,entries:CODEX.length});
