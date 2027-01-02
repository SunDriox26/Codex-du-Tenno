const test=require('node:test');const assert=require('node:assert');const fs=require('fs');const path=require('path');
const dist=path.join(__dirname,'..','dist');const read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const pages=['index','arsenal','mecanique','ressources','farm','modifications','collections','univers','fiche'];
test('les pages qui montrent des cartes de mods chargent l’agrandissement',()=>{
  for(const p of pages){const h=read(p+'.html');assert.ok(h.includes('<script src="mod-hover-v62.js" defer></script>'),p);assert.ok(h.includes('href="mod-hover-v62.css"'),p);}
});
test('souris, clavier et appui long sont couverts, sans bloquer le clic court',()=>{
  const js=read('mod-hover-v62.js');
  for(const k of ['pointerover','focusin','pointerdown','contextmenu','Escape','wf-augment-icon','.game-image.mod-image'])assert.ok(js.includes(k),k);
  assert.ok(/if\(held&&fig\(e\.target\)\)/.test(js));
});
test('la carte agrandie ne capte pas la souris et respecte la réduction des animations',()=>{
  const css=read('mod-hover-v62.css');assert.ok(css.includes('pointer-events:none'));assert.ok(css.includes('prefers-reduced-motion:reduce'));
});
