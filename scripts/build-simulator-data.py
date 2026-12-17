"""Build public planning data from official DE FR/EN exports and pinned WFCD.
Input directory: Export{Upgrades,Warframes,Weapons,RelicArcane}_{fr,en}.json,
WFCD Mods/Warframes/Primary/Secondary/Melee/Arch-Gun/Arch-Melee/Arcanes.json,
wiki-{primary,secondary,melee,archwing}.lua. No account data or credentials.
"""
import json,sys,re,collections,unicodedata,hashlib
from pathlib import Path
D=Path(sys.argv[1]); dist=Path(__file__).parent.parent/'dist'
def load(n):return json.loads((D/(n+'.json')).read_text())
def js(n):return json.JSONDecoder().raw_decode((dist/n).read_text().split('=',1)[1])[0]
def idx(records):return {x['uniqueName']:x for x in records if 'uniqueName' in x}
def norm(s):return re.sub(r'[^a-z0-9]+',' ',''.join(c for c in unicodedata.normalize('NFKD',s.lower()) if not unicodedata.combining(c))).strip()
def clean(s):return re.sub(r'<[^>]+>','',s).replace('\r','').strip()
def key(s):return hashlib.sha256(s.encode()).hexdigest()[:16]
def lookup(cat,n):return catidx.get((cat,norm(n)),{})
profile=js('profile-equipment.js'); catalogue=js('catalog.js');catidx={(x.get('type'),norm(x.get('en') or '')):x for x in catalogue}
weap=idx(load('ExportWeapons_en')['ExportWeapons']); weapfr=idx(load('ExportWeapons_fr')['ExportWeapons']); frame=idx(load('ExportWarframes_en')['ExportWarframes']); framefr=idx(load('ExportWarframes_fr')['ExportWarframes']);
wfcd={}; wfcategory={}
for cat in ['Warframes','Primary','Secondary','Melee','Arch-Gun','Arch-Melee']:
 for x in load(cat):
  if x.get('uniqueName') and (x.get('masterable') or x.get('productCategory') in ['Melee','Pistols','LongGuns']):wfcd[x['uniqueName']]=x;wfcategory[x['uniqueName']]=cat
wiki={}
for n in ['primary','secondary','melee','archwing']:
 raw=(D/('wiki-'+n+'.lua')).read_text()
 for block in re.split(r'^\t(?:\["[^\n]+?"\]|[\w]+) = \{\n',raw,flags=re.M)[1:]:
  get=lambda name: (m.group(1) if (m:=re.search(r'^\t\t'+name+r' = "([^"\n]+)"',block,re.M)) else None)
  nm=get('Name'); internal=get('InternalName'); cl=get('Class'); fam=get('Family')
  if nm and cl:
   info={'class':cl,'family':fam or nm,'name':nm};wiki[('name',norm(nm))]=info
   if internal:wiki[('id',internal)]=info
