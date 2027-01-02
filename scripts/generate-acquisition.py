#!/usr/bin/env python3
"""Génère dist/acquisition-data.js : où obtenir chaque objet hors mods (armes, ressources, pièces, compagnons, équipement…).

Usage : python3 scripts/generate-acquisition.py DOSSIER_CACHE [--fetch] [--report]
Dépendances : lupa (pip install lupa), node. Le catalogue n'est jamais modifié : ce fichier se pose par-dessus.
Les mods ont leur propre générateur (generate-mod-sources.py).

Sources :
- export du jeu (calamity-inc/warframe-public-export-plus) : prix du Marché, recherches du Dojo, marchands, syndicats, quêtes ;
- tables de butin officielles, lues par WFCD/warframe-drop-data ;
- wiki.warframe.com : Module:Research (laboratoires), Module:Baro (passages) ;
- scripts/acquisition-fr.json : textes écrits à la main d'après les pages du wiki, quand les données ne disent rien.
"""
import html, json, re, subprocess, sys, time
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(sys.argv[1])
OUT = ROOT / 'dist/acquisition-data.js'
RAW = 'https://raw.githubusercontent.com/calamity-inc/warframe-public-export-plus/senpai/'
EXPORTS = ['Weapons', 'Sentinels', 'Warframes', 'Gear', 'Resources', 'Customs', 'Flavour', 'Keys', 'Recipes', 'Vendors', 'Syndicates', 'DojoRecipes', 'Nightwave', 'Regions']


def curl(url):
    for attempt in range(4):
        r = subprocess.run(['curl', '-sSf', '-A', 'Mozilla/5.0', url], capture_output=True, text=True)
        if r.returncode == 0:
            return r.stdout
        time.sleep(2 + 2 * attempt)
    raise SystemExit(f'Échec : {url} {r.stderr[:200]}')


def fetch():
    CACHE.mkdir(parents=True, exist_ok=True)
    urls = {f'Export{n}.json': RAW + f'Export{n}.json' for n in EXPORTS}
    urls |= {f'dict.{l}.json': RAW + f'dict.{l}.json' for l in ('fr', 'en')}
    urls['all.json'] = 'https://raw.githubusercontent.com/WFCD/warframe-drop-data/main/data/all.json'
    for name, page in {'research.lua': 'Research', 'baro.lua': 'Baro'}.items():
        urls[name] = f'https://wiki.warframe.com/w/Module:{page}/data?action=raw'
    for name, url in urls.items():
        (CACHE / name).write_text(curl(url), encoding='utf-8')


def lua(name):
    import lupa
    rt = lupa.LuaRuntime(unpack_returned_tuples=True, register_eval=False, register_builtins=False)
    rt.execute('os=nil io=nil package=nil require=nil debug=nil loadfile=nil dofile=nil')

    def conv(t):
        if lupa.lua_type(t) != 'table':
            return t
        keys = list(t.keys())
        if keys and all(isinstance(k, int) for k in keys):
            return [conv(t[k]) for k in sorted(keys)]
        return {str(k): conv(t[k]) for k in keys}
    return conv(rt.execute((CACHE / name).read_text(encoding='utf-8')))


if '--fetch' in sys.argv:
    fetch()
load = lambda n: json.loads((CACHE / n).read_text(encoding='utf-8'))
E = {n: load(f'Export{n}.json') for n in EXPORTS}
den, dfr = load('dict.en.json'), load('dict.fr.json')
manual = json.loads((ROOT / 'scripts/acquisition-fr.json').read_text(encoding='utf-8'))
site = json.loads(subprocess.run(['node', '-e', '''
const fs=require("fs"),vm=require("vm"),w={};w.window=w;vm.createContext(w);
for(const f of ["catalog-v41.js","fiches-v41.js"])vm.runInContext(fs.readFileSync("dist/"+f,"utf8"),w);
console.log(JSON.stringify([...w.CODEX,...w.FICHES.filter(x=>x.en)].map(x=>({id:x.id,name:x.name,en:x.en,type:x.type,drops:(x.drops||[]).length,from:x.type==="Mod"?[]:(x.drops||[]).map(d=>d[0]),recipe:(x.recipe||[]).length}))))'''],
    cwd=ROOT, capture_output=True, text=True, check=True).stdout)

