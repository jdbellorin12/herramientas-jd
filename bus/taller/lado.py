#!/usr/bin/env python3
"""Escribe lado.json: en qué lado de la calle se coge el autobús en cada parada.

El sentido sale del recorrido de red.json: el autobús para a su derecha, así que se espera a la derecha de ese sentido. La
posición de la parada sola tiene unos 10 m de error y no basta para saber la acera.

  h  hacia dónde van los coches: un sitio conocido que quede delante y por el que pase el autobús, o la parada siguiente
  e  lo que se tiene enfrente, al otro lado de la calle; d, lo que se tiene detrás. Solo si se ve: cerca, claro y al mismo nivel

Uso: python3 bus/taller/lado.py. Enseña la lista entera para repasarla. MANO corrige lo que Jesús ha visto en la calle.
"""
import json, math, os, re, unicodedata
AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
abre = lambda f: json.load(open(os.path.join(AQUI, f)))
R, M = abre('red.json'), abre('mapa.json'); P = {p['id']: p for p in R['paradas']}
llano = lambda t: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip()

# [cómo se dice, x, y, a cuánto tiene que pasar el autobús (220 m si no se dice)]. Los de la segunda tanda los ha repasado Jesús (28/12/2026)
HITOS = [('San Vicente', -505, 110), ('la Catedral', -620, -130), ('El Grande', -450, -315), ('El Chico', -850, -35), ('el Lienzo Norte', -1370, 390), ('la estación de tren', 591, 10), ('la estación de autobuses', 640, 233),
         ('el Hospital de Sonsoles', 1971, 973), ('el Decathlon', 2287, 937), ('Santo Tomás', 120, -745), ('La Encarnación', -790, 650), ('El Recreo', -70, -20), ('el parque de San Antonio', 228, 142),
         ('el Sánchez Granado', 270, 550), ('la Ciudad Deportiva', 250, -1100), ('Los Patos', 851, -854), ('el parque de Las Hervencias', 1126, 313), ('el Conservatorio', 1532, 915), ('la plaza de toros', -1134, -1137),
         ('el estadio', -976, -1190), ('la Escuela de Policía', 2720, 1240, 260), ('Santa Ana', 19, -174), ('el Hospital Provincial', -222, -720), ('San Nicolás', -1046, -577), ('la UCAV', -1230, 1080), ('los bomberos', 285, 1328),
         ('El Soto', -1450, -1650, 600), ('La Toledana', -450, -885, 260), ('el Rollo', -781, -678), ('el puente', -1500, 30), ('Los Cuatro Postes', -1779, 324, 450), ('el cementerio', 60, 1720, 260), ('el polígono', 572, 928, 420),
         ('la rotonda de la Bandera', 900, 315), ('la Politécnica', 942, -701), ('la antigua estación de autobuses', 32, 95),
         ('el Mercadona de San Nicolás', -1168, -527), ('el Mercadona de Los Patos', 1026, -856), ('el Mercadona de Las Hervencias', 921, 547, 260)]
# los dos súper que todo el mundo usa para orientarse: uno al este y otro al sur
SUPER = [('el Carrefour', 2478, 1395, 2600), ('el Alcampo', -808, -1481, 1800)]
# lo que se reconoce de un vistazo y no cambia cada año; ni bares ni tiendas pequeñas
SE_VE = {'supermarket', 'pharmacy', 'bank', 'school', 'hospital', 'clinic', 'fuel', 'place_of_worship', 'park', 'garden', 'hotel', 'theatre', 'library', 'police', 'fire_station', 'government', 'university', 'bus_station', 'station', 'sports_centre', 'college', 'stadium', 'social_facility'}
# cómo se llama en la calle; None, no se usa
NOMBRE = {'Farmacia': 'farmacia', 'Farmacia María Virtudes López': 'farmacia', 'Centro de Salud Ávila Estación': 'centro de salud', 'Centro de Salud Ávila Sur-Oeste': 'centro de salud', 'Iglesia del Inmaculado Corazón de María': 'iglesia', 'Iglesia de San Nicolás': 'iglesia', 'Comandancia de la Guardia Civil de Ávila': 'Guardia Civil', 'Colegio Milagroa-Las Nieves': 'colegio',
          'Convento de la Encarnación': 'La Encarnación', 'Jefatura de Policía Local Ávila': 'Policía Local', 'Dia': 'supermercado Dia', 'Mercadona de San Nicolás': 'Mercadona', 'Mercadona de Los Patos': 'Mercadona', 'Mercadona de Las Hervencias': 'Mercadona', 'Jardín de San Vicente': 'jardín', 'Plaza de Santa Ana': 'jardín de la plaza'}
