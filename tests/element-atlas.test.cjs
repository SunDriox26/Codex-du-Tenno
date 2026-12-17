const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const w={window:{}};
for(const name of ['fiches-v30','element-atlas-v35','report-index-v35'])vm.runInNewContext(fs.readFileSync('dist/'+name+'.js','utf8'),w);
const a=w.window.CODEX_ELEMENT_ATLAS,by=new Map(w.window.FICHES.map(r=>[r.id,r]));
test('six elemental combinations and three distinct Tau combinations',()=>{
 assert.deepEqual(JSON.parse(JSON.stringify(a.pairings)),[['poison','glace','viral'],['poison','electricite','corrosif'],['feu','poison','gaz'],['feu','glace','explosion'],['feu','electricite','radiations'],['glace','electricite','magnetique']]);
 assert.deepEqual(JSON.parse(JSON.stringify(a.tau)),[['tau','impact','attache'],['tau','perforation','moelle'],['tau','tranchant','dechirure']]);
});
test('separate IPS page, all old source content accessible, unique redirects',()=>{
 assert.equal(a.groups[a.elementPage].keys.length,14);
 assert.deepEqual([...a.groups[a.ipsPage].keys],['impact','perforation','tranchant']);
 assert.equal(Object.keys(a.redirects).length,32);
 for(const item of Object.values(a.items)){assert.ok(item.summary&&item.duration&&item.stacks&&item.maximum);for(const id of item.ids){assert.ok(by.get(id)?.guideText);assert.ok(a.redirects[id]||a.groups[id]);}}
 for(const id of Object.keys(a.redirects))assert.ok(!w.window.REPORT_INDEX.some(row=>row[0]===id));
 for(const id of [a.elementPage,a.ipsPage])assert.ok(w.window.REPORT_INDEX.some(row=>row[0]===id));
});
