'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const S=require('../dist/search-engine-v38.js'),row={type:'Guide',search:'elements et combinaisons : froid + poison = viral'};
test('le repli retrouve tous les mots, dans le désordre et au pluriel',()=>{
 assert(!S.queryMatches(row,S.parse('poison viral')));
 for(const q of ['poison viral','viral poison','le poison et le viral','poisons'])assert(S.looseMatches(row,S.parse(q)),q);
 assert(!S.looseMatches(row,S.parse('poison gaz')));assert(!S.looseMatches(row,S.parse('de la')));
});
test('weapon-classes-v62.js est à jour avec les données de l’Atelier',()=>{
 assert.equal(fs.readFileSync(path.join(__dirname,'../dist/weapon-classes-v62.js'),'utf8'),require('../scripts/generate-weapon-classes.cjs').build());
});