plain = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', html.unescape(s or '').replace('’', "'"))).strip()
norm = lambda s: re.sub(r'\s*\((?:dual swords|sword)\)$', '', plain(s).lower())
space = lambda n: f'{n:,}'.replace(',', ' ')


def fr(key):
    s = plain(dfr.get(key) or den.get(key) or '')
    return s.capitalize() if s.isupper() and len(s) > 4 else s


by_name, parts = defaultdict(list), Counter()
for r in site:
    by_name[r['name']].append(r)
    if ' — ' in r['name'] and r['drops']:
        parts[r['name'].split(' — ')[0]] += 1

# --- Noms -> objets du jeu ----------------------------------------------------------------------
TABLES = {
    'Arme principale': ['Weapons'], 'Arme secondaire': ['Weapons'], 'Arme de mêlée': ['Weapons'], 'Arme de sentinelle': ['Weapons'], 'Arch-Fusil': ['Weapons'], 'Arch-Mêlée': ['Weapons'], 'Lame de Zaw': ['Weapons'], 'Amplificateur': ['Weapons'],
    'Warframe': ['Warframes'], 'Archwing': ['Warframes'], 'Necramech': ['Warframes'], 'Compagnon': ['Sentinels', 'Weapons', 'Resources', 'Gear'], 'Sentinelle': ['Sentinels'],
    'Équipement': ['Gear', 'Resources', 'Keys', 'Customs'], 'Ressource': ['Resources', 'Gear'], 'Objet': ['Resources', 'Customs', 'Flavour', 'Gear', 'Keys'],
    'Composant': ['Weapons', 'Resources', 'Customs', 'Gear', 'Keys', 'Sentinels', 'Warframes', 'Flavour'],
}
# « 1 pièce de recette » : les noms français des schémas sont ceux de leur résultat.
by_en, by_fr, item = defaultdict(list), defaultdict(list), {}
for n in EXPORTS[:8]:
    for k, x in E[n].items():
        if x.get('name'):
            item[k] = x
            by_en[n, norm(den.get(x['name']))].append(k)
            by_fr[n, norm(dfr.get(x['name']))].append(k)
recipes = defaultdict(list)
for k, x in E['Recipes'].items():
    recipes[x['resultType']].append(k)
name_fr = lambda k: fr(item[k]['name']) if k in item else ''


def targets(row):
    """Objets du jeu d'une fiche, puis les schémas qui les produisent."""
    schema = re.match(r'(.+?) — Schéma$', row['name'])
    for table in TABLES.get(row['type'], []):
        if schema:
            keys = by_fr[table, norm(schema[1])]
        else:
            keys = by_en[table, norm(row['en'])] if row['en'] not in GENERIC else []
            keys = keys or by_fr[table, norm(row['name'])]
            if not keys and ' — ' in row['name']:  # « Vauban — Châssis » = « Vauban Chassis »
                owner = next((p for p in by_name.get(row['name'].split(' — ')[0], []) if p['type'] in TABLES), None)
                keys = by_en[table, norm(owner['en'] + ' ' + row['en'])] if owner else []
        # Deux objets différents au même nom (un vrai et un objet de quête) : on garde ceux qui s'obtiennent.
        keys = [k for k in keys if not re.search(r'/Quest|Dummy|Tutorial|PvPVariant|/PvP', k)] or keys
        if schema and keys:
            keys = [k for k in keys if recipes.get(k)]
        if keys:
            return keys, [r for k in keys for r in recipes.get(k, [])], bool(schema)
    return [], [], bool(schema)


GENERIC = {e for e, n in Counter(r['en'] for r in site).items() if n > 4}

