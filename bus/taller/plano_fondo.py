"""Lo que va debajo de las líneas en el plano: ríos, vías, N-403, parques, muralla y sitios para orientarse.

Las posiciones salen de OpenStreetMap (por Overture Maps), llevadas a mano al dibujo. Todo va en segundo plano: apagado, pero visible.
Cada SITIO es (dibujo, x, y, rótulo, dx, dy, ancla): el rótulo se coloca respecto al dibujo.
"""
import html, math

def curva(P, r=70):
    d = f'M{P[0][0]} {P[0][1]}'
    for a, b, c in zip(P, P[1:], P[2:]):
        la, lc = math.dist(a, b), math.dist(b, c); k = min(r, la / 2, lc / 2)
        d += f'L{b[0] + (a[0] - b[0]) * k / la:.0f} {b[1] + (a[1] - b[1]) * k / la:.0f}Q{b[0]} {b[1]} {b[0] + (c[0] - b[0]) * k / lc:.0f} {b[1] + (c[1] - b[1]) * k / lc:.0f}'
    return d + f'L{P[-1][0]} {P[-1][1]}'

ADAJA = [(270, 130), (440, 300), (440, 860), (395, 905), (395, 1770), (530, 1905), (530, 2580), (180, 2930)]
CHICO = [(4760, 3330), (2610, 3330), (2070, 2790), (1290, 2790), (1180, 2680), (620, 2680), (530, 2590)]
SOTO = [(470, 2650), (180, 2940)]
FUENTES = [(640, 1150), (560, 1070), (560, 760), (520, 720), (520, 310), (430, 220), (430, 130)]
N403 = [(2090, 130), (1980, 240), (2200, 460), (2800, 1060)]
# las vías: Salamanca, Medina del Campo y Madrid
VIAS = [[(1200, 130), (1200, 310), (1480, 590), (2150, 590), (2625, 1065), (2625, 1620), (2745, 1740), (4760, 1740)], [(1560, 130), (1560, 320), (1640, 400), (1960, 400), (2150, 590), (2625, 1065), (2625, 1200)]]
MURO = [(660, 1480), (1300, 1480), (1300, 1720), (1220, 1800), (780, 1800), (660, 1680)]

def texto(x, y, t, an='middle', c='var(--sua)', fs=24, g=0, w=600):
    return ''.join(f'<text transform="translate({x} {y}) rotate({g})" y="{i * fs * 1.05:.0f}" text-anchor="{an}" font-size="{fs}" font-weight="{w}" fill="{c}" paint-order="stroke" stroke="var(--pap)" stroke-width="5" stroke-linejoin="round">{html.escape(q)}</text>' for i, q in enumerate(t.split('|')))

def muralla():
    """El recinto visto desde arriba: lienzo de piedra, almenas y los cubos (torres) cada pocos metros."""
    d = 'M' + 'L'.join(f'{x} {y}' for x, y in MURO) + 'Z'; o = f'<path d="{d}" fill="var(--mur)" stroke="var(--pie2)" stroke-width="26" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="var(--pie)" stroke-width="19" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="var(--pie2)" stroke-width="5" stroke-dasharray="9 9"/>'
    for a, b in zip(MURO, MURO[1:] + MURO[:1]):
        n = max(1, round(math.dist(a, b) / 64))
        for i in range(n):
            x, y = a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n; o += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="17" fill="var(--pie)" stroke="var(--pie2)" stroke-width="4"/><circle cx="{x:.0f}" cy="{y:.0f}" r="8" fill="var(--mur)" stroke="var(--pie2)" stroke-width="3"/>'
    return o

# --- dibujos, centrados en 0,0
T, G = 'var(--dib)', 'var(--pap)'
def lienzo():
    """Lienzo Norte (Francisco Mangado): bloques de granito tallados, sin tejados, y la explanada que se pliega hacia el río."""
    c = {'a': 'light-dark(#efe7d8,#d9cfbc)', 'b': 'light-dark(#d3c6ae,#b3a68d)', 'c': 'light-dark(#ab9b7f,#857860)', 'd': 'var(--dib)'}
    P = [('b', '-74 34 -52 12 -34 34'), ('a', '-52 12 -22 2 -34 34'), ('c', '-22 2 -6 34 -34 34'),  # pliegues del lado del río
         ('a', '-22 2 -12 -30 16 -38 10 34 -6 34'), ('c', '16 -38 28 -24 24 34 10 34'),  # sala principal
         ('a', '28 -14 52 -22 50 34 24 34'), ('c', '52 -22 64 -10 62 34 50 34'), ('b', '64 4 76 8 76 34 62 34'), ('d', '30 14 47 11 46 24 30 25'), ('d', '-4 10 6 7 5 20 -3 21')]
    return ''.join(f'<path d="M{p}Z" fill="{c[k]}" stroke="var(--dib)" stroke-width="{0 if k == "d" else 3}" stroke-linejoin="round"/>' for k, p in P) + '<path d="M-80 35H80" stroke="var(--dib)" stroke-width="5" stroke-linecap="round"/>'
