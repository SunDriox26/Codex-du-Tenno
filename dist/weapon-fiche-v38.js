'use strict';

(() => {
  const weapons = window.CODEX_WEAPON_STATS || {weapons:[]};
  const damage = window.CODEX_WEAPON_DAMAGE || {};
  const builds = window.PUBLIC_CODEX_BUILDS?.guides || {};
  const typeNames = new Set(['Arme principale','Arme secondaire','Arme de mêlée','Arch-Fusil','Arch-Mêlée','Arme de sentinelle']);
  const damageTypes = {impact:'Impact',puncture:'Perforation',slash:'Tranchant',heat:'Feu',cold:'Glace',electricity:'Électricité',toxin:'Poison',blast:'Explosion',radiation:'Radiations',gas:'Gaz',magnetic:'Magnétique',viral:'Viral',corrosive:'Corrosif',void:'Néant',tau:'Tau',cinematic:'Cinématique',shieldDrain:'Drain de bouclier',healthDrain:'Drain de santé',energyDrain:'Drain d’énergie',true:'Dégâts vrais'};
  const modes = {AUTO:'Automatique',SEMI:'Semi-automatique',RAFALE:'Rafale','Rafale Auto':'Rafale automatique',MAINTENUE:'Maintenu',CHARGÉE:'Chargé',ACTIVÉE:'Activé',DUPLEX:'Duplex'};
  const tuple = row => row.type+'\0'+row.en;
  const byExact = new Map(weapons.weapons.map(w=>[tuple(w),w]));
  const byLink = new Map(weapons.weapons.map(w=>[w.urlId,w]));
  const isWeapon = row => typeNames.has(row?.type) || (row?.type==='Guide' && row.cat===4 && !!builds[row.id] && builds[row.id].type==='Guide');
  function find(row,catalogRow) {
    for(const entry of [row,catalogRow]) {
      if(!entry) continue;
      const stats=byLink.get(entry.id)||byExact.get(tuple(entry));
      if(stats) return stats;
    }
    return null;
  }

  const e = s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const numeric=n=>typeof n==='number' && Number.isFinite(n);
  const number=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:2});
  const numberText=(n,suffix='')=>numeric(n)?number(n)+suffix:'Non renseigné';
  const percent=n=>numeric(n)?number(n*100)+' %':'Non renseignée';
  const mult=n=>numeric(n)?'×'+number(n):'Non renseigné';
  const tag=(label,value)=>'<div><dt>'+e(label)+'</dt><dd>'+e(value)+'</dd></div>';
  const safeSource=(href,label)=>'<a href="'+e(href)+'" target="_blank" rel="noopener noreferrer">'+e(label)+'</a>';
  const damageParts=row=>Object.entries(row||{}).filter(([,n])=>numeric(n)&&n>0);
  const damageText=row=>damageParts(row).map(([k,n])=>(damageTypes[k]||k)+' '+number(n)).join(' · ');
  function fieldIn(guide,kind) {
    const prefix=kind==='stats'?/^\*\*Statistiques sans mods\s*:\*\*\s*/i:/^\*\*Obtention\s*:\*\*\s*/i;
    const line=String(guide?.guideText||'').split('\n').map(l=>l.trim()).find(l=>prefix.test(l));
    return line?line.replace(prefix,''):'';
  }

  // Existing editorial text explicitly labels these values. The general
  // Nataruk export combines statistics that do not describe the same mode.
  function natarukModeStats(guide) {
    const result={};
    const note=fieldIn(guide,'stats');
    for(const name of ['Tir parfait','Tir chargé']){
      const seg=note.match(new RegExp(name+' ([^.]+)\\.', 'i'));
      if(!seg)continue;
      const c=seg[1].match(/(\d+(?:,\d+)?)\s*%\s*critique/i);
      const m=seg[1].match(/×\s*(\d+(?:,\d+)?)/);
      const s=seg[1].match(/(?:statut\s*(\d+(?:,\d+)?)\s*%|(\d+(?:,\d+)?)\s*%\s*statut)/i);
      const f=x=>x===undefined?undefined:Number(x.replace(',','.'));
      result[name]={crit:c?f(c[1])/100:undefined,mult:m?f(m[1]):undefined,status:s?f(s[1]||s[2])/100:undefined};
    }
    return result;
  }

  function buildCards(guide, backId) {
    const pub=builds[guide?.id];
    if(!pub?.builds?.length)return '';
    const subtitle={survie:'Tenir sous pression',dps:'Optimiser les dégâts','niveau-maximal':'Se préparer à l’endurance'};
    return '<section class="section-data weapon-build-section"><p class="eyebrow">Configurations du Codex</p><h2>Choisir un build</h2><div class="weapon-build-grid">'+pub.builds.map((b,i)=>{
      const q=new URLSearchParams({guide:guide.id,build:b.id||String(i)});
      return '<a class="weapon-build-card" href="build-public.html?'+e(q.toString())+'"><span class="weapon-build-tag">'+e(subtitle[b.id]||'Exemple de configuration')+'</span><strong>'+e(b.label||b.heading)+'</strong><span>Mods, arcanes et conseils</span></a>';
    }).join('')+'</div><p class="small">Exemples théoriques à adapter en jeu. Le niveau maximal n’est pas garanti.</p></section>';
  }

  function details(row, options={}) {
    if(!isWeapon(row))return '';
    const {technical, guide, renderInline=e, nested=false}=options;
    const stats=find(row,technical);
    const d=damage[stats?.key];
    const base=stats?.en==='Nataruk'?null:stats;
    const nataruk=stats?.en==='Nataruk';
    const melee=/mêlée/i.test(row.type);
    const title=nested?'h3':'h2';
    const mastery=stats?.masteryReq ?? technical?.mr ?? row.mr;
    const info=fieldIn(guide,'stats');
    const acquisition=fieldIn(guide,'obtain');
    const parts=damageText(d?.base);
    let res='<section class="section-data weapon-dossier"><'+title+'>'+e(nested?row.name:'Statistiques sans mods')+'</'+title+'>';
    if(nataruk){
      res+='<p class="small">Les statistiques changent selon le niveau de charge. Les valeurs sont présentées par tir pour ne pas mélanger les modes.</p><dl class="weapon-stat-grid">'+tag('Maîtrise requise',numberText(mastery))+tag('Type de tir',modes[stats.trigger]||'Non renseigné')+'</dl>';
    }else if(stats){
      res+='<dl class="weapon-stat-grid">'+tag('Chance critique',percent(base.criticalChance))+tag('Multiplicateur critique',mult(base.criticalMultiplier))+tag('Chance de statut',percent(base.procChance))+tag('Dégâts de base',numberText(base.totalDamage))+tag('Maîtrise requise',numberText(mastery));
      if(numeric(base.fireRate)&&base.fireRate>0)res+=tag(melee?'Vitesse d’attaque':'Cadence de tir',numberText(base.fireRate,melee?'':' tirs/s'));
      if(base.trigger)res+=tag('Type de tir',modes[base.trigger]||base.trigger);
      if(numeric(base.magazineSize))res+=tag('Chargeur',numberText(base.magazineSize));
      if(numeric(base.reloadTime)&&base.magazineSize>0)res+=tag('Rechargement',numberText(base.reloadTime,' s'));
      if(numeric(base.range)&&melee)res+=tag('Portée',numberText(base.range,' m'));
      res+='</dl><p class="weapon-damage-summary"><strong>Types de dégâts :</strong> '+e(parts||'Répartition non renseignée dans les données disponibles.')+'</p>';
    }else{
      res+='<dl class="weapon-stat-grid">'+tag('Maîtrise requise',numberText(mastery))+'</dl><p class="small">Pas de statistiques chiffrées structurées dans les données disponibles pour cette arme. Les valeurs absentes ne valent pas zéro.</p>';
    }
    if(d?.attacks?.length){
      const modeStats=nataruk?natarukModeStats(guide):{};
      const ordered=nataruk?[...d.attacks].sort((a,b)=>['Tir parfait','Tir chargé','Tir rapide'].indexOf(a.name)-['Tir parfait','Tir chargé','Tir rapide'].indexOf(b.name)):d.attacks;
      const attacks=ordered.map(a=>{
        const values=modeStats[a.name]||{};
        const components=damageParts(a.damage);
        const total=components.length?components.reduce((s,[,n])=>s+n,0):null;
        const showCrit=nataruk||[values.crit,values.mult,values.status].some(numeric);
        return '<article class="weapon-mode"><h4>'+e(a.name)+'</h4><p><strong>'+e(numberText(total))+'</strong>'+(numeric(total)?' dégâts':'')+(a.kind?' · '+e(a.kind):'')+'</p><p class="small">'+e(damageText(a.damage)||'Types de dégâts non renseignés.')+'</p>'+(showCrit?'<dl class="weapon-mode-grid">'+tag('Chance critique',percent(values.crit))+tag('Multiplicateur critique',mult(values.mult))+tag('Chance de statut',percent(values.status))+'</dl>':'')+'</article>';
      }).join('');
      const heading=nataruk?'Modes de tir':'Modes et attaques';
      const inner='<div class="weapon-modes-grid">'+attacks+'</div><p class="small">Les dégâts des modes et des explosions ne s’additionnent pas systématiquement. '+(nataruk?'Les critiques du tir rapide ne sont pas renseignés dans la fiche de référence.':'Les chances de critique et de statut propres à chaque mode ne sont pas renseignées ici.')+'</p>';
      res+=nataruk?'<h3>'+heading+'</h3>'+inner:'<details class="weapon-mode-detail"'+(ordered.length<=4?' open':'')+'><summary>'+heading+' · '+number(ordered.length)+'</summary>'+inner+'</details>';
    }else if(stats){
      res+='<p class="small">Aucun détail par mode ou attaque distincte dans le relevé pour cette arme.</p>';
    }
    res+='<div class="weapon-acquisition"><h'+(nested?4:3)+'>Obtention</h'+(nested?4:3)+'><p>'+(acquisition?renderInline(acquisition):technical?.drops?.length||row.drops?.length?'Voir la rubrique « Obtention et taux de butin » ci-dessous.':technical?.official||technical?.recipe?.length||row.official||row.recipe?.length?'Voir le schéma et les composants dans la rubrique de fabrication.':'Méthode d’obtention non renseignée dans ce relevé.')+'</p></div>';
    if(info)res+='<details class="weapon-editorial-notes"><summary>Notes de la fiche d’origine</summary><p>'+renderInline(info)+'</p></details>';
    const sources=[];
    if(stats&&!nataruk&&typeof weapons.source==='string'&&weapons.source.startsWith('https://content.warframe.com/PublicExport/'))sources.push(safeSource(weapons.source,'Export officiel des armes'));
    if(d?.attacks?.length||parts)sources.push(safeSource('https://github.com/WFCD/warframe-items/tree/fb450c77c528ad3d5530ab389a05fb0292f6f169','WFCD'));
    return res+(sources.length?'<p class="small weapon-sources">'+sources.join(' · ')+'</p>':'')+'</section>';
  }
  function shortLink(raw) {
    try {
      const u=new URL(raw);
      const h=u.hostname.toLowerCase(), p=u.pathname.toLowerCase();
      if((h==='warframe.com'||h.endsWith('.warframe.com'))&&/warframeusagedata/i.test(p))return 'Données officielles d’usage';
      if((h==='warframe.com'||h.endsWith('.warframe.com'))&&p.includes('/community/stats'))return 'Statistiques communauté';
      if((h==='warframe.com'||h.endsWith('.warframe.com'))&&p.includes('/droptables'))return 'Tables de drop';
      if(h==='github.com'&&p.startsWith('/wfcd/warframe-items'))return 'WFCD';
      if(h==='content.warframe.com')return 'Export officiel Warframe';
      if(h==='wiki.warframe.com')return 'Wiki Warframe';
      if(h==='warframe.com'||h.endsWith('.warframe.com'))return 'Warframe officiel';
      return h.replace(/^www\./,'');
    }catch{return raw;}
  }

  window.CodexWeaponFiches={isWeapon, find, details, buildCards, fieldIn, shortLink};
})();
