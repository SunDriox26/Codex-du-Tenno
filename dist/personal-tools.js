'use strict';
(()=> {
const canonical='https://codexdutenno.vercel.app', profile=canonical+'/profil.html', fmt=n=>n.toLocaleString('fr-FR');
const categories=['Ressources et Farm','Mécanique du jeu','Univers Warframe','Modifications','Arsenal','Collections'];
const onMain=location.origin===canonical, local=['localhost','127.0.0.1'].includes(location.hostname);
async function request(body,session=false){const r=await fetch('/api/profile'+(session?'?mode=session':''),{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});let j;try{j=await r.json()}catch{throw Error('Le service Profil est temporairement indisponible.')}if(!r.ok||!j.ok)throw Error(j.message||'La connexion ou la sauvegarde a échoué.');return j}
function elt(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function openFiche(id){return 'fiche.html?'+new URLSearchParams({id,back:'/favoris.html'})}
function allRecords(){return new Map([...(window.CODEX||[]),...(window.FICHES||[]),...(window.CRAFT_GROUP_ITEMS||[])].map(r=>[r.id,r]))}
function showLogin(msg){const p=document.getElementById('fav-login');if(!p)return;p.hidden=false;p.querySelector('[data-fav-note]').textContent=msg;}
async function bootFiche(){
const btn=document.getElementById('favorite-fiche'), status=document.getElementById('favorite-status'), report=document.getElementById('report-fiche');
if(!btn||!report||report.hidden||(!onMain&&!local))return;
try{const session=await request(null,true);if(!session.authenticated)return;const id=new URL(report.href).searchParams.get('id');if(!id)return;btn.hidden=false;
btn.addEventListener('click',async()=>{btn.disabled=true;status.textContent='Enregistrement…';try{await request({action:'save',favoriteChanges:[{id,favorite:true}]});btn.textContent='✓ Fiche enregistrée';status.textContent='Retrouve cette fiche dans tes favoris.';const link=elt('a','', ' Mes favoris');link.href='favoris.html';status.append(link)}catch(e){status.textContent=e.message;btn.disabled=false}});
}catch{/* fiche remains public */}
}
function bootFavorites(){
let favorites=[],busy=false;const map=allRecords(),list=document.getElementById('fav-list'),status=document.getElementById('fav-status'),search=document.getElementById('fav-search');
if(!list)return;if(!onMain&&!local){showLogin('Ouvre le Codex à son adresse principale pour accéder à ton compte.');return;}
function render(){const q=search.value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();const match=favorites.map(id=>map.get(id)||{id,name:'Fiche indisponible',cat:null}).filter(r=>r.name.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'fr'));document.getElementById('fav-count').textContent=fmt(favorites.length)+' favori(s) enregistré(s) · '+fmt(match.length)+' affiché(s)';list.replaceChildren();if(!match.length){const p=elt('p','empty',favorites.length?'Aucun favori ne correspond à la recherche.':'Aucun favori. Ouvre une fiche et appuie sur « Enregistrer cette fiche ».');list.append(p);return;}for(const r of match){const a=elt('article','personal-favorite');if(r.image){const img=elt('img','profile-item-art');img.alt='';img.loading='lazy';img.src=typeof r.image==='string'?r.image:r.image.src;img.onerror=()=>img.remove();a.append(img);}const info=elt('div','personal-info');info.append(elt('span','eyebrow',categories[r.cat]||'Archivé'));const link=elt('a','profile-item-title',r.name);link.href=openFiche(r.id);info.append(link,elt('small','',r.family||r.type||''));const del=elt('button','back-button','Retirer');del.type='button';del.disabled=busy;del.setAttribute('aria-label','Retirer '+r.name+' de mes favoris');del.addEventListener('click',async()=>{if(busy)return;busy=true;render();status.textContent='Enregistrement…';try{const data=await request({action:'save',favoriteChanges:[{id:r.id,favorite:false}]});favorites=data.favorites||[];status.textContent='✓ Favori retiré.'}catch(e){status.textContent=e.message}finally{busy=false;render()}});a.append(info,del);list.append(a)}}
search.addEventListener('input',render);request().then(d=>{if(!d.authenticated){showLogin('Connecte-toi avec Discord pour enregistrer et retrouver tes favoris.');return;}favorites=Array.isArray(d.favorites)?d.favorites:[];document.getElementById('fav-dashboard').hidden=false;render()}).catch(e=>showLogin(e.message));
}
bootFiche();bootFavorites();
})();
