"""Generate damage data from the French Digital Extremes export and pinned WFCD files.
Run with directory containing official.json and six named WFCD data JSON files.
No network or credentials used here."""
import sys,json,collections,re,unicodedata,math
from pathlib import Path
src=Path(sys.argv[1])
root=Path(__file__).resolve().parent.parent/'dist'
base=json.loads((root/'weapon-stats.js').read_text().split('=',1)[1].rstrip(';\n'))['weapons']
official=json.loads((src/'official.json').read_text())['ExportWeapons']
wfcd=[r for k in ['primary','secondary','melee','archgun','archmelee','sentinels'] for r in json.loads((src/(k+'.json')).read_text())]
def norm(s):return re.sub(r'[^a-z0-9]+',' ',''.join(c for c in unicodedata.normalize('NFKD',re.sub(r'<[^>]+>','',s)).lower() if not unicodedata.combining(c))).strip()
def eq(x,y):
 return abs(x.get('totalDamage',-999)-y.get('totalDamage',-888))<.02 and abs(x.get('criticalChance',0)-y.get('criticalChance',0))<.001 and abs(x.get('criticalMultiplier',0)-y.get('criticalMultiplier',0))<.001
types=['impact','puncture','slash','heat','cold','electricity','toxin','blast','radiation','gas','magnetic','viral','corrosive','void','tau','cinematic','shieldDrain','healthDrain','energyDrain','true']
def val(n):return round(float(n),4)
def clean(d):return {k:val(v) for k,v in d.items() if isinstance(v,(int,float)) and math.isfinite(v) and 0<v<100000000}
def agree(a,b):return all(abs(a.get(k,0)-b.get(k,0))<.1 for k in set(a)|set(b))
names={
'Normal Attack':'Attaque normale','Rocket Impact':'Impact de la roquette','Rocket Explosion':'Explosion de la roquette','Radial Attack':'Attaque de zone','Slam Attack':'Attaque plongeante','Heavy Slam Attack':'Attaque plongeante lourde','Heavy Attack':'Attaque lourde','Charged Shot':'Tir chargé','Uncharged Shot':'Tir non chargé','Alt-Fire':'Tir secondaire','Alt-Fire Explosion':'Explosion du tir secondaire','Alt-Fire AoE':'Zone du tir secondaire','Incarnon Form':'Forme Incarnon','Incarnon Form AoE':'Zone de la forme Incarnon','Incarnon Form Radial Attack':'Attaque de zone Incarnon','Incarnon Form Charged Shot':'Tir chargé Incarnon','Auto':'Tir automatique','Full Auto Mode':'Mode automatique','Semi-Auto Mode':'Mode semi-automatique','Semi-Auto':'Tir semi-automatique','Semi':'Tir semi-automatique','Burst':'Rafale','Burst Mode':'Mode rafale','Burst Shot':'Tir en rafale','Fully Spooled':'Cadence maximale','Explosion':'Explosion','Throw':'Lancer','Charged Throw':'Lancer chargé','Throw Bounce Explosion':'Explosion du rebond','Throw Recall Explosion':'Explosion au rappel','Charged Throw Bounce Explosion':'Explosion du rebond chargé','Charged Throw Recall Explosion':'Explosion du rappel chargé','Grenade Impact':'Impact de la grenade','Grenade Detonation':'Détonation de la grenade','Projectile Impact':'Impact du projectile','Projectile Explosion':'Explosion du projectile','Slug Impact':'Impact de la balle','Quick Shot':'Tir rapide','Ranged Attack':'Attaque à distance','Spear Throw':'Lancer de lance','Beam':'Faisceau','Primary':'Tir principal','Single Pellet':'Projectile unique','Buckshot':'Tir de chevrotine','Glass Explosion':'Explosion de verre','Poison Cloud':'Nuage toxique','Mid-Flight Detonation':'Détonation en vol','Embedded Detonation':'Détonation après impact','Charge':'Charge','Held':'Maintenu','Perfect Shot':'Tir parfait','AoE':'Dégâts de zone','Air Burst Projectile':'Projectile à explosion aérienne','Air Burst Explosion':'Explosion aérienne','Orb Explosion':'Explosion de l’orbe','Charged Shot Explosion':'Explosion du tir chargé','Glaive Radial Attack':'Attaque de zone du glaive'}
kinds={'AoE':'Zone','Projectile':'Projectile','Hit-Scan':'Tir instantané','Hitscan':'Tir instantané','Thrown':'Lancer','DoT':'Dégâts sur la durée'}
result={}
for x in base:
 a=[y for y in official if norm(y['name'])==norm(x['name']) and eq(x,y)]
 # Duplicate archgun modes may share the same unique ID and exact damage vector.
 ids={(y['uniqueName'],tuple(y['damagePerShot'])) for y in a}
 assert len(ids)==1,(x['name'],len(ids))
 y=a[0]; vec=y['damagePerShot']
 raw=clean({types[i] if i<len(types) else 'other'+str(i):v for i,v in enumerate(vec)})
 assert abs(sum(raw.values())-x['totalDamage'])<.2, (x['name'],raw,x['totalDamage'])
 z=[v for v in wfcd if v.get('uniqueName')==y['uniqueName'] and v.get('attacks')]
 assert z,(x['name'],y['uniqueName'])
 z=z[0]; ataques=[]
 for i, a in enumerate(z.get('attacks',[])):
  damage=clean(a.get('damage',{}))
  if not damage:continue
  name=a.get('name','')
  entry={'name':names.get(name,'Attaque '+str(i+1)+((' · '+kinds[a['shot_type']]) if a.get('shot_type') in kinds else '')),'damage':damage,'raw':name,'kind':kinds.get(a.get('shot_type'),'')}
  fall=a.get('falloff',{})
  if isinstance(fall,dict) and isinstance(fall.get('end'),(int,float)) and fall['end']>0:entry['radius']=val(fall['end'])
  ataques.append(entry)
 # Verified direct and radial pairs: exact name pairing and official vector, or
 # allocation by mutually exclusive damage types (not inferred for overlapping).
 split=None
 prim=[a for a in ataques if not 'Incarnon' in a['raw']]
 if len(prim)==2:
  a,b=prim
  pairs={('Rocket Impact','Rocket Explosion'),('Projectile Impact','Projectile Explosion'),('Grenade Impact','Grenade Detonation'),('Slug Impact','Slug Explosion'),('Air Burst Projectile','Air Burst Explosion')}
  if (a['raw'],b['raw']) in pairs and b['kind']=='Zone':
   ad,bd=a['damage'],b['damage']
   merge={k:ad.get(k,0)+bd.get(k,0) for k in set(ad)|set(bd)}
   if agree(raw,merge):
    split={'direct':val(sum(ad.values())),'radial':val(sum(bd.values())),'method':'concordant'}
   elif not(set(ad)&set(bd)) and set(raw)==set(ad)|set(bd):
    split={'direct':val(sum(raw[k] for k in ad)),'radial':val(sum(raw[k] for k in bd)),'method':'répartition'}
   if split and 'radius' in b:split['radius']=b['radius']
 result[x['key']]={'base':raw,'attacks':ataques,**({'split':split} if split else {})}
print('Armes:',len(result),'avec attaques:',sum(bool(r['attacks']) for r in result.values()),'paires direct/zone:',sum('split' in r for r in result.values()))
for x in base:
 if x['name'] in ['Acceltra','Acceltra Prime']:print(x['name'], result[x['key']])
(root/'weapon-damage-v24.js').write_text('window.CODEX_WEAPON_DAMAGE='+json.dumps(result,ensure_ascii=False,separators=(',',':'))+';\n')
