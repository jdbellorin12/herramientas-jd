#!/usr/bin/env python3
"""Dibuja plano.svg, el mapa del sistema al estilo de un metro. Las posiciones están puestas a mano; las paradas se comprueban con red.json.

Uso: python3 bus/taller/plano.py. Se para si un rótulo no es una parada de verdad y avisa de las paradas que faltan en el dibujo.
"""
import html, json, math, re, os, unicodedata

AQUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RED = json.load(open(os.path.join(AQUI, 'red.json')))
llano = lambda t: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()).strip()
NOM = {}
for q in RED['paradas']: NOM.setdefault(llano(q['n']), []).append(q['id'])
ids = lambda t: NOM.get(llano(t), [])
# rótulo del dibujo → nombres de las paradas
ALIAS = {
    'Subdelegación': ['Subdelegación del Gobierno'], 'Centro de|Visitantes': ['Centro de Recepción de Visitantes'], 'N.ª S.ª de|Sonsoles': ['Nuestra Señora de Sonsoles'], 'Burgohondo|Gl. Donantes': ['Burgohondo', 'Glorieta de los Donantes'],
    'Infantas': ['Centro Residencial Infantas'], 'Teniente|Muñoz C.': ['Teniente Muñoz Castellanos'], 'Ciudad|Deportiva': ['Ciudad Deportiva', 'José Bachiller'], 'Glorieta|Vereda': ['Glorieta Vereda de las Mozas'], 'Univ. Politécnica|Ctra. del Escorial': ['Universidad Politécnica', 'Carretera del Escorial'],
    'La Aneja': ['Colegio La Aneja', 'Colegio La Aneja'], 'Centro de salud|Suroeste': ['Centro de Salud Ávila Suroeste'], 'Santo Tomás': ['Paseo Santo Tomás'], 'Escuela de|Educación': ['Escuela Universitaria de Educación'], 'Centro de|Formación': ['Centro de Formación Junta CyL'],
    'Av. de Madrid|Julio Jiménez': ['Avenida de Madrid', 'Julio Jiménez'], 'La Alondra|Las Hervencias': ['La Alondra', 'Urbanización Las Hervencias'], 'Hospital N.ª S.ª|de Sonsoles': ['Hospital Nuestra Señora de Sonsoles', 'Obras Públicas'], 'Ciudad de Ávila|Teresa de Calcuta': ['Ciudad de Ávila', 'Glorieta Teresa de Calcuta'],
    'Cáceres': ['Cáceres', 'Ciudad de Cáceres'], 'Urgencias|Hospital': ['Urgencias Hospital de Sonsoles'], 'Sancti Spiritu': ['Puente Sancti Spiritu'], 'Calvo|Sotelo': ['Calle Calvo Sotelo'], 'José Luis|Aranguren': ['José Luis Arangúren'],
}
COL={'1':'#ED1C24','2':'#00A550','3':'#2E3092','4':'#F58326','5':'#A54686','6':'#EC008B','11':'#804000'}
ORD=['11','3','5','6','4','2','1']
class Plano:
    def __init__(s,W,H,lw=12,fs=22,rad=34): s.W,s.H,s.lw,s.fs,s.rad=W,H,lw,fs,rad; s.f=[];s.l=[];s.s=[];s.t=[]; s.pap, s.tin, s.mur = 'var(--pap)', 'var(--tin)', 'var(--mur)'; s.puestas = set()
    def path(s,P,r):
        d=f'M{P[0][0]:.1f} {P[0][1]:.1f}'
        for i in range(1,len(P)-1):
            a,b,c=P[i-1],P[i],P[i+1]; la,lc=math.dist(a,b),math.dist(b,c); k=min(r,la/2,lc/2)
            p=(b[0]+(a[0]-b[0])*k/la,b[1]+(a[1]-b[1])*k/la); q=(b[0]+(c[0]-b[0])*k/lc,b[1]+(c[1]-b[1])*k/lc)
            d+=f'L{p[0]:.1f} {p[1]:.1f}Q{b[0]:.1f} {b[1]:.1f} {q[0]:.1f} {q[1]:.1f}'
        return d+f'L{P[-1][0]:.1f} {P[-1][1]:.1f}'
    def linea(s,l,*P,r=None,una=None):
        P=[q for i,q in enumerate(P) if not i or q!=P[i-1]]; d=s.path(P,r or s.rad); s.l.append((l,d))
        for (x,y,g) in una or []: s.t.append(f'<path transform="translate({x} {y}) rotate({g})" d="M-5 -6.5 6 0-5 6.500z" fill="#fff"/>')
    def est(s,x,y,n,lado='d',x2=None,y2=None,b=False,r=None,dx=0,dy=0,una=False):
        x2=x if x2 is None else x2; y2=y if y2 is None else y2; r=r or s.lw*.78
        s.toca(n,(x+x2)/2,(y+y2)/2); s.s.append(f'<path d="M{x} {y}L{x2+.01} {y2}" stroke="{s.tin}" stroke-width="{2*r}" stroke-linecap="round"/><path d="M{x} {y}L{x2+.01} {y2}" stroke="{s.pap}" stroke-width="{2*r-(6 if s.lw<16 else 9)}" stroke-linecap="round"/>')
        s.rot(x,y,x2,y2,n,lado,b,r,dx,dy)
    # qué paradas de verdad son: para tocarlas en la app. Un nombre que no case con ninguna para el programa
    def toca(s,n,x,y):
        I=[]
        for q in ALIAS.get(n,[n.replace('|',' ')] if ids(n.replace('|',' ')) else n.split('|')):
            if not ids(q): raise SystemExit('no hay ninguna parada que se llame: '+q)
            I+=ids(q)
        s.puestas.update(I); s.hits=getattr(s,'hits',[])+[(','.join(I),x,y)]
    def rot(s,x,y,x2,y2,n,lado,b,r,dx=0,dy=0):
        L=n.split('|'); fs=s.fs*(1.18 if b else 1); h=fs*1.05; X0,X1,Y0,Y1=min(x,x2),max(x,x2),min(y,y2),max(y,y2); g=r+7
        if lado in 'di': tx=(X1+g) if lado=='d' else X0-g; an='start' if lado=='d' else 'end'; ty=(Y0+Y1)/2-(len(L)-1)*h/2+fs*.35
        else: tx=(X0+X1)/2; an='middle'; ty=Y0-g-(len(L)-1)*h-2 if lado=='a' else Y1+g+fs*.78
        s.t.append(''.join(f'<text x="{tx+dx:.1f}" y="{ty+dy+i*h:.1f}" text-anchor="{an}" font-size="{fs:.1f}" font-weight="{900 if b else 700}" class="r">{html.escape(q)}</text>' for i,q in enumerate(L)))
    def caja(s,x,y,w,h,n,fs=None):
        s.toca(n,x,y); fs=fs or s.fs*1.25; L=n.split('|'); s.s.append(f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" rx="16" fill="{s.tin}"/>')
        for i,q in enumerate(L): s.s.append(f'<text x="{x}" y="{y-(len(L)-1)*fs*.52+i*fs*1.04+fs*.35:.1f}" text-anchor="middle" font-size="{fs}" font-weight="900" fill="{s.pap}">{html.escape(q)}</text>')
    def num(s,l,x,y,k=1):
        w=(40 if len(l)<2 else 52)*k; c='#000' if l=='4' else '#fff'; s.t.append(f'<rect x="{x-w/2}" y="{y-19*k}" width="{w}" height="{38*k}" rx="{9*k}" fill="{COL[l]}"/><text x="{x}" y="{y+10*k}" text-anchor="middle" font-size="{28*k}" font-weight="900" fill="{c}">{l}</text>')
    def txt(s,x,y,n,fs,an='start',w=800,c=None): s.t.append(f'<text x="{x}" y="{y}" text-anchor="{an}" font-size="{fs}" font-weight="{w}" fill="{c or s.tin}">{html.escape(n)}</text>')
    def svg(s): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s.W} {s.H}" font-family="Overpass,sans-serif">'+''.join(s.f)+'<g stroke-linejoin="round" stroke-linecap="round">'+''.join(''.join([f'<g data-l="{k}">']+[f'<path d="{d}" fill="none" stroke="{s.pap}" stroke-width="{s.lw+5}"/>' for q,d in s.l if q==k]+[f'<path d="{d}" fill="none" stroke="{COL[k]}" stroke-width="{s.lw}"/>' for q,d in s.l if q==k]+['</g>']) for k in ORD)+'</g>'+''.join(s.s)+''.join(s.t)+''.join(f'<circle data-p="{i}" cx="{x:.0f}" cy="{y:.0f}" r="1" fill="none"/>' for i,x,y in s.hits)+'</svg>'
