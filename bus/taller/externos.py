#!/usr/bin/env python3
"""Baja de Overture Maps los sitios de Ávila: datos abiertos que juntan los de Meta, Microsoft, Foursquare y otros.

Uso: pip install pyarrow; python3 bus/taller/externos.py <carpeta de descargas>; node bus/taller/externos.mjs <la misma carpeta>
Solo se leen los trozos que tocan Ávila, no los 13 GB. Lo ya bajado se reutiliza; borra externos.json para actualizar.
Licencias de los datos: CDLA Permissive 2.0 y Apache 2.0 (Foursquare). https://docs.overturemaps.org/attribution/
"""
import io, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pyarrow.compute as pc, pyarrow.parquet as pq

BASE = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
O, E, S, N = -4.735, -4.625, 40.625, 40.690


def lee(url, cab={}):
    for k in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=cab), timeout=30).read()
        except Exception as e:
            err = e
    raise err


class Remoto(io.RawIOBase):
    """Un archivo de internet que se lee a trozos."""
    def __init__(self, clave, largo): self.u, self.n, self.p = BASE + clave, largo, 0
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.p
    def seek(self, o, w=0): self.p = o if w == 0 else self.p + o if w == 1 else self.n + o; return self.p
    def readinto(self, b):
        if self.p >= self.n: return 0
        d = lee(self.u, {'Range': f'bytes={self.p}-{min(self.n, self.p + len(b)) - 1}'})
        b[:len(d)] = d; self.p += len(d); return len(d)


def trozo(a):
    f = pq.ParquetFile(io.BufferedReader(Remoto(*a), 1 << 20)); m = f.metadata
    c = {m.schema.column(i).path: i for i in range(m.num_columns)}; L = []
    for r in range(m.num_row_groups):
        st = lambda p: m.row_group(r).column(c['bbox.' + p]).statistics
        if st('xmin').min > E or st('xmax').max < O or st('ymin').min > N or st('ymax').max < S: continue
        t = f.read_row_group(r, columns=['names', 'taxonomy', 'confidence', 'addresses', 'sources', 'operating_status', 'bbox']); b = t.column('bbox').combine_chunks(); x, y = b.field('xmin'), b.field('ymin')
        L += t.filter(pc.and_(pc.and_(pc.greater(x, O), pc.less(x, E)), pc.and_(pc.greater(y, S), pc.less(y, N)))).to_pylist()
    return L


def main():
    sale = os.path.join(sys.argv[1], 'externos.json')
    if os.path.exists(sale): return print('ya bajado:', sale)
    ver = sorted(re.findall(r'<Prefix>release/([\d.-]+)/<', lee(BASE + '?list-type=2&prefix=release/&delimiter=/').decode()))[-1]
    x = lee(f'{BASE}?list-type=2&prefix=release/{ver}/theme=places/type=place/').decode()
    A = [(re.search('<Key>(.*?)<', c)[1], int(re.search('<Size>(.*?)<', c)[1])) for c in re.findall('<Contents>.*?</Contents>', x, re.S)]
    with ThreadPoolExecutor(6) as p:
        L = [s for l in p.map(trozo, [a for a in A if a[0].endswith('.parquet')]) for s in l]
    if len(L) < 1000: sys.exit(f'solo {len(L)} sitios: algo ha fallado')
    json.dump({'version': ver, 'L': [{'n': s['names']['primary'], 'c': '/'.join((s['taxonomy'] or {}).get('hierarchy') or []), 'f': round(s['confidence'] or 0, 2), 'd': (s['addresses'] or [{}])[0].get('freeform') or '', 'de': sorted({q['dataset'] for q in s['sources'] if not q['property']}),
        'cerrado': s['operating_status'] == 'permanently_closed', 'lon': s['bbox']['xmin'], 'lat': s['bbox']['ymin']} for s in L]}, open(sale, 'w'), ensure_ascii=False)
    print(len(L), 'sitios de la versión', ver)


if __name__ == '__main__':
    main()