polarity={'AP_ATTACK':'madurai','AP_TACTIC':'naramon','AP_POWER':'zenurik','AP_DEFENSE':'vazarin','AP_PRECEPT':'penjaga','AP_WARD':'unairu','AP_UMBRA':'umbra','AP_ANY':'omni','AP_UNIVERSAL':''}
pol=lambda x: 'omni' if x in ['aura','universal','omni'] else x if x in polarity.values() else ''
# Only select actual equipment already indexed in the Codex. Match both source identity and equipment family.
classes={'Warframe':'Warframes','Arme principale':'Primary','Arme secondaire':'Secondary','Arme de mêlée':'Melee','Arch-Fusil':'Arch-Gun','Arch-Mêlée':'Arch-Melee'}
frames=[]; equipment=[]; missing=[]
by_name=collections.defaultdict(list)
for uid,o in {**weap,**frame}.items():by_name[norm(o['name'])].append((uid,o))
for p in profile:
 typ=p['type']; en=p.get('en') or p['name']; cat=classes.get(typ)
 if not cat:continue
 candidates=[(uid,o) for uid,o in by_name[norm(en)] if wfcategory.get(uid)==cat and (uid in frame if cat=='Warframes' else uid in weap)]
 if len(candidates)!=1:
  # Stable FR name is a fallback only for exact unique official source match.
  fr=framefr if cat=='Warframes' else weapfr
  candidates=[(uid,(frame if cat=='Warframes' else weap)[uid]) for uid,o in fr.items() if uid in wfcd and wfcategory.get(uid)==cat and norm(o['name'])==norm(p['name']) and uid in (frame if cat=='Warframes' else weap)]
 if len(candidates)>1 and en=='Grimoire':candidates=[(uid,o) for uid,o in candidates if not 'Doppelganger' in uid]
 if not candidates and cat=='Arch-Melee':candidates=[(uid,w) for uid,w in wfcd.items() if wfcategory[uid]==cat and norm(w['name'])==norm(en)]
 if len(candidates)!=1:missing.append((p['name'],typ,len(candidates)));continue
 uid,o=candidates[0]; w=wfcd[uid]; wi=wiki.get(('id',uid)) or wiki.get(('name',norm(en))) or {}; cl=wi.get('class') or w.get('type') or ''; fam=wi.get('family') or re.sub(r' (Prime|Umbra)$','',en)
 if cat=='Warframes':fam=re.sub(r' (Prime|Umbra)$','',en); cl='Warframe'
 aura=w.get('aura') or ''; aura=[pol(x) for x in aura] if isinstance(aura,list) else [pol(aura)]
 if en=='Jade' and len(aura)!=2:raise ValueError('Jade aura')
 innate=[pol(x) for x in w.get('polarities',[])]; innate=(innate+['']*8)[:8]
 if cat!='Warframes' and cat=='Melee' and cl=='Exalted Weapon':continue # fixed stances and special restrictions, not a standard weapon
 if cat!='Warframes' and cl=='Exalted Weapon':continue
 st=pol(w.get('stancePolarity')); ex=pol(w.get('exilusPolarity'))
 rec={'id':p['key'],'name':p['name'],'en':en,'family':fam,'class':cl,'type':typ,'image':p.get('image'),'fiche':p.get('urlId'),'polarities':innate,'max':40 if p.get('max')==40 or o.get('maxLevelCap')==40 else 30,'sourceId':uid,'statSource':'Export officiel' if uid in weap or uid in frame else 'WFCD'}
 if cat=='Warframes':rec.update(aura=aura,exilus=ex,base={k:o[k] for k in ['health','shield','armor','power','sprintSpeed'] if k in o})
 else:
  rec['base']={k:o[k] for k in ['totalDamage','criticalChance','criticalMultiplier','procChance','fireRate','multishot','magazineSize','reloadTime','range'] if k in o}
  if cat in ['Primary','Secondary','Melee']:rec['exilus']=ex
  if cat=='Melee':rec['stance']=st
 equipment.append(rec)