# --- Marchands ----------------------------------------------------------------------------------
NECRALISK, CETUS, FORTUNA = 'Necralisk (Deimos)', 'Cetus (Terre)', 'Fortuna (Vénus)'
MALL, SANCTUM, CHRYS = 'Centre Commercial Höllvanien (Höllvanie)', 'Sanctum Anatomica (Deimos)', 'Chrysalithe (Zariman)'
VENDORS = {
    'Deimos/ConservationRewards': ('le Fils', NECRALISK), 'Deimos/EntratiFragment': ('la Grand-mère', NECRALISK), 'Deimos/Fishmonger': ('la Fille', NECRALISK),
    'Deimos/HivemindCommisionsManifestNecromech': ('le Nécraloïde', NECRALISK), 'Deimos/OtakLastWish': ('Otak', NECRALISK), 'Deimos/PetVendor': ('le Fils', NECRALISK),
    'Deimos/Prospector': ('Otak', NECRALISK), 'Duviri/AcrithisEnigma': ('Acrithis', 'Dormizone ou Duviri'), 'Duviri/AcrithisKullervo': ('Acrithis', 'Dormizone ou Duviri'),
    'Duviri/AcrithisVendor': ('Acrithis', 'Dormizone ou Duviri'), 'EntratiLabs/EntratiLabVendor': ('Fibonacci', SANCTUM), 'EntratiLabs/EntratiLabsDisruption': ('Loid', SANCTUM),
    'GameModes/Ascension': ('Ordis', 'Relais Larunda (Mercure)'), 'Hubs/AspirantZorba': ('Aspirant Zorba', 'Relais, devant la salle des Arbitres de Hexis'),
    'Hubs/EliteAlert': ('les Arbitres de Hexis', 'Relais, honneurs d’Arbitrage'), 'Hubs/Hunhow': ('Hunhow', ''), 'Hubs/IronwakeDonda': ('Palladino', 'Iron Wake (Terre)'),
    'Hubs/Melica': ('Céphalon Melica', CHRYS), 'Hubs/PerrinSequence': ('Ergo Glast', 'Relais, salle de la Séquence Perrin'), 'Hubs/TeshinHardMode': ('Teshin', 'Relais, honneurs de la Route de l’Acier'),
    'Kahl/Chipper': ('Chipper', 'Camp du Vagabond (Terre)'), 'Ostron/ConservationRewards': ('Maître Teasonai', CETUS), 'Ostron/Fishmonger': ('la Pêcheuse Hai-Luk', CETUS),
    'Ostron/FiveFates': ('le Sanctuaire de Koumei', CETUS), 'Ostron/MaskSalesman': ('Nakak', CETUS), 'Ostron/PetVendor': ('Maître Teasonai', CETUS), 'Ostron/Prospector': ('le vieux Suumbaat', CETUS),
    'Solaris/ConservationRewards': ('le Bizness', FORTUNA), 'Solaris/DebtToken': ('Ticker', FORTUNA), 'Solaris/Fishmonger': ('le Bizness', FORTUNA), 'Solaris/Nightcap': ('Bonne-Nuit', FORTUNA),
    'Solaris/Prospector': ('Smokefinger', FORTUNA), 'Solaris/SentientInvasion': ('Little Duck', FORTUNA), 'Tau/Prequel/Roathe': ('Roathe', 'La Cathédrale'), 'Tau/Prequel/TriadPity': ('Roathe', 'La Cathédrale'),
    'Tau/Prequel/TriadDecorations': ('Marie', 'La Cathédrale'), 'Tau/Prequel/TriadExchange': ('Roathe', 'La Cathédrale'), 'TheHex/AmirNightwave': ('Amir', MALL), 'TheHex/HexFurniture': ('Velimir', MALL),
    'TheHex/HexScaldran': ('Minerva', MALL), 'TheHex/InfestedLich': ('Eleanor', MALL), 'TheHex/Nova1999': ('Kaya', MALL), 'TheHex/Temple1999': ('Flare', MALL),
    'Zariman/ArchimedeanV': ('Archimédienne Yonta', CHRYS), 'KuvaKeys/': ('Palladino', 'Iron Wake (Terre)'),
}
EVENTS = {
    'AmbulasEvent': 'opération Résurrection d’Ambulas', 'DeimosHalloween': 'Nuits de Naberus (octobre)', 'DuviriMurmur': 'opération Huitième Griffe', 'EntratiEvent': 'opération Huitième Griffe', 'FortunaValentines': 'Jours Stellaires (février)',
    'JadeShadowsEvent': 'opération Ventre de la Bête', 'MechSurvival': 'opération Venin Orphix', 'RoadToTau': 'opération Vers Tau', 'ScarletSpear': 'opération Incursion Écarlate',
    'ShadowgrapherEvent': 'opération Atramentum', 'WaterFight': 'Bataille d’Eau (été)', 'TriadEvent': 'opération Sang de Perita',
}
LATEST_NIGHTWAVE = max((k for k in E['Vendors'] if 'RadioLegionIntermission' in k), key=lambda k: int(re.search(r'Intermission(\d+)', k)[1]))
SYNDICATES = {
    'ArbitersSyndicate': 'Relais, salle des Arbitres de Hexis', 'CephalonSudaSyndicate': 'Relais, salle de Céphalon Suda', 'NewLokaSyndicate': 'Relais, salle du Nouveau Loka', 'PerrinSyndicate': 'Relais, salle de la Séquence Perrin',
    'RedVeilSyndicate': 'Relais, salle du Voile Rouge', 'SteelMeridianSyndicate': 'Relais, salle du Méridien d’Acier', 'ConclaveSyndicate': 'Teshin, Relais', 'EntratiSyndicate': NECRALISK, 'NecraloidSyndicate': 'Loid, ' + NECRALISK,
    'EntratiLabSyndicate': SANCTUM, 'HexSyndicate': MALL, 'LibrarySyndicate': 'Relais, salle de Simaris', 'CetusSyndicate': CETUS, 'QuillsSyndicate': 'Onkko, ' + CETUS, 'SolarisSyndicate': FORTUNA,
    'VentKidsSyndicate': 'Roky, ' + FORTUNA, 'VoxSyndicate': 'Little Duck, ' + FORTUNA, 'ZarimanSyndicate': CHRYS,
}
strip = lambda s: re.sub(r'^/Lotus/StoreItems/', '/Lotus/', s)


