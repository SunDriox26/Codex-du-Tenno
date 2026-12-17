/* Move useful acquisition context to the compare panel; suppress only repeated editorial lines. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.WarframeEditorial=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const stats=/^\s*\*\*(?:Statistiques\s*\(|Stats sans mods\b)/i;
const acquisition=/^\s*\*\*Obtention\s*:\s*\*\*\s*(.+)$/i;
const referenceOnly=s=>/^(?:fiche farm\b|(?:voir|consulter|se référer à)\s+(?:la\s+fiche\b|\/farm\b)|\/farm\b|consulter\s+les\s+sources\b)/i.test(s.trim());
function trimRefs(s){
 return String(s||'').trim().replace(/^(?:normal\s*e?|version normale)\s*(?::|via)?\s*/i,'').replace(/[,;]\s*(?:(?:voir|consulter|se référer à)\s+)?\/farm\b[^;]*\.?$/i,'').replace(/[;,]\s*$/,'').trim();
}
function methodNormal(s){s=trimRefs(s);return s&&!referenceOnly(s)?s:'';}
function methodPrime(s){
 s=String(s||'').replace(/^(?:Prime\s*)?(?::|via|par)\s*/i,'').trim();
 if(!s||/^(?:pièces des\s+)?reliques\b/i.test(s)||/^résurgence\b/i.test(s))return '';
 return s;
}
function extract(guide){
 const lines=String(guide.guideText||'').split('\n');let normal='',prime='',umbra='';
 const a=lines.find(l=>acquisition.test(l));if(!a)return {normal,prime,umbra};
 let body=a.match(acquisition)[1];
 const split=body.split(/(?:;|,)\s*Prime\s*(?=:|via\b|par\b|exclusif\b)/i);
 if(split.length>1){
  normal=methodNormal(split[0]);let p=split.slice(1).join('; ');
  const u=p.split(/[.;]\s*Umbra\s*:\s*/i);prime=methodPrime(u[0]);umbra=u[1]?.trim()||'';
 }else if(/Prime\s*[—–-]/i.test(guide.name||'')){prime=methodPrime(body);}
 else normal=methodNormal(body);
 // The Ash reference points back to the existing dedicated farm guide, not an actual method.
 if(/\bfiche farm\b/i.test(normal)||/^Ash normal\s*:/i.test(normal)&&/\/farm\b/i.test(normal))normal='';
 return {normal,prime,umbra};
}
function suppress(guide){
 return String(guide.guideText||'').split('\n').map((line,i)=>stats.test(line)||acquisition.test(line)?'':line);
}
return {extract,suppress,stats,acquisition};
});
