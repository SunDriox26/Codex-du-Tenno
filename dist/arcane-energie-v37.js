'use strict';
(function(global){
  const EPS=1e-8;
  function numeric(text) {
    if(typeof text==='number') return Number.isFinite(text)?text:null;
    const value=(text||'').trim().replace(/[\s\u00a0\u202f]+/g,'').replace(',','.');
    if(!/^\d+(?:\.\d+)?$/.test(value)) return null;
    const n=Number(value);
    return Number.isFinite(n)?n:null;
  }
  function calculate({max,mean,rank,reference,uptime=null,classicUptime=null},arcane) {
    const cap=arcane?.caps?.[rank], coefficient=arcane?.coefficient, activation=arcane?.activation;
    if(![max,mean,rank,reference,cap,coefficient,activation].every(Number.isFinite) || max<0 || mean<0 || mean>max || reference<0 || coefficient<=0 || activation<0 || activation>1 || ![uptime,classicUptime].every(v=>v===null||(Number.isFinite(v)&&v>=0&&v<=100))) return null;
    if(!max && uptime!==null && uptime>0) return null;
    const threshold=max*activation, activeBonus=max?Math.min(max*coefficient,cap):0;
    const meanActive=Boolean(max && mean+EPS>=threshold), pointBonus=meanActive?activeBonus:0;
    const trend=activeBonus>reference+EPS?'above':activeBonus+EPS<reference?'below':'equal';
    const requiredEnergy=reference<=cap ? reference / coefficient : null;
    const classicWeighted=reference*(classicUptime===null?1:classicUptime/100);
    const weighted=uptime===null?null:activeBonus*uptime/100;
    const uptimeNeeded=activeBonus>0?classicWeighted/activeBonus*100:null;
    return {max,mean,threshold,activeBonus,pointBonus,meanActive,trend,requiredEnergy,reference,cap,weighted,classicWeighted,uptimeNeeded,uptime};
  }
  if(typeof module==='object'&&module.exports) module.exports={numeric,calculate};
  if(!global.document || !global.CODEX_ENERGY_ARCANE) return;
  const {arcane,alternatives}=global.CODEX_ENERGY_ARCANE;
  const el=id=>document.getElementById('ae-'+id);
  const number=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
  const fmt=v=>number.format(v);
  const pct=v=>`+${fmt(v)} %`;
  const describe=(node,text)=>{node.textContent=text;};
  const form=el('form');
  let priorCustom='';
  el('custom').addEventListener('input',()=>{priorCustom=el('custom').value;});
  function chart(result){
    if(!result.max){el('svg').textContent='Pas de courbe : aucune réserve d’énergie.';return;}
    const X0=55, X1=699, Y0=213, Y1=30;
    const top=Math.max(1,result.activeBonus,result.reference)*1.13;
    const x=e=>X0+(X1-X0)*e/result.max;
    const y=b=>Y0-(Y0-Y1)*b/top;
    const threshold=x(result.threshold), mean=x(result.mean), a=y(result.activeBonus), b=y(result.reference), point=y(result.pointBonus);
    // Dynamic values in SVG derive only from finite validated numbers; no user-controlled HTML.
    el('svg').innerHTML=`<svg viewBox="0 0 725 255" role="img" aria-labelledby="ae-svg-title ae-svg-desc" xmlns="http://www.w3.org/2000/svg"><title id="ae-svg-title">Bonus de tir multiple en fonction de l’énergie actuelle</title><desc id="ae-svg-desc">Bonus nul sous ${fmt(result.threshold)} points d’énergie, puis ${pct(result.activeBonus)}. Référence active : ${pct(result.reference)}. Au niveau d'énergie moyen, Surcharge affiche ${pct(result.pointBonus)}.</desc>
      <path d="M${X0} ${Y1}V${Y0}H${X1}" class="ae-axis" fill="none"/>
      <path d="M${X0} ${b}H${X1}" class="ae-ref" fill="none"/>
      <path d="M${threshold} ${Y1}V${Y0}" class="ae-jump" fill="none"/>
      <path d="M${mean} ${Y1}V${Y0}" class="ae-marker" fill="none"/>
      <path d="M${X0} ${Y0}H${threshold} M${threshold} ${a}H${X1}" class="ae-curve" fill="none"/>
      <circle cx="${threshold}" cy="${Y0}" r="4" class="ae-open"/><circle cx="${threshold}" cy="${a}" r="4" class="ae-dot"/>
      <circle cx="${mean}" cy="${point}" r="5" class="ae-point"/>
      <text x="55" y="23">Bonus (%)</text><text x="48" y="220" text-anchor="end">0</text>
      <text x="55" y="243">0</text><text x="699" y="243" text-anchor="end">${fmt(result.max)}</text>
      <text x="377" y="243" text-anchor="middle">Énergie actuelle</text>
    </svg>`;
  }
  function verdict(r, label){
    const target=el('break-even');
    const frag=document.createDocumentFragment();
    const h=document.createElement('h3');
    const detail=document.createElement('p');
    if(!r.max){
      h.textContent='Surcharge ne peut pas s’activer';
      detail.textContent='Une réserve d’énergie de zéro ne permet pas de bénéficier de cet arcane.';
    }else if(r.trend==='above'){
      h.textContent=`Surcharge dépasse la référence à partir de ${fmt(arcane.activation*100)} % d’énergie`;
      detail.textContent=`Lorsqu’elle est active, Surcharge donne ${pct(r.activeBonus)} contre ${pct(r.reference)} pour ${label}. Le seuil correspond ici à ${fmt(r.threshold)} points d’énergie ; sous ce seuil, son bonus est nul.`;
    }else if(r.trend==='equal'){
      h.textContent=`Égalité dès ${fmt(r.threshold)} points d’énergie`;
      detail.textContent='Surcharge égale la référence à ce seuil mais ne la dépasse pas avec cette réserve et ce rang.';
    }else {
      h.textContent='Surcharge ne rattrape pas la référence avec ce build';
      detail.textContent = r.requiredEnergy===null
        ? `La référence dépasse le plafond du rang choisi (${pct(r.cap)}), même avec plus d’énergie.`
        : `Pour égaler la référence lorsque Surcharge est active, il faut environ ${fmt(r.requiredEnergy)} points d’énergie maximale (au moins ${fmt(Math.ceil(r.requiredEnergy-EPS))} si tu raisonnes en points entiers).`;
    }
    frag.append(h,detail);
    if(r.max&&r.uptimeNeeded!==null){
      const p=document.createElement('p');
      p.textContent=r.uptimeNeeded>100+EPS
        ? 'Même active sur tous les tirs, Surcharge ne rattrape pas la référence avec le temps d’activation indiqué.'
        : `Pour égaler la référence sur l’ensemble de tes tirs, Surcharge doit être active sur ${fmt(r.uptimeNeeded)} % des tirs.`;
      frag.append(p);
    }
    if(r.weighted!==null){
      const p=document.createElement('p');
      p.textContent=`Moyenne estimée avec le temps d’activation renseigné : ${pct(r.weighted)} pour Surcharge, contre ${pct(r.classicWeighted)} pour la référence.`;
      frag.append(p);
    }
    target.replaceChildren(frag);
  }
  function render(){
    const preset=alternatives.find(p=>p.key===el('classic').value);
    const isCustom=el('classic').value==='custom';
    el('custom-wrap').hidden=!isCustom;
    if(isCustom&&!el('custom').value&&priorCustom) el('custom').value=priorCustom;
    const reference=isCustom?numeric(el('custom').value):preset?.bonus;
    const max=numeric(el('max').value), mean=numeric(el('mean').value), rank=Number(el('rank').value);
    const uptime=el('uptime').value.trim()?numeric(el('uptime').value):null;
    const classicUptime=el('classic-uptime').value.trim()?numeric(el('classic-uptime').value):null;
    const alternativeNote=preset?.condition||'Indique le pourcentage de tir multiple de l’arcane personnalisé lorsqu’il est actif.';
    describe(el('classic-note'),alternativeNote);
    const issues=[];
    const bad=(id,text)=>{el(id).setAttribute('aria-invalid','true');issues.push(text);};
    for(const id of ['max','mean','custom','uptime','classic-uptime']) el(id).removeAttribute('aria-invalid');
    if(el('max').value.trim()&&max===null) bad('max','L’énergie maximale doit être un nombre positif ou nul.');
    if(el('mean').value.trim()&&(mean===null||(max!==null&&mean>max))) bad('mean','L’énergie moyenne doit être comprise entre zéro et l’énergie maximale.');
    if(isCustom&&el('custom').value.trim()&&(reference===null||reference>10000)) bad('custom','Le bonus de référence doit être compris entre 0 et 10 000 %.');
    if(el('uptime').value.trim()&&(uptime===null||uptime>100||(!max&&max!==null&&uptime>0))) bad('uptime',max===0?'Surcharge ne peut pas être active sans énergie.':'Saisis un temps d’activation pour Surcharge compris entre 0 et 100 %.');
    if(el('classic-uptime').value.trim()&&(classicUptime===null||classicUptime>100)) bad('classic-uptime','Saisis un temps d’activation de référence compris entre 0 et 100 %.');
    const result=issues.length || max>1e9 ? null : calculate({max,mean,rank,reference,uptime,classicUptime},arcane);
    el('results').hidden=!result;
    describe(el('status'),issues[0]||(max>1e9?'Énergie maximale hors plage.':result?'':isCustom&&reference===null?'Renseigne le bonus de référence personnalisé.':'Renseigne les deux champs d’énergie pour afficher la courbe.'));
    if(!result) return;
    describe(el('threshold'),max?`${fmt(result.threshold)} pts`:'Inactif');
    describe(el('active'),pct(result.activeBonus));
    describe(el('at-mean'),pct(result.pointBonus));
    describe(el('mean-note'),`${fmt(mean)} pts · ${result.meanActive?'Au-dessus ou au seuil':'Sous le seuil ou sans réserve'}`);
    chart(result);
    verdict(result,preset?.name||'la référence choisie');
  }
  form.addEventListener('submit',e=>{e.preventDefault();render();});
  form.addEventListener('input',render);
  form.addEventListener('change',render);
  render();
})(typeof window==='object'?window:globalThis);