def postes():
    """Los Cuatro Postes: cuatro columnas con su dintel y la cruz en medio, sobre una peña."""
    col = lambda x, y, h, w: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="var(--pie)" stroke="var(--pie2)" stroke-width="3"/>'
    return col(-19, -30, 52, 8) + col(11, -30, 52, 8) + '<path d="M0 26V-12M-8-3H8" stroke="var(--dib)" stroke-width="5"/>' + col(-34, -30, 60, 11) + col(23, -30, 60, 11) + '<path d="M-41-42H41V-30H-41Z" fill="var(--pie)" stroke="var(--pie2)" stroke-width="3" stroke-linejoin="round"/><path d="M-48 40Q-40 27-22 30T22 30 48 40Z" fill="var(--pie2)"/>'
def nota(): return f'<path d="M-10 18V-25L22-32V10" fill="none" stroke="{T}" stroke-width="6" stroke-linejoin="round"/><path d="M-10-14 22-21" stroke="{T}" stroke-width="7"/><ellipse cx="-19" cy="19" rx="12" ry="9" fill="{T}"/><ellipse cx="13" cy="12" rx="12" ry="9" fill="{T}"/>'
def bandera(): return '<path d="M-26 44V-46" stroke="var(--dib)" stroke-width="6" stroke-linecap="round"/>' + ''.join(f'<path d="M-23 {y}q17-9 34 0t34 0v{h}q-17 9-34 0t-34 0z" fill="{c}"/>' for y, h, c in ((-43, 12, '#c8102e'), (-31, 23, '#ffc400'), (-8, 12, '#c8102e')))
def bolsa(): return f'<path d="M-24-12H24L29 30H-29Z" fill="{T}"/><path d="M-12-8V-18A12 12 0 0 1 12-18V-8" fill="none" stroke="{T}" stroke-width="6"/>'
def tienda(): return f'<path d="M0-27 34 27H-34Z" fill="{T}"/><path d="M0-4 13 27H-13Z" fill="{G}"/>'
def burger(): return f'<path d="M-29-5Q-27-28 0-28T29-5Z" fill="{T}"/><rect x="-32" y="1" width="64" height="8" rx="4" fill="{T}"/><path d="M-29 15H29V18Q29 28 19 28H-19Q-29 28-29 18Z" fill="{T}"/>'
def pato(): return '<path d="M-34 4Q-22 10-10 3Q-3-2-5-12A15 15 0 0 1 24-17L38-12 25-6Q22 0 27 6Q30 26 4 27H-8Q-32 25-34 4Z" fill="var(--vert)"/><circle cx="12" cy="-16" r="3.500" fill="var(--ver)"/>'
def toros(): return f'<circle r="29" fill="{T}"/><circle r="21" fill="{G}"/><circle r="17" fill="light-dark(#e6bd78,#a87a35)"/><path d="M-10-7Q-10 0-3 0H3Q10 0 10-7M-5 0Q-5 10 0 11Q5 10 5 0Z" fill="{T}" stroke="{T}" stroke-width="3" stroke-linecap="round"/>'
def estadio(): return f'<rect x="-36" y="-25" width="72" height="50" rx="22" fill="{T}"/><rect x="-26" y="-16" width="52" height="32" rx="4" fill="light-dark(#8fc970,#3f7a2c)"/><path d="M0-16V16" stroke="{G}" stroke-width="3"/><circle r="7" fill="none" stroke="{G}" stroke-width="3"/>'
def plaza(): return f'<rect x="-17" y="-17" width="34" height="34" rx="4" fill="{T}"/><rect x="-8" y="-8" width="16" height="16" fill="{G}"/>'
def grande(): return f'<rect x="-25" y="-19" width="50" height="38" rx="4" fill="{T}"/><rect x="-15" y="-9" width="30" height="18" fill="{G}"/>'
def ucav(): return f'<path d="M0-24 38-8 0 8-38-8Z" fill="{T}"/><path d="M-20 4V17Q0 30 20 17V4L0 13Z" fill="{T}"/><path d="M33-6V16" stroke="{T}" stroke-width="5" stroke-linecap="round"/>'