# por parada, lo que se pone a mano. Plaza de Salamanca: la Repsol queda muy abajo y no se ve (Jesús, 28/12/2026)
MANO = {'71': {'H': (2, 0, 'el cementerio')}, '49': {'e': 'jardín de la plaza', 'd': ''}, '76': {'d': 'jardín de la plaza', 'e': ''}}

NUDO = [(M['n'][i] / 10, M['n'][i + 1] / 10) for i in range(0, len(M['n']), 2)]
def alto(x, y): return M['h'][min(range(len(NUDO)), key=lambda i: (NUDO[i][0] - x) ** 2 + (NUDO[i][1] - y) ** 2)] / 10
def pts(s): return [(s[i] / 10, s[i + 1] / 10) for i in range(0, len(s) - 1, 2)]
def largo(L): return sum(math.dist(a, b) for a, b in zip(L, L[1:]))
def en(L, s):
    for a, b in zip(L, L[1:]):
        k = math.dist(a, b)
        if k and s <= k: return a[0] + (b[0] - a[0]) * s / k, a[1] + (b[1] - a[1]) * s / k
        s -= k
    return L[-1]
def grados(u, v): k = math.hypot(*u) * math.hypot(*v); return math.degrees(math.acos(max(-1, min(1, (u[0] * v[0] + u[1] * v[1]) / k)))) if k else 0

CENTRO = [(-505, 110, 300), (-450, -315, 300), (19, -174, 160)]   # San Vicente, El Grande y Santa Ana: a cuánto tiene que pasar
def hacia(o, u, S, sig, propio):
    """[orden, distancia, nombre]. Como lo dice un abulense: primero el centro, luego el Carrefour o el Alcampo y, si no, el sitio más cercano."""
    camino, ac = [], 0
    for s in S:
        for a, b in zip(s, s[1:]): ac += math.dist(a, b); camino.append((b, ac))
        if ac > 5000: break
    def va(x, y, cerca, giro):
        """¿Van los coches hacia allí? El sitio queda delante y el autobús pasa por él sin dar un rodeo."""
        k = math.dist(o, (x, y)); return grados(u, (x - o[0], y - o[1])) <= giro and any(math.dist(q, (x, y)) < cerca and z < k * 1.7 + 100 for q, z in camino)
    if min(math.dist(o, c[:2]) for c in CENTRO[:2]) > 250 and any(va(x, y, c, 50) for x, y, c in CENTRO[:2 if math.dist(o, (-480, -100)) < 680 else 3]): return 0, 0, 'el centro'  # Santa Ana, solo si se viene de fuera
    for n, x, y, tope in SUPER:
        if 200 < math.dist(o, (x, y)) < tope and va(x, y, 320, 50): return 1, 0, n
    for giro in (35, 50):  # si nada queda bien delante, vale algo más de lado
        C = []
        for n, x, y, *c in HITOS:
            k = math.dist(o, (x, y)); g = grados(u, (x - o[0], y - o[1]))
            if 140 < k < (800 if 'Mercadona' in n else 1500) and g <= giro and va(x, y, *c or [220], giro) and llano(n).split(' ', 1)[-1] not in propio: C.append((k * (1 + g / 45), n))
        if C: return 2, *min(C)
    for p in sig:
        if llano(p['n']) != propio: return (3, 0, 'la parada ' + p['n']) if grados(u, (p['x'] - o[0], p['y'] - o[1])) < 60 else None
