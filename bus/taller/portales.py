#!/usr/bin/env python3
"""Hace portales.json: los números de portal de cada calle, para que el buscador entienda «belgica 42».

Uso: python3 bus/taller/portales.py <carpeta de descargas>      (después de peatones.py)
Portales: Dirección General del Catastro (servicio INSPIRE de direcciones) y © OpenStreetMap (ODbL).
Lo ya bajado se reutiliza; bórralo para actualizar. Los archivos originales no se guardan en el repositorio.

portales.json: {calle: "número x y número x y …"}, en metros del mapa. El punto queda en el lado de la calle que toca,
pegado a ella, para que la ruta acabe delante del portal y no en la calle de atrás.
"""
import collections, glob, json, math, os, re, statistics, sys, time, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from peatones import AQUI, CAJA, KY, MAPA, baja, utm30

SALE = os.path.join(AQUI, '..', 'portales.json')
OVC = 'http://ovc.catastro.meh.es'
LADO = 800   # metros de cada cuadro que se pide al Catastro
TIPO = {'CL': 'calle', 'AV': 'avenida', 'PZ': 'plaza', 'PS': 'paseo', 'TR': 'travesia', 'BJ': 'bajada', 'CR': 'carretera', 'CM': 'camino', 'CJ': 'callejon', 'PJ': 'pasaje', 'CT': 'cuesta', 'GL': 'glorieta', 'RD': 'ronda', 'PL': 'poligono'}
TIPOS = set(TIPO.values()) | {'plazuela', 'atrio', 'costanilla', 'callejuela', 'senda', 'rinconada'}
VACIAS = {'de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'a', 'al'}
CORTAS = {'sta': 'santa', 'sto': 'santo', 'dr': 'doctor', 'd': 'don', 'gral': 'general', 'ntra': 'nuestra', 'sra': 'senora', 'geronimo': 'jeronimo', 'prof': 'profesor', 'cron': 'cronista'}


def palabras(s):
    s = unicodedata.normalize('NFD', s.lower())
    return [CORTAS.get(w, w) for w in re.split(r'[^a-z0-9]+', ''.join(c for c in s if not unicodedata.combining(c))) if w]


def clave(s):
    return frozenset(w for w in palabras(s) if w not in VACIAS and w not in TIPOS)


def numeros(s):
    """«12», «12 A», «3;5» o «3-5» → los números que nombra. Sin número, nada."""
    s = re.sub(r'\([^)]*\)', '', s).strip()
    if re.fullmatch(r'\d+(\s*[;,/-]\s*\d+)+', s):
        return re.findall(r'\d+', s)
    m = re.fullmatch(r'(\d+)\s*-?\s*([A-Za-z]?)', s)
    return [str(int(m[1])) + m[2].lower()] if m and int(m[1]) else []


def pide(url, f):
    if not os.path.exists(f):
        for k in range(5):
            try:
                r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'portales/1.0'}), timeout=30).read()
                open(f, 'wb').write(r)
                break
            except Exception:
                time.sleep(2 + 2 * k)
        else:
            sys.exit('el Catastro no contesta: prueba más tarde')
    return open(f, 'rb').read()


