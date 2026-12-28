#!/usr/bin/env python3
"""Dibuja plano.svg, el mapa del sistema con las reglas del plano del Metro de Madrid: líneas a 0, 45 y 90 grados, raya
en las paradas de una sola línea, círculo donde coinciden varias y rótulo negro en las cabeceras.

Los TRAMOS están puestos a mano siguiendo la geografía, con el centro ampliado. Las líneas de cada parada salen de red.json.
Lo del fondo (ríos, vías, muralla, sitios) está en plano_fondo.py. Los nombres se colocan solos, buscando que no toquen nada; si alguno toca, el programa lo dice.

En los TRAMOS, un punto deja libre el carril de una línea que se ha separado.

Uso: python3 bus/taller/plano.py. Se para si un nombre no es una parada de verdad y avisa de las paradas que faltan.
"""
import html, json, math, os, random, re, unicodedata
from plano_fondo import cajas, fondo

AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RED = json.load(open(os.path.join(AQUI, 'red.json')))
COL = {'1': '#ED1C24', '2': '#00A550', '3': '#2E3092', '4': '#F58326', '5': '#A54686', '6': '#EC008B', 'B': '#804000'}  # B es la 11: una letra por línea en los TRAMOS
# lw, grosor de línea; SEP, distancia entre líneas en paralelo; FS, letra
LW, SEP, FS, FB = 14, 17, 27, 29
llano = lambda t: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip()
NOM, LIN = {}, {}
for q in RED['paradas']: NOM.setdefault(llano(q['n']), []).append(q['id'])
for r in RED['rutas']:
    for i in r['st']: LIN.setdefault(i, set()).add('B' if r['l'] == '11' else r['l'])

# ancho de cada letra de Overpass, en centésimas del tamaño (peso 600)
ANCHO = {c: w for w, cs in {27: 'ijíI|', 28: 'l', 24: ' .,', 35: 'f', 41: 'r', 39: 't', 48: 's', 53: 'czk', 87: 'm', 74: 'w', 51: '/'}.items() for c in cs}
def ancho(t, fs, b=0): return sum(ANCHO.get(c, 87 if c == 'M' else 66 if c.isupper() else 57) for c in t) * fs / 100 * (1.05 if b else 1)