def alrededor(p, u):
    """Lo que se ve enfrente (a la izquierda del sentido) y detrás."""
    n = (-u[1], u[0]); z = alto(p['x'], p['y']); C = {1: [], -1: []}
    for t in M['sitios']:
        if t[3] not in SE_VE or t[0] in NOMBRE and not NOMBRE[t[0]]: continue
        v = (t[1] - p['x'], t[2] - p['y']); a = v[0] * n[0] + v[1] * n[1]; b = abs(v[0] * u[0] + v[1] * u[1]); lado = 1 if a > 0 else -1
        if (12 if lado > 0 else 4) < abs(a) < (60 if lado > 0 else 45) and b < max(12, abs(a) * .6) and abs(alto(t[1], t[2]) - z) <= 3: C[lado].append((abs(a) + b * 1.5, NOMBRE.get(t[0], t[0]), t[1], t[2]))
        elif math.hypot(*v) < 90: C.setdefault('cerca', []).append((lado, NOMBRE.get(t[0], t[0])))
    o = {}
    for lado, k in ((1, 'e'), (-1, 'd')):
        for c in sorted(C[lado]):
            if any(q[1] == c[1] for q in C[-lado]) or (-lado, c[1]) in C.get('cerca', []) or llano(c[1]) == llano(p['n']): continue  # hay uno a cada lado: no sirve
            o[k] = c[1]; break
    if 'e' in o: o.pop('d', None)
    return o
def hace():
    F = {}
    for r in R['rutas']:
        S = [pts(s) for s in r['seg']]
        for i, s in enumerate(r['st'][:-1]):
            o = S[i][0]; A = en(S[i - 1], max(0, largo(S[i - 1]) - 20)) if i else o; B = en(S[i], 20); a, b = (o[0] - A[0], o[1] - A[1]), (B[0] - o[0], B[1] - o[1])
            u = b if not i or grados(a, b) > 60 else (B[0] - A[0], B[1] - A[1]); k = math.hypot(*u); u = (u[0] / k, u[1] / k); p = P[s]
            q = {'H': hacia(o, u, S[i:], [P[x] for x in r['st'][i + 1:]], llano(p['n'])), **alrededor(p, u)}; q.update(MANO.get(s, {})); q = {x: y for x, y in q.items() if y}
            if not q: continue
            G = F.setdefault(s, []); g = next((g for g in G if grados(g['u'], u) < 40), None)  # si salen hacia el mismo lado, se dice lo mismo
            if g:
                g['r'].append(r['l'] + r['s'])
                if q.get('H') and (not g.get('H') or q['H'] < g['H']): g['H'] = q['H']
            else: G.append({'r': [r['l'] + r['s']], 'u': u, **q})
    for G in F.values():
        for g in G:
            del g['u']; H = g.pop('H', None)
            if H: g['h'] = H[2]
        for g in G[:]:  # dos renglones iguales, en uno
            q = next((q for q in G if q is not g and {**q, 'r': 0} == {**g, 'r': 0}), None)
            if q and G.index(q) < G.index(g): q['r'] += g['r']; G.remove(g)
    return F
if __name__ == '__main__':
    F = hace(); json.dump(F, open(os.path.join(AQUI, 'lado.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    for s, G in sorted(F.items(), key=lambda q: P[q[0]]['n']): print(P[s]['n'], s, *(f"[{' '.join(g['r'])}] {g.get('h')} | e: {g.get('e', '-')} | d: {g.get('d', '-')}" for g in G), sep='  ')
    print(len(F), 'paradas')
