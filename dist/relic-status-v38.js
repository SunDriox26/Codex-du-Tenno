'use strict';
(function(global){
 const keyPattern=/(?:^|\b)(?:(?:Relique|Relic)\s+)?(Lith|M[eé]so|N[eé]o|Axi|Avant[ -]Garde|Vanguard)\s+([A-Z]\d+)(?![\w])/i;
 const labels={farm:'Farmable actuellement',legends:'Légendes de Perita',resurgence:'Résurgence Prime',vault:'Vaultée',unknown:'À vérifier'};
 const norm=s=>typeof s==='string'?s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' '):'';
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 function key(value){
  const m=String(value||'').match(keyPattern);
  if(!m)return '';
  const tier=norm(m[1]);
  return ({lith:'Lith',meso:'Meso',neo:'Neo',axi:'Axi','avant-garde':'Vanguard','avant garde':'Vanguard',vanguard:'Vanguard'})[tier]+' '+m[2].toUpperCase();
 }
 function create(data){
  const farm=new Set(data.active||[]),legends=new Set(data.legends||[]),known=new Set(data.known||[]),retired=new Set(data.explicitVaulted||[]);
  const protectedSets={legends:new Set((data.legendsItems||[]).map(norm)),resurgence:new Set((data.resurgenceItems||[]).map(norm))};
  const descriptions={
   farm:'Source d’obtention de la relique repérée dans les tables officielles du jeu.',
   legends:'Reliques permanentes de Perita : missions ou réputation auprès de Catulast. Ne pas les confondre avec la Résurgence.',
   resurgence:'Relique proposée contre de l’Aya chez Varzia pendant la rotation vérifiée ; ce n’est pas un taux de chute de la relique.',
   vault:'Hors des rotations recensées. Si tu as déjà cette relique, tu peux encore l’ouvrir ; un échange ou une future rotation peut aussi la rendre accessible.',
   unknown:'Aucune disponibilité certaine avec les sources recoupées pour ce relevé.'
  };
  let records=new Map();
  function findRelics(){
   const catalogue=global.CODEX;
   if(catalogue&&records.size===0)records=new Map(catalogue.filter(r=>r.type==='Relique').map(r=>[key(r.en)||key(r.name),r]));
   return records;
  }
  function relicStatus(value,options={}){
   const code=key(value);
   if(!code)return null;
   const now=options.now??Date.now();
   if(legends.has(code))return {key:code,kind:'legends'};
   if(now>=Date.parse(data.snapshotExpires)) return {key:code,kind:'unknown'};
   if(farm.has(code)||Number(data.baro?.[code])>now)return {key:code,kind:'farm'};
   if(Number(data.varzia?.[code])>now)return {key:code,kind:'resurgence'};
   if(retired.has(code))return {key:code,kind:'vault'};
   const relic=options.record||findRelics().get(code);
   const anySpecialSource=(relic?.drops||[]).some(d=>/baro|varzia|catulast|escouade|platinum|aya|ducat|tennocon|recompense de connexion|daily tribute/i.test(norm(d.slice(0,5).join(' '))));
   // An old vault flag alone is not proof; a matching historical opening table, absent active
   // sources and merchant inventory, is required. Leave any merchant/special case uncertain.
   if(relic?.vaulted===true && known.has(code) && !anySpecialSource)return {key:code,kind:'vault'};
   return {key:code,kind:'unknown'};
  }
  function dropStatus(d,r,now){
   // A component's first column names the relic you open, not a way to acquire the relic.
   const source=key(d?.[3])||key(d?.[0]);
   const reward=key(d?.[4])||key(d?.[2]);
   const own=r?.type==='Relique'?key(r.en)||key(r.name):'';
   return source?relicStatus(source,{now,record:own===source?r:null}):reward?relicStatus(reward,{now,record:own===reward?r:null}):null;
  }
  function itemStatus(r,parts,now=Date.now()){
   if(!r)return null;
   if(r.type==='Relique')return relicStatus(key(r.en)||key(r.name),{now,record:r});
   const names=[norm(r.en),norm(r.name)];
   if(names.some(n=>protectedSets.legends.has(n))) return {kind:'legends',item:true};
   if(now<Date.parse(data.snapshotExpires)&&names.some(n=>protectedSets.resurgence.has(n)))return {kind:'resurgence',item:true};
   if(!names.some(n=>/\bprime\b/.test(n)) || r.guide || !['Warframe','Arme principale','Arme secondaire','Arme de mêlée','Arch-Fusil','Arch-Mêlée','Archwing','Compagnon','Arme de sentinelle','Composant','Équipement'].includes(r.type))return null;
   const candidates=(parts||[]).filter(p=>(p.drops||[]).some(d=>key(d[0])||key(d[3])));
   const usable=kind=>kind==='farm'||kind==='legends'||kind==='resurgence';
   const candidateResults=candidates.map(p=>(p.drops||[]).map(d=>dropStatus(d,p,now)).filter(Boolean));
   if(candidates.length>0){
    // Never equate one active relic for one component with full set availability.
    const allParts=candidates.length===(parts||[]).length;
    if(allParts&&candidateResults.every(x=>x.some(s=>s.kind==='farm'||s.kind==='legends')))return {kind:'farm',item:true};
    if(allParts&&candidateResults.every(x=>x.some(s=>usable(s.kind))))return {kind:'resurgence',item:true};
    if(allParts&&candidateResults.every(x=>x.length&&x.every(s=>s.kind==='vault')))return {kind:'vault',item:true};
    return {kind:'unknown',item:true,partial:candidateResults.some(x=>x.some(s=>usable(s.kind)))};
   }
   if(r.type==='Composant'){
    const xs=(r.drops||[]).map(d=>dropStatus(d,r,now)).filter(Boolean);
    const kind=['legends','farm','resurgence'].find(k=>xs.some(x=>x.kind===k));
    if(kind)return {kind,item:true};
    if(xs.length&&xs.every(x=>x.kind==='vault'))return {kind:'vault',item:true};
   }
   return {kind:'unknown',item:true};
  }
  function badge(status){
   if(!status)return '';
   const kind=status.kind;
   const detail=status.item
    ? kind==='legends'?'Équipement disponible par le programme Légendes Prime de Perita, même si certaines anciennes reliques sont vaultées.':kind==='resurgence'?'Équipement de la rotation vérifiée de Varzia ou set dont certaines pièces passent par cette rotation.':kind==='farm'?'Une relique disponible est recensée pour chacune des pièces répertoriées.':kind==='vault'?'Les reliques répertoriées ne sont pas dans les rotations recensées ; celles déjà détenues restent ouvrables.':status.partial?'Certaines pièces sont disponibles, mais pas de disponibilité confirmée pour tout le set.':descriptions.unknown
    : descriptions[kind];
   const words=kind==='vault'&&status.item?'Hors rotation':kind==='unknown'&&status.partial?'Set partiellement vérifié':labels[kind];
   const title=(status.key?status.key+' · ':'')+detail;
   return '<span class="relic-state relic-state--'+kind+'" title="'+esc(title)+'" aria-label="'+esc(words+' — '+title)+'">'+esc(words)+'</span>';
  }
  function legendHTML(){
   const S=data.sources||{};
   return '<aside class="relic-status-legend"><p><strong>Disponibilité relevée le '+esc(data.checked)+'</strong>. Sur un butin, le badge concerne l’obtention de la relique, pas le taux d’ouverture ni la disponibilité de l’équipement complet. Les lieux et pourcentages historiques restent affichés. Les reliques déjà détenues restent ouvrables même hors rotation.</p><p><a href="'+esc(S.drops)+'" target="_blank" rel="noopener noreferrer">Tables officielles</a> · <a href="'+esc(S.legends)+'" target="_blank" rel="noopener noreferrer">Légendes Prime (Perita)</a> · <a href="'+esc(S.resurgence)+'" target="_blank" rel="noopener noreferrer">Rotation actuelle de Varzia</a></p></aside>';
  }
  return {key,relicStatus,dropStatus,itemStatus,badgeForDrop:(d,r)=>badge(dropStatus(d,r)),badgeForItem:(r,parts)=>badge(itemStatus(r,parts)),legendHTML};
 }
 if(typeof module==='object'&&module.exports)module.exports={key,create};
 if(global.CODEX_RELIC_STATUS_V38_DATA)global.CodexRelicStatus=create(global.CODEX_RELIC_STATUS_V38_DATA);
})(typeof window==='object'?window:globalThis);