# --- Tramos: puntos y líneas, de izquierda a derecha según se avanza
SV, PE, SN, ES = (1400, 1500), (2500, 1360), (760, 2080), (4420, 460)
T = {
    # centro
    'plaza': ([SV, (1740, 1500)], 'B241'), 'bajada': ([(1740, 1500), (1980, 1740)], '..41'), 'tronco': ([(1980, 1740), (2300, 1740), (2500, 1540), PE], '41635'),
    'recreo': ([(1740, 1500), (2000, 1500)], 'B2..'), 'aneja': ([(2000, 1500), (2480, 1980)], '2..'), 'portugal': ([(2000, 1500), (2340, 1500), (2480, 1360), PE], 'B...'), 'hornos': ([(2480, 1980), (2540, 2040)], '253'), 'defensa': ([(1980, 1740), (1980, 1880)], '536'), 'roque': ([(1980, 1880), (2080, 1980), (2480, 1980)], '.53'),
    'madrid0': ([SV, (1560, 1340)], '4B2'), 'madrid00': ([(1560, 1340), (1600, 1300)], '4.2'), 'madrid1': ([(1600, 1300), (1820, 1300)], '5342'), 'madrid2': ([(1820, 1300), (2040, 1300)], '53.2'), 'santateresa': ([(2040, 1300), (2100, 1300), (2200, 1200), (2340, 1200), PE], '53..'),
    # este
    'jc0': ([PE, (2800, 1060)], 'B6135.'), 'jc1': ([(2800, 1060), (2900, 960), (3180, 960)], '.6135.'), 'jc2': ([(3180, 960), (3660, 960)], '..135.'), 'jc3': ([(3660, 960), (3920, 960), (4070, 810)], '.6135.'), 'jc4': ([(4070, 810), ES], '.61354'),
    'campo': ([(3180, 960), (3180, 640), (3240, 580), (3600, 580)], '6'), 'caceres': ([(3600, 580), (3600, 900), (3660, 960)], '6'), 'patrimonio': ([(3600, 580), (3880, 300), (4420, 300), ES], '6'),
    'sur4': ([PE, (2640, 1500), (3130, 1500), (3250, 1380), (3990, 1380), (4070, 1300), (4070, 1180)], '4'), 'calcuta': ([(4070, 1180), (4070, 810)], '4'), 'veredas': ([(4070, 1180), (4420, 1180), (4420, 700), (4300, 580)], '4'),
    # norte
    'francisco': ([(1560, 1340), (1560, 990)], '4B'), 'francisco2': ([(1560, 990), (1560, 900)], '4.'), 'zamora': ([(1560, 900), (1400, 740), (1400, 700)], '42'), 'cozuelo': ([(1560, 900), (1820, 900)], '24'), 'valsordo': ([(1820, 900), (1820, 1300)], '24'), 'valero': ([(1820, 900), (2040, 900), (2040, 1300)], '2.'),
    'cementerio': ([(1400, 700), (1400, 480), (1640, 240), (1980, 240), (2200, 460)], '4'), 'pinar': ([(2200, 460), (2460, 460), (2680, 240)], '4B'), 'n403': ([(2200, 460), (2800, 1060)], 'B'), 'universidad': ([(1400, 700), (1260, 560), (960, 560), (700, 300)], '2'), 'mayoral': ([(960, 560), (960, 740), (1020, 800), (1300, 800), (1400, 700)], '2'),
    # oeste
    'visitantes': ([(640, 1240), (640, 1180), (720, 1100), (880, 1100), (1080, 1300), (1600, 1300)], '53..'), 'adaja': ([(480, 1540), (480, 1400), (640, 1240)], '531B'), 'carmen': ([(640, 1240), (720, 1240), (860, 1380), (1280, 1380), SV], '1B'),
    'ronda': ([(480, 1540), (480, 1760), (600, 1880)], 'B135'), 'teso': ([(600, 1880), (760, 2040), SN], 'B135'), 'santa': ([(1200, 1880), (600, 1880)], '1'), 'segundo': ([SV, (1400, 1820), (1340, 1880), (1200, 1880)], '1'),
    'rafaela': ([SN, (760, 2120), (840, 2200), (1060, 2200), (1060, 2380), (1200, 2380)], '13'), 'gallego': ([(1200, 2380), (1200, 1880)], '1'), 'jp0': ([(1200, 2380), (1200, 2560), (1240, 2600)], '3'), 'donantes': ([SN, (760, 2500), (860, 2600), (1240, 2600)], '5'),
    'aldea': ([SN, (640, 2200), (640, 2690), (180, 3150)], 'B'),
    # sur
    'jp1': ([(1240, 2600), (1300, 2600)], '3.5'), 'jp2': ([(1300, 2600), (1500, 2600)], '365'), 'jp3': ([(1500, 2600), (1660, 2600)], '635'), 'anillo': ([(1660, 2600), (2940, 2600), (3240, 2300), (3240, 2240), (3140, 2140), (2640, 2140), (2540, 2040)], '235'),
    'barco': ([(1980, 1880), (1820, 2040)], '6'), 'suroeste': ([(1820, 2040), (1500, 2360), (1500, 2600)], '6'), 'tomas': ([(1820, 2040), (2040, 2260)], '6'), 'provincial': ([(2040, 2260), (1660, 2260), (1660, 2600)], '26'), 'madrigal': ([(2040, 2260), (2480, 2260), (2540, 2200), (2540, 2040)], '.2'),
    'toros': ([(1300, 2600), (1060, 2840), (860, 2840), (860, 2900), (1060, 3100), (1120, 3160), (1400, 3160)], '6'), 'magnolia': ([(1400, 3160), (1600, 3160), (1600, 3360), (1860, 3360), (1860, 3160)], '6'), 'decanos': ([(1860, 3160), (1860, 3420), (1800, 3480), (1720, 3480), (1400, 3160)], '6'),
    'siempreviva': ([(1860, 3160), (2080, 3160), (2360, 2880)], '6'), 'igualdad': ([(2360, 2880), (2560, 3080), (2720, 3080), (2960, 2840), (2820, 2700), (2400, 2700), (2360, 2740), (2360, 2880)], '6'),
}
# recorrido de cada línea, en trozos seguidos; - es el tramo al revés
VIAS = {
    '1': ['segundo santa teso', 'plaza bajada tronco jc0 jc1 jc2 jc3 jc4', 'santa -ronda adaja carmen', 'teso rafaela gallego'],
    '2': ['-universidad -zamora cozuelo valsordo -madrid1 -madrid00 -madrid0', 'plaza recreo aneja hornos -anillo -provincial madrigal -hornos', 'mayoral', '-zamora cozuelo valero -madrid2', 'madrid0 madrid00 madrid1 madrid2 -valero'],
    '3': ['-jc4 -jc3 -jc2 -jc1 -jc0 -santateresa -madrid2 -madrid1 -visitantes -adaja ronda teso rafaela jp0 jp1 jp2 jp3 anillo -hornos -roque -defensa tronco jc0 jc1 jc2'],
    '4': ['-pinar -cementerio -zamora cozuelo valsordo -madrid1 -madrid00 -madrid0', 'madrid0 francisco francisco2 cozuelo', '-pinar -cementerio -zamora -francisco2', 'plaza bajada tronco sur4 calcuta jc4', 'sur4 veredas jc4'],
    '5': ['jc0 jc1 jc2 jc3 jc4', '-jc2 -jc1 -jc0 -tronco defensa roque hornos -anillo -jp3 -jp2 -jp1 -donantes -teso -ronda adaja visitantes madrid1 madrid2 santateresa jc0 jc1 jc2'],
    '6': ['-patrimonio -campo -jc1 -jc0 -tronco defensa barco suroeste -jp2 toros magnolia siempreviva igualdad', '-jc4 -jc3 -caceres -campo -jc1 -jc0', 'toros -decanos siempreviva', 'jp2 jp3 -provincial -tomas -barco -defensa tronco'],
    'B': ['-pinar n403 -jc0 -portugal -recreo -plaza', '-carmen -adaja ronda teso aldea', 'madrid0 francisco'],
}

