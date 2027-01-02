/* Type-first Codex search. Shared with the regression tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CodexSearch=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[’'–—-]/g,' ').replace(/\s+/g,' ');
const WEAPONS=['Arme principale','Arme secondaire','Arme de mêlée','Arch-Fusil','Arch-Mêlée','Arme de sentinelle'];
const TYPES=[
 ['Arcane',['Arcane'],['arcane','arcanes']],
 ['Mod',['Mod'],['mod','mods','modification','modifications']],
 ['Warframe',['Warframe'],['warframe','warframes']],
 ['Armes',WEAPONS,['arme','armes']],
 ['Arme principale',['Arme principale'],['arme principale','armes principales']],
 ['Arme secondaire',['Arme secondaire'],['arme secondaire','armes secondaires']],
 ['Arme de mêlée',['Arme de mêlée'],['arme de melee','armes de melee']],
 ['Ressource',['Ressource'],['ressource','ressources']],
 ['Relique',['Relique'],['relique','reliques']],
 ['Compagnon',['Compagnon'],['compagnon','compagnons']],
 ['Sentinelle',['Sentinelle'],['sentinelle','sentinelles']],
 ['Archwing',['Archwing'],['archwing','archwings']],
 ['Arch-Fusil',['Arch-Fusil'],['arch fusil','arch fusils']],
 ['Arch-Mêlée',['Arch-Mêlée'],['arch melee','arch melees']],
 ['Arme de sentinelle',['Arme de sentinelle'],['arme de sentinelle','armes de sentinelle']],
 ['Composant',['Composant'],['composant','composants']],
 ['Poisson',['Poisson'],['poisson','poissons']],
 ['Équipement',['Équipement'],['equipement','equipements']],
 ['Guide',['Guide'],['guide','guides']],
 ['Mécanique',['Mécanique'],['mecanique','mecaniques','mecanique du jeu']],
 ['Faction',['Faction'],['faction','factions']],
 ['Personnage',['Personnage'],['personnage','personnages']],
 ['Quête',['Quête'],['quete','quetes']],
 ['Objet',['Objet'],['objet','objets']],
 ['Dossier de fabrication',['Dossier de fabrication'],['dossier de fabrication','dossiers de fabrication']]
];
const typeMembers=t=>TYPES.find(row=>row[0]===t)?.[1]||[t];
const aliases=TYPES.flatMap(([label,types,a])=>a.map(word=>({word,label,types}))).sort((a,b)=>b.word.length-a.word.length);
const arcaneNames={
 'melee':'Armes de mêlée','de melee':'Armes de mêlée','arme de melee':'Armes de mêlée','armes de melee':'Armes de mêlée',
 'warframe':'Warframe','warframes':'Warframe','de warframe':'Warframe',
 'pistolet':'Pistolet','pistolets':'Pistolet','secondaire':'Pistolet','secondaires':'Pistolet','arme secondaire':'Pistolet','armes secondaires':'Pistolet',
 'principale':'Armes principales','principales':'Armes principales','arme principale':'Armes principales','armes principales':'Armes principales',
 'fusil a pompe':'Fusils à pompe','fusils a pompe':'Fusils à pompe','de fusil a pompe':'Fusils à pompe','de fusils a pompe':'Fusils à pompe','shotgun':'Fusils à pompe',
 'arc':'Arcs','arcs':'Arcs','d arc':'Arcs','operateur':'Opérateur','operateurs':'Opérateur','amplificateur':'Amplificateurs','amplificateurs':'Amplificateurs','kitgun':'Kitguns','kitguns':'Kitguns','zaw':'Zaws','zaws':'Zaws'
};
function parse(query){
 const q=normalize(query);
 // A named public guide is a subject, not a generic weapon-type filter.
 if(/^(?:armes? (?:a conserver|a garder|a ne pas vendre)|amplificateurs?|amps?)$/.test(q))return {q,term:q,label:'',types:[],family:''};
 if(/^(?:mod|mods) riven(s)?$/.test(q))return {q,term:'riven',label:'',types:[],family:''};
 const preset=aliases.find(a=>q===a.word||q.startsWith(a.word+' '));
 if(!preset)return {q,term:q,label:'',types:[],family:''};
 let term=q.slice(preset.word.length).trim(),family='';
 if(preset.label==='Arcane'&&Object.hasOwn(arcaneNames,term)){family=arcaneNames[term];term='';}
 return {q,term,label:preset.label,types:preset.types,family};
}
const rowTypes=r=>[r.type,...(r.groupTypes||[])];
function typeMatches(r,type){return !type||typeMembers(type).some(t=>rowTypes(r).includes(t));}
function intentMatches(r,intent){return !intent.types.length||intent.types.some(t=>rowTypes(r).includes(t));}
const familyMatches=(r,f)=>!f||r.family===f||r.groupFamilies?.includes(f);
// Repli quand l'expression entière n'est écrite nulle part : tous les mots doivent être présents,
// dans n'importe quel ordre, pluriels et petits mots de liaison ignorés.
const LINK_WORDS=new Set(['de','du','des','d','la','le','les','l','un','une','et','a','au','aux','en','pour','avec','sur','dans','the','of']);
const singular=w=>w.length>3?w.replace(/[sx]$/,''):w;
function looseWords(term){return normalize(term).split(/[^a-z0-9%+]+/).filter(w=>w&&!LINK_WORDS.has(w)).map(singular);}
function looseMatches(r,intent){
 if(!intentMatches(r,intent)||!familyMatches(r,intent.family))return false;
 const words=looseWords(intent.term);
 if(!words.length)return false;
 const text=' '+r.search;
 return words.every(w=>new RegExp('[^a-z0-9]'+w.replace(/[+]/g,'\\$&')).test(text));
}
function queryMatches(r,intent){
 if(!intentMatches(r,intent)||!familyMatches(r,intent.family))return false;
 if(!intent.term)return true;
 return r.search.includes(intent.term);
}
function rank(r,intent){
 const q=intent.term;if(!q)return 0;
 if(r.guidePage&&r.guide&&[r.key,...(Array.isArray(r.searchAliases)?r.searchAliases.map(normalize):[])].includes(q))return -1;
 const names=[r.key,r.enKey,normalize(r.alias),...((Array.isArray(r.searchAliases)?r.searchAliases:[]).map(normalize))].filter(Boolean);
 if(names.some(n=>n===q))return 0;
 if(names.some(n=>n.startsWith(q)))return 1;
 if(names.some(n=>n.split(/\s+/).includes(q)||n.includes(' '+q)))return 2;
 if(names.some(n=>n.includes(q)))return 3;
 // Type or effect matches are more relevant than full-text mentions in unrelated guides.
 if(normalize([r.type,r.family,...(r.arcaneEffect?.stats||[]),...(r.modCard?.stats||[])].join(' ')).includes(q))return 4;
 return 5;
}
function actualTypeOptions(rows){
 const available=new Set(rows.flatMap(rowTypes));const official=TYPES.map(([label,types])=>[label,types]).filter(([,types])=>types.some(t=>available.has(t)));
 const listed=new Set(official.map(([n])=>n));
 return [...official.map(([n])=>n),...[...available].filter(t=>t&&!listed.has(t)).sort((a,b)=>a.localeCompare(b,'fr'))];
}
return {normalize,parse,typeMatches,intentMatches,queryMatches,looseMatches,looseWords,rank,typeMembers,actualTypeOptions,familyMatches};
});