def hace():
    p=Plano(2200,1690); L,E=p.linea,p.est; k=10.6
    p.f.append(f'<rect x="185" y="690" width="200" height="180" rx="14" fill="{p.mur}"/>'); p.txt(285,772,'Dentro de',21,'middle',700,'var(--mut)'); p.txt(285,798,'la muralla',21,'middle',700,'var(--mut)')
    # --- anillo 3 y 5
    d=lambda a,o:(a[0]+o*k,a[1]+o*k)
    T0,T1=(1270,670),(1800,140)
    for l,o,off in (('3',1,0),('5',2,1)):
        n=15*off
        ring=[(1240,700),(1225+n,700),(1225+n,535-n),(125-n,535-n),(125-n,1180+n),(1455+n,1180+n),(1455+n,930-n),(865+n,930-n),(865+n,715+n),(1240,715+n)]
        L(l,*ring); L(l,d(T0,o),d(T1,o))
    L('1',d(T0,0),d(T1,0)); L('6',d((1270,670),-1),d((1340,600),-1),(1340,570),(1340,320),(1380,280),(1660-k,280),d(T1,-1)); L('6',(1340,330),(1340,140),(1800,140),una=[(1480,140,0)])
    L('4',(1800,140),(1990,140),(1990,700),(1240,700)); 
    # --- tronco
    L('4',(1240,670),(420,670)); L('1',(1240,685),(420,685)); L('6',(1240,700),(850,700),(850,880),(480,1250),(400,1330),(400,1500),(500,1500))
    L('2',(420,700),(660,700),(750,790),(1130,790),(1130,900),(1485,900),(1485,1210),(785,1210),(785,1070))
    L('2',(785,1070),(850,1005),(1180,1005),(1180,900),una=[(1040,1005,0)])
    L('6',(640,1180),(640,1160),(770,1160),(770,1070),(842,997),(825,960),(800,932),una=[(710,1160,0)])
    # --- norte
    L('4',(420,680),(405,665),(405,280),una=[(405,600,-90)]); L('4',(560,270),(600,310),(600,540),(470,670),una=[(600,360-60,90)][:0]); L('2',(560,270),(615,325),(615,546),(470,691))
    L('2',(630,551),(870,551),(870,330),(815,275),(600,275),una=[(710,551,0)]); L('2',(500,265),(110,265),(110,120)); L('4',(500,250),(1180,250))
    # --- 1 al oeste
    L('1',(420,680),(420,900),(140,900),(140,1060)); L('1',(140,1060),(140,1165),(380,1165),(380,1000),(420,960),(420,900),una=[(200,1165,0)]); L('1',(140,905),(140,640),(160,620),(360,620),(420,680),una=[(330,620,0)])
    # --- 6 al sur
    L('6',(500,1500),(540,1460),(960,1460),(1000,1500),(1500,1500),una=[(650,1460,0)]); L('6',(1500,1500),(1500,1580),(1260,1580),(1220,1540),(1220,1500),una=[(1395,1580,180)]); L('6',(1010,1500),(970,1540),(540,1540),(500,1500),una=[(750,1540,180)])
    L('11',(110,1080),(60,1080),(60,1300))
    # ===== paradas
    for x,n,s in ((1125,'RENFE','b'),(1032,'Centro de|salud Estación','a'),(950,'Subdelegación','b')): E(x,670,n,s,y2=730,b=n=='RENFE',dx=20 if n[0]=='S' else 0)
    E(850,670,'Santa|Ana','a',y2=730,x2=850,b=True); E(660,670,'Plaza de|Salamanca','a',y2=700); E(545,670,'Colegio|Santa Teresa','b',y2=700)
    E(1050,520,'Hospital|Santa Teresa','a',y2=535); E(870,520,'San Pedro Bautista','d',y2=551,dy=40,dx=-4); E(600,520,'Av. de Madrid|Julio Jiménez','i',x2=615,y2=535,dy=-39,dx=2); E(490,520,'Centro de|Visitantes','b',y2=535); E(330,520,'Cardeñosa','a',y2=535); E(180,520,'Santa María|de la Cabeza','a',y2=535)
    E(110,720,'Puente|Adaja','d',x2=140); E(260,620,'Puerta del|Carmen','a',dx=-6)
    E(420,790,'San Segundo','d'); E(420,845,'Bajada Peregrino','d'); E(420,900,'Puerta del Rastro','d'); E(340,900,'Puerta de|la Santa','b'); E(215,900,'Paseo del|Rastro','b',dx=6); E(125,985,'Teso Hospital Viejo','d',x2=140)
    E(400,980,'Francisco Gallego','d',dx=4); E(380,1050,'N.ª S.ª de|Sonsoles','i'); E(240,1165,'Burgohondo|Gl. Donantes','b',y2=1195); E(380,1165,'Rafaela|de Antonio','b',y2=1180,dx=-6)
    E(550,1195,'Plaza del|Descubrimiento','a',dx=-78,dy=-20); E(640,1180,'Avenida Juan|Pablo II','b',dy=16,dx=26)
    E(785,1180,'Infantas','b',y2=1210,dx=20); E(910,1180,'El Dintel','b',y2=1210); E(1020,1180,'Teniente|Muñoz C.','b',y2=1210); E(1130,1180,'Ciudad|Deportiva','a',y2=1210); E(1230,1180,'Avenida de|la Juventud','b',y2=1210); E(1330,1180,'Vereda de|las Mozas','a',y2=1210); E(1430,1180,'Glorieta|Vereda','b',y2=1210)
    for y,n in ((1125,'Jardín de la|Universidad'),(1050,'Parque Escorial'),(985,'Univ. Politécnica|Ctra. del Escorial')): E(1455,y,n,'d',x2=1485)
    E(1390,915,'Fuente de la|Alpargata','b',y2=930,dx=12); E(1285,900,'La Calera','b',y2=930); E(1180,900,'Hornos|Caleros','a',y2=915,dx=18); E(1078,915,'Alfonso de|Montalvo','b',y2=930); E(965,915,'San Roque','b',y2=930); E(850,856,'Delegación|de Defensa','d',x2=880)
    E(760,790,'Jardín del|Recreo','b',dx=-22); E(1025,790,'La Aneja','b'); E(1095,790,'ICM','b')
    E(800,930,'San Pedro|del Barco','i',dx=-6,dy=-5); E(745,985,'Jesús del|Gran Poder','i',dx=-6,dy=-5); E(690,1040,'Doctor|Jesús Galán','i',dx=-6,dy=-5); E(638,1092,'Centro de salud|Suroeste','i',dx=-6,dy=-5)
    E(770,1070,'Hospital|Provincial','d',x2=785,b=True,dy=20); E(770,1130,'Perpetuo Socorro','d',x2=785,dy=6); E(862,1001,'Plaza de|Granada','b',dx=36); E(1020,1005,'Madrigal','b'); E(1125,1005,'Escuela de|Educación','b'); E(828,964,'Santo Tomás','d',dy=12)
    # norte
    E(405,460,'Fray Luis|de San José','i'); E(405,395,'San Francisco','i',x2=600); E(600,470,'Virgen de Covadonga','d',x2=615); E(600,432,'Sagrada Familia','d',x2=615); E(600,358,'Virgen de Valsordo','d',x2=615); 
    E(588,300,'Zamora','d',x2=598,y2=308); E(870,470,'Luis Valero','d'); E(870,415,'Avenida de la Inmaculada','d'); E(870,350,'Cozuelo','d')
    E(322,265,'Paseo de la|Encarnación','b',dx=-14); E(250,265,'Centro de|Formación','a'); E(165,265,'José|Mayoral','b'); E(110,195,'Arroyo Vacas','d'); 
    E(720,250,'Carretera del|Cementerio','a'); E(860,250,'Parque|Bomberos','a'); E(970,250,'Río|Pisuerga','b'); E(1075,250,'Vivero de|Empresas','a')
    # nordeste
    S=lambda x,y,n,lo=-1,**q:E(round(x+lo*k),round(y+lo*k),n,'d',x2=round(x+2*k),y2=round(y+2*k),dy=18,dx=3,**q)
    S(1340,600,'Estación de Autobuses|Carretera de Valladolid',b=False); S(1430,510,'Avenida|Juan Carlos I',0); S(1510,430,'Puerto del Pico',0); S(1590,350,'La Alondra|Las Hervencias',0); S(1670,270,'Hospital N.ª S.ª|de Sonsoles',b=True); S(1745,195,'Ciudad de Ávila|Teresa de Calcuta')
    for y,n in ((500,'Campo Azálvaro'),(440,'Castilla y León'),(380,'Vereda del Esquileo'),(320,'Cáceres')): E(1340,y,n,'i')
    E(1400,140,'Urgencias|Hospital','b'); E(1540,140,'Patrimonio de|la Humanidad','b'); E(1665,140,'Cordel de las|Moruchas','a')
    for x,n in ((1365,'José Luis|Aranguren'),(1490,'Eduardo|Ruiz Ayúcar'),(1625,'Cantero|Juan Aguirre'),(1755,'Málaga|Bélgica'),(1885,'Carretera|del Espinar')): E(x,700,n,'b')
    E(1990,600,'Países Bajos','d'); E(1990,460,'Antonio Veredas|Teresa de Calcuta','d'); E(1990,300,'Gloria Fuertes','d')
    # sur
    E(460,1270,'Sancti Spiritu','d'); E(405,1325,'Plaza de Toros','i'); E(400,1385,'Padilla','i'); E(400,1440,'Maceros','i'); E(500,1500,'Polideportivo|Carlos Sastre','i',dy=46,dx=20)
    for x,n in ((590,'Ana de San|Bartolomé'),(700,'Derechos|Humanos'),(808,'Caléndula'),(925,'Magnolia')): E(x,1460,n,'a')
    for x,n in ((570,'El Cobijo'),(675,'Calvo|Sotelo'),(785,'Carretera|de Sonsoles'),(915,'Residencia|Decanos')): E(x,1540,n,'b')
    E(985,1525,'Madreperla','d',dy=26); E(1010,1500,'Gardenia','a',dx=38); E(1110,1500,'Siempreviva','b',dx=22); E(1220,1500,'Puente de la|Sanguijuela','a'); E(1255,1575,'Don Jesús|Jiménez','b',dx=-18); E(1360,1580,'Joaquín|Rodrigo','b'); E(1460,1580,'Víctimas del|Terrorismo','b',dx=26)
    # cajas
    p.caja(1240,695,120,110,'Puente|de la|Estación',23); p.caja(420,680,120,84,'San|Vicente',27); p.caja(500,262,250,62,'Camino Viejo|del Cementerio',23); p.caja(1810,140,140,84,'Escuela de|Policía',26); p.caja(125,1080,130,70,'San|Nicolás',27); p.caja(110,110,170,66,'Centro|Universitario',24); p.caja(1200,250,120,50,'El Pinar',26); p.caja(1500,1500,130,50,'Igualdad',26)
    for l,x,y in (('2',220,110),('4',1290,250),('1',1910,96),('3',1954,96),('4',1998,96),('5',2042,96),('6',2086,96),('1',40,1030),('3',40,985)[:0] or ('5',40,985),('3',40,940),('6',1595,1500),('2',965,1085)): p.num(l,x,y)
    p.num('11',60,1320); p.txt(94,1316,'Aldea del',21); p.txt(94,1339,'Rey Niño',21)
    # leyenda
    y0=1330; p.txt(1650,y0-50,'Ávilabus',46,w=900)
    for i,(l,n) in enumerate((('1','San Nicolás – Escuela de Policía'),('2','C. Universitario – H. Provincial'),('3','Circular, por el norte hacia San Nicolás'),('4','El Pinar – Escuela de Policía'),('5','Circular, por el sur hacia San Nicolás'),('6','Igualdad – Escuela de Policía'))): p.num(l,1672,y0+i*50,.9); p.txt(1708,y0+8+i*50,n,24,w=700)
    p.txt(1652,y0+312,'La 2, solo laborables. Flecha: un solo sentido.',20,w=700)
    falta=sorted({q['n'] for q in RED['paradas'] if q['id'] not in p.puestas and any(q['id'] in r['st'] for r in RED['rutas'] if r['l']!='11')}); print('paradas sin dibujar:',falta or 'ninguna')
    return p.svg()
if __name__ == '__main__':
    s = hace(); open(os.path.join(AQUI, 'plano.svg'), 'w').write(s); print(len(s) // 1024, 'KB')