# --- Paradas: tramo, punto, rótulo (| parte la línea), y nombres de red.json si no son el del rótulo
#     B: nombre en negrita; detrás se puede fijar el lado: d, i, a (arriba), b (abajo) o ad (arriba, hacia la derecha)
B = 1
PAR = [
    ('plaza', (1570, 1500), 'Colegio|Santa Teresa', 0, 'b'), ('plaza', (1700, 1500), 'Plaza de Salamanca', B, 'ad'), ('tronco', (1990, 1740), 'Santa Ana', B), ('tronco', (2140, 1740), 'Subdelegación del Gobierno', 0), ('tronco', (2370, 1670), 'Centro de salud|Estación', 0, 'd'), ('tronco', (2500, 1512), 'RENFE', B, 'i'),
    ('recreo', (1920, 1500), 'Jardín del Recreo', 0), ('aneja', (2330, 1830), 'Colegio La Aneja', 0), ('aneja', (2420, 1920), 'ICM', 0), ('hornos', (2524, 2024), 'Hornos Caleros', B, 'd'), ('defensa', (1980, 1840), 'Delegación de Defensa', 0), ('roque', (2180, 1980), 'San Roque', 0), ('roque', (2350, 1980), 'Alfonso|de Montalvo', 0, 'b'),
    ('madrid1', (1725, 1300), 'Avenida de Madrid /|Julio Jiménez', 0), ('madrid2', (1930, 1300), 'San Pedro Bautista', 0), ('santateresa', (2270, 1200), 'Hospital Santa Teresa', 0),
    ('jc0', (2690, 1170), 'Estación|de Autobuses', B, 'd'), ('jc0', (2752, 1108), 'Carretera|de Valladolid', 0, 'i'), ('jc2', (3300, 960), 'Avenida|Juan Carlos I', B, 'a'), ('jc2', (3435, 960), 'Puerto del Pico', 0), ('jc2', (3560, 960), 'La Alondra /|Urbanización|Las Hervencias', 0, 'b'), ('jc3', (3780, 960), 'Obras Públicas', 0, 'a'), ('jc3', (4020, 860), 'Hospital Nuestra Señora|de Sonsoles', B, 'i'), ('jc4', (4160, 720), 'Ciudad de Ávila /|Glorieta Teresa de Calcuta', 0),
    ('campo', (3180, 860), 'Campo Azálvaro', 0), ('campo', (3180, 740), 'Castilla y León', 0), ('campo', (3340, 580), 'Vereda del Esquileo', 0), ('campo', (3550, 580), 'Ciudad de Cáceres', 0), ('caceres', (3600, 740), 'Cáceres', 0), ('patrimonio', (3740, 440), 'Urgencias Hospital de Sonsoles', 0), ('patrimonio', (4040, 300), 'Patrimonio de la Humanidad', 0), ('patrimonio', (4270, 300), 'Cordel de las Moruchas', 0),
    ('sur4', (2790, 1500), 'José Luis Arangúren', 0), ('sur4', (3040, 1500), 'Eduardo Ruiz Ayúcar', 0), ('sur4', (3330, 1380), 'Cantero Juan Aguirre', 0), ('sur4', (3590, 1380), 'Málaga / Bélgica', 0), ('sur4', (3830, 1380), 'Carretera del Espinar', 0), ('sur4', (4070, 1250), 'Países Bajos', 0), ('calcuta', (4070, 1000), 'Teresa de Calcuta', 0), ('veredas', (4420, 1050), 'Antonio Veredas', 0), ('veredas', (4420, 800), 'Gloria Fuertes', 0),
    ('francisco', (1560, 1150), 'Fray Luis|de San José', 0), ('francisco', (1560, 990), 'San Francisco', 0), ('zamora', (1495, 835), 'Zamora', 0), ('cozuelo', (1680, 900), 'Cozuelo', 0), ('valero', (1930, 900), 'Avenida de la Inmaculada', 0), ('valero', (2040, 1100), 'Luis Valero', 0), ('valsordo', (1820, 1000), 'Virgen de Valsordo', 0), ('valsordo', (1820, 1100), 'Sagrada Familia', 0), ('valsordo', (1820, 1200), 'Virgen de Covadonga', 0),
    ('cementerio', (1800, 240), 'Carretera del Cementerio', 0), ('pinar', (2290, 460), 'Parque|Bomberos', 0, 'a'), ('pinar', (2425, 460), 'Río|Pisuerga', 0, 'a'), ('pinar', (2570, 350), 'Vivero de Empresas', 0), ('universidad', (1110, 560), 'Centro de Formación', 0), ('mayoral', (960, 640), 'Arroyo Vacas', 0), ('mayoral', (990, 770), 'José Mayoral', 0), ('mayoral', (1170, 800), 'Paseo de la Encarnación', 0),
    ('visitantes', (1190, 1300), 'Centro de Recepción|de Visitantes', B, 'a'), ('visitantes', (940, 1160), 'Cardeñosa', 0), ('visitantes', (770, 1100), 'Santa María de la Cabeza', 0), ('ronda', (480, 1560), 'Puente|Adaja', B, 'd'), ('carmen', (1100, 1380), 'Puerta del Carmen', 0),
    ('teso', (690, 1970), 'Teso Hospital Viejo', 0), ('santa', (740, 1880), 'Paseo del Rastro', 0), ('santa', (890, 1880), 'Puerta de la Santa', 0), ('santa', (1050, 1880), 'Puerta del Rastro', 0), ('segundo', (1290, 1880), 'Bajada Peregrino', 0), ('segundo', (1400, 1680), 'San Segundo', 0),
    ('rafaela', (950, 2200), 'Burgohondo', 0), ('rafaela', (1130, 2380), 'Rafaela de Antonio', 0), ('gallego', (1200, 2160), 'Nuestra Señora|de Sonsoles', 0), ('gallego', (1200, 2030), 'Francisco Gallego', 0), ('donantes', (760, 2310), 'Glorieta de|los Donantes', 0, 'd'),
    ('jp2', (1365, 2600), 'Plaza del|Descubrimiento', 0, 'a'), ('jp2', (1455, 2600), 'Avenida|Juan Pablo II', 0, 'b'), ('anillo', (1740, 2600), 'Centro Residencial Infantas', 0), ('anillo', (1920, 2600), 'El Dintel', 0), ('anillo', (2090, 2600), 'Teniente Muñoz Castellanos', 0), ('anillo', (2320, 2600), 'Ciudad Deportiva /|José Bachiller', 0), ('anillo', (2530, 2600), 'Avenida de la Juventud', 0), ('anillo', (2740, 2600), 'Vereda de las Mozas', 0),
    ('anillo', (3000, 2540), 'Glorieta Vereda|de las Mozas', 0), ('anillo', (3120, 2420), 'Jardín de la Universidad', 0), ('anillo', (3240, 2270), 'Parque Escorial', 0), ('anillo', (3080, 2140), 'Universidad Politécnica /|Carretera del Escorial', 0), ('anillo', (2900, 2140), 'Fuente de la Alpargata', 0), ('anillo', (2730, 2140), 'La Calera', 0),
    ('barco', (1890, 1970), 'San Pedro del Barco', 0), ('suroeste', (1700, 2160), 'Jesús del Gran Poder', 0), ('suroeste', (1580, 2280), 'Doctor Jesús Galán', 0), ('suroeste', (1500, 2440), 'Centro de Salud|Ávila Suroeste', 0), ('tomas', (1930, 2150), 'Paseo Santo Tomás', 0), ('provincial', (1790, 2260), 'Hospital Provincial', B, 'a'), ('provincial', (1980, 2260), 'Plaza de Granada', 0, 'b'), ('provincial', (1660, 2430), 'Perpetuo Socorro', 0), ('madrigal', (2300, 2260), 'Madrigal', 0), ('madrigal', (2540, 2160), 'Escuela Universitaria|de Educación', 0),
    ('toros', (1200, 2700), 'Puente Sancti Spiritu', 0), ('toros', (950, 2840), 'Plaza de Toros', 0, 'b'), ('toros', (860, 2885), 'Padilla', 0), ('toros', (960, 3000), 'Maceros', 0), ('toros', (1085, 3125), 'Polideportivo|Carlos Sastre', 0), ('toros', (1190, 3160), 'Ana de San Bartolomé', 0, 'b'), ('toros', (1270, 3160), 'El Cobijo', 0, 'a'), ('toros', (1380, 3160), 'Calle Calvo Sotelo', 0),
    ('magnolia', (1520, 3160), 'Derechos Humanos', 0), ('magnolia', (1600, 3270), 'Caléndula', 0), ('magnolia', (1730, 3360), 'Magnolia', 0), ('siempreviva', (1900, 3160), 'Gardenia', 0), ('decanos', (1860, 3270), 'Madreperla', 0), ('decanos', (1760, 3480), 'Residencia Decanos', 0), ('decanos', (1480, 3240), 'Carretera de Sonsoles', 0),
    ('siempreviva', (2010, 3160), 'Siempreviva', 0), ('siempreviva', (2260, 2980), 'Puente de la Sanguijuela', 0), ('igualdad', (2900, 2900), 'Víctimas del Terrorismo', 0), ('igualdad', (2880, 2760), 'Joaquín Rodrigo', 0), ('igualdad', (2560, 2700), 'Don Jesús Jiménez', 0),
]
ALIAS = {'Centro de Formación': ['Centro de Formación Junta CyL'], 'Hospital Nuestra Señora de Sonsoles': ['Hospital Nuestra Señora de Sonsoles'], 'Avenida de Madrid / Julio Jiménez': ['Avenida de Madrid', 'Julio Jiménez'], 'Centro Universitario': ['Centro Universitario'], 'Escuela Universitaria de Educación': ['Escuela Universitaria de Educación'], 'Cordel de las Moruchas': ['Cordel de las Moruchas']}
# rótulos negros: parada, centro del rótulo, texto, líneas que empiezan ahí
CAB = [(SV, SV, 'San|Vicente', '', 'San Vicente'), (PE, PE, 'Puente de|la Estación', '', 'Puente de la Estación'), (SN, SN, 'San Nicolás', '1B', 'San Nicolás'), (ES, ES, 'Escuela|de Policía', '146', 'Escuela de Policía'), ((1400, 690), (1400, 690), 'Camino Viejo|del Cementerio', '', 'Camino Viejo del Cementerio'), ((700, 300), (700, 280), 'Centro|Universitario', '2', 'Centro Universitario'), ((2680, 240), (2720, 230), 'El Pinar', '4B', 'El Pinar'), ((2710, 3080), (2710, 3080), 'Igualdad', '6', 'Igualdad')]
NUM = [('5', (560, 1320)), ('3', (1430, 1308)), ('1', (930, 1380)), ('2', (840, 440)), ('4', (2090, 350)), ('2', (2040, 1000)), ('4', (2700, 1500)), ('4', (4420, 930)), ('6', (3600, 660)), ('6', (3880, 300)), ('3', (2620, 2600)), ('5', (760, 2220)), ('2', (2470, 2269)), ('6', (1130, 2770)), ('6', (2110, 3130)), ('1', (1200, 2320)), ('1', (1400, 1590)), ('B', (640, 2400)), ('B', (2520, 780)), ('B', (2160, 1492)), ('B', (1568, 1070))]
FLE = [((1400, 1760), 90), ((1200, 1960), -90), ((1210, 1380), 0), ((760, 2420), -90), ((1200, 2480), 90), ((960, 700), 90), ((1260, 800), 0), ((1230, 560), 180), ((2048, 1210), -90), ((1551, 1250), -90), ((4070, 1100), 90), ((4420, 1130), -90), ((3600, 820), -90), ((3780, 400), -45), ((4060, 300), 0), ((1600, 3210), 90), ((1660, 3360), 0), ((1660, 3420), -135), ((2460, 2980), 45), ((2700, 2700), 180), ((2390, 2268), 0), ((1980, 2200), -135), ((1500, 2530), 90)]