def catastro(carpeta, e, n):
    """[(tipo de vía, nombre, número, este, norte, si es la entrada)] de los cuadros por donde pasan las calles."""
    d = os.path.join(carpeta, 'catastro'); os.makedirs(d, exist_ok=True)
    J = json.loads(pide(OVC + '/OVCServWeb/OVCWcfCallejero/COVCCallejero.svc/json/ObtenerCallejero?Provincia=AVILA&Municipio=AVILA', os.path.join(d, 'vias.json')))
    vias = {int(c['dir']['cv']): (c['dir']['tv'], c['dir']['nv'].strip()) for c in J['consulta_callejeroResult']['callejero']['calle']}
    def cuadro(q):
        a, b = q[0] * LADO, q[1] * LADO
        return pide(f'{OVC}/INSPIRE/wfsAD.aspx?service=WFS&version=2.0.0&request=GetFeature&typenames=ad:Address&srsname=urn:ogc:def:crs:EPSG::25830&bbox={a},{b},{a + LADO},{b + LADO}', os.path.join(d, f'{q[0]}_{q[1]}.gml'))
    with ThreadPoolExecutor(3) as p:
        T = [t.decode('latin1') for t in p.map(cuadro, sorted({(int(a // LADO), int(b // LADO)) for a, b in zip(e, n)}))]
    D = {}
    for t in T:
        for x in re.findall(r'<ad:Address .*?</ad:Address>', t, re.S):
            via = re.search(r'\.TN\.05\.900\.(\d+)', x)
            if via and int(via[1]) in vias:
                num = re.search(r'<ad:designator>([^<]*\S)\s*</ad:designator>', x)[1].strip()
                D[re.search(r'gml:id="([^"]+)"', x)[1]] = (*vias[int(via[1])], num, *map(float, re.search(r'<gml:pos>([\d. ]+)<', x)[1].split()), '>Entrance<' in x)
    return list(D.values())


def a_mapa(M):
    """De UTM a metros del mapa, ajustado con los propios nudos (error de centímetros en la ciudad)."""
    X, Y = np.array(M['n'][0::2]) / 10, np.array(M['n'][1::2]) / 10
    e, n = utm30(Y / KY + M['lat'], X / M['kx'] + M['lon'])
    base = lambda e, n: np.stack([np.ones_like(e), (e - 356500) / 1e3, (n - 4502000) / 1e3, ((e - 356500) / 1e3) ** 2, (e - 356500) * (n - 4502000) / 1e6, ((n - 4502000) / 1e3) ** 2], 1)
    cx, cy = (np.linalg.lstsq(base(e, n), v, rcond=None)[0] for v in (X, Y))
    print('error de la conversión, m:', round(float(np.hypot(base(e, n) @ cx - X, base(e, n) @ cy - Y).max()), 3))
    return lambda a, b: (float((base(np.array([a]), np.array([b])) @ cx)[0]), float((base(np.array([a]), np.array([b])) @ cy)[0]))


def entre_vecinos(N, num, x, y):
    """Metros que se sale un portal de sus vecinos de acera (los números de la misma paridad, antes y después)."""
    k = int(re.match(r'\d+', num)[0])
    P = sorted((q, p) for q, p in N.items() if q % 2 == k % 2 and q != k)
    a, b = [p for q, p in P if q < k][-1:], [p for q, p in P if q > k][:1]
    if not a and not b:
        return None
    a, b = (a or b)[0], (b or a)[0]
    return max(0, math.hypot(x - a[0], y - a[1]) + math.hypot(x - b[0], y - b[1]) - math.hypot(a[0] - b[0], a[1] - b[1])) / 2


def main():
    carpeta = sys.argv[1]
    M = json.load(open(MAPA))
    tramos = collections.defaultdict(list)
    for nom, I in [(w[2], w[3:]) for w in M['w']] + [(p[1], p[2:]) for p in M['p']]:
        if M['nm'][nom]:
            tramos[M['nm'][nom]] += [[c / 10 for i in (a, b) for c in (M['n'][2 * i], M['n'][2 * i + 1])] for a, b in zip(I, I[1:])]
    def cerca(calle, x, y):   # punto de la calle más cercano: (distancia, x, y)
        m = (1e9, x, y)
        for a, b, c, d in tramos.get(calle, ()):
            u, v = c - a, d - b
            k = max(0, min(1, ((x - a) * u + (y - b) * v) / ((u * u + v * v) or 1)))
            m = min(m, (math.hypot(a + u * k - x, b + v * k - y), a + u * k, b + v * k))
        return m

    C = collections.defaultdict(dict)   # calle → número → [(prioridad, x, y)]
    def pon(calle, num, prio, x, y):
        for k in numeros(num):
            C[calle].setdefault(k, []).append((prio, x, y))
    for e in baja(carpeta, 'portales', f'nwr["addr:housenumber"]["addr:street"]{CAJA};out tags center;'):
        c = e.get('center', e)
        for calle in e['tags']['addr:street'].split(';'):
            pon(calle.strip(), e['tags']['addr:housenumber'], 1, (c['lon'] - M['lon']) * M['kx'], (c['lat'] - M['lat']) * KY)

    I = sorted({i for w in M['w'] if M['nm'][w[2]] for i in w[3:]})
    D = catastro(carpeta, *utm30(np.array([M['n'][2 * i + 1] / 10 / KY + M['lat'] for i in I]), np.array([M['n'][2 * i] / 10 / M['kx'] + M['lon'] for i in I])))
    pasa, V = a_mapa(M), collections.defaultdict(list)
    for tv, nv, num, e, n, entrada in D:
        V[tv, nv].append((num, *pasa(e, n), entrada))
    nombres, sueltas, lejos = {c: (clave(c), set(palabras(c))) for c in [*tramos, *C]}, [], 0
    for (tv, nv), L in V.items():
        k, tipo = clave(nv), TIPO.get(tv)
        def media(c):
            P = [(x, y) for q in C[c].values() for _, x, y in q] if c in C and c not in tramos else None
            return statistics.median(min((math.hypot(x - a, y - b) for a, b in P), default=1e9) if P else cerca(c, x, y)[0] for _, x, y, _ in L)
        # el mismo nombre, mejor si también es calle, plaza…; si no, uno que lo contenga y pase por delante
        junto = lambda c: ''.join(w for w in palabras(c) if w not in VACIAS and w not in TIPOS)
        E = [((tipo not in nombres[c][1]), media(c), c) for c in nombres if k and (nombres[c][0] == k or junto(c) == junto(nv))]
        E = [q for q in E if q[1] < 90] or [(1, m, c) for c in nombres if k and any(len(w) > 3 for w in k) and (k < nombres[c][0] or k > nombres[c][0] and len(nombres[c][0]) > 1) and (m := media(c)) < 25]
        if not E:
            sueltas.append((len(L), tv, nv)); continue
        c = min(E)[2]
        for num, x, y, entrada in L:
            if c in tramos and cerca(c, x, y)[0] > 120:
                lejos += 1; continue
            pon(c, num, 0 if entrada else 2, x, y)

    S, dudas, resueltas, sueltos = {}, [], 0, []
    for calle in sorted(C):
        # un portal lejísimos de su calle está mal puesto
        G = {num: [q for q in L if calle not in tramos or cerca(calle, *q[1:])[0] < 150] for num, L in C[calle].items()}
        aparte = lambda L: max(math.hypot(a[1] - b[1], a[2] - b[2]) for a in L for b in L)
        firmes = {int(re.match(r'\d+', k)[0]): min(L)[1:] for k, L in G.items() if L and aparte(L) <= 60}
        T = []
        for num, L in sorted(G.items(), key=lambda q: (int(re.match(r'\d+', q[0])[0]), q[0])):
            if not L:
                continue
            if aparte(L) > 60:   # las fuentes no se ponen de acuerdo: vale el que encaja con sus vecinos; si no está claro, ninguno
                R = sorted((v, q) for q in L if (v := entre_vecinos(firmes, num, *q[1:])) is not None)
                bien = [q for v, q in R if v < 60]
                if not bien or aparte(bien) > 60:
                    dudas.append((round(aparte(L)), calle, num)); continue
                L = bien; resueltas += 1
            _, x, y = min(L)
            v = entre_vecinos(firmes, num, x, y)
            if v and v > 200:
                sueltos.append((round(v), calle, num))
            d, u, v = cerca(calle, x, y)
            if 6 < d < 1e8:
                x, y = u + (x - u) * 6 / d, v + (y - v) * 6 / d
            T.append(f'{num} {round(x)} {round(y)}')
        if T:
            S[calle] = ' '.join(T)
    json.dump(S, open(SALE, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(sum(len(v.split()) // 3 for v in S.values()), 'portales en', len(S), 'calles;', os.path.getsize(SALE) // 1024, 'KB')
    print('calles del mapa sin portales:', len(set(tramos) - set(S)), '; portales descartados por lejanos:', lejos)
    print('números con dos sitios:', resueltas, 'resueltos por sus vecinos y', len(dudas), 'quitados por dudosos', sorted(dudas, reverse=True)[:25])
    print(len(sueltos), 'lejos de sus vecinos:', sorted(sueltos, reverse=True)[:40])
    print('vías del Catastro sin casar:', len(sueltas), sorted(sueltas, reverse=True)[:25])


if __name__ == '__main__':
    main()