def price(offer):
    out = [f"{space(p['ItemCount'])} × {name_fr(p['ItemType']) or '?'}" for p in offer.get('itemPrices', [])]
    lo = lambda v: v if isinstance(v, int) else v.get('minValue') if isinstance(v, dict) else None
    for key, unit in (('credits', 'crédits'), ('platinum', 'platines')):
        if lo(offer.get(key)):
            out.append(f'{space(lo(offer[key]))} {unit}' if isinstance(offer[key], int) else unit)
    return ' + '.join(out) if out and not any(p.endswith('?') for p in out) else ''


# genre : 0 prix ou marchand permanent, 1 butin, récolte, quête, 2 Dojo, 2.5 platines, 3 offre tournante, 4 événement
ways = defaultdict(list)
unknown_vendor = Counter()


def sells(key, quoi):
    return 'schéma' if key in E['Recipes'] else quoi


for path, v in E['Vendors'].items():
    short = path.split('VendorManifests/')[1]
    event = next((t for p, t in EVENTS.items() if short.split('/')[-1].startswith(p)), None)
    npc = next((t for p, t in VENDORS.items() if short.startswith(p)), None)
    nightwave = path == LATEST_NIGHTWAVE
    if not (event or npc or nightwave):
        if 'RadioLegion' not in short:
            unknown_vendor[short] += 1
        continue
    for o in v['items']:
        key = strip(o['storeItem'])
        cost = price(o)
        rotating = not o.get('alwaysOffered') and 0 < o.get('probability', 1) < 1 or o.get('rotatedWeekly')
        quoi = sells(key, '')
        tail = ' : ' + ', '.join(x for x in (quoi, cost) if x) if quoi or cost else ''
        if nightwave:
            text, kind = 'Ondes Nocturnes, offres de Nora' + tail + ' (rotation hebdomadaire)', 3
        elif event:
            text, kind = f'Pendant {"l’" if event[0] == "o" else "la " if event[0] == "B" else "les "}{event}{tail}', 4
        else:
            who, place = npc
            s = o.get('syndicate')
            rank = f", rang {s['minRank']}" if s and s.get('minRank') else ''
            stand = f"{space(s['standingCost'])} de réputation" if s and s.get('standingCost') else ''
            tail = ' : ' + ', '.join(x for x in (quoi, cost, stand) if x) if quoi or cost or stand else ''
            text = f"{who[0].upper() + who[1:]}{', ' + place if place else ''}{rank}{tail}{' (offre tournante)' if rotating else ''}"
            kind = 3 if rotating else 0
        ways[key].append((kind, text))

