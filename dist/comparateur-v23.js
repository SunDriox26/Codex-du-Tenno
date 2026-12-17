'use strict';

(async () => {
  const byId = (id) => document.getElementById(id);
  const auth = byId('compare-auth');
  const authNote = byId('compare-auth-note');
  const authLink = byId('compare-auth-link');
  const query = byId('compare-query');
  const type = byId('compare-type');
  const picker=byId('compare-weapon');
  const add=byId('compare-add');
  const see=byId('compare-see');
  const selectedList = byId('compare-selected');
  const table = byId('compare-table');
  const tableWrap = byId('compare-table-wrap');
  const status = byId('compare-status');
  const reset = byId('compare-reset');
  const data = window.CODEX_WEAPON_STATS;
  const site = 'https://codexdutenno.vercel.app';

  const element = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text !== null && text !== undefined) node.textContent = text;
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
    return node;
  };
  const requireProfile = (text) => {
    authNote.textContent = text;
    authLink.hidden = false;
  };
  if (location.origin !== site) {
    requireProfile('Ouvre le profil sur l’adresse du Codex pour te connecter et utiliser le comparateur.');
    return;
  }
  try {
    const response = await fetch('/api/profile?mode=session', {credentials:'same-origin', cache:'no-store'});
    if (response.status === 401) {
      requireProfile('Connecte-toi via Discord pour ouvrir le comparateur.');
      return;
    }
    if (!response.ok) throw Error();
    const session = await response.json();
    if (session?.authenticated !== true) {
      requireProfile('Connecte-toi via Discord pour ouvrir le comparateur.');
      return;
    }
  } catch {
    requireProfile('La connexion n’a pas pu être vérifiée. Recharge la page ou reviens à ton profil.');
    return;
  }
  if (!Array.isArray(data?.weapons) || !data.weapons.length) {
    requireProfile('Les données d’armes ne sont pas disponibles. Essaie de recharger la page.');
    return;
  }
  if (typeof data.source === 'string' && data.source.startsWith('https://content.warframe.com/PublicExport/Manifest/ExportWeapons_fr.json!')) {
    byId('compare-source').href = data.source;
  }
  const normalized = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const collator = new Intl.Collator('fr', {sensitivity:'base', numeric:true});
  const sorted = data.weapons.map(w => ({...w, names:[normalized(w.name),normalized(w.en)]}))
    .sort((a,b) => collator.compare(a.name,b.name));
  const types = [...new Set(sorted.map(w=>w.type))].sort(collator.compare);
  const selected = new Map();
  let visibleWeapons = new Map();
  const display = new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
  const num = (v, suffix='') => typeof v === 'number' && Number.isFinite(v) ? display.format(v) + suffix : '—';
  const percent = (v) => typeof v === 'number' ? num(v*100, ' %') : '—';

  const metrics = [
    ['Type d’arme','type',v=>v??'—'],
    ['Palier de maîtrise','masteryReq',v=>num(v)],
    ['Dégâts de base (export)','totalDamage',v=>num(v)],
    ['Chances de critique','criticalChance',percent],
    ['Multiplicateur critique','criticalMultiplier',v=>num(v,'×')],
    ['Chances de statut','procChance',percent],
    ['Cadence de tir','fireRate',v=>num(v,' tirs/s'),w=>w.type!=='Arme de mêlée'&&w.type!=='Arch-Mêlée'],
    ['Vitesse d’attaque','fireRate',v=>num(v),w=>w.type==='Arme de mêlée'||w.type==='Arch-Mêlée'],
    ['Mode de tir','trigger',v=>({AUTO:'Automatique',SEMI:'Semi-automatique',RAFALE:'Rafale','Rafale Auto':'Rafale automatique',MAINTENUE:'Maintenu',CHARGÉE:'Chargé',ACTIVÉE:'Activé',DUPLEX:'Duplex'})[v]??v??'—'],
    ['Chargeur','magazineSize',v=>num(v)],
    ['Rechargement','reloadTime',v=>num(v,' s'),w=>w.magazineSize>0],
    ['Tirs multiples','multishot',v=>num(v)],
    ['Portée de mêlée','range',v=>num(v,' m')],
    ['Dommages d’attaque lourde','heavyAttackDamage',v=>num(v)],
    ['Durée du combo','comboDuration',v=>num(v,' s')],
    ['Suivi de frappe','followThrough',percent]
  ];
  for (const t of types) type.append(element('option', t, {value:t}));

  function updateAdd() {
    const weapon=visibleWeapons.get(picker.value);
    add.disabled=!weapon||selected.has(weapon.key)||selected.size>=3;
    add.textContent=weapon&&!selected.has(weapon.key)?'Ajouter '+weapon.name:'Ajouter à la comparaison';
  }
  function renderResults() {
    const terms=normalized(query.value);
    const matches=sorted.filter(w=>(!type.value||w.type===type.value)&&(!terms||w.names.some(n=>terms.split(' ').every(t=>n.includes(t)))));
    const relevant=w=>w.names.includes(terms)?0:w.names.some(n=>n.startsWith(terms))?1:2;
    if(terms)matches.sort((a,b)=>relevant(a)-relevant(b)||collator.compare(a.name,b.name));
    visibleWeapons=new Map(matches.map(w=>[w.key,w]));
    picker.replaceChildren(element('option','Choisir parmi les résultats…',{value:''}));
    for(const w of matches){
      const option=element('option',w.name+(selected.has(w.key)?' — déjà ajoutée':' · '+w.type),{value:w.key});
      option.disabled=selected.has(w.key);
      picker.append(option);
    }
    picker.disabled=!matches.length||selected.size>=3;
    // Never auto-pick the first match; selecting a named weapon is explicit.
    picker.value='';
    byId('compare-result-status').textContent=matches.length===0?'Aucune arme trouvée.':display.format(matches.length)+' arme(s) trouvée(s) · '+selected.size+'/3 sélectionnée(s).';
    updateAdd();
  }

  function renderSelection() {
    const weapons = [...selected.values()];
    selectedList.replaceChildren();
    for (const w of weapons) {
      const row = element('li');
      const button = element('button', null, {type:'button', class:'compare-action compare-remove','aria-label':`Retirer ${w.name}`});
      button.append(element('strong',w.name),element('span','× Retirer'));
      button.addEventListener('click',()=> {selected.delete(w.key);renderResults();renderSelection();});
      row.append(button);
      selectedList.append(row);
    }
    reset.disabled = !weapons.length;
    status.textContent = weapons.length < 2 ? 'Choisis au moins deux armes.' : weapons.length===2 ?
      '2 armes sélectionnées. Tu peux en ajouter une troisième.' :
      '3 armes sélectionnées. Pour en ajouter une autre, retire d’abord une arme.';
    tableWrap.hidden = weapons.length < 2;
    see.hidden=weapons.length<2;
    see.textContent='Voir le comparatif ('+weapons.length+' armes)';
    table.dataset.columns = weapons.length;
    const thead = table.tHead;
    const tbody = table.tBodies[0];
    thead.replaceChildren();
    tbody.replaceChildren();
    if (weapons.length < 2) return;
    const top = element('tr');
    top.append(element('th','Statistique',{scope:'col'}));
    for (const w of weapons) {
      const th = element('th',null,{scope:'col'});
      if (/^(item-|codex-)\d+$/.test(w.urlId)) {
        const p = new URLSearchParams({id:w.urlId,back:'/comparateur.html'});
        th.append(element('a',w.name,{href:'fiche.html?'+p}));
      } else {
        th.textContent = w.name;
      }
      top.append(th);
    }
    thead.append(top);
    for (const [label,key,format,show=()=>true] of metrics) {
      if (!weapons.some(w=>show(w)&&w[key]!==undefined&&w[key]!==null)) continue;
      const row = element('tr');
      row.append(element('th',label,{scope:'row'}));
      for (const w of weapons) row.append(element('td',show(w)?format(w[key]):'—'));
      tbody.append(row);
    }
  }
  query.addEventListener('input',renderResults);
  query.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();query.blur();}});
  type.addEventListener('change',renderResults);
  picker.addEventListener('change',updateAdd);
  add.addEventListener('click',()=>{
    const w=visibleWeapons.get(picker.value);
    if(!w||selected.has(w.key)||selected.size>=3)return;
    selected.set(w.key,w);
    renderResults();
    renderSelection();
  });
  see.addEventListener('click',()=>tableWrap.scrollIntoView({block:'start',behavior:'smooth'}));
  reset.addEventListener('click',()=>{selected.clear();renderResults();renderSelection();});
  renderResults();
  renderSelection();
  auth.hidden = true;
  byId('compare-tool').hidden = false;
  byId('compare-output').hidden = false;
})();
