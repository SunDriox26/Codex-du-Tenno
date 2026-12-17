"""Apply the split to every current page, including future pages built in V38."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent/'dist'
for p in root.glob('*.html'):
 s=p.read_text(); name=p.name
 # Both categories exist on desktop and in the mobile menu. Keep the current selection independent.
 def nav(m):
  attrs, body = m.group(1),m.group(2)
  if 'codex-desktop-nav' not in attrs and 'codex-menu-public' not in attrs:return m.group(0)
  is_mobile='codex-menu-public' in attrs
  def link(href,label):return f'<a href="{href}"'+(' aria-current="page"' if name==href else '')+f'>{label}</a>'
  body=re.sub(r'<a href="(?:ressources|farm)\.html"[^>]*>[^<]*</a>', '',body)
  # Insert the pair after Mécanique on desktop, after Recherche on mobile.
  anchor=r'(<a href="'+('index\.html#recherche' if is_mobile else 'mecanique\.html')+'"[^>]*>[^<]+</a>)'
  body=re.sub(anchor,lambda k:k.group(1)+link('ressources.html','Ressources')+link('farm.html','Farm'),body,count=1)
  if is_mobile:
   body=re.sub(r'<a href="profil(?:\.html)?"[^>]*>[^<]*</a>','',body)
   for href,label in [('armes-a-conserver.html','Armes à conserver'),('amplificateurs.html','Amplificateurs')]:
    body=re.sub(r'<a href="'+re.escape(href)+r'"[^>]*>[^<]*</a>','',body)
    body=body.replace('</a>', '</a>',1) # no-op for readability
    match=r'(<a href="arsenal\.html"[^>]*>[^<]+</a>)'; body=re.sub(match,lambda k:k.group(1)+link(href,label),body,count=1)
  return f'<nav{attrs}>{body}</nav>'
 s=re.sub(r'<nav([^>]*)>(.*?)</nav>',nav,s,flags=re.S)
 if name=='index.html':
  s=s.replace('<h3>Ressources et Farm</h3><p>Trouve les composants, missions et taux de butin.</p>','<h3>Ressources</h3><p>Matériaux, composants, monnaies et objets.</p>')
  if 'class="discovery-tile" href="farm.html"' not in s:
   s=re.sub(r'(<a class="discovery-tile" href="ressources\.html">.*?</a>)',r'\1<a class="discovery-tile" href="farm.html"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg><div><h3>Farm</h3><p>Missions, reliques, rotations et taux de butin.</p></div></a>',s,count=1,flags=re.S)
 if name=='arsenal.html' and 'class="v38-guide-links"' not in s:
  s=s.replace('</section><div class="searchbox">','<p class="v38-guide-links"><a class="textlink" href="armes-a-conserver.html">Armes à conserver</a> · <a class="textlink" href="amplificateurs.html">Guide des amplificateurs</a></p></section><div class="searchbox">',1)
 if name=='signalement.html':s=s.replace('report-index-v35.js','report-index-v38.js')
 p.write_text(s)