class Plano:
    W0, H0, W, H = 220, 130, 4400, 3440
    def __init__(s): s.off = {}; s.seg = []; s.pun = []; s.rot = []; s.cajas = []; s.puestas = set(); s.hits = []; s.sal = {l: [] for l in COL}
    def desv(s, t, l): L = T[t][1]; return (L.index(l) - (len(L) - 1) / 2) * SEP
    def une(s, l, via):
        """Junta los tramos de una línea, cada uno en su carril, y corta cada recta con la siguiente."""
        R = []
        for v in via.split():
            P, L = T[v.lstrip('-')]; d = s.desv(v.lstrip('-'), l)
            if v[0] == '-': P, d = P[::-1], -d
            for a, b in zip(P, P[1:]):
                k = math.dist(a, b); u = ((b[0] - a[0]) / k, (b[1] - a[1]) / k); n = (-u[1] * d, u[0] * d); R.append([(a[0] + n[0], a[1] + n[1]), (b[0] + n[0], b[1] + n[1]), u])
        P = [R[0][0]]
        for p, q in zip(R, R[1:]):
            c = p[2][0] * q[2][1] - p[2][1] * q[2][0]
            if abs(c) > .1: t = ((q[0][0] - p[0][0]) * q[2][1] - (q[0][1] - p[0][1]) * q[2][0]) / c; P.append((p[0][0] + p[2][0] * t, p[0][1] + p[2][1] * t))
            elif math.dist(p[1], q[0]) > 1 and p[2][0] * q[2][0] + p[2][1] * q[2][1] > 0: g = math.dist(p[1], q[0]) / 2; P += [(p[1][0] - p[2][0] * g, p[1][1] - p[2][1] * g), (q[0][0] + q[2][0] * g, q[0][1] + q[2][1] * g)]
            else: P += [p[1], q[0]]
        P.append(R[-1][1]); return P
    def curva(s, P, r=46):
        d = f'M{P[0][0]:.0f} {P[0][1]:.0f}'
        for a, b, c in zip(P, P[1:], P[2:]):
            la, lc = math.dist(a, b), math.dist(b, c)
            if min(la, lc) < 1: continue
            k = min(r, la / 2, lc / 2); d += f'L{b[0] + (a[0] - b[0]) * k / la:.1f} {b[1] + (a[1] - b[1]) * k / la:.1f}Q{b[0]:.1f} {b[1]:.1f} {b[0] + (c[0] - b[0]) * k / lc:.1f} {b[1] + (c[1] - b[1]) * k / lc:.1f}'
        return d + f'L{P[-1][0]:.0f} {P[-1][1]:.0f}'
    def ids(s, n):
        n = n.replace('|', ' '); I = []
        for q in ALIAS.get(n, [x.strip() for x in n.split(' / ')]):
            if llano(q) not in NOM: raise SystemExit('no hay ninguna parada que se llame: ' + q)
            I += NOM[llano(q)]
        s.puestas.update(I); return I
    def parada(s, t, p, n, b=0, lado=None):
        P, L = T[t]; I = s.ids(n); ls = [l for l in L if any(l in LIN.get(i, ()) for i in I)]
        if not ls: raise SystemExit(f'{n}: ninguna de sus líneas pasa por el tramo {t}')
        a, c = min(zip(P, P[1:]), key=lambda q: dist(p, *q)); k = math.dist(a, c); u = ((c[0] - a[0]) / k, (c[1] - a[1]) / k); w = max(0, min(k, (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1])); o = (a[0] + u[0] * w, a[1] + u[1] * w); nn = (-u[1], u[0])
        D = [s.desv(t, l) for l in ls]; m = lambda d: (o[0] + nn[0] * d, o[1] + nn[1] * d); s.pun.append(dict(n=n, b=b, ls=ls, o=o, nn=nn, p0=m(min(D)), p1=m(max(D)), borde=[max(z * s.desv(t, l) for l in L if l != '.') for z in (1, -1)], lado=lado)); s.hits.append((','.join(I), *m((min(D) + max(D)) / 2)))
    def candidatos(s, q):
        """Sitios posibles del nombre, del mejor al peor: [coste, x, y del primer renglón, ancla, renglones, caja, punta de la raya]."""
        C = []; fs = FB if q['b'] else FS; h = fs * 1.02; una = len(q['ls']) == 1; pal = q['n'].replace('|', ' ').split(' '); V = [(q['n'].split('|'), 0)]
        if '|' not in q['n']:
            n = len(pal); V += [([' '.join(pal[:i]), ' '.join(pal[i:])], .9) for i in range(1, n)] + [([' '.join(pal[:i]), ' '.join(pal[i:j]), ' '.join(pal[j:])], 3) for i in range(1, n) for j in range(i + 1, n)]
        else: V += [([q['n'].replace('|', ' ')], 40 if '/' in q['n'] else 12)]
        V = [(L, c + (max(ancho(x, fs) for x in L) - min(ancho(x, fs) for x in L)) / 300 + (4 if any(x in ('de', 'del', 'la', 'de la', '/', 'el', 'El', 'La') or x.endswith((' de', ' la', ' del', ' las', ' los')) for x in L) else 0)) for L, c in V]
        for sg in (1, -1):
            e = q['p1'] if sg > 0 else q['p0']; v = (q['nn'][0] * sg, q['nn'][1] * sg); g = (LW / 2 + 9) if una else LW * 1.3; x, y = e[0] + v[0] * g, e[1] + v[1] * g; resto = max(0, q['borde'][sg < 0] - ((e[0] - q['o'][0]) * v[0] + (e[1] - q['o'][1]) * v[1])); x, y = x + v[0] * resto, y + v[1] * resto
            for L, c in V:
                w, H = max(ancho(t, fs, q['b']) for t in L), h * len(L)
                for lado, X, Y in ((('d', x + 7, y - H / 2), ('i', x - 7 - w, y - H / 2)) if abs(v[0]) > .9 else (('a', x - w / 2, y - H - 3), ('b', x - w / 2, y + 3)) if abs(v[1]) > .9 else (('d', x + 4, y - H * (.32 if v[1] > 0 else .68)), ('i', x - 4 - w, y - H * (.32 if v[1] > 0 else .68)))):
                    if (lado == 'd' and v[0] < 0) or (lado == 'i' and v[0] > 0) or (lado == 'a' and v[1] > 0) or (lado == 'b' and v[1] < 0) or (q['lado'] and q['lado'][0] != lado): continue
                    for dx in ((w / 2 - 14,) if q['lado'] == 'ad' else (0,) if lado in 'di' else (0, w / 2 - 14, 14 - w / 2, w / 4, -w / 4)): C.append([c + (1.5 if dx else 0) + (0 if resto < 1 else 20 if una else 2), X + dx, Y, lado, L, (X + dx, Y, X + dx + w, Y + H), (x, y), w])
        return C
    def coloca(s):
        """Elige un sitio para cada nombre: primero sin tocar líneas, luego se van cambiando hasta que no se tocan entre ellos."""
        fijas = [(x - w / 2 - 8, y - h / 2 - 8, x + w / 2 + 8, y + h / 2 + 8) for x, y, w, h in s.cajas] + cajas() + [(x - 24, y - 24, x + 24, y + 24) for _, (x, y) in NUM]
        pas = [(min(q['p0'][0], q['p1'][0]) - 14, min(q['p0'][1], q['p1'][1]) - 14, max(q['p0'][0], q['p1'][0]) + 14, max(q['p0'][1], q['p1'][1]) + 14) for q in s.pun]; K = []
        for i, q in enumerate(s.pun):
            C = s.candidatos(q)
            for c in C:
                b = c[5]; c[0] += sum(30 for f in fijas if pisa(b, f, 0)) + sum(30 for j, f in enumerate(pas) if j != i and pisa(b, f, 4)) + sum(12 for a, z in s.seg if corta(a, z, b, (LW / 2 + 3) * (1 if a[0] == z[0] or abs(a[1] - z[1]) < 1 or abs(a[0] - z[0]) < 1 else .55)))
                if c[3] in 'ab': c[0] += sum(15 for j, r in enumerate(s.pun) if j != i and abs(r['o'][1] - q['o'][1]) < 45 and b[0] - 26 < r['o'][0] < b[2] + 26)  # un nombre no se mete debajo de la parada de al lado
            C.sort(key=lambda c: c[0]); K.append(C[:60])
        rnd = random.Random(7); el = [0] * len(K); choque = lambda i, c: sum(22 if pisa(c[5], K[j][el[j]][5], 2) else 3 for j in range(len(K)) if j != i and pisa(c[5], K[j][el[j]][5], 12))
        for v in range(60):
            cambia = 0
            for i in rnd.sample(range(len(K)), len(K)):
                m = min(range(len(K[i])), key=lambda k: K[i][k][0] + choque(i, K[i][k]))
                if m != el[i]: el[i] = m; cambia = 1
            if not cambia: break
        s.rot = [K[i][el[i]] for i in range(len(K))]; mal = [(q['n'], round(c[0] + choque(i, c))) for i, (q, c) in enumerate(zip(s.pun, s.rot)) if c[0] + choque(i, c) >= 12]; print('nombres que tocan algo:', mal or 'ninguno')
    def svg(s):
        tin, pap = 'var(--tin)', 'var(--pap)'; o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{s.W0} {s.H0} {s.W - s.W0 + 300} {s.H - s.H0 + 130}" font-family="Overpass,sans-serif">']; o.append(fondo())
        o.append('<g stroke-linejoin="round" stroke-linecap="round" fill="none">')
        for l in ('B', '5', '3', '6', '4', '2', '1'): d = ''.join(s.curva(P) for P in s.sal[l]); o.append(f'<g data-l="{num.n.get(l, l)}"><path d="{d}" stroke="{pap}" stroke-width="{LW + 5}"/><path d="{d}" stroke="{COL[l]}" stroke-width="{LW}"/></g>')
        o.append('</g>'); ray = {}; pt = ''
        for q, c in zip(s.pun, s.rot):
            a, b = q['p0'], q['p1']
            if len(q['ls']) == 1: ray[q['ls'][0]] = ray.get(q['ls'][0], '') + f'M{a[0]:.0f} {a[1]:.0f}L{c[6][0]:.0f} {c[6][1]:.0f}'
            else: pt += f'M{a[0]:.1f} {a[1]:.1f}L{b[0] + .01:.1f} {b[1]:.1f}'
        for l, d in ray.items(): o.append(f'<path data-l="{num.n.get(l, l)}" d="{d}" stroke="{COL[l]}" stroke-width="11"/>')
        o.append(f'<g stroke-linecap="round" fill="none"><path d="{pt}" stroke="{tin}" stroke-width="27"/><path d="{pt}" stroke="{pap}" stroke-width="16"/></g>')
        for (x, y), g in FLE:
            if g is not None: o.append(f'<path transform="translate({x} {y}) rotate({g})" d="M-5-7 7 0-5 7z" fill="#fff"/>')
        for l, (x, y) in NUM: o.append(num(l, x, y, .85))
        for q, c in zip(s.pun, s.rot):
            fs = FB if q['b'] else FS; w = c[7]
            for i, t in enumerate(c[4]):
                an, x = ('start', c[1]) if c[3] == 'd' else ('end', c[1] + w) if c[3] == 'i' else ('middle', c[1] + w / 2); o.append(f'<text class="r" x="{x:.0f}" y="{c[2] + fs * (.8 + i * 1.02):.0f}" text-anchor="{an}" font-size="{fs}" font-weight="{850 if q["b"] else 600}">{html.escape(t)}</text>')
        for (x, y, w, h), (_, _, n, ls, _) in zip(s.cajas, CAB):
            L = n.split('|'); lw = len(ls) * 42; o.append(f'<rect x="{x - w / 2:.0f}" y="{y - h / 2:.0f}" width="{w:.0f}" height="{h:.0f}" rx="7" fill="{tin}"/>')
            for i, t in enumerate(L): o.append(f'<text x="{x - lw / 2:.0f}" y="{y + (i - (len(L) - 1) / 2) * 31 + 11:.0f}" text-anchor="middle" font-size="31" font-weight="850" fill="{pap}">{t}</text>')
            for i, l in enumerate(ls): o.append(num(l, x + w / 2 - 26 - (len(ls) - 1 - i) * 42, y, .95))
        o.append(LEYENDA()); o += [f'<circle data-p="{i}" cx="{x:.0f}" cy="{y:.0f}" r="1" fill="none"/>' for i, x, y in s.hits]; return ''.join(o) + '</svg>'

