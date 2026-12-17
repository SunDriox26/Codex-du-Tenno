"""Create themeable copies of the active CSS; every default color remains exact.
Color-coded game data (elements, relic labels, rarity) is deliberately preserved.
"""
from pathlib import Path
import re, colorsys
root=Path(__file__).resolve().parent.parent/'dist'
palette={}

def to_kuva(rgb):
 r,g,b=[v/255 for v in rgb];h,l,s=colorsys.rgb_to_hls(r,g,b)
 # Keep black/white and high-chroma non-gold semantic indicators untouched.
 if max(rgb)-min(rgb)<4:return None
 gold=(.045<=h<=.20 and s>=.12)
 if gold:
  # Warm gold becomes crimson/rose at matched readability, deep bronze becomes burgundy.
  sat=min(.80,max(.38,s*.92+.12));lum=min(.94,l+(.095 if l>.40 else .018))
  return tuple(round(v*255) for v in colorsys.hls_to_rgb(.993,lum,sat))
 if l<.22 and s<.45:
  return tuple(round(v*255) for v in colorsys.hls_to_rgb(.973,l*.93,.24 if s>.04 else .12))
 if .20<l<.95 and s<.16:
  return tuple(round(v*255) for v in colorsys.hls_to_rgb(.99,l,.045))
 return None

def replace_color(m):
 old=m.group(0)
 if old.startswith('#'):
  raw=old[1:];raw=''.join(c*2 for c in raw) if len(raw) in (3,4) else raw
  if len(raw) not in (6,8):return old
  rgb=tuple(int(raw[i:i+2],16) for i in (0,2,4));mapped=to_kuva(rgb)
  if mapped is None:return old
  new='#'+''.join(f'{v:02x}' for v in mapped)+raw[6:];key='--kuva-'+raw.lower()
 else:
  parts=[x.strip() for x in old[old.index('(')+1:-1].split(',')]
  if len(parts) not in (3,4):return old
  rgb=tuple(int(float(v)) for v in parts[:3]);mapped=to_kuva(rgb)
  if mapped is None:return old
  if len(parts)==4:
   new='rgba('+','.join(map(str,mapped))+','+parts[3]+')';key='--kuva-rgb-'+'-'.join(parts).replace('.','p')
  else:
   new='rgb('+','.join(map(str,mapped))+')';key='--kuva-rgb-'+'-'.join(parts)
 palette[key]=new
 return f'var({key},{old})'

# Only declarations, never selectors; skip quoted strings, urls and comments.
hex_or_rgb=re.compile(r'#[\da-fA-F]{3,8}(?![\w-])|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*(?:\d*\.)?\d+)?\s*\)')
values=re.compile(r'(?<=[{;])(\s*(?:--[\w-]+|[\w-]+)\s*:\s*)([^{};]+)')
protected=re.compile(r'''("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)|/\*.*?\*/)''',re.S)
styles=set()
for p in root.glob('*.html'):
 styles.update(n.removeprefix('kuva-aware-') for n in re.findall(r'href="([^"?]+\.css)',p.read_text()) if n not in {'kuva-colors-v40.css','kuva-theme-v40.css'})
for name in sorted(styles):
 if name in {'element-atlas-v36.css','relic-status-v38.css'} or name.startswith('kuva-'):continue
 s=(root/name).read_text()
 def change(m):
  p=m.group(1).strip().split(':')[0];v=m.group(2)
  # Avoid colors on semantic chart/code controls where the palette has a different meaning.
  sel=s[s.rfind('}',0,m.start())+1:s.rfind('{',0,m.start())]
  if '.rarity-' in sel:return m.group(0)
  if not re.search(r'(?:color|background|border|shadow|outline|fill|stroke|^--)',p):return m.group(0)
  bits=protected.split(v)
  return m.group(1)+''.join(bit if i%2 else hex_or_rgb.sub(replace_color,bit) for i,bit in enumerate(bits))
 (root/('kuva-aware-'+name)).write_text(values.sub(change,s))
 (root/'kuva-colors-v40.css').write_text('/* Theme values only; original styles are fallback values. */\nhtml[data-codex-theme="kuva"]{\n'+''.join(f' {k}:{v};\n' for k,v in sorted(palette.items()))+'}\n')
for p in root.glob('*.html'):
 s=p.read_text()
 for name in styles:
  if (root/('kuva-aware-'+name)).exists():s=s.replace('href="'+name+'"','href="kuva-aware-'+name+'"')
 if 'kuva-theme-v40.css' not in s:
  s=s.replace('</head>','<link rel="stylesheet" href="kuva-colors-v40.css"><link rel="stylesheet" href="kuva-theme-v40.css"></head>',1)
 if 'kuva-theme-v40.js' not in s:
  s=s.replace('<head>','<head><script src="kuva-theme-v40.js"></script>',1)
 p.write_text(s)
print(len(styles),'styles;',len(palette),'theme tokens')