# Latest official records use per-rank effects and base drain; exclude internal/random unrevealed and PvP-only by conservative path filtering.
EN=load('ExportUpgrades_en')['ExportUpgrades']; FR=idx(load('ExportUpgrades_fr')['ExportUpgrades']); wm=idx(load('Mods'))
allowed={'WARFRAME','AURA','PRIMARY','SECONDARY','MELEE','STANCE','ARCH-GUN','ARCH-MELEE'}
pvp_allowed={'Tactical Reload','Eject Magazine','Reflex Draw','Lock and Load','Soft Hands','Tactical Pump','Rumbled','Deceptive Bond','Purifying Flames','Surging Dash','Singularity','Power of Three','Mesa’s Waltz',"Mesa's Waltz",'Hysterical Assault','Ambush Optics','Broad Eye','Double Tap','Mending Splinters','Ripper Rounds'}
variants={'Galvanized Chamber':'Split Chamber','Galvanized Hell':'Hell’s Chamber','Galvanized Diffusion':'Barrel Diffusion','Galvanized Aptitude':'Rifle Aptitude','Galvanized Savvy':'Shotgun Savvy','Galvanized Shot':'Sure Shot','Galvanized Scope':'Argon Scope','Galvanized Crosshairs':'Hydraulic Crosshairs','Galvanized Steel':'True Steel','Sacrificial Steel':'True Steel','Sacrificial Pressure':'Pressure Point','Umbral Vitality':'Vitality','Umbral Fiber':'Steel Fiber','Umbral Intensify':'Intensify','Amalgam Serration':'Serration','Amalgam Barrel Diffusion':'Barrel Diffusion','Amalgam Organ Shatter':'Organ Shatter','Amalgam Shotgun Spazz':'Shotgun Spazz','Flawed Vitality':'Vitality','Archon Vitality':'Vitality','Archon Stretch':'Stretch','Archon Continuity':'Continuity','Archon Flow':'Flow','Archon Intensify':'Intensify'}
mods=[]; seen=set(); rawmods=sorted(EN,key=lambda x:('Beginner' in x['uniqueName'],'PvP' in x['uniqueName'],any(z in x['uniqueName'] for z in ['/Intermediate/','/Expert/']),len(x['uniqueName']),x['uniqueName']))
for o in rawmods:
 uid=o['uniqueName']; f=FR.get(uid); n=o['name']; typ=o.get('type'); c=o.get('compatName','').strip(); w=wm.get(uid,{})
 if typ not in allowed or not f:continue
 if (not o.get('levelStats') or not f.get('levelStats')) and typ!='STANCE':continue
 if '/Randomized/' in uid or '/Beginner/' in uid or ('PvPMods' in uid and n not in pvp_allowed):continue
 if not isinstance(o['baseDrain'],int) or not isinstance(o['fusionLimit'],int) or o['fusionLimit']>10:continue
 if typ!='STANCE' and len(f['levelStats'])!=o['fusionLimit']+1:continue
 signature=(norm(n),typ,norm(c));
 if signature in seen:continue
 seen.add(signature)
 r=lookup('Mod',n); pic=r.get('image',{}).get('src') or w.get('wikiaThumbnail')
 v=variants.get(n,re.sub(r'^(Primed|Flawed|Amalgam|Archon|Umbral|Sacrificial) ','',n));
 variants_key=norm(v.replace('’',"'")); ef=[[clean(s) for s in x.get('stats',[])] for x in f.get('levelStats',[])]; ee=[[clean(s) for s in x.get('stats',[])] for x in o.get('levelStats',[])];
 if typ=='STANCE' and not ef:ef=[['Posture : modifie les enchaînements de mêlée.'] for _ in range(o['fusionLimit']+1)];ee=[[] for _ in ef]
 mods.append({'id':'m-'+key(uid),'name':r.get('name',f['name']) if n.startswith('Caustic ') else f['name'],'en':n,'type':typ,'compat':c,'compatFr':f.get('compatName',c),'pol':polarity.get(o['polarity'],''),'drain':abs(o['baseDrain']),'max':o['fusionLimit'],'bonus':o['baseDrain']<0,'exilus':bool(o.get('isUtility') or w.get('isUtility')),'image':pic,'fiche':r.get('id'),'levels':ef,'levelsEn':ee,'group':variants_key})
# User enters their own actual Riven drain, polarity and effects, not veiled export costs.
arc=[]; aen=idx(load('ExportRelicArcane_en')['ExportRelicArcane']); afr=idx(load('ExportRelicArcane_fr')['ExportRelicArcane']);
for w in load('Arcanes'):
 uid=w['uniqueName']; o=aen.get(uid); f=afr.get(uid); t=w['type'];
 if not o or not f or t not in ['Warframe Arcane','Primary Arcane','Secondary Arcane','Melee Arcane','Bow Arcane','Shotgun Arcane']:continue
 if not f.get('levelStats'):continue
 r=lookup('Arcane',o['name']); arc.append({'id':'a-'+key(uid),'name':f['name'],'en':o['name'],'type':t,'max':len(f['levelStats'])-1,'levels':[[clean(s) for s in x.get('stats',[])] for x in f['levelStats']],'image':r.get('image',{}).get('src') or w.get('wikiaThumbnail'),'fiche':r.get('id')})
print('Equipment',collections.Counter(x['type'] for x in equipment),'missing',missing)
print('Mods',collections.Counter(x['type'] for x in mods),'arc',collections.Counter(x['type'] for x in arc))
print('Melee classes missing',[(x['name'],x['class']) for x in equipment if x['type']=='Arme de mêlée' and x['class'] in ['', 'Melee']])
for name in ['Wisp Prime','Jade','Acceltra Prime','Nikana Prime','Kuva Bramma','Brysko']:
 print(name,next((x for x in equipment if x['name']==name or x['en']==name),None))
res={'edition':'Tau 45.0.2.1','equipment':sorted(equipment,key=lambda x:x['name'].lower()),'mods':sorted(mods,key=lambda x:x['name'].lower()),'arcanes':sorted(arc,key=lambda x:x['name'].lower())}
(dist/'build-data-v27.js').write_text('window.CODEX_BUILD_DATA='+json.dumps(res,ensure_ascii=False,separators=(',',':'))+';\n')