def num(l, x, y, k=1): l = num.n.get(l, l); w = 40 * k if len(l) < 2 else 50 * k; return f'<rect x="{x - w / 2:.0f}" y="{y - 20 * k:.0f}" width="{w:.0f}" height="{40 * k:.0f}" rx="5" fill="{COL["B" if l == "11" else l]}" stroke="var(--pap)" stroke-width="3"/><text x="{x}" y="{y + 11 * k:.0f}" text-anchor="middle" font-size="{31 * k:.0f}" font-weight="900" fill="{"#000" if l == "4" else "#fff"}">{l}</text>'
num.n = {'B': '11'}
def dist(p, a, b): k = math.dist(a, b) ** 2; t = max(0, min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / k)) if k else 0; return math.dist(p, (a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])))
def pisa(a, b, m): return a[0] < b[2] + m and b[0] < a[2] + m and a[1] < b[3] + m and b[1] < a[3] + m
def corta(a, b, c, m):
    """¿Pasa el segmento a-b por la caja c, con margen m?"""
    t0, t1 = 0, 1
    for i in (0, 1):
        d = b[i] - a[i]; lo, hi = c[i] - m, c[i + 2] + m
        if abs(d) < 1e-6:
            if not lo < a[i] < hi: return False
        else: u, v = sorted(((lo - a[i]) / d, (hi - a[i]) / d)); t0, t1 = max(t0, u), min(t1, v)
    return t0 < t1
