"""Install the same compact accessible navigation on every existing Codex page."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent/'dist'
public=[('index.html','Accueil'),('index.html#recherche','Recherche'),('ressources.html','Ressources'),('farm.html','Farm'),('mecanique.html','Mécanique du jeu'),('univers.html','Univers Warframe'),('modifications.html','Modifications'),('arsenal.html','Arsenal'),('collections.html','Collections'),('maitrise.html','Paliers de maîtrise'),('signalement.html','Signalement'),('actualites.html','Actualités')]
personal=[('objectifs.html','Objectifs de farm'),('comparateur.html','Comparateur'),('rivens.html','Rivens'),('build.html','Atelier de builds'),('favoris.html','Favoris'),('profil.html#estimation-maitrise','Progression'),('actualites.html#journal','Journal du Codex')]
def make_links(rows, name):
 return ''.join(f'<a href="{href}"'+(' aria-current="page"' if href==name else '')+(' data-profile-nav' if href=='profil.html' else '')+f'>{label}</a>' for href,label in rows)
for path in root.glob('*.html'):
 text=path.read_text(); name=path.name
 if 'id="codex-menu-panel"' in text:continue
 assert len(re.findall(r'<nav class="nav"[^>]*>.*?</nav>',text,re.S))==1,name
 text=re.sub(r'<nav class="page-nav[^>]*>.*?</nav>','',text,flags=re.S)
 nav='<nav class="nav codex-header-actions" aria-label="Accès rapide"><a class="profile-nav-link" data-profile-nav href="https://codexdutenno.vercel.app/profil.html"'+(' aria-current="page"' if name=='profil.html' else '')+'>Connexion</a><button type="button" class="codex-menu-toggle" id="codex-menu-toggle" aria-label="Ouvrir le menu des catégories" aria-expanded="false" aria-controls="codex-menu-panel"><span class="codex-menu-bars" aria-hidden="true"><i></i><i></i><i></i></span></button></nav>'
 text=re.sub(r'<nav class="nav"[^>]*>.*?</nav>',nav,text,count=1,flags=re.S)
 panel='<div class="codex-menu-anchor"><div class="codex-menu-panel" id="codex-menu-panel" hidden><p class="codex-menu-heading">Navigation</p><nav class="page-nav codex-menu-public" aria-label="Catégories">'+make_links(public,name)+'</nav><nav class="page-nav personal-nav codex-menu-personal" data-personal-nav hidden aria-label="Espace Tenno"><span class="personal-nav-label">Espace Tenno</span>'+make_links(personal,name)+'</nav></div></div>'
 text=text.replace('</header>',panel+'</header>',1)
 assert 'style-v22.css' in text
 text=text.replace('</head>','<link rel="stylesheet" href="codex-menu-v29.css"></head>',1)
 text=text.replace('</header>','</header><script src="codex-menu-v29.js"></script>',1)
 if name=='index.html':
  # Keep the homepage hero and search; the navigation now lives in the header.
  text=text.replace('<a class="primary" href="#archives">Explorer le Codex</a>','<a class="primary" href="#recherche" data-open-category-menu>Explorer le Codex</a>')
  text=re.sub(r'<section class="section" id="archives">.*?</section>','',text,count=1,flags=re.S)
  text=text.replace('<main><section class="hero">','<main id="archives"><section class="hero">',1)
  text=text.replace('<p class="sub">Toutes les catégories et toutes les entrées disponibles.</p>','<p class="sub">Saisis un nom ou un mot-clé pour trouver une fiche.</p>')
  assert 'id="query"' in text and 'id="results" hidden' in text and 'class="stats"' not in text
 path.write_text(text)
print('Pages :',len(list(root.glob('*.html'))))