for tag, s in E['Syndicates'].items():
    if tag not in SYNDICATES:
        continue
    for o in s.get('favours', []):
        key = strip(o['storeItem'])
        rank = f", rang {o['requiredLevel']}" if o.get('requiredLevel') else ''
        cost = ', '.join(x for x in (sells(key, ''), f"{space(o['standingCost'])} de réputation" if o.get('standingCost') else 'offert au passage du rang' if o.get('rankUpReward') else '') if x)
        ways[key].append((0, f"{fr(s['name'])}, {SYNDICATES[tag]}{rank}{' : ' + cost if cost else ''}"))

# --- Marché --------------------------------------------------------------------------------------
for k, x in E['Recipes'].items():
    if x.get('excludeFromMarket'):
        continue
    if x.get('creditsCost'):
        ways[k].append((0, f"Marché du vaisseau : schéma à {space(x['creditsCost'])} crédits"))
for n in EXPORTS[:7]:
    for k, x in E[n].items():
        if x.get('excludeFromMarket'):
            continue
        if x.get('creditsCost'):
            lot = f" les {x['purchaseQuantity']}" if x.get('purchaseQuantity', 1) > 1 else ''
            ways[k].append((0, f"Marché du vaisseau : {space(x['creditsCost'])} crédits{lot}"))
        elif x.get('platinumCost'):
            ways[k].append((2.5, f"Marché du vaisseau : {'tout prêt à ' if n in ('Weapons', 'Sentinels', 'Warframes') else ''}{space(x['platinumCost'])} platines"))

# --- Dojo ------------------------------------------------------------------------------------------
LABS = {'Infested': 'laboratoire de biologie', 'Grineer': 'laboratoire de chimie', 'Corpus': 'laboratoire d’énergie', 'Tenno': 'laboratoire Tenno', 'Orokin': 'laboratoire Orokin', 'Railjack': 'cale sèche',
        'Bash': 'squat des Orphelins', 'Hollow': 'antre de Dagath'}
lab = {norm(re.sub(r' x \d+$| Blueprint$', '', k)): v.get('Lab') for k, v in lua('research.lua')['Research'].items() if isinstance(v, dict)}
for k, x in E['DojoRecipes']['research'].items():
    for key in {k, x.get('resultType')} - {None}:
        result = E['Recipes'].get(key, {}).get('resultType', key)
        room = LABS.get(lab.get(norm(den.get(item.get(result, {}).get('name', '')))))
        ways[key].append((2, f"Dojo de clan, {room or 'laboratoires'} : schéma à recopier une fois la recherche terminée"))

# --- Quêtes ------------------------------------------------------------------------------------------
for k, x in E['Keys'].items():
    title = fr(x.get('name', ''))
    if not x.get('chainStages') or not title:
        continue
    got = set(re.findall(r'"(/Lotus/(?:StoreItems/)?[^"]+)"', json.dumps([x.get('rewards'), x.get('chainStages')])))
    for g in got:
        ways[strip(g)].append((1.5, f'Récompense de la quête « {title} »'))

# --- Baro ----------------------------------------------------------------------------------------------
baro = {}
for k, v in lua('baro.lua')['Items'].items():
    seen = [d for a in ('OfferingDates', 'PcOfferingDates') for d in (v.get(a) or []) if isinstance(d, str)]
    cost = ' + '.join(x for x in (f"{space(v['DucatCost'])} ducats" if v.get('DucatCost') else '', f"{space(v['CreditCost'])} crédits" if v.get('CreditCost') else '') if x)
    last = max(seen, default='')
    text = f"Baro Ki'Teer, Relais, une semaine sur deux : {cost}" if cost else "Baro Ki'Teer, Relais, une semaine sur deux"
    baro[norm(k)] = baro[norm(v['Name'])] = (3, text + (f", dernier passage le {'/'.join(reversed(last.split('-')))}" if last else ''))

