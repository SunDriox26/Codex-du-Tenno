'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const dist = path.resolve(__dirname, '../dist');
const page = fs.readFileSync(path.join(dist, 'amplificateurs.html'), 'utf8');
const css = fs.readFileSync(path.join(dist, 'amplificateurs-v38.css'), 'utf8');
const layout = [
 ['raplak','shwaak','granmu','rahn','cantic','lega','klamora'],
 ['pencha','shraksun','klebrik','phahd','exard','dissic','propa'],
 ['clapkra','juttni','lohrin','anspatha','suo','plaga','certus']
];
test('sept colonnes numérotées et 21 pièces dans le bon ordre', ()=>{
 assert.deepEqual([...page.matchAll(/class="amp-tier"><strong>(\d)<\/strong>/g)].map(m=>Number(m[1])),[1,2,3,4,5,6,7]);
 assert.match(page,/colspan="4" scope="colgroup"[^>]*>Les Plumes/);
 assert.match(page,/colspan="3" scope="colgroup"[^>]*>Vox Solaris/);
 const body=page.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
 assert.deepEqual([...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>[...m[1].matchAll(/data-part="([^"]+)"/g)].map(v=>v[1])),layout);
 assert.equal((body.match(/Crit\. \d+ %/g)||[]).length,14);
 assert.equal((body.match(/class="amp-stats"/g)||[]).length,21);
});
test('les 21 visuels sont locaux et valides',()=>{
 const assets=[...page.matchAll(/src="(images\/amps\/[^"]+\.webp)"/g)].map(m=>m[1]);
 assert.equal(new Set(assets).size,21);
 for(const a of assets){
  const b=fs.readFileSync(path.join(dist,a));
  assert.ok(b.length>512, a);
  assert.equal(b.toString('ascii',0,4),'RIFF', a);
  assert.equal(b.toString('ascii',8,12),'WEBP', a);
 }
});
test('guide public, liens sources et accès horizontal du tableau',()=>{
 assert.match(page,/111 · Sortir/);
 assert.match(page,/177 · Boucliers/);
 assert.match(page,/747 · Groupes/);
 assert.match(page,/amp-scroll" tabindex="0" role="region"/);
 assert.match(css,/overflow-x: auto/);
 assert.match(css,/max-width: 760px/);
 assert.match(page,/https:\/\/www.warframe.com\/fr\/guides\/quests\/the-sacrifice/);
 assert.match(page,/https:\/\/wiki.warframe.com\/w\/Amp_Guide/);
 assert.ok(fs.existsSync(path.join(dist,'outils.html')));
});
