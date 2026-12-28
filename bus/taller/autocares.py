#!/usr/bin/env python3
"""Rehace bus/autocares.json: los autocares desde Ávila, trazados por carretera.

Uso: python3 autocares.py CARPETA
CARPETA guarda lo descargado: lugares.json (nodos place de OpenStreetMap), c*.json y s*.json
(carreteras por teselas), rios.json, agua.json, prov.json y las trazas de Valhalla (trazas/).
Líneas y horarios, en autocares_lineas.py. Datos © OpenStreetMap (ODbL).
"""
import glob, hashlib, json, math, os, sys, time, unicodedata, urllib.error, urllib.request
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import linemerge, polygonize, unary_union
from autocares_lineas import LINEAS, ZONAS
D = sys.argv[1]; SAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'autocares.json')
LA, LO, KX, KY = 40.657, -4.69, 84.450, 111.200          # origen de red.json, aquí en km
xy = lambda la, lo: ((lo - LO) * KX, (la - LA) * KY)
llano = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if unicodedata.category(c) != 'Mn')
FIJOS = {'Ávila': (40.65890, -4.68100), 'Madrid': (40.39480, -3.67840), 'León': (42.59230, -5.58560)}
RANGO = {'city': 0, 'town': 1, 'village': 2, 'hamlet': 3, 'isolated_dwelling': 4, 'locality': 5}
G = {}
for e in json.load(open(f'{D}/lugares.json'))['elements']: G.setdefault(llano(e['tags']['name']), []).append(e)

def lugar(t):
    t = t.strip(); cru = t.endswith('*'); t = t.rstrip('*')
    if '@' in t: n, c = t.split('@'); la, lo = map(float, c.split(',')); return n, la, lo, cru
    if t in FIJOS: return t, *FIJOS[t], cru
    L = sorted(G.get(llano(t), []), key=lambda e: RANGO.get(e['tags']['place'], 9))
    if not L: raise SystemExit('No encuentro ' + t)
    if len(L) > 1 and RANGO.get(L[0]['tags']['place'], 9) == RANGO.get(L[1]['tags']['place'], 9): raise SystemExit('Ambiguo: ' + t)
    return L[0]['tags']['name'], L[0]['lat'], L[0]['lon'], cru

def desco(s):
    o, i, la, lo = [], 0, 0, 0
    while i < len(s):
        r = []
        for _ in 'ab':
            b = sh = 0
            while True:
                c = ord(s[i]) - 63; i += 1; b |= (c & 31) << sh; sh += 5
                if c < 32: break
            r.append(~(b >> 1) if b & 1 else b >> 1)
        la += r[0]; lo += r[1]; o.append((la / 1e6, lo / 1e6))
    return o

def traza(P):
    os.makedirs(f'{D}/trazas', exist_ok=True); out, km = [], 0
    for i in range(0, len(P) - 1, 9):
        Q = P[i:i + 10]
        b = json.dumps({'locations': [{'lat': p[1], 'lon': p[2], 'type': 'break' if j in (0, len(Q) - 1) else 'via', 'radius': 120} for j, p in enumerate(Q)], 'costing': 'auto', 'costing_options': {'auto': {'use_tracks': 0, 'use_living_streets': .1}}, 'directions_type': 'none'}).encode()
        f = f'{D}/trazas/{hashlib.md5(b).hexdigest()}.json'
        if not os.path.exists(f):
            for k in range(2):
                try: r = urllib.request.urlopen(urllib.request.Request('https://valhalla1.openstreetmap.de/route', b, {'Content-Type': 'application/json', 'User-Agent': 'autocares-mapa/1.0'}), timeout=30).read(); break
                except urllib.error.HTTPError as e: r = None; print('  error', e.code, e.read()[:200], [p[0] for p in Q]); time.sleep(3)
                except Exception as e: r = None; print('  reintento', e); time.sleep(3)
            if not r: raise SystemExit('Sin traza')
            open(f, 'wb').write(r); time.sleep(1)
        t = json.load(open(f))['trip']; km += t['summary']['length']
        for l in t['legs']: out += desco(l['shape'])
    return [xy(*p) for p in out], km

