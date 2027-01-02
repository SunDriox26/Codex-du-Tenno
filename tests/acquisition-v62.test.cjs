'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {createFiches,open,renderList}=require('../lib/codex-render.cjs');
const dist=path.join(__dirname,'..','dist'),F=createFiches(dist),p=open(dist,'fiche');p.runApp();
const ask=code=>JSON.parse(p.evaluate('JSON.stringify((()=>{const {CODEX,FICHES,CRAFT_GROUPS,CODEX_ACQUISITION,CodexAcquisition}=window;'+code+'})())'));
const block=id=>{const h=F.render(id).html,i=h.indexOf('<section class="section-data obtain"');return i<0?'':h.slice(i,h.indexOf('</section>',i));};
const idOf=en=>ask('return CODEX.find(x=>x.en==='+JSON.stringify(en)+'&&x.type!=="Composant").id');

test('les textes d’obtention renvoient à de vraies fiches, sans anglais ni donnée vide',()=>{
 const r=ask('const a=CODEX_ACQUISITION,ids=new Set([...CODEX,...FICHES].map(x=>x.id));return {lost:Object.keys(a.r).filter(i=>!ids.has(i)),bad:Object.values(a.r).flat().filter(i=>!a.s[i]).length,s:a.s}');
 assert.deepEqual(r.lost,[]);assert.equal(r.bad,0);
 assert.deepEqual(r.s.filter(t=>/undefined|None|\[object|\b0 %|Blueprint|Eris Mortem/.test(t)),[]);
});
test('chaque Warframe, arme, compagnon et relique dit où l’obtenir, sur la carte et sur la fiche',()=>{
 const ids=new Set(F.publicIds());
 const rows=ask('const t=["Warframe","Arme principale","Arme secondaire","Arme de mêlée","Arme de sentinelle","Arch-Fusil","Arch-Mêlée","Archwing","Sentinelle","Compagnon","Relique","Lame de Zaw"];return CODEX.filter(x=>t.includes(x.type)).map(x=>({id:x.id,name:x.name,card:CodexAcquisition.card(x,craftByMember.get(x.id),byId),block:CodexAcquisition.block(x,craftByMember.get(x.id),byId)}))').filter(x=>ids.has(x.id));
 assert.ok(rows.length>1200,rows.length);
 assert.deepEqual(rows.filter(x=>!x.card||!x.block||/non confirmée/.test(x.block)).map(x=>x.name),[]);
});
test('Rhino : la mission des pièces, le prix du schéma et les reliques du Prime',()=>{
 const html=block(ask('return CRAFT_GROUPS.find(g=>g.variants.some(v=>byId.get(v.parentId)?.en==="Rhino")).id'));
 assert.match(html,/Vénus, Fossa \(Assassinat\) : 38,72\s%/);assert.match(html,/schéma à 35 000 crédits/);assert.match(html,/Rhino Prime[\s\S]*pièce par pièce/);
});
test('une relique dit où elle tombe, ou qu’elle est vaultée',()=>{
 assert.match(block(idOf('Axi A10')),/Vaultée/);assert.match(block(idOf('Axi A24')),/rotation [ABC] : [\d,]+\s%/);
});
test('un marchand est suivi de son lieu, et un objet sans source confirmée le dit',()=>{
 const html=ask('return CodexAcquisition.block({id:"x",name:"Essai",en:"Test",type:"Objet",drops:[["Ostron (Pêcheuse Hai-Luk), Étranger",100,"Essai","Ostron (Fisher Hai-Luk), Offworlder","Test"]]},null,byId)');
 assert.match(html,/Cetus \(Terre\), rang Étranger/);assert.doesNotMatch(html,/100 %/);
 assert.match(ask('return CodexAcquisition.block({id:"x",name:"Essai",en:"Test",type:"Objet",drops:[]},null,byId)'),/Méthode non confirmée/);
});
test('une carte n’affiche que le lieu d’obtention, plus l’effet d’un mod ou d’un Arcane et le critique d’une arme de sentinelle',()=>{
 const cards=(page,search='')=>{const q=open(dist,page);q.location.search=search;q.runApp();return q.element('results').innerHTML.split('<a class="entry"').slice(1);};
 const lines=html=>(html.match(/class="entry-summary"/g)||[]).length;
 for(const type of ['Warframe','Arme principale','Sentinelle','Archwing','Arch-Fusil','Compagnon'])for(const html of cards('arsenal','?type='+encodeURIComponent(type))){assert.match(html,/class="entry-obtain">Où l’obtenir :<\/span> [^<]{3}/);assert.equal(lines(html),1,type);}
 for(const type of ['Mod','Arcane']){const list=cards('modifications','?type='+type);assert.equal(list.length,24);for(const html of list){assert.match(html,/class="entry-obtain"/);assert.equal(lines(html),2,type);}}
 const sentinel=cards('arsenal','?type='+encodeURIComponent('Arme de sentinelle'));assert.ok(sentinel.length>10);assert.ok(sentinel.filter(html=>/entry-summary">[\d,]+ % crit · dégâts critiques ×[\d,]+<\/p><p class="entry-summary"><span class="entry-obtain"/.test(html)).length>=sentinel.length-2);
 for(const html of cards('arsenal','?q=Vitrica'))assert.doesNotMatch(html,/% crit/);
});
