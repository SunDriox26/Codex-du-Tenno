#!/usr/bin/env python3
"""Génère dist/mod-sources-data.js : où obtenir chaque mod, avec les planètes.

Usage : python3 scripts/generate-mod-sources.py DOSSIER_CACHE [--fetch]
--fetch télécharge les sources dans DOSSIER_CACHE (≈ 30 Mo). Dépendance : lupa (pip install lupa), node.

Sources :
- tables de butin officielles, lues par WFCD/warframe-drop-data (ennemis, missions, syndicats) ;
- wiki.warframe.com : pages des mods (section Acquisition), Module:Mods, Module:Baro, Module:Enemies ;
- noms français : export du jeu (calamity-inc/warframe-public-export-plus) et libellés du catalogue.
Lancé chaque lundi par .github/workflows/update-mod-sources.yml, qui ouvre une pull request si un taux change.
Le catalogue (catalog-v41.js) n'est jamais modifié : ce fichier se pose par-dessus.
"""
import html, json, re, subprocess, sys, time
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path(sys.argv[1])
OUT = ROOT / 'dist/mod-sources-data.js'
WIKI = 'https://wiki.warframe.com/'
FACTIONS = ['anarchs', 'corpus', 'fornaxdrowners', 'grineer', 'infestation', 'narmer', 'orokin', 'scaldra',
            'sentient', 'stalker', 'sumpdazannah', 'techrot', 'themurmur', 'unaffiliated']


# --- Téléchargement -------------------------------------------------------------------------
def curl(url, *args):
    for attempt in range(4):
        r = subprocess.run(['curl', '-sSf', '-A', 'Mozilla/5.0', url, *args], capture_output=True, text=True)
        if r.returncode == 0:
            return r.stdout
        time.sleep(2 + 2 * attempt)
    raise SystemExit(f'Échec : {url} {r.stderr[:200]}')


def fetch():
    CACHE.mkdir(parents=True, exist_ok=True)
    raw = 'https://raw.githubusercontent.com/'
    for name, url in {
        'all.json': raw + 'WFCD/warframe-drop-data/main/data/all.json',
        'info.json': raw + 'WFCD/warframe-drop-data/main/data/info.json',
        'dict.fr.json': raw + 'calamity-inc/warframe-public-export-plus/senpai/dict.fr.json',
        'dict.en.json': raw + 'calamity-inc/warframe-public-export-plus/senpai/dict.en.json',
        'regions.json': raw + 'calamity-inc/warframe-public-export-plus/senpai/ExportRegions.json',
        'missions.lua': WIKI + 'w/Module:Missions/data?action=raw',
        'droptables.lua': WIKI + 'w/Module:DropTables/data?action=raw',
        'mods.lua': WIKI + 'w/Module:Mods/data?action=raw',
        'baro.lua': WIKI + 'w/Module:Baro/data?action=raw',
        **{f'en_{f}.lua': f'{WIKI}w/Module:Enemies/data/{f}?action=raw' for f in FACTIONS},
    }.items():
        (CACHE / name).write_text(curl(url), encoding='utf-8')
    mods = lua('mods.lua')['Mods'].values()
    links = sorted({m['Link'].split('#')[0] for m in mods if not m.get('IsFlawed') and not m.get('_IgnoreEntry')})
    pages, redirects = {}, {}
    for i in range(0, len(links), 50):
        q = json.loads(curl(WIKI + 'api.php', '--data-urlencode', 'titles=' + '|'.join(links[i:i + 50]), '-d',
                            'action=query&prop=revisions&rvprop=content&rvslots=main&format=json&redirects=1&formatversion=2'))['query']
        for r in q.get('redirects', []) + q.get('normalized', []):
            redirects[r['from']] = r['to']
        for p in q['pages']:
            if 'revisions' in p:
                pages[p['title']] = p['revisions'][0]['slots']['main']['content']
    (CACHE / 'pages.json').write_text(json.dumps({'pages': pages, 'redirects': redirects}), encoding='utf-8')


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