GRANDES = ('Arévalo', 'Piedrahíta', 'Arenas de San Pedro', 'El Barco de Ávila', 'Peñaranda de Bracamonte', 'Villacastín', 'Sotillo de la Adrada', 'El Tiemblo', 'Navaluenga', 'Muñana', 'Hoyos del Espino')   # se rotulan aunque el mapa esté lejos
R = lambda v: round(v * 100)                              # unidades de 10 m
plana = lambda C: [k for x, y in C for k in (R(x), R(y))]
paradas, idx, lineas = [], {}, []
for L in LINEAS:
    P = [lugar(t) for t in L['r'][0].lstrip('~').split(' | ')]; T, km = traza([p for p in P if not p[3]]); G0 = LineString(T); ps, av = [], []
    for n, la, lo, c in P:
        q = Point(xy(la, lo)); d = G0.distance(q)
        if d > (9 if c else .3): av.append(f'{n} {d:.1f} km')
        k = n + '*' if c and d > .35 else n
        if n != 'Ávila': q = G0.interpolate(G0.project(q))
        if k not in idx: idx[k] = len(paradas); paradas.append([n, R(q.x), R(q.y), int(k[-1] == '*') + 2 * (n in GRANDES)])
        ps.append(idx[k])
    orden = [round(G0.project(Point(paradas[i][1] / 100, paradas[i][2] / 100)), 1) for i in ps]
    print(f"{L['n']:28s} {km:6.0f} km", 'LEJOS ' + '; '.join(av) if av else '', '' if L['id'] == 'candeleda' or orden == sorted(orden) else f'ORDEN {orden}')
    o = {k: L[k] for k in ('id', 'n', 'z', 'f', 'emp', 'tel', 'act', 'dur', 'ida', 'vta')}
    for k in ('nota', 'res', 'bc'):
        if L.get(k): o[k] = L[k]
    if L['r'][0][0] == '~': o['ap'] = 1
    o['fin'] = idx[L['fin']] if L.get('fin') else ps[-1]; o['p'] = ps; o['t'] = plana(G0.simplify(.03).coords); lineas.append(o)

# carreteras de fondo, unidas por número para que pesen poco
W = {}
for f in sorted(glob.glob(f'{D}/[cs][0-9][0-9].json') + glob.glob(f'{D}/madrid.json') + glob.glob(f'{D}/norte*.json') + glob.glob(f'{D}/p.json')):
    for e in json.load(open(f))['elements']: W[e['id']] = e
C = {'motorway': 0, 'trunk': 1, 'primary': 1, 'secondary': 2, 'tertiary': 3}; V = [{} for _ in range(4)]
for e in W.values():
    t = e['tags']; k = C[t['highway']]; g = [xy(p['lat'], p['lon']) for p in e['geometry']]
    if len(g) > 1: V[k].setdefault(t.get('ref', ''), []).append(LineString(g))
vias = []
for k, X in enumerate(V):
    o = []
    for L in X.values():
        m = linemerge(L) if len(L) > 1 else L[0]
        for g in getattr(m, 'geoms', [m]):
            if g.length > (.4, .4, .6, 1)[k]: o.append(plana(g.simplify((.05, .05, .08, .1)[k]).coords))
    vias.append(o)
ref = {}                                                   # un rótulo por carretera cada 25 km
for k in (0, 1, 2):
    for r, L in V[k].items():
        r = r.split(';')[0]
        if not r: continue
        m = linemerge(L) if len(L) > 1 else L[0]
        for g in getattr(m, 'geoms', [m]):
            if g.length < 5: continue
            for j in range(max(1, int(g.length // 25))):
                q = g.interpolate((j + .5) / max(1, int(g.length // 25)), normalized=True)
                if all(math.hypot(q.x - a, q.y - b) > 14 for a, b in ref.get(r, [])): ref.setdefault(r, []).append((q.x, q.y))
refs = [[r, R(x), R(y), 0 if r[0] == 'A' and r[1:2] in '-P' and not r.startswith('AV') else 1 if r[0] == 'N' else 2] for r, Q in ref.items() for x, y in Q]
def anillos(e):
    L = [LineString([xy(p['lat'], p['lon']) for p in m['geometry']]) for m in e.get('members', []) if m.get('geometry') and m.get('role') != 'inner' and len(m['geometry']) > 1]
    return list(polygonize(unary_union(L))) if L else []
agua, prov, rios = [], [], []
if os.path.exists(f'{D}/agua.json'):
    for e in json.load(open(f'{D}/agua.json'))['elements']:
        for a in ([Polygon([xy(p['lat'], p['lon']) for p in e['geometry']])] if e['type'] == 'way' else anillos(e)):
            if a.area > .25: agua.append(plana(a.exterior.simplify(.06).coords))
if os.path.exists(f'{D}/rios.json'):
    X = {}
    for e in json.load(open(f'{D}/rios.json'))['elements']: X.setdefault(e['tags'].get('name', ''), []).append(LineString([xy(p['lat'], p['lon']) for p in e['geometry']]))
    for n, L in X.items():
        if n and sum(l.length for l in L) > 25:
            m = linemerge(L) if len(L) > 1 else L[0]; rios += [plana(g.simplify(.12).coords) for g in getattr(m, 'geoms', [m]) if g.length > 2]
if os.path.exists(f'{D}/prov.json'):
    for e in json.load(open(f'{D}/prov.json'))['elements']: prov += [plana(a.exterior.simplify(.15).coords) for a in anillos(e)]
j = {'visto': '2026-12-28', 'zonas': ZONAS, 'paradas': paradas, 'lineas': lineas, 'vias': vias, 'refs': refs, 'rios': rios, 'agua': agua, 'prov': prov}
open(SAL, 'w').write(json.dumps(j, ensure_ascii=False, separators=(',', ':')))
print({k: len(json.dumps(v)) // 1024 for k, v in j.items()}, os.path.getsize(SAL) // 1024, 'KB')
