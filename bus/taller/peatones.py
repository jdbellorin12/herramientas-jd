#!/usr/bin/env python3
"""Añade a mapa.json lo que hace falta para andar bien: caminos y escaleras a pie, alturas, escaleras mecánicas y más locales.

Uso: python3 bus/taller/peatones.py <carpeta de descargas> <avila5.npz de avila-modelo/taller/mdt>
Se puede repetir: primero quita lo que añadió la vez anterior. Lo ya bajado se reutiliza; bórralo para actualizar.
Caminos y locales: © OpenStreetMap (ODbL). Alturas: MDT05, © Instituto Geográfico Nacional (CC BY 4.0).

Lo que escribe en mapa.json:
  h    altura de cada nudo, en decímetros
  p    caminos solo a pie: [1 si es escalera, nombre, nudos…]. No se dibujan
  esc  escaleras mecánicas: {id, n, abre, cierra, ok, fuente, v: nudos de abajo a arriba}
  sitios  [nombre, x, y, tipo de OpenStreetMap]: todos los puntos de interés
  base cuántos nudos, nombres y locales había antes de añadir nada
"""
import json, math, os, sys, time, urllib.parse, urllib.request
import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
MAPA = os.path.join(AQUI, '..', 'mapa.json')
API = 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
CAJA = '(40.625,-4.735,40.690,-4.625)'
KY = 110540   # los nudos y las paradas del mapa están hechos con esta escala
TIPOS = ('amenity', 'shop', 'tourism', 'leisure', 'craft', 'healthcare', 'office', 'historic', 'emergency', 'railway')
MUEBLES = {'bench', 'waste_basket', 'waste_disposal', 'recycling', 'vending_machine', 'parking_space', 'parking_entrance', 'bicycle_parking', 'grave', 'yes', 'boundary_stone', 'fire_hydrant', 'rail', 'signal', 'switch', 'level_crossing', 'crossing', 'platform', 'swimming_pool', 'pitch', 'stop', 'town'}
# Lo que hace falta encontrar en la calle aunque no tenga nombre propio, y cómo se llama entonces
SIN_NOMBRE = {'atm': 'Cajero', 'toilets': 'Baños públicos', 'drinking_water': 'Fuente de agua potable', 'parking': 'Aparcamiento', 'fuel': 'Gasolinera', 'charging_station': 'Cargador eléctrico',
              'taxi': 'Parada de taxis', 'pharmacy': 'Farmacia', 'post_box': 'Buzón de Correos', 'playground': 'Parque infantil', 'viewpoint': 'Mirador', 'defibrillator': 'Desfibrilador'}

# Locales que no están en OpenStreetMap: nombre, lat, lon, tipo. Solo con la dirección comprobada y su portal en el mapa.
LOCALES = [
    # Calle Bracamonte, 6: ocioavila.com y foursquare.com (28/12/2026); el portal, de OpenStreetMap
    ('Café del Mercado', 40.6571512, -4.6995958, 'bar'),
]
# Escaleras y rampas mecánicas, de abajo a arriba. OpenStreetMap no dice cuáles son mecánicas: los sitios salen de la prensa local.
# abre y cierra, en minutos; ok = 0 si falta confirmar la hora de apertura.
MECANICAS = [
    dict(id='antigua', n='escaleras mecánicas de la Cuesta Antigua', abre=0, cierra=1440, ok=1, fuente='Jesús, 28/12/2026, y Avilared, 14/09/2023: 24 horas, solo de subida',
         v=[(40.6530154, -4.6949031), (40.653902, -4.6947729)]),
    dict(id='ajates', n='rampas mecánicas de Ajates', abre=0, cierra=1440, ok=1, fuente='Jesús, 28/12/2026: 24 horas. Avilared, 27/09/2024: dos tramos, 7 m de desnivel',
         v=[(40.6591544, -4.6977017), (40.658933, -4.6977021), (40.658899, -4.6976631)]),
    dict(id='crv', n='escaleras mecánicas del Centro de Visitantes', abre=540, cierra=1320, ok=0, fuente='Jesús, 28/12/2026, y Avilared, 09/08/2022: hasta las 22:00. Se supone que abren a las 9:00, como el centro',
         v=[(40.6584981, -4.6966421), (40.6583621, -4.6966597), (40.6583208, -4.6965072), (40.6582523, -4.696478)]),
]