SITIOS = [
    (lienzo, 510, 1175, 'Lienzo Norte', 0, 66, 'middle'), (postes, 305, 1180, 'Los Cuatro|Postes', 0, 68, 'middle'), (nota, 3460, 790, 'Conservatorio', 0, 58, 'middle'), (plaza, 1010, 1610, 'El Chico', 28, 9, 'start'), (grande, 1482, 1745, 'El Grande', 36, 9, 'start'), (bandera, 2812, 925, 'Rotonda|Bandera de España', 0, -86, 'middle'),
    (bolsa, 4010, 440, 'Carrefour|El Bulevar', 42, -2, 'start'), (tienda, 4165, 855, 'Decathlon', 44, 10, 'start'), (burger, 4165, 935, 'Burger King', 44, 10, 'start'),
    (pato, 2850, 2380, 'Parque de|Los Patos', 0, 58, 'middle'), (pato, 3100, 1095, 'Parque de|Las Hervencias', 0, 58, 'middle'), (toros, 800, 2768, '', 0, 0, 'middle'), (estadio, 925, 2765, 'Estadio', 48, 9, 'start'), (ucav, 700, 385, 'UCAV', 0, 54, 'middle'),
]
# rótulos sueltos: x, y, texto, giro, color
SUELTOS = [(405, 1300, 'Río Adaja', -90, 'var(--riot)'), (3300, 3338, 'Río Chico', 0, 'var(--riot)'), (1700, 2798, 'Río Chico', 0, 'var(--riot)'), (312, 2752, 'El Soto', -45, 'var(--vert)'), (553, 930, 'Camino de Fuentes Claras', -90, 'var(--cam2)'), (3420, 1722, 'Vía del tren a Madrid', 0, 'var(--sua)'), (1186, 215, 'A Salamanca', -90, 'var(--sua)'), (1546, 215, 'A Medina', -90, 'var(--sua)'), (2275, 1405, 'San Antonio', 0, 'var(--vert)')]

def cajas():
    """Sitio que ocupan los dibujos y sus rótulos, para que los nombres de las paradas no los pisen."""
    C = [(660, 1455, 1320, 1825), (2150, 1285, 2380, 1450)]
    for f, x, y, t, dx, dy, an in SITIOS:
        C.append((x - 40, y - 46, x + 40, y + 40)); L = t.split('|'); w = max(map(len, L)) * 13
        if t: a = x + dx - (w / 2 if an == 'middle' else 0); C.append((a, y + dy - 22, a + w, y + dy + 25 * (len(L) - 1) + 8))
    for x, y, t, g, _ in SUELTOS: w = len(t) * 13; C.append((x - 22, y - w / 2, x + 6, y + w / 2) if g == -90 else (x - w / 2, y - 24, x + w / 2, y + 8))
    return C

def fondo():
    p = lambda P, c, w, x='': f'<path d="{curva(P)}" fill="none" stroke="{c}" stroke-width="{w}" {x}/>'; o = p(SOTO, 'var(--ver)', 200, 'stroke-linecap="round"') + p(ADAJA, 'var(--rio)', 44) + p(CHICO, 'var(--rio)', 26)
    o += '<path d="M2160 1385L2230 1295H2290L2360 1385V1445H2160Z" fill="var(--ver)"/><path d="M2740 2330Q2740 2300 2770 2300H2960L3020 2360Q3000 2470 2890 2480H2780Q2740 2480 2740 2440Z" fill="var(--ver)"/><path d="M2990 1035H3190Q3215 1035 3215 1060V1155Q3215 1190 3180 1190H3030L2970 1130V1055Q2970 1035 2990 1035Z" fill="var(--ver)"/>'
    o += p(FUENTES, 'var(--cam)', 9, 'stroke-dasharray="3 15" stroke-linecap="round"') + p(N403, 'var(--car2)', 40) + p(N403, 'var(--car)', 34)
    for P in VIAS: o += p(P, 'var(--via)', 13)
    for P in VIAS: o += p(P, 'var(--pap)', 7, 'stroke-dasharray="17 17"')
    o += muralla() + '<circle cx="2800" cy="1060" r="46" fill="var(--car)" stroke="var(--car2)" stroke-width="4"/>'
    for x, y, t, g, c in SUELTOS: o += texto(x, y, t, c=c, g=g)
    for x, y in ((2445, 610), (2040, 180)): o += f'<rect x="{x - 47}" y="{y - 19}" width="94" height="38" rx="7" fill="#c8102e" stroke="#fff" stroke-width="3"/><text x="{x}" y="{y + 10}" text-anchor="middle" font-size="27" font-weight="800" fill="#fff">N-403</text>'
    for f, x, y, t, dx, dy, an in SITIOS: o += f'<g transform="translate({x} {y})">{f()}</g>' + (texto(x + dx, y + dy, t, an, 'var(--vert)' if f is pato else 'var(--dib)', 25, w=700) if t else '')
    return o
