/* Reusable, data-derived display titles, pictograms and short summaries.
   The original searchable fields and canonical IDs stay intact. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CodexCards=api;})(typeof window==='object'?window:globalThis,function(){
 const glyphs=['<path d="m12 2 10 6-10 6L2 8zM2 12l10 6 10-6M2 16l10 6 10-6"/>','<circle cx="12" cy="12" r="3"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l4 4m6 6 4 4M19 5l-4 4m-6 6-4 4"/>','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c6 5 6 13 0 18M12 3c-6 5-6 13 0 18"/>','<path d="m12 2 10 10-10 10L2 12zM12 7l5 5-5 5-5-5z"/>','<path d="M12 2 21 6v6c0 5-9 10-9 10S3 17 3 12V6z"/><path d="m8 12 3 3 5-6"/>','<path d="M3 4h18v16H3zM3 9h18M9 4v16m6-16v16"/>','<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>'];
 const acronyms=new Set(['DPS','IPS','IPT','PM','MAJ','WFCD','AURA','CET','PVE','PVP','KDR','AOE','ESO','SO','SP','LR','FR','UI','NPC','PC','PS','PS5','XBOX','RNG','LFG','HP','VS','ETA','XP','HUD']);
 const clean=s=>String(s||'').replace(/[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D]/gu,'').replace(/[*#_`]/g,'').replace(/https?:\/\/[^\s]+/g,'').replace(/^\s*[•>–—-]\s*/,'').replace(/\s+/g,' ').trim();
 function title(s){return clean(s).replace(/(?<![\p{L}\p{N}])[\p{Lu}]{2,}(?![\p{L}\p{N}])/gu,w=>acronyms.has(w)?w:w[0]+w.slice(1).toLocaleLowerCase('fr-FR')); }
 function icon(cat){return '<svg class="codex-cat-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+(glyphs[cat]||glyphs[1])+'</svg>'}
 function clip(s,n=135){s=clean(s);if(s.length<=n)return s;return s.slice(0,n+1).replace(/\s+\S*$/,'').replace(/[.,;: ]+$/,'')+'…'}
 function field(text,names){for(const line of String(text||'').split('\n')){const m=line.match(/^\s*(?:\*\*)?([^:\n]{2,55})\s*:\s*(?:\*\*)?\s*(.*)$/);if(m&&names.test(clean(m[1]))&&clean(m[2]))return clean(m[2]);}return '';}
 function summary(r,related,weapon,placed){
  const g=related||r,text=g.guideText||r.guideText||'',effect=r.arcaneEffect?.stats?.join(' ')||r.modCard?.stats?.join(' ');
  if(r.arcaneEffect&&effect)return clip(effect);
  if(r.modCard&&effect)return clip(effect);
  // « placed » : la carte affiche déjà sa ligne « Où l'obtenir », inutile de le répéter ici.
  const acquisition=placed?'':field(text,/^(Obtention|Acquisition|Où (le |la )?farmer)$/i);
  const stats=field(text,/^Statistiques sans mods$/i);
  if(weapon){const crit=stats.match(/(?:tir parfait\s+)?([\d.,]+)\s*%\s*critique/i)?.[1]||((weapon.criticalChance??null)!==null?Math.round(weapon.criticalChance*10000)/100:null);return clip([/^Arc\b/i.test(stats)?'Arc':r.type,crit!==null&&crit!==undefined?crit+' % crit':null,acquisition].filter(Boolean).join(' · '));}
  const role=field(text,/^(Rôle|Type|Effet|Principe|Objectif|Fonctionnement|Utilité|Dégâts)$/i);
  const body=r.body?.[0]?.[1];if(body)return clip(body);
  if(role&&role.length>12)return clip(role);
  if(acquisition)return clip(acquisition);
  const sentence=String(text).split('\n').map(l=>({raw:l,plain:clean(l)})).find(l=>l.plain.length>24&&!/^\s*(?:#|\*\*[^*]+\*\*\s*$|[•-]\s*)/.test(l.raw)&&!/^Sources|^Vérifié|^Usage officiel|^Statistiques|^\*\*/i.test(l.plain)&&!l.raw.includes('https://')&&!(placed&&/^Obtention|réputation|^Vendeur/i.test(l.plain)));
  if(sentence)return clip(sentence.plain);
  if(role)return clip(role);
  const detail=[r.type,r.mr!=null?'PM '+r.mr:null,r.partCount? r.partCount+' pièces':null,r.drops?.length?r.drops.length+' sources de butin':null,r.official||r.recipe?.length?'Fabrication disponible':null].filter(Boolean);
  return clip(detail.length?detail.join(' · '):(r.family||'Informations et obtention'));
 }
 return {title,icon,summary};
});