def baja(carpeta, nombre, q):
    f = os.path.join(carpeta, nombre + '.json')
    if not os.path.exists(f):
        for _ in range(5):
            try:
                r = urllib.request.Request(API, urllib.parse.urlencode({'data': '[out:json][timeout:50];' + q}).encode(), {'User-Agent': 'peatones/1.0'})
                j = json.load(urllib.request.urlopen(r, timeout=55))
                if j['elements']:
                    json.dump(j, open(f, 'w'))
                    break
            except Exception:
                time.sleep(3)
        else:
            sys.exit(f'sin datos de {nombre}: prueba más tarde')
    return json.load(open(f))['elements']


def utm30(lat, lon):
    a, e2, k0 = 6378137.0, .00669438002290, .9996
    f, l = np.radians(lat), np.radians(lon + 3)
    N, T, C, A = a / np.sqrt(1 - e2 * np.sin(f) ** 2), np.tan(f) ** 2, e2 / (1 - e2) * np.cos(f) ** 2, l * np.cos(f)
    m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64) * f - (3 * e2 / 8 + 3 * e2 ** 2 / 32) * np.sin(2 * f) + 15 * e2 ** 2 / 256 * np.sin(4 * f))
    return k0 * N * (A + (1 - T + C) * A ** 3 / 6) + 5e5, k0 * (m + N * np.tan(f) * (A ** 2 / 2 + (5 - T + 9 * C + 4 * C ** 2) * A ** 4 / 24))


def alturas(npz, lat, lon):
    q = np.load(npz)
    z = q['z'].astype(float)
    p = np.pad(z, 1, mode='edge')   # el relieve viene en metros enteros: se suaviza para no inventar escalones
    z = sum(p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] * (2 - abs(i)) * (2 - abs(j)) for i in (-1, 0, 1) for j in (-1, 0, 1)) / 16
    e, n = utm30(lat, lon)
    c, r = (e - q['x0']) / 5, (q['y1'] - n) / 5
    c0, r0 = np.floor(c).astype(int), np.floor(r).astype(int)
    if c0.min() < 0 or r0.min() < 0 or c0.max() + 1 >= z.shape[1] or r0.max() + 1 >= z.shape[0]:
        print('nudos fuera del relieve:', int(((c0 < 0) | (r0 < 0) | (c0 + 1 >= z.shape[1]) | (r0 + 1 >= z.shape[0])).sum()))
    c0, r0 = np.clip(c0, 0, z.shape[1] - 2), np.clip(r0, 0, z.shape[0] - 2)
    u, v = np.clip(c - c0, 0, 1), np.clip(r - r0, 0, 1)
    return z[r0, c0] * (1 - u) * (1 - v) + z[r0, c0 + 1] * u * (1 - v) + z[r0 + 1, c0] * (1 - u) * v + z[r0 + 1, c0 + 1] * u * v


