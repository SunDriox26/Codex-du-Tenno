'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {calculate}=require('../dist/objectifs.js');
const ctx={window:{}};
for(const file of ['objectifs-recettes','profile-equipment'])vm.runInNewContext(fs.readFileSync(require.resolve('../dist/'+file+'.js'),'utf8'),ctx);
const db=JSON.parse(JSON.stringify(ctx.window.OBJECTIFS_RECETTES));
const key=name=>ctx.window.PROFILE_EQUIPMENT.find(r=>r.name===name).key;
test('Wisp Prime: gamme complète, unique par pièce',()=>{
 const got=calculate(db,{[key('Wisp Prime')]:1});
 assert.equal(got.credits,70000);assert.equal(got.blueprints.length,4);assert.equal(got.crafts.length,3);assert.equal(got.resources.length,13);
 assert.deepEqual(got.unavailable,[]);
});
test('retient un objectif sans recette mais ne lui invente aucun coût',()=>{
 const got=calculate(db,{[key('Sirocco')]:2,[key('Wisp Prime')]:1});
 assert.equal(got.credits,70000);assert.deepEqual(got.unavailable,[[key('Sirocco'),2]]);
});
test('somme la demande de deux cibles avant de calculer les lots partagés',()=>{
 const rows={
  0:['A',null,true,[1,7,true,[[2,1]]]],1:['B',null,true,[1,13,true,[[2,1]]]],
  2:['Pièce',null,true,[3,10,false,[[3,5]]]],3:['Métal','metal',false,null],
 };
 const got=calculate({rows,target:{a:0,b:1}},{a:1,b:1});
 assert.equal(got.credits,30);assert.equal(got.resources[0].n,5);assert.equal(got.crafts[0].output,3);assert.equal(got.blueprints[2].n,1);
});
test('toutes les cibles calculables sont sans boucle',()=>{
 for(const r of ctx.window.PROFILE_EQUIPMENT){if(db.target[r.key]===undefined)continue;assert.equal(calculate(db,{[r.key]:20}).unavailable.length,0,r.name);}
});
