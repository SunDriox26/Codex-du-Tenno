// Les pages publiées contiennent déjà la première page de résultats. Si l'adresse demande une recherche
// ou un filtre, on retire ces cartes pour ne pas montrer un instant de mauvais résultats.
(function(){
  if(typeof document==='undefined'||!/[?&](?:q|type|family|page)=/.test(location.search))return;
  var results=document.getElementById('results'),count=document.getElementById('count');
  if(results)results.textContent='';
  if(count)count.textContent='';
})();