def main():
    carpeta, npz = sys.argv[1:3]
    M = json.load(open(MAPA))
    if 'base' in M:
        n, nm, s = M['base']
        M['n'], M['nm'], M['sitios'] = M['n'][:2 * n], M['nm'][:nm], M['sitios'][:s]
    M['base'] = [len(M['n']) // 2, len(M['nm']), len(M['sitios'])]
    X, Y = M['n'][0::2], M['n'][1::2]
    xy = lambda la, lo: (round((lo - M['lon']) * M['kx'] * 10), round((la - M['lat']) * KY * 10))
    # un nudo ya puesto a menos de 60 cm es el mismo
    rej = {}
    for i, (x, y) in enumerate(zip(X, Y)):
        rej.setdefault((x // 10, y // 10), []).append(i)
    usados = {i for w in M['w'] if w[0] for i in w[3:]}

    def nudo(la, lo):
        x, y = xy(la, lo)
        m = min(((math.hypot(X[i] - x, Y[i] - y), i not in usados, i) for a in (-1, 0, 1) for b in (-1, 0, 1) for i in rej.get((x // 10 + a, y // 10 + b), ())), default=None)
        if m and m[0] < 6:
            return m[2]
        X.append(x); Y.append(y)
        rej.setdefault((x // 10, y // 10), []).append(len(X) - 1)
        return len(X) - 1

    noms = {n: i for i, n in enumerate(M['nm'])}
    def nombre(n):
        if n not in noms:
            noms[n] = len(M['nm']); M['nm'].append(n)
        return noms[n]

    M['p'] = []
    for e in baja(carpeta, 'peatones', f'way[highway~"^(footway|steps|path|pedestrian|cycleway)$"]{CAJA};out tags geom;'):
        t = e['tags']
        if t.get('access') in ('private', 'no', 'customers') or t.get('foot') in ('no', 'private') or t.get('indoor') == 'yes':
            continue
        I = [nudo(p['lat'], p['lon']) for p in e['geometry']]
        I = [i for k, i in enumerate(I) if not k or i != I[k - 1]]
        if len(I) > 1:
            M['p'].append([int(t['highway'] == 'steps'), nombre(t.get('name', '')), *I])
    M['esc'] = [{**e, 'v': [nudo(*p) for p in e['v']]} for e in MECANICAS]
    M['n'] = [c for p in zip(X, Y) for c in p]
    lat, lon = np.array(Y) / 10 / KY + M['lat'], np.array(X) / 10 / M['kx'] + M['lon']
    M['h'] = [round(h * 10) for h in alturas(npz, lat, lon)]

    ya = [(n.lower(), x, y) for n, x, y, *_ in M['sitios']]
    def sitio(n, la, lo, k):
        x, y = xy(la, lo); x, y = round(x / 10), round(y / 10)
        if not any(n.lower() == a and math.hypot(x - b, y - c) < (60 if k not in SIN_NOMBRE else 15) for a, b, c in ya):
            M['sitios'].append([n, x, y, k]); ya.append((n.lower(), x, y))
    for k in TIPOS:
        for e in baja(carpeta, 'lugares_' + k, f'(nwr[{k}][name]{CAJA};nwr[{k}~"^({"|".join(SIN_NOMBRE)})$"]{CAJA};);out tags center;'):
            t, c = e['tags'], e.get('center', e)
            if t[k] in MUEBLES or t.get('access') in ('private', 'no', 'customers', 'permit', 'residents'):
                continue
            g, m = SIN_NOMBRE.get(t[k]), t.get('brand') or t.get('operator') or ''
            n = t.get('name') or (g if not m or m in g else f'{g} {m}')
            sitio(n, c['lat'], c['lon'], t[k])
    for e in baja(carpeta, 'plazas', f'nwr[~"^(place|highway|leisure|landuse|area)$"~"."][name~"^Pla(za|zuela)"]{CAJA};out tags center;'):
        if e['tags']['name'] not in M['nm'][:M['base'][1]]:
            c = e.get('center', e); sitio(e['tags']['name'], c['lat'], c['lon'], 'plaza')
    for l in LOCALES:
        sitio(*l)
    json.dump(M, open(MAPA, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(M['p']), 'caminos,', len(X) - M['base'][0], 'nudos nuevos,', len(M['sitios']) - M['base'][2], 'locales nuevos;', os.path.getsize(MAPA) // 1024, 'KB')
    for e in M['esc']:
        print(e['id'], [M['h'][i] / 10 for i in e['v']])


if __name__ == '__main__':
    main()
