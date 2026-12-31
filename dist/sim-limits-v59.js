/* Simulateurs : une valeur hors limites est ramenée à la borne, et la page le dit. */
(()=>{
if(typeof document==='undefined'||typeof document.addEventListener!=='function')return;
const fmt=n=>Number(n).toLocaleString('fr-FR');
function note(input,text){
 let n=input.parentElement.querySelector('.sim-limit-note');
 if(!text){if(n)n.remove();input.removeAttribute('aria-describedby');return;}
 if(!n){n=document.createElement('small');n.className='sim-limit-note';n.id=(input.id||'champ')+'-limite';n.setAttribute('role','status');input.parentElement.append(n);}
 n.textContent=text;input.setAttribute('aria-describedby',n.id);
}
document.addEventListener('change',e=>{
 const input=e.target;if(!input||input.tagName!=='INPUT'||input.type!=='number'||!input.closest('.sim-work,.sim-main,main'))return;
 if(input.value===''){note(input,'');return;}
 const value=Number(input.value),min=input.min===''?null:Number(input.min),max=input.max===''?null:Number(input.max);
 let bound=null,text='';
 if(min!==null&&value<min){bound=min;text='Valeur ramenée à '+fmt(min)+', le minimum.';}
 else if(max!==null&&value>max){bound=max;text='Valeur ramenée à '+fmt(max)+', le maximum.';}
 if(bound===null){note(input,'');return;}
 input.value=String(bound);note(input,text);
 input.dispatchEvent(new Event('input',{bubbles:true}));
},true);
})();