# --- Données ----------------------------------------------------------------------------------
site = json.loads(subprocess.run(['node', '-e', '''
const fs=require("fs"),vm=require("vm"),w={};w.window=w;vm.createContext(w);
const fixes=fs.readdirSync("dist").filter(f=>/^mod-fixes-v\\d+\\.js$/.test(f)).sort().slice(-1);
for(const f of ["catalog-v41.js","fiches-v41.js",...fixes])vm.runInContext(fs.readFileSync("dist/"+f,"utf8"),w);
const mods=new Map();for(const x of [...w.CODEX,...w.FICHES])if(x.type==="Mod"&&x.en&&!mods.has(x.en))mods.set(x.en,{en:x.en,name:x.name});
console.log(JSON.stringify({mods:[...mods.values()],
labels:w.CODEX.flatMap(x=>x.drops||[]).filter(d=>d[3]).map(d=>[d[3],d[0]])}))'''], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
drops = load('all.json')
wiki = {m['Name'].lower(): m for m in lua('mods.lua')['Mods'].values() if not m.get('_IgnoreEntry')}
baro = {k.lower(): v for k, v in lua('baro.lua')['Items'].items()}
pages = load('pages.json')
enemies = {}
for f in FACTIONS:
    for k, v in lua(f'en_{f}.lua').items():
        g = v.get('General', {}) if isinstance(v, dict) else {}
        enemies[k.lower()] = g
        if g.get('Name'):
            enemies.setdefault(g['Name'].lower(), g)

labels = defaultdict(Counter)
for en, fr in site['labels']:
    labels[en][fr] += 1
labels = {k: v.most_common(1)[0][0] for k, v in labels.items()}
dfr, den, inverse = load('dict.fr.json'), load('dict.en.json'), defaultdict(Counter)
for k, v in den.items():
    if dfr.get(k):
        inverse[v.lower()][html.unescape(dfr[k])] += 1


def game(en):
    """Nom français du jeu, ou None."""
    c = inverse.get(en.strip().lower())
    name = c.most_common(1)[0][0].replace('\xa0', ' ') if c else None
    return name.capitalize() if name and name.isupper() and len(name) > 4 else name


PLANETS = {
    'Mercury': 'Mercure', 'Venus': 'Vénus', 'Earth': 'Terre', 'Lua': 'Lua', 'Mars': 'Mars', 'Phobos': 'Phobos', 'Deimos': 'Deimos',
    'Ceres': 'Cérès', 'Jupiter': 'Jupiter', 'Europa': 'Europe', 'Saturn': 'Saturne', 'Uranus': 'Uranus', 'Neptune': 'Neptune',
    'Pluto': 'Pluton', 'Eris': 'Éris', 'Sedna': 'Sedna', 'Void': 'Néant', 'Kuva Fortress': 'Forteresse Kuva', 'Zariman': 'Zariman',
    'Duviri': 'Duviri', 'Höllvania': 'Höllvanie', 'Fornax': 'Fornax', 'Perita': 'Perita', 'Sanctuary': 'Sanctuaire',
    'Earth Proxima': 'Proxima de la Terre', 'Venus Proxima': 'Proxima de Vénus', 'Saturn Proxima': 'Proxima de Saturne',
    'Neptune Proxima': 'Proxima de Neptune', 'Uranus Proxima': "Proxima d’Uranus", 'Pluto Proxima': 'Proxima de Pluton', 'Veil Proxima': 'Proxima du Voile',
}
ALIAS = {'Eris Mortem': 'Eris', 'Zariman Ten Zero': 'Zariman', 'Dark Refractory, Deimos': 'Deimos', 'Sanctum Anatomica': 'Deimos'}
ORDER = list(PLANETS)
ROTATION = re.compile(r', Rotation ([A-D])$')


def planet(name):
    name = ALIAS.get(name, name)
    return name if name in PLANETS else None


unresolved = Counter()
# Ennemis sans planète dans le wiki : lieu connu par leur mode de jeu, sinon aucune planète affichée.
VENUS_ORBIS = 'Vallée Orbis'
PATTERNS = [
    (r'^Orb Vallis - Spaceport', ['Venus'], 'Vallée Orbis, astroport'), (r'^Orb Vallis - Enrichment', ['Venus'], 'Vallée Orbis, laboratoires d’enrichissement'),
    (r'^Orb Vallis - Temple', ['Venus'], 'Vallée Orbis, Temple du Profit'), (r'^Terra |^Profit-Taker|^Exploiter', ['Venus'], VENUS_ORBIS),
    (r'^Narmer ', ['Earth', 'Venus'], 'contrats Narmer'), (r'^Kuva Lich', [], 'Liche Kuva'),
    (r'^Necramech \(', ['Deimos'], 'Caveaux d’Isolement'), (r'Membroid$', ['Deimos'], 'Puy de Cambion'),
    (r'^Corrupted (?!Vor|Power)', ['Void'], ''), (r'Jordas Golem|^Attack Mutalist$|^Mutalist (Lightning|Toxic) Carrier', ['Eris'], 'assassinat du Golem de Jordas'),
    (r'^Zealot (Baptizer|Herald|Proselytizer)$|^Saturn Six Fugitive|^Wolf Of Saturn Six', [], 'ancienne saison d’Ondes Nocturnes, absent aujourd’hui'),
    (r'^(Artificer|Datalyst)$', [], 'ancien événement'), (r'^(Stalker|Shadow Stalker|Protector Stalker)$', [], 'apparition aléatoire'),
    (r"^Jack O'Naut", [], 'événement d’Halloween'), (r'Storage Container', [], 'conteneurs des missions'), (r'^Battalyst$', ['Lua'], ''),
    (r'^Arbitration Shield Drone$', [], 'Arbitrages'), (r'^Kuva (?!Lich)', ['Kuva Fortress'], ''), (r'^Raptor', ['Europa'], ''),
    (r'Ramsled$|Crewship|Crew Ship', [], 'Railjack'),
]
FACTION_FR = {
    'Grineer': 'Grineer', 'Kuva Grineer': 'Grineer Kuva', 'Corpus': 'Corpus', 'Corpus Amalgam': 'Amalgames Corpus', 'Infested': 'Infestés', 'Infested Deimos': 'Infestés de Deimos',
    'Sentient': 'Sentients', 'Orokin': 'Corrompus', 'Narmer': 'Narmer', 'Anarchs': 'Anarques', 'The Murmur': 'Le Murmure', 'Fornax Drowners': 'Noyeurs de Fornax',
    'Stalker': 'Stalker', 'Scaldra': 'Scaldra', 'Techrot': 'Techrot', 'Duviri': 'Duviri', 'Neutral': 'Neutre', 'Tenno': 'Tenno',
}
TILESET_FR = {'Orb Vallis': 'Vallée Orbis', 'Plains of Eidolon': 'Plaines d’Eidolon', 'Cambion Drift': 'Puy de Cambion', 'Free Space': 'missions Railjack ou Archwing', 'Deepmines': 'Mines profondes',
              "Albrecht's Laboratories": 'Laboratoires d’Albrecht', 'Murex': 'Murex', 'The Undercroft': 'Souterrains de Duviri'}
nodes = lua('missions.lua')['MissionDetails']


def find_enemy(name):
    for n in (name, re.sub(r' \(.*\)$', '', name)):
        if n.lower() in enemies:
            return enemies[n.lower()]
    return {}


def enemy_info(en):
    """Nom français, faction, planètes, lieux et conditions d’un ennemi."""
    fr = labels.get(en) or game(en)
    if not fr:
        m = re.match(r'(.*?) \((Level .*|Special|Tier \d)\)$', en)
        if m:
            suffix = {'Special': 'spécial'}.get(m[2], m[2].replace('Level', 'niveau').replace('Tier', 'palier').replace(' - ', ' à '))
            fr = f'{labels.get(m[1]) or game(m[1]) or m[1]} ({suffix})'
    if not fr:
        unresolved['ennemi ' + en] += 1
    fr = re.sub(r'\(Niveau (\d+) - (\d+)\)', r'(niveau \1 à \2)', fr or en)
    g = find_enemy(en)
    faction = g.get('Faction') or ''
    faction = faction[0] if isinstance(faction, list) and faction else faction or ''
    where, note = [p for p in map(planet, g.get('Planets') or []) if p], ''
    tiles = [t for t in g.get('TileSets') or [] if t]
    if not where:
        for pattern, ps, n in PATTERNS:
            if re.search(pattern, en):
                where, note = ps, n
                break
        else:
            if 'Archwing (Mission)' in (g.get('Missions') or []):
                note = 'missions Archwing'
    spots = [TILESET_FR[t] for t in tiles if t in TILESET_FR]
    if where and tiles and where != ['Fornax']:
        # Nœuds de la carte qui partagent planète et décor avec l’ennemi, selon le wiki.
        named = [x['Name'] for x in nodes if x.get('Planet') in where and x.get('Tileset') in tiles and x['Tileset'] not in TILESET_FR
                 and x.get('Type') not in ('Hub', 'Relay') and not x.get('IsCrossfire') and faction.split()[:1] == str(x.get('Enemy') or '').split()[:1]]
        spots += list(dict.fromkeys(named))[:4]
    if en.startswith('Ghoul'):
        where = ['Earth']
        note, spots = 'Plaines d’Eidolon, seulement pendant la Purge des Goules', []
    if en.startswith('Hemocyte'):
        note, spots = 'Plaines d’Eidolon, seulement pendant l’opération Étoile de la Peste', []
    if not where and not note:
        note = ('missions ' + FACTION_FR[faction] + ' ; planète non précisée par les sources') if faction in FACTION_FR else 'lieu non précisé par les sources'
    return fr, FACTION_FR.get(faction) or ('Narmer' if en.startswith('Narmer') else ''), where, note or ', '.join(spots)


TRANSIENT = {
    'The Icebind: Frozen Chests': 'The Icebind : coffres gelés', 'The Icebind: Crested Frozen Chests': 'The Icebind : coffres gelés ornés',
    'Arbitrations': 'Arbitrages', 'Derelict Vault': 'Coffre Orokin', 'Phorid Assassination': 'Assassinat de Phorid', 'Nightmare Mode Rewards': 'Missions en mode Cauchemar',
    'Fomorian Sabotage': 'Sabotage du Fomorien', 'Razorback': 'Armada Razorback', 'Kuva Siphon': 'Siphon à Kuva', 'Kuva Flood': 'Crue de Kuva',
    'Hallowed Flame Mission Caches': 'Flamme Hantée, caches', 'Hallowed Flame Endurance Caches': 'Flamme Hantée, caches d’endurance',
    'Granum Void': 'Néant de Granum', 'Extended Granum Void': 'Néant de Granum prolongé', 'Nightmare Granum Void': 'Néant de Granum cauchemar',
    'Duviri Full Experience': 'Expérience Duviri', 'Duviri Circuit': 'Le Circuit', 'Duviri Static Undercroft Portal': 'Portail des Souterrains',
    'Duviri Static Undercroft Portal (Steel Path)': 'Portail des Souterrains (Route de l’Acier)',
    'Duviri Murmur Invasion Rewards': 'Invasion des Murmures', 'Duviri Murmur Invasion Rewards (Steel Path)': 'Invasion des Murmures (Route de l’Acier)',
    'Nokko: Critter Liberation Rewards': 'Souterrains de Fortuna, Libération des créatures', 'Nokko: Critter Liberation Rewards (Steel Path)': 'Souterrains de Fortuna, Libération des créatures (Route de l’Acier)',
    'Nokko: Corporate Restructuring Rewards': 'Souterrains de Fortuna, Restructuration de l’entreprise', 'Nokko: Corporate Restructuring (Steel Path)': 'Souterrains de Fortuna, Restructuration de l’entreprise (Route de l’Acier)',
    'Nokko: Weed The Gardens Rewards': 'Souterrains de Fortuna, Désherbage des jardins', 'Nokko: Weed The Gardens Rewards (Steel Path)': 'Souterrains de Fortuna, Désherbage des jardins (Route de l’Acier)',
    'Faceoff: Single Squad': 'Affrontement, une escouade', 'Faceoff: Single Squad (Steel Path)': 'Affrontement, une escouade (Route de l’Acier)',
    'Faceoff: Squad VS Squad': 'Affrontement, escouade contre escouade', 'Faceoff: Squad VS Squad (Steel Path)': 'Affrontement, escouade contre escouade (Route de l’Acier)',
    'Faceoff: Squad VS Squad (Winner)': 'Affrontement, escouade gagnante', 'Faceoff: Squad VS Squad (Steel Path Winner)': 'Affrontement, escouade gagnante (Route de l’Acier)',
    'The Descendia: Common Rewards (Steel Path)': 'La Descendia (Route de l’Acier), commun', 'The Descendia: Uncommon Rewards (Steel Path)': 'La Descendia (Route de l’Acier), peu commun',
    'The Descendia: Rare Rewards (Steel Path)': 'La Descendia (Route de l’Acier), rare', 'The Descendia: Roathe': 'La Descendia, Roathe',
}
TRANSIENT_PLANET = {'Derelict Vault': ['Deimos'], 'Duviri': ['Duviri'], 'Nokko': ['Venus']}
KEYS = {
    'Recover The Orokin Archive': ('Archives Orokin (quête)', []), "Kullervo's Hold": ('Repaire de Kullervo', ['Duviri']), 'Help Clem Retrieve The Relic': ('Aider Clem (mission hebdomadaire)', []),
    'Mutalist Alad V Assassinate': ('Assassinat d’Alad V Mutaliste', ['Eris']), 'Orokin Derelict Assassinate': ('Assassinat de Lephantis', ['Deimos']),
    'Jordas Golem Assassinate': ('Assassinat du Golem de Jordas', ['Eris']), 'Vay Hek Frequency Triangulator': ('Assassinat de Vay Hek', ['Earth']),
    'Archon Amar': ('Chasse à l’Archonte Amar', []), 'Archon Boreal': ('Chasse à l’Archonte Boréal', []), 'Archon Nira': ('Chasse à l’Archonte Nira', []),
    'Galleon Of Ghouls': ('Galion des Goules (événement)', []), 'Operation: Orphix Venom': ('Opération : Venin Orphix (événement passé)', []),
    'Baro Void-Signal': ('Signal du Néant de Baro', ['Void']), "Enter Nihil's Oubliette": ('Oubliette de Nihil (Ondes Nocturnes)', []),
    'Abyssal Beacon': ('Balise abyssale', []),
}
BOUNTY = [
    (r'^Level +(\d+) - (\d+) Cetus Bounty', 'Earth', 'Plaines d’Eidolon, mise à prix'), (r'^Level +(\d+) - (\d+) Ghoul Bounty', 'Earth', 'Plaines d’Eidolon, mise à prix des Goules'),
    (r'^Level +(\d+) - (\d+) Orb Vallis Bounty', 'Venus', 'Vallée Orbis, mise à prix'), (r'^Level +(\d+) - (\d+) Cambion Drift Bounty', 'Deimos', 'Puy de Cambion, mise à prix'),
    (r'^Level +(\d+) - (\d+) Isolation Vault', 'Deimos', 'Caveau d’Isolement'), (r'^Level +(\d+) - (\d+) Arcana Isolation Vault', 'Deimos', 'Caveau d’Isolement Arcana'),
    (r'^Level +(\d+) - (\d+) Zariman Bounty', 'Zariman', 'Mise à prix du Zariman'), (r'^Level +(\d+) - (\d+) Entrati Lab Bounty', 'Deimos', 'Laboratoires Entrati, mise à prix'),
    (r'^Level +(\d+) - (\d+) WF1999 Bounty', 'Höllvania', 'Mise à prix de Höllvanie'),
    (r'^Level +(\d+) - (\d+) Plague Star', 'Earth', 'Opération Étoile de la Peste'),
    (r'^Level +(\d+) - (\d+) PROFIT-TAKER - PHASE (\d)', 'Venus', 'Preneur de Profit, phase {}'),
]

# genres de lieu : 'm' mission [texte, planètes, type, mode, rotation, condition], 'e' ennemi [texte, planètes, faction, lieu, chance de mod en %]
# modes : 0 normal, 1 Route de l’Acier, 2 événement (nœud absent de la carte stellaire)
missions, kills = defaultdict(dict), defaultdict(dict)
rows = missions  # utilisé par ways() : un mod a-t-il déjà une source en mission ?
TYPE_FR = {
    'Skirmish': 'Escarmouche', 'Caches': 'Caches', 'Survival': 'Survie', 'Defense': 'Défense', 'Rescue': 'Sauvetage', 'Capture': 'Capture', 'Spy': 'Espionnage', 'Assassination': 'Assassinat',
    'Interception': 'Interception', 'Conclave': 'Conclave', 'Exterminate': 'Extermination', 'Excavation': 'Excavation', 'Disruption': 'Perturbation', 'Arena': 'Arène', 'Mobile Defense': 'Défense mobile',
    'The Perita Rebellion': 'La Rébellion Perita', 'Sabotage': 'Sabotage', 'Defection': 'Désertion', "Follie's Hunt": 'La Chasse de Follie', 'Rush': 'Course', 'Sanctuary Onslaught': 'Assaut du Sanctuaire',
    'Void Cascade': 'Cascade du Néant', 'Mayhem': 'Chaos', 'Racket': 'Racket', 'Shrine Defense': 'Défense du Sanctuaire', 'Pursuit': 'Poursuite', 'Ascension': 'Ascension', 'Infested Salvage': 'Récupération infestée',
    'Alchemy': 'Alchimie', 'Void Flood': 'Déluge du Néant', 'Void Armageddon': 'Armageddon du Néant', 'The Circuit': 'Le Circuit', 'Legacyte Harvest': 'Récolte de Legacytes', 'Convoy': 'Convoi',
    'Normal': 'Le Circuit', 'Hard': 'Le Circuit',
}


def add(mod, text, where, chance, type_='', mode=0, rot='', cond=''):
    if not chance:
        return
    key = ('m', text, tuple(sorted(set(where), key=ORDER.index)), type_, mode, rot or '', cond)
    d = missions[mod.lower()]
    d[key] = max(d.get(key, 0), chance)


def merged(items):
    """Un objet écrit deux fois dans une même table a la somme des deux taux ; plusieurs tables mises bout à bout sont ramenées à une seule."""
    tables = max(1, round(sum(i['chance'] for i in items) / 100))
    total = defaultdict(float)
    for i in items:
        total[i['itemName']] += i['chance']
    return [(name, round(c / tables, 2)) for name, c in total.items()]


def node_label(pl, node, mode):
    bare = re.sub(r' \((?:Caches|Extra|Hard)\)', '', node)
    for name in (node, bare):
        for suffix in ('', ', Rotation A', ', Rotation B', ', Rotation C'):
            fr = labels.get(f'{pl}/{name} ({mode}){suffix}')
            if fr:
                fr = ROTATION.sub('', fr).split('/', 1)[-1].strip()
                return re.sub(r' \((?:Caches|Extra)\)', '', re.sub(r' \([^()]*\)$', '', fr)).replace('Sans fin: Échelon', 'Le Circuit, palier')
    tier = re.match(r'Endless: Tier (\d+)', bare)
    return f'Le Circuit, palier {tier[1]}' if tier else 'Le Circuit, paliers suivants' if 'Repeated Rewards' in bare else game(bare) or bare


STAGE = [(r'Final Stage', 'étape finale'), (r'Stage (\d) of (\d)', r'étape \1 sur \2'), (r'Stage (\d)', r'étape \1'), (r',? and ', ', ')]


def bounty(b):
    for pattern, pl, text in BOUNTY:
        m = re.match(pattern, b['bountyLevel'])
        if m:
            break
    else:
        unresolved['mise à prix ' + b['bountyLevel']] += 1
        return
    lo, hi = m[1], m[2]
    steel = lo == hi
    text = text.format(*m.groups()[2:]) + (f', niveau {lo}' if steel else f', niveau {lo} à {hi}')
    seen = defaultdict(list)
    for r, items in b['rewards'].items():
        for i in items:
            stage = i.get('stage') or ''
            for p, fr in STAGE:
                stage = re.sub(p, fr, stage, flags=re.I)
            seen[(i['itemName'], r, i['chance'])].append(stage)
    for (name, r, chance), stages in seen.items():
        when = 'seulement pendant la Purge des Goules' if 'Goules' in text else 'seulement pendant l’opération' if 'Peste' in text else ''
        add(name, text, [pl], chance, 'Mise à prix', 1 if steel else 2 if when else 0, r if sum(1 for x in b['rewards'].values() if x) > 1 else '', ' ; '.join(dict.fromkeys(x for x in [when, *stages] if x)))


region_nodes = {html.unescape(den.get(r['name'], '')).lower() for r in load('regions.json').values()} | {x['Name'].lower() for x in nodes}
for pl, ns in drops['missionRewards'].items():
    p = planet(pl)
    if not p:
        unresolved['planète ' + pl] += 1
    for node, v in ns.items():
        type_ = TYPE_FR.get(v['gameMode'])
        if not type_:
            unresolved['type ' + v['gameMode']] += 1
        bare = re.sub(r' \((?:Caches|Extra|Hard)\)', '', node)
        event = bool(v.get('isEvent')) and bare.lower() not in region_nodes
        cond = 'Nœud absent de la carte stellaire : actif seulement pendant une alerte ou un événement' if event else 'Récompense supplémentaire de la mission' if '(Extra)' in node and type_ != 'Conclave' else ''
        place = [p] if p and type_ != 'Conclave' else []
        rewards = v['rewards'] if isinstance(v['rewards'], dict) else {'': v['rewards']}
        for r, items in rewards.items():
            for item, chance in merged(items):
                add(item, node_label(pl, node, v['gameMode']), place, chance, type_ or v['gameMode'], 2 if event else 1 if v['gameMode'] == 'Hard' else 0, r, cond)
for t in drops['transientRewards']:
    name = t['objectiveName']
    storm = re.match(r'Void Storm \((.*)\)', name)
    where = next((v for k, v in TRANSIENT_PLANET.items() if k in name), [])
    text = TRANSIENT.get(name) or labels.get(name) or name
    if storm:
        text, where = 'Tempête du Néant', [storm[1] if 'Proxima' in storm[1] else storm[1] + ' Proxima']
    hit = [i for i in t['rewards'] if i['itemName'].lower() in wiki]
    if hit and not storm and name not in TRANSIENT:
        unresolved['mode ' + name] += 1
    steel = '(Route de l’Acier)' in text
    for i in t['rewards']:
        add(i['itemName'], text.replace(' (Route de l’Acier)', ''), where, i['chance'], '', 1 if steel else 2 if 'Hallowed' in name else 0, i.get('rotation'), 'Événement d’Halloween' if 'Hallowed' in name else '')
for i in drops['sortieRewards']:
    add(i['itemName'], 'Sortie du jour', [], i['chance'], '', 0, '', 'Une fois par jour, après les trois missions')
for t in drops['keyRewards']:
    text, where = KEYS.get(t['keyName'], (f"Mission de quête « {game(t['keyName']) or t['keyName']} »", []))
    event = 'événement' in text
    for r, items in t['rewards'].items():
        for item, chance in merged(items):
            add(item, text, where, chance, '', 2 if event else 0, r if len([x for x in t['rewards'].values() if x]) > 1 else '', '')
for k in ['cetusBountyRewards', 'solarisBountyRewards', 'deimosRewards', 'zarimanRewards', 'entratiLabRewards', 'hexRewards']:
    for b in drops[k]:
        bounty(b)
for r in drops['relics']:
    if r['tier'] == 'Requiem' and r.get('state') in ('Intact', 'Radiant'):
        for i in r['rewards']:
            add(i['itemName'], f"Relique Requiem {r.get('relicName') or 'Eterna'}", [], i['chance'], 'Relique', 0, '', 'relique intacte' if r['state'] == 'Intact' else 'relique radieuse')

# Le wiki tient sa propre copie des tables : elle sert à repérer les écarts.
second = {k.lower(): v for k, v in lua('droptables.lua')['Enemies'].items()}
gaps, checked = 0, 0
found = [(t['modName'], e['enemyName'], e['enemyModDropChance'], e['chance']) for t in drops['modLocations'] for e in t['enemies']]
# Butin supplémentaire de quelques ennemis : la table donne directement le taux par élimination.
found += [(i['item'], t['source'], 100, i['chance']) for t in drops['additionalItemByAvatar'] for i in t['items'] if i['item'].lower() in wiki]
found += [(t[next(k for k in t if k in ('itemName', 'blueprintName'))], e['enemyName'], e['enemyBlueprintDropChance'] if 'enemyBlueprintDropChance' in e else e['enemyItemDropChance'], e['chance'])
          for t in drops['blueprintLocations'] for e in t['enemies'] if str(t.get('itemName') or t.get('blueprintName')).lower() in wiki]
for mod, name, total, share in found:
    fr, faction, where, spot = enemy_info(name)
    other = second.get(name.lower())
    hit = next((x[2] for x in (other or {}).get('Mods', []) if x[0].lower() == mod.lower()), None)
    mine = total * share / 100 if total and share else None
    theirs = other['ModChance'] * hit / 100 if hit and other.get('ModChance') else None
    gap = None
    if mine and theirs:
        checked += 1
        if abs(mine - theirs) > .02 * max(mine, theirs):
            gap, gaps = float(f'{theirs:.3g}'), gaps + 1
    key = ('e', fr, tuple(sorted(set(where), key=ORDER.index)), faction, spot, total or 0)
    kills[mod.lower()].setdefault(key, [share or 0] + ([gap] if gap else []))

# --- Achats et cadeaux ---------------------------------------------------------------------------
HEXIS = 'salle des Arbitres de Hexis, dans un relais'
RANKS = {"IMPECC'": 'Impecc’', 'QUI ÇA': 'Qui ça', 'CRIMINEL ACCOMPLI': 'Criminel accompli'}
NPC = {
    'Solaris United (The Business)': ('Le Bizness (Union Solaris)', 'Fortuna, Vénus'), 'Ostron (Master Teasonai)': ('Maître Teasonai (Ostron)', 'Cetus, Terre'),
    'Ostron (Old Man Suumbaat)': ('Vieux Suumbat (Ostron)', 'Cetus, Terre'), 'Ostron (Hok)': ('Hok (Ostron)', 'Cetus, Terre'), 'Ostron (Fisher Hai-Luk)': ('Hai-Luk (Ostron)', 'Cetus, Terre'), 'Entrati (Son)': ('Fils (Entrati)', 'Nécralisque, Deimos'),
    'Entrati (Father)': ('Père (Entrati)', 'Nécralisque, Deimos'), 'Ventkids': ('Roky (Orphelins de Conduits)', 'Fortuna, Vénus'), 'NecraLoid (Loid)': ('Loid (Nécraloïde)', 'Nécralisque, Deimos'),
    'Cephalon Simaris': ('Céphalon Simaris', 'dans un relais'), 'Conclave': ('Teshin (Conclave)', 'dans un relais'), "Kahl's Garrison (Chipper)": ('Chipper (Garnison de Kahl)', 'camp des Errants, Terre'),
}
num = lambda s: re.sub(r'(?<=\d)(?=(\d{3})+$)', ' ', str(s).replace(',', ''))
augment = lambda name: re.sub(r' \([^()]*\)$', '', name)
FACTION_PAIR = {'Steel Meridian': 'Méridien d’Acier', 'Arbiters of Hexis': 'Arbitres de Hexis', 'Cephalon Suda': 'Céphalon Suda', 'The Perrin Sequence': 'La Séquence Perrin', 'Red Veil': 'Voile Rouge', 'New Loka': 'Nouveau Loka'}
offers = defaultdict(list)
for syndicate, items in drops['syndicates'].items():
    for i in items:
        names = {i['item'].lower(), augment(i['item']).lower()}
        for n in names:
            if n in wiki and (i['place'], i['standing']) not in offers[n]:
                offers[n].append((i['place'], i['standing']))


def syndicate_ways(n):
    out = []
    for place, standing in offers.get(n, []):
        who, _, rank = place.partition(', ')
        rank_fr = (labels.get(place, '').rpartition(', ')[2] or game(rank) or rank) if rank else ''
        rank_fr = RANKS.get(rank_fr, rank_fr.capitalize() if rank_fr.isupper() else rank_fr)
        if who == 'Operational Supply':
            continue  # Boutique d'événement, traitée avec le texte du wiki.
        if who in FACTION_PAIR:
            out.append(('v', FACTION_PAIR[who], 'dans un relais', rank_fr, f'{num(standing)} points de réputation', ''))
        elif who in NPC:
            title, where = NPC[who]
            unit = 'Stock' if who.startswith('Kahl') else 'points de réputation'
            if rank.startswith('Complete '):
                quest = re.sub(r'^Complete | \(Quest\)$', '', rank)
                cond = f'après la quête {game(quest) or quest}'
            elif rank in ('', 'Neutral'):
                cond = ''
            else:
                cond = rank_fr
            out.append(('v', title, where, cond, f'{num(standing)} {unit}', ''))
        else:
            unresolved['marchand ' + place] += 1
    return list(dict.fromkeys(out))


def acquisition(n):
    w = wiki.get(n)
    if not w:
        return ''
    link = w['Link'].split('#')[0]
    text = pages['pages'].get(link) or pages['pages'].get(pages['redirects'].get(link, link), '')
    m = re.search(r'^==+\s*(?:Acquisition|Drop Locations?|Sources?)\s*==+\s*$(.*?)(?=^==[^=]|\Z)', text, re.M | re.S | re.I)
    text = re.sub(r'<!--.*?-->', '', m[1], flags=re.S) if m else ''
    return re.split(r'^===\s*Histor', text, flags=re.M | re.I)[0].replace('\u200d', '').strip()


QUESTS = {
    'Jade Shadows: Constellations': 'Les Ombres de Jade : Constellations', 'The Duviri Paradox': 'Le Paradoxe Duviri', 'Whispers in the Walls': 'Murmures dans les murs',
    'The Hex (Quest)': 'L’Hexagone', 'Howl of the Kubrow': 'Hurlement du Kubrow', 'The Teacher': 'Le Professeur', 'The Sacrifice': 'Le Sacrifice', "Vor's Prize": 'Le Trophée de Vor', 'The War Within': 'La Guerre Intérieure',
}
TESTS = {'Agility': 'd’agilité', 'Endurance': 'd’endurance', 'Collaboration': 'de collaboration', 'Stealth': 'de discrétion', 'Power': 'de puissance', 'Cunning': 'de ruse', 'Speed': 'de vitesse'}
MODEL = {'MOA': 'Moa', 'Hound': 'Molosse'}
SPECTER = {'Orphid': 'Spectre de Saryn Orphid', 'Feyarch': 'Spectre d’Oberon Feyarch', 'Knave': 'Spectre de Loki Valet'}
APOTHIC = {'Orphid': 'Apothique du Crépuscule', 'Feyarch': 'Apothique de l’Aube', 'Knave': 'Apothique de la Nuit Tombée'}
TAGGERS = {'The Business': ('Le Bizness', 'Fortuna, Vénus'), 'Master Teasonai': ('Maître Teasonai', 'Cetus, Terre'), 'Son': ('Fils', 'Nécralisque, Deimos')}
# Cas uniques, rédigés à la main depuis la page du wiki de chaque mod (relevé du 01/01/2027).
MANUAL = json.loads((ROOT / 'scripts/mod-sources-fr.json').read_text(encoding='utf-8'))


def ways(n):
    a, out = acquisition(n), []
    has = lambda p: re.search(p, a, re.I | re.S)
    b = baro.get(n)
    if b and b.get('DucatCost') is not None:
        seen = max((b.get('OfferingDates') or []) + (b.get('PcOfferingDates') or []) + ['0'])
        date = '/'.join(reversed(seen.split('-'))) if seen > '2' else ''
        out.append(('v', 'Baro Ki’Teer', 'dans un relais, un week-end sur deux', '', f"{num(b['DucatCost'])} ducats et {num(b['CreditCost'])} crédits", 'Offre temporaire, son stock change à chaque visite' + (f'. Dernier passage relevé avec ce mod : {date}' if date else '')))
    out += syndicate_ways(n)
    if has(r'Arbitrations\]* vendor'):
        m = has(r'for\s*(\d+)\s*\{\{Resource\|Vitus') or has(r'Vitus Essence\}\}\s*(\d+)')
        out.append(('v', 'Boutique des Arbitrages', HEXIS, '', f'{m[1]} Essences Vitus' if m else 'Essences Vitus', ''))
    if has(r'Nightwave[^\n]*Cred') and not has(r'This augment was purchasable'):
        m = has(r'\{\{Nc\|\s*(\d+)') or has(r'for (\d+) Nightwave')
        out.append(('v', 'Offres d’Ondes Nocturnes', 'menu Ondes Nocturnes, n’importe où', '', f'{m[1]} crédits d’Ondes Nocturnes' if m else 'crédits d’Ondes Nocturnes, montant inconnu', 'Offre temporaire, selon la rotation'))
    elif not missions.get(n) and not kills.get(n) and (m := has(r'reaching Rank (\d+)[^\n]*Nightwave[^\n]*')):
        season = re.search(r"during \[\[Nightwave/([^|\]]+)|during (Nora's Mix Volume \d+)", m[0])
        name = (season[1] or season[2]) if season else ''
        out.append(('o', 'Saison d’Ondes Nocturnes', f'récompense du rang {m[1]}' + (f' pendant la saison « {name} »' if name else '') + '. Hors de cette saison, il reste l’échange entre joueurs', ''))
    for m in re.finditer(r'(?:automatically acquired upon obtaining|acquired by building)[^\n]*', a):
        line = m[0]
        model = re.search(r"\[\[(MOA|Hound) ?\(Companion\).*?\[\[[^|\]]*?#(\w+)\|[^\]]*?(Model|Bracket|Stabilizer)\]\]", line) or re.search(r"(MOA) with the '''(\w+)''' (model)", line)
        if model:
            part = {'model': 'modèle', 'bracket': 'support', 'stabilizer': 'stabilisateur'}[model[3].lower()]
            out.append(('o', f'Fourni avec un {MODEL[model[1]]}', f'à l’assemblage d’un {MODEL[model[1]]} avec le {part} {model[2]}', 'Legs, Fortuna, Vénus' if model[1] == 'MOA' else ''))
        else:
            names = [game(x) or x for x in re.findall(r'\{\{Companion\|([^}|]+)', line)]
            if names:
                out.append(('o', 'Fourni avec le compagnon', ' ou '.join([', '.join(names[:-1]), names[-1]] if len(names) > 1 else names), ''))
    for m in re.finditer(r'purchased from (?:\[\[)?(The Business|Master Teasonai|Son)\]\][^\n]*((?:\n\*\*[^\n]*)+)', a):
        tags = [(q, game(re.sub(r' \(Conservation\)', '', t.split('/')[-1])) or t) for q, t in re.findall(r"\*\*\s*(\d+)[^\[]*\[\[(?:[^|\]]*\|)?([^\]]+)\]\]", m[2])]
        who, where = TAGGERS[m[1]]
        out.append(('v', who, where, '', 'étiquettes de conservation : ' + ', '.join(f'{q} {t}' for q, t in tags), ''))
    if m := has(r'Orokin Moon/(\w+) Test'):
        out.append(('o', f'Épreuve {TESTS[m[1]]}', 'salle d’épreuve Orokin, récompense garantie', 'Lua'))
    for m in re.finditer(r"(?:completion of|upon completing|during|completing|mission of)(?: the)? \[\[([^\]|#]+)", a):
        if m[1].replace('_', ' ') in QUESTS:
            out.append(('o', 'Récompense de quête', QUESTS[m[1].replace('_', ' ')], ''))
    if m := has(r'(Orphid|Feyarch|Knave) Specter\]\]'):
        out.append(('o', SPECTER[m[1]], f'apparaît en posant un {APOTHIC[m[1]]} sur un autel du Bosquet d’Argent', 'Terre'))
    if has(r'acquired from \[\[The Circuit\]\]'):
        out.append(('o', 'Le Circuit', 'récompense tournante, selon la semaine', 'Duviri'))
    if has(r'containers within treasure rooms in the \[\[Void'):
        out.append(('o', 'Salles au trésor du Néant', 'dans les conteneurs', 'Néant'))
    if has(r'Sold by \[\[Marie'):
        out.append(('v', 'Marie Leroux', 'La Cathédrale', f"après la quête {game('The Old Peace') or 'The Old Peace'}", 'prix non relevé', 'Offre temporaire, stock tournant'))
    if has(r'(?:rewarded|may be rewarded) after a \[\[Conclave'):
        out.append(('o', 'Parties de Conclave', 'récompense possible en fin de partie, gagnée ou perdue', ''))
    sold = {x[1] for x in out if x[0] == 'v'}
    for rank, who in re.findall(r"rank of '''(\w+) ?''' (?:under|in|with)(?: the)? (?:\{\{Faction\||\[\[)([^}\]|]+)", a):
        price = has(r'\{\{sc\|\s*([\d,]+)')
        if who in FACTION_PAIR and FACTION_PAIR[who] not in sold and price and not has('ould originally'):
            rank_fr = labels.get(f'{who}, {rank}', '').rpartition(', ')[2] or game(rank) or rank
            out.append(('v', FACTION_PAIR[who], 'dans un relais', rank_fr, f'{num(price[1])} points de réputation', ''))
    who = has(r"Rank \d+ - (\w+)'''.*?\[\[(Entrati|Solaris United)\]\]")
    price = has(r'\{\{sc\|\s*([\d,]+)')
    if who and price and not sold:
        seller = has(r'from (?:\[\[)?(The Business|Father|Son)')
        place = f'{who[2]} ({seller[1]})' if seller else who[2]
        title, where = NPC.get(place, (who[2], ''))
        rank_fr = labels.get(f'{place}, {who[1]}', '').rpartition(', ')[2] or who[1]
        out.append(('v', title, where, rank_fr.capitalize(), f'{num(price[1])} points de réputation', ''))
    name = wiki[n]['Name'] if n in wiki else next((m['en'] for m in site['mods'] if m['en'].lower() == n), n)
    extra = MANUAL.get(name, []) + (MANUAL['@riven'] if n.endswith(' riven mod') and not n.startswith('companion') else []) + (MANUAL['@antivirus'] if a.startswith('All Antivirus') else [])
    out += [tuple(x) for x in extra]
    if n in wiki and wiki[n].get('Transmutable'):
        out.append(('o', 'Transmutation', 'résultat au hasard en échange de quatre mods. Taux inconnu', ''))
    seen, unique = set(), []
    for x in out:
        if x not in seen:
            seen.add(x)
            unique.append(x)
    return unique


# --- Farm recommandé ------------------------------------------------------------------------------
# Durée d’une récompense, en minutes : 5 min par tirage en Survie (règle du jeu), le reste est une estimation du Codex.
MINUTES = {
    'Survie': {'A': 10, 'B': 20, 'C': 20}, 'Défense': {'A': 6, 'B': 12, 'C': 12}, 'Interception': {'A': 8, 'B': 16, 'C': 16}, 'Excavation': {'A': 4, 'B': 8, 'C': 8},
    'Espionnage': 6, 'Caches': 8, 'Capture': 3, 'Extermination': 4, 'Sauvetage': 4, 'Sabotage': 5, 'Défense mobile': 6, 'Assassinat': 5, 'Course': 5, 'Escarmouche': 12, 'Perturbation': 8,
    'Mise à prix': 15, 'Désertion': 10, 'Cascade du Néant': 10, 'Déluge du Néant': 10, 'Armageddon du Néant': 10, 'Récupération infestée': 8, 'Alchimie': 8, 'Ascension': 10,
}
OTHER_MINUTES = {'Coffre Orokin': 12, 'Missions en mode Cauchemar': 8, 'Arbitrages': 15}
levels = {}
for x in nodes:
    levels.setdefault(re.sub(r'[^a-z0-9]', '', x['Name'].lower()), x.get('MinLevel') or 0)


def minutes(key):
    _, text, _, type_, mode, rot, _ = key
    if mode == 2:
        return None
    t = MINUTES.get(type_) if type_ else OTHER_MINUTES.get(text)
    return t.get(rot, max(t.values())) if isinstance(t, dict) else t


def level(key):
    m = re.search(r'niveau (\d+)', key[1])
    return int(m[1]) if m else levels.get(re.sub(r'[^a-z0-9]', '', key[1].lower()))


def farm(n, sellers, order):
    """[genre, n° de ligne, minutes estimées, n° de ligne de rechange] ; les lignes sont numérotées dans l’ordre affiché."""
    # À rentabilité égale, la mission de plus bas niveau passe devant.
    timed = sorted(((minutes(k) / c * 100, i) for i, (k, c) in enumerate(order) if k[0] == 'm' and minutes(k)), key=lambda x: (round(x[0]), level(order[x[1]][0]) or 999))
    foes = [(k[5] * v[0] / 100, i) for i, (k, v) in enumerate(order) if k[0] == 'e' and k[2] and k[5] and v[0] and not re.search('seulement pendant|absent', k[4])]
    best_foe = max(foes, key=lambda x: x[0]) if foes else None
    sure = next((i for i, s in enumerate(sellers) if s[0] == 'v' and 'temporaire' not in s[5] and 'inconnu' not in s[4] and 'non relevé' not in s[4]), None)
    if timed and not (timed[0][0] > 600 and best_foe and best_foe[0] >= 1):
        total, i = timed[0]
        mine = level(order[i][0])
        easier = next((j for _, j in timed[1:] if mine is not None and level(order[j][0]) is not None and level(order[j][0]) < mine and order[j][0][1] != order[i][0][1]), None)
        if sure is not None and total > 240:
            return ['v', sure, 0, i]
        return ['m', i, round(total), easier if easier is not None else -1]
    if sure is not None:
        return ['v', sure, 0, best_foe[1] if best_foe else -1]
    if best_foe:
        second_foe = next((j for c, j in sorted(foes, reverse=True) if order[j][0][2] != order[best_foe[1]][0][2]), -1)
        return ['e', best_foe[1], 0, second_foe]
    return None


# --- Sortie ---------------------------------------------------------------------------------------
table, index, result, empty, unknown = [], {}, {}, [], []
stats = Counter()
POLARITY = {'Madurai', 'Vazarin', 'Naramon', 'Zenurik', 'Unairu', 'Penjaga', 'Umbra', 'Universal'}
for m in site['mods']:
    n, entry = m['en'].lower(), {}
    if n in wiki:
        entry['i'] = [wiki[n]['Polarity'] if wiki[n]['Polarity'] in POLARITY else '', 1 if wiki[n]['Tradable'] else 0]
    order = sorted(missions.get(n, {}).items(), key=lambda x: (x[0][4] == 2, -x[1], x[0][1]))
    order += sorted(kills.get(n, {}).items(), key=lambda x: (-(x[0][5] * x[1][0]), x[0][1]))
    sellers = ways(n)
    for key, value in order:
        if key not in index:
            index[key] = len(table)
            table.append([key[0], key[1], [ORDER.index(p) for p in key[2]], *key[3:]])
        entry.setdefault('r', []).append([index[key], *(value if key[0] == 'e' else [value])])
        stats['lignes'] += 1
        stats['taux'] += bool(value if key[0] == 'm' else key[5] and value[0])
    if sellers:
        entry['w'] = [list(x) for x in sellers]
        stats['autres'] += len(sellers)
    f = farm(n, sellers, order)
    if f:
        entry['f'] = f
        stats['farm ' + f[0]] += 1
    if not order and not sellers:
        empty.append(m['en'])
    elif not any(x[0] == 'e' or x[0][4] != 2 for x in order) and all(s[1] == 'Transmutation' or 'aison d’Ondes' in s[1] for s in sellers):
        unknown.append(m['en'])
    stats['planètes'] += any(k[2] for k, _ in order)
    result[m['en']] = entry
stamp = lambda ms: time.strftime('%d/%m/%Y', time.gmtime(ms))
payload = {'tables': stamp(load('info.json')['modified'] / 1000), 'verified': stamp((CACHE / 'all.json').stat().st_mtime), 'planets': [PLANETS[p] for p in ORDER], 'places': table, 'mods': result}
# Une source vide ou changée de forme ne doit jamais effacer les données en ligne.
if OUT.exists():
    old = json.loads(OUT.read_text(encoding='utf-8').split('window.CODEX_MOD_SOURCES=', 1)[1].rstrip().rstrip(';'))
    before, after = (sum(len(m.get('r', [])) + len(m.get('w', [])) for m in mods.values()) for mods in (old['mods'], result))
    if after < .9 * before and '--force' not in sys.argv:
        raise SystemExit(f'Arrêt : {after} sources au lieu de {before}. Vérifie les téléchargements, ou relance avec --force.')
    if '--fetch' in sys.argv and all(old[k] == payload[k] for k in ('planets', 'places')) and old['mods'] == json.loads(json.dumps(result)):
        print('Aucune source n’a changé : fichier laissé tel quel.')
        raise SystemExit(0)
OUT.write_text("/* Généré par scripts/generate-mod-sources.py : ne pas modifier à la main. */\nwindow.CODEX_MOD_SOURCES=" + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(f'{len(result)} mods, {len(table)} lieux, {OUT.stat().st_size // 1024} Ko, tables du {payload["tables"]}', dict(stats))
print(f'Ennemis recoupés avec le wiki : {checked}, écarts : {gaps}')
print('Sans aucune source :', empty)
print('Plus proposés hors événement ou transmutation :', unknown)
print('À traduire :', {k: v for k, v in unresolved.most_common(200)})