def LEYENDA():
    x, y = 3640, 2080; t = lambda dx, dy, n, fs=30, w=600: f'<text x="{x + dx}" y="{y + dy}" font-size="{fs}" font-weight="{w}" fill="var(--tin)">{n}</text>'; o = t(0, 0, 'Ávilabus', 74, 900)
    for i, (l, n) in enumerate((('1', 'San Nicolás – Escuela de Policía'), ('2', 'Centro Universitario – Hospital Provincial'), ('3', 'Circular'), ('4', 'El Pinar – Escuela de Policía'), ('5', 'Circular, al revés que la 3'), ('6', 'Igualdad – Escuela de Policía'))): o += num(l, x + 22, y + 70 + i * 62) + t(62, 81 + i * 62, n)
    y += 550; o += f'<path d="M{x} {y}H{x + 44}" stroke="{COL["1"]}" stroke-width="14"/><path d="M{x + 22} {y}V{y - 18}" stroke="{COL["1"]}" stroke-width="11"/>'; o2 = lambda dy, n: f'<text x="{x + 62}" y="{y + dy}" font-size="30" font-weight="600" fill="var(--tin)">{n}</text>'
    return o + num('11', x + 22, y - 106) + o2(-95, 'El Pinar – Aldea del Rey Niño.') + o2(-62, 'Para en El Pinar, San Francisco, San Vicente y San Nicolás') + o2(10, 'Para una línea') + f'<circle cx="{x + 22}" cy="{y + 62}" r="11" fill="var(--pap)" stroke="var(--tin)" stroke-width="6"/>' + o2(72, 'Paran varias') + f'<path d="M{x} {y + 124}H{x + 44}" stroke="{COL["1"]}" stroke-width="14"/><path transform="translate({x + 20} {y + 124})" d="M-5-7 7 0-5 7z" fill="#fff"/>' + o2(134, 'Un solo sentido') + o2(196, 'La 2, solo laborables')
def hace():
    s = Plano()
    for l, V in VIAS.items():
        s.sal[l] = [s.une(l, v) for v in V]
        for P in s.sal[l]: s.seg += zip(P, P[1:])
    for (_, c, n, ls, r) in CAB: L = n.split('|'); s.cajas.append((*c, max(ancho(t, 31, 1) for t in L) + 30 + len(ls) * 42, 31 * len(L) + 22)); s.hits.append((','.join(s.ids(r)), *c))
    for q in PAR: s.parada(*q)
    s.seg = list(set(s.seg)); s.coloca()
    print('paradas sin dibujar:', sorted({q['n'] for q in RED['paradas'] if q['id'] not in s.puestas and any(q['id'] in r['st'] for r in RED['rutas'] if r['l'] in COL)}) or 'ninguna'); return s.svg()
if __name__ == '__main__':
    s = hace(); open(os.path.join(AQUI, 'plano.svg'), 'w').write(s); print(len(s) // 1024, 'KB')