# --- Tables de butin : seulement pour les fiches qui n'ont aucun butin dans le catalogue -----------------
drops = load('all.json')
import ast
mods = ast.parse((ROOT / 'scripts/generate-mod-sources.py').read_text(encoding='utf-8'))  # mêmes noms français que les mods
PLANETS, TYPES = (
    next(ast.literal_eval(n.value) for n in mods.body if isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', '') == name) for name in ('PLANETS', 'TYPE_FR'))
node_fr = {plain(den[x['name']]).lower(): fr(x['name']) for x in load('ExportRegions.json').values() if x.get('name') in den}
found = defaultdict(list)
for pl, nodes in drops['missionRewards'].items():
    for node, v in nodes.items():
        bare = re.sub(r' \((?:Caches|Extra|Hard)\)', '', node)
        place = f"{PLANETS.get(pl, pl).replace('Eris Mortem', 'Éris')}, {node_fr.get(bare.lower(), bare)} ({TYPES.get(v['gameMode'], v['gameMode']).replace('Caches', 'caches à trouver')})"
        tables = v['rewards'].items() if isinstance(v['rewards'], dict) else [('', v['rewards'])]
        for rot, rows in tables:
            for r in rows:
                found[norm(r['itemName'])].append((r['chance'], f"{place}{', rotation ' + rot if rot else ''}"))

# --- Reliques ------------------------------------------------------------------------------------------
dropping = set(re.findall(r'"((?:Lith|Meso|Neo|Axi|Requiem|Vanguard) [^"]*?) Relic', json.dumps({k: v for k, v in drops.items() if k != 'relics'})))


def relic(row):
    if row['en'].startswith('Requiem Eterna'):
        return ['Carte stellaire, Siphon à Kuva de niveau élevé (« Kuva Flood ») : garantie à chaque mission', 'Esclaves d’une Liche Kuva ou molosses d’une Sœur de Parvos : 5 % par élimination']
    best = {}
    for c, t in found.get(norm(row['en'] + ' Relic'), []):
        best[t] = max(c, best.get(t, 0))
    if best:
        return [f'{t} : {c:g} %'.replace('.', ',') for t, c in sorted(best.items(), key=lambda x: -x[1])[:3]]
    if row['en'] in dropping:
        return []
    if re.match(r'Requiem I', row['en']):
        return ['Ancienne relique, remplacée par Requiem Eterna : Palladino, Iron Wake (Terre) : 10 × Brisure Riven']
    return ['Vaultée : elle ne tombe plus en mission. Échange entre joueurs, ou Varzia au Bazar de Maroo (Mars) quand la Résurgence Prime la propose']


# --- Mods : la source conseillée par scripts/generate-mod-sources.py ------------------------------------
MODS = json.loads(re.search(r'CODEX_MOD_SOURCES\s*=\s*(\{.*\})', (ROOT / 'dist/mod-sources-data.js').read_text(encoding='utf-8'), re.S)[1])


def mod(row):
    m = MODS['mods'].get(row['en'])
    if not m:
        return []
    rate = lambda c: f'{c:.3g} %'.replace('.', ',')
    if m.get('f') and m['f'][0] != 'v':
        i, value = m['r'][m['f'][1]][:2]
        kind, name, planets, *x = MODS['places'][i]
        where = ', '.join(MODS['planets'][p] for p in planets[:3]) + ('…' if len(planets) > 3 else '')
        if kind == 'm':
            detail = ', '.join(v for v in (x[0], 'Route de l’Acier' if x[1] == 1 else '') if v)
            return [f"{where + ', ' if where else ''}{name}{f' ({detail})' if detail else ''}{', rotation ' + x[2] if x[2] else ''} : {rate(value)}"]
        return [f"{name}{f' ({where})' if where else ''} : {rate(x[2] * value / 100)} par élimination"]
    w = m['w'][m['f'][1] if m.get('f') else 0] if m.get('w') else None
    if not w:
        return []
    if w[0] == 'v':
        return [f"{w[1]}{', ' + w[2] if w[2] else ''}{' : ' + w[4] if w[4] else ''}"]
    return [f"{w[1]} : {w[2]}"]

# --- Assemblage -------------------------------------------------------------------------------------------
result, gaps, used_manual = {}, [], set()
for row in site:
    if row['type'] in ('Relique', 'Mod'):
        own = (relic if row['type'] == 'Relique' else mod)(row)
        if own:
            result[row['id']] = own
        else:
            gaps.append(row)
        continue
    if row['type'] not in TABLES:
        continue
    keys, bps, schema = targets(row)
    got = []
    for k in ([] if schema else keys) + bps:
        got += ways.get(k, [])
    b = baro.get(norm(row['en'])) if row['en'] not in GENERIC else None
    if b:
        got.append(b)
    if not row['drops']:
        best = sorted(found.get(norm(row['en']), []) if row['en'] not in GENERIC else [], reverse=True)
        got += [(1, f'{t} : {c:g} %'.replace('.', ',')) for c, t in best[:3]]
    for name in (row['name'], row['en']):
        if name in manual['fiches'] and (name == row['name'] or row['en'] not in GENERIC):
            got = [(1, t) for t in manual['fiches'][name]] + [g for g in got if g[0] != 1]
            used_manual.add(name)
            break
    if not got:
        for rule in manual['familles']:
            if re.search(rule['nom'], row['name'] if schema else row['en']) and (not rule.get('type') or row['type'] in rule['type']):
                got = [(1, rule['texte'])]
                break
    if not got and not row['drops'] and ' — ' in row['name'] and row['type'] == 'Composant':
        # Schéma ou pièce sans source propre : même marchand, Dojo ou texte que l'objet complet (jamais son prix « tout prêt »).
        owner = next((p for p in by_name.get(row['name'].split(' — ')[0], []) if p['type'] in TABLES), None)
        if owner:
            ok, ob, _ = targets(owner)
            got = [g for k in ok + ob for g in ways.get(k, []) if not g[1].startswith('Marché')]
            got = [(k, t if schema else re.sub(r' : .*$', '', t)) for k, t in got] or [(1, t) for t in manual['fiches'].get(owner['en'], [])]
            got = got or [(1, x['texte']) for x in manual['familles'] if re.search(x['nom'], owner['en']) and not x.get('type')][:1]
    # Une ressource se farme avant de s'acheter.
    got = [t for _, t in sorted(dict.fromkeys(got), key=lambda g: 0 if g[0] == 1 and row['type'] == 'Ressource' else g[0] + .1)]
    got = list(dict.fromkeys(got))[:6]
    if got:
        result[row['id']] = got
    elif not row['drops'] and not parts[row['name']]:
        gaps.append(row)

for name in set(manual['fiches']) - used_manual:
    print('Texte manuel sans fiche :', name)
for s in unknown_vendor:
    print('Marchand non nommé :', s)
# Planètes des ennemis cités dans les butins du site (relevé des mods).
cited = {n for r in site for n in r['from']}
planets = {name: ', '.join(MODS['planets'][p] for p in ps[:3]) + ('…' if len(ps) > 3 else '') for kind, name, ps, *_ in MODS['places'] if kind == 'e' and ps and name in cited}
strings = sorted({t for v in result.values() for t in v})
index = {t: i for i, t in enumerate(strings)}
body = {'date': date.today().strftime('%d/%m/%Y'), 'p': planets, 's': strings, 'r': {k: [index[t] for t in v] for k, v in result.items()}}
OUT.write_text('// Fichier généré par scripts/generate-acquisition.py — ne pas modifier à la main.\nwindow.CODEX_ACQUISITION=' + json.dumps(body, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(f'{len(result)} fiches, {len(strings)} textes, {OUT.stat().st_size} octets ; sans méthode ni butin : {len(gaps)}', dict(Counter(g['type'] for g in gaps)))
if '--report' in sys.argv:
    (CACHE / 'gaps.json').write_text(json.dumps(gaps, ensure_ascii=False), encoding='utf-8')
