// Buscador de sitios: por nombre o por tipo («farmacia», «museo»), sin tildes y con alguna errata. Funciona sin conexión.
export const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// tipos de OpenStreetMap: [cómo se enseña, otras palabras con las que se busca, tipos…]
const T = [
  ['Bar', 'taberna cerveceria tapas pub copas cafe cafeteria', 'bar', 'pub', 'biergarten'], ['Cafetería', 'cafe bar desayunar', 'cafe', 'internet_cafe'], ['Restaurante', 'comer cenar meson asador bar', 'restaurant'], ['Comida rápida', 'hamburgueseria pizzeria kebab', 'fast_food'], ['Heladería', 'helados', 'ice_cream'], ['Discoteca', 'copas', 'nightclub'],
  ['Farmacia', 'medicinas botica', 'pharmacy'], ['Centro de salud o clínica', 'medico medica ambulatorio consultorio', 'clinic', 'doctors', 'centre'], ['Hospital', 'urgencias medico', 'hospital'], ['Dentista', 'odontologo clinica dental', 'dentist'], ['Fisioterapia', 'fisio fisioterapeuta', 'physiotherapist', 'rehabilitation'], ['Óptica', 'gafas optico', 'optician'], ['Audífonos', 'oido', 'hearing_aids'], ['Veterinario', 'clinica veterinaria', 'veterinary'],
  ['Supermercado', 'super compra', 'supermarket', 'convenience'], ['Panadería', 'pan', 'bakery'], ['Pastelería', 'dulces yemas confiteria', 'pastry', 'confectionery'], ['Alimentación', 'comida tienda', 'deli', 'greengrocer', 'butcher', 'farm', 'seafood', 'cheese'], ['Mercado', 'plaza de abastos', 'marketplace'],
  ['Ropa', 'tienda moda', 'clothes', 'bag', 'fashion_accessories', 'jewelry', 'watches', 'fabric', 'sewing', 'tailor'], ['Zapatería', 'zapatos tienda', 'shoes', 'shoe_repair', 'shoemaker'], ['Peluquería', 'barberia pelo', 'hairdresser'], ['Estética', 'belleza unas', 'beauty', 'cosmetics', 'massage', 'tattoo'], ['Librería', 'libros', 'books'], ['Papelería', 'copias fotocopias', 'stationery', 'copyshop'], ['Kiosco', 'quiosco prensa loteria', 'kiosk', 'newsagent', 'lottery'], ['Estanco', 'tabaco', 'tobacco'], ['Ferretería', 'bricolaje', 'hardware', 'doityourself', 'trade', 'locksmith'], ['Regalos', 'recuerdos souvenir tienda', 'gift', 'toys', 'variety_store'], ['Informática y telefonía', 'movil ordenador tienda', 'computer', 'electronics', 'electrical', 'hifi', 'mobile_phone', 'mobile_phone_accessories', 'telecommunication', 'video_games'], ['Deportes', 'tienda', 'sports', 'outdoor', 'bicycle'], ['Muebles', 'colchones tienda', 'furniture', 'bed'], ['Lavandería', 'tintoreria', 'laundry', 'dry_cleaning'],
  ['Banco', 'caja cajero oficina', 'bank'], ['Cajero', 'banco dinero efectivo', 'atm'], ['Correos', 'paquetes cartas', 'post_office'], ['Buzón', 'cartas correos', 'post_box'], ['Policía', 'comisaria', 'police'], ['Bomberos', '', 'fire_station'], ['Ayuntamiento', '', 'townhall'], ['Administración', 'oficina publica', 'government', 'courthouse', 'employment_agency'], ['Oficina', 'empresa', 'insurance', 'estate_agent', 'lawyer', 'tax_advisor', 'consulting', 'company', 'it', 'architect'], ['Asociación', '', 'association', 'ngo', 'foundation', 'social_facility', 'social_centre'], ['Tanatorio', 'funeraria', 'funeral_directors'], ['Seguros', 'aseguradora', 'x_seguros'], ['Inmobiliaria', 'pisos alquiler fincas', 'x_inmobiliaria'], ['Abogado o notario', 'abogada bufete notaria', 'x_abogado'], ['Gestoría', 'asesoria impuestos renta', 'x_gestoria'], ['Residencia', 'mayores ancianos', 'x_residencia'], ['Reformas y averías', 'fontanero electricista calefaccion pintor cristales', 'x_reformas'], ['Psicología', 'psicologo psicologa terapia', 'x_psicologo'], ['Autoescuela', 'carnet conducir', 'x_autoescuela'], ['Academia', 'clases ingles idiomas', 'x_academia'],
  ['Colegio o instituto', 'escuela', 'school', 'kindergarten', 'prep_school', 'language_school', 'driving_school', 'driver_training', 'educational_institution'], ['Universidad', 'facultad campus', 'university', 'college'], ['Escuela de música', 'conservatorio', 'music_school'], ['Biblioteca', 'libros estudiar', 'library'],
  ['Museo', 'exposicion', 'museum', 'gallery'], ['Iglesia', 'parroquia convento monasterio basilica ermita capilla', 'place_of_worship', 'monastery', 'cloister', 'church'], ['Monumento', 'turismo visitar', 'attraction', 'monument', 'memorial', 'manor', 'castle', 'tower', 'city_gate', 'citywalls', 'archaeological_site', 'artwork', 'wayside_cross'], ['Mirador', 'vistas', 'viewpoint'], ['Turismo', 'oficina informacion', 'information'], ['Teatro o sala', 'conciertos auditorio espectaculos', 'theatre', 'arts_centre', 'community_centre', 'events_venue'], ['Cine', 'peliculas', 'cinema'],
  ['Hotel', 'alojamiento dormir hostal', 'hotel', 'hostel', 'guest_house', 'apartment', 'motel', 'dormitory'], ['Autocaravanas', 'camping', 'caravan_site', 'camp_site'], ['Agencia de viajes', '', 'travel_agency'], ['Taquilla', 'entradas', 'ticket'], ['Tienda', '', 'second_hand', 'pet', 'weapons', 'nutrition_supplements', 'energy'],
  ['Parque', 'jardin', 'park', 'garden'], ['Parque infantil', 'columpios ninos', 'playground'], ['Gimnasio', 'gym gim fitness crossfit entrenar pesas pilates yoga deporte', 'fitness_centre'], ['Deporte', 'polideportivo gimnasio pabellon piscina campo padel', 'sports_centre', 'sports_hall', 'stadium', 'golf_course', 'horse_riding'], ['Plaza', '', 'plaza'],
  ['Aparcamiento', 'parking aparcar', 'parking'], ['Gasolinera', 'combustible gasolina', 'fuel'], ['Cargador eléctrico', 'recarga coche', 'charging_station'], ['Taxi', 'parada de taxis', 'taxi'], ['Taller o concesionario', 'coche mecanico', 'car', 'car_repair', 'car_parts', 'tyres', 'car_wash', 'car_rental', 'vehicle_inspection'], ['Estación', 'autobuses tren', 'bus_station', 'station'],
  ['Baños públicos', 'aseos servicios wc', 'toilets'], ['Fuente', 'agua beber', 'drinking_water', 'fountain'], ['Desfibrilador', '', 'defibrillator']
];
const TIPO = new Map(T.flatMap(([n, k, ...o]) => o.map(t => [t, { n, k: plano(n + ' ' + k).split(/\s+/) }])));
export const tipoDe = t => TIPO.get(t)?.n || '';
const VACIAS = new Set(['and', 'cerca', 'por', 'junto', 'zona', 'barrio', 'de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'en', 'a', 'al']);
export const palabras = s => plano(s).split(/[^a-z0-9ñ]+/).filter(Boolean);
const CORTAS = { sta: 'santa', sto: 'santo', avda: 'avenida', av: 'avenida', pza: 'plaza', pl: 'plaza', c: 'calle', ctra: 'carretera', hosp: 'hospital' };
const utiles = q => { const L = palabras(q).map(w => CORTAS[w] || w), U = L.filter(w => !VACIAS.has(w)); return U.length ? U : L; };
// ¿b se escribe como a con una letra de más, de menos, cambiada o bailada (dos, si es larga)?
function parecida(a, b) {
  const tope = a.length > 7 ? 2 : a.length > 3 ? 1 : 0; if (!tope || a[0] !== b[0]) return false; b = b.slice(0, a.length + tope); let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const f = [i]; for (let j = 1; j <= b.length; j++) { f[j] = Math.min(p[j] + 1, f[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) f[j] = Math.min(f[j], p2[j - 2] + 1); } p2 = p; p = f; }
  return Math.min(...p.slice(Math.max(0, a.length - tope))) <= tope;
}

// Barrios, a bulto: [palabras, x, y, radio]. Solo ayudan a encontrar («gimnasio en las hervencias»); no se enseñan ni sitúan nada
const ZONAS = [['hervencias', 600, 1150, 750], ['hervencias', 1200, 600, 600], ['hervencias', 1950, 770, 650], ['san nicolas', -1046, -600, 450], ['san antonio', 300, 230, 400], ['san esteban', -1300, 38, 300], ['santiago', -780, -482, 350], ['san francisco', -180, 350, 300], ['las vacas', -300, -490, 300], ['pradillo', -148, 846, 450], ['san roque', 50, -380, 400], ['centro muralla', -650, -80, 520], ['estacion', 480, 50, 550]].map(([w, ...c]) => [w.split(' '), ...c]);
const zonas = (x, y) => [...new Set(ZONAS.flatMap(([w, a, b, r]) => Math.hypot(x - a, y - b) < r ? w : []))];
export class Buscador {
  // L: [{ p: lugar, n: nombre, otros: más palabras, k: tipo de OpenStreetMap, r: peso (menos, antes) }]
  constructor(L) { this.L = L.map(e => ({ p: e.p, r: e.r, n: palabras(e.n), o: palabras(e.otros || ''), k: TIPO.get(e.k)?.k || [], z: e.p.t === 'sitio' ? [...zonas(e.p.x, e.p.y), ...palabras(e.p.d || '')] : [], largo: e.n.length })); }
  mira(e, U, erratas, deCalle) {
    let s = 0, propio = false, algo = false;
    for (const w of U) {
      const i = e.n.indexOf(w); let v = i >= 0 ? (i ? .4 : 0) : e.n.some(z => z.startsWith(w)) ? .8 : e.o.some(z => z.startsWith(w)) ? 1 : null; if (v != null) propio = true;
      if (v == null && e.k.some(z => z.startsWith(w))) v = 1.6;
      if (v == null && w.length > 2 && e.n.some(z => z.includes(w))) v = 4;
      if (v == null && erratas && (e.n.some(z => parecida(w, z)) || e.k.some(z => parecida(w, z)))) v = 5;
      // la calle o el barrio acompañan a otra palabra; solos no valen
      if (v != null) algo = true; else if (e.z.some(z => z === w || w.length > 3 && z.startsWith(w))) v = 2.2;
      if (v == null) return null; s += v;
    }
    return !algo && !deCalle ? null : { s: s + e.r * .9 + e.largo / 90, propio };
  }
  // devuelve lugares; `dudosa` si solo salen perdonando erratas o quitando el número de la calle
  busca(q, tope = 40) {
    const U = utiles(q); if (!U.length) return []; const da = (u, err, dc) => this.L.map(e => { const m = this.mira(e, u, err, dc); return m && [m.s, e.p]; }).filter(Boolean).sort((a, b) => a[0] - b[0]).slice(0, tope).map(e => e[1]);
    let R = da(U, false); if (!R.length && U.length > 1) R = da(U, false, true); if (R.length) return R; const sin = U.filter(w => !/^\d+[a-z]?$/.test(w)); if (sin.length && sin.length < U.length) { R = da(sin, false).filter(p => p.t === 'calle' || p.k === 'plaza'); if (R.length) return R; }
    R = da(sin.length ? sin : U, true); R.dudosa = R.length > 0; return R;
  }
  // El sitio que se llama así, o nada: todas las palabras, enteras y alguna del nombre propio. Nunca el más parecido.
  // Si puede ser más de uno, tampoco elige: { varios: [lugares] }
  exacto(q, vale = () => true) {
    const U = utiles(q).filter((w, _, A) => !/^\d+[a-z]?$/.test(w) || A.length === 1), C = []; if (!U.length) return { p: null, varios: [] };
    for (const e of this.L) { if (!vale(e.p)) continue; let propias = 0; if (!U.every(w => (e.n.includes(w) || e.o.includes(w)) ? ++propias : e.k.includes(w)) || !propias) continue; C.push({ s: this.mira(e, U, false).s, p: e.p, justo: e.n.every(w => U.includes(w) || VACIAS.has(w) || w === 'avila') }); }
    C.sort((a, b) => b.justo - a.justo || a.s - b.s); if (!C.length) return { p: null, varios: [] };
    const L = C[0].justo ? C.filter(c => c.justo) : C, lejos = L.filter(c => Math.hypot(c.p.x - L[0].p.x, c.p.y - L[0].p.y) > 250 && (c.p.t !== 'calle' || !C[0].justo));
    return lejos.length ? { p: null, varios: [L[0].p, ...lejos.map(c => c.p)].slice(0, 6) } : { p: L[0].p, varios: [] };
  }
}
// «belgica 42», «c/ Bélgica, nº 42» o «42 belgica» → { calle: 'belgica', num: '42' }. Lo que venga detrás (piso, puerta) sobra
const RUIDO = new Set(['numero', 'num', 'n', 'no', 'portal']);
export function direccion(q) {
  const L = palabras(plano(q).replace(/n[ºo°]\.?\s*(?=\d)/g, ' ').replace(/([a-z]{3,})(\d)/g, '$1 $2')), i = L.findIndex((w, j) => /^\d+[a-z]?$/.test(w) && (j || L.length > 1)); if (i < 0) return null;
  const calle = (i ? L.slice(0, i) : L.slice(1)).filter(w => !RUIDO.has(w)).join(' '), letra = i && /^\d+$/.test(L[i]) && /^[a-z]$/.test(L[i + 1] || '') ? L[i + 1] : '';
  return utiles(calle).some(w => w.length > 1) ? { calle, num: L[i], letra } : null;
}
const VIAS = new Set(['calle', 'avenida', 'plaza', 'paseo', 'travesia', 'bajada', 'carretera', 'camino', 'callejon', 'pasaje', 'cuesta', 'glorieta', 'ronda']);
// Los portales de verdad de cada calle. Un número que no está no se calcula: se dice y se enseñan los más cercanos
export class Portales {
  constructor(D) { this.L = Object.entries(D).map(([n, s]) => { const v = s.split(' '), N = new Map(); for (let i = 0; i < v.length; i += 3) N.set(v[i], [+v[i + 1], +v[i + 2]]); return { n, w: palabras(n), N }; }); }
  // «Calle Bélgica 42» → { e: esa calle, num: '42' }; `nombre` escribe así lo que se haya tecleado, si la calle está clara
  parte(n) { const i = n.lastIndexOf(' '), e = this.L.find(e => e.n === n.slice(0, i)); return e ? { e, num: n.slice(i + 1).toLowerCase() } : null; }
  nombre(q) { const d = direccion(q), C = d && this.calles(d.calle); return C?.length && C.justa ? `${C[0].n} ${(d.num + d.letra).toUpperCase()}` : ''; }
  // calles que casan con todas las palabras: enteras; si no hay, a medio escribir; si no, con erratas
  calles(q) {
    const U = utiles(q), tipo = e => U.filter(w => VIAS.has(w) && !e.w.includes(w)).length, da = f => this.L.filter(e => { const R = U.filter(w => !VIAS.has(w) || e.w.includes(w)); return R.some(w => !VIAS.has(w)) && R.every(w => e.w.some(z => f(w, z))); });
    let C = da((w, z) => z === w), dudosa = false; if (!C.length) C = da((w, z) => z.startsWith(w)); if (!C.length) { C = da(parecida); dudosa = true; }
    const sobra = e => e.w.filter(w => !VACIAS.has(w) && !VIAS.has(w) && !U.includes(w)).length, orden = e => tipo(e) * 4 + sobra(e) * 2 + (e.w[0] === 'calle' ? 0 : 1);
    C = C.map(e => [orden(e), e]).sort((a, b) => a[0] - b[0] || a[1].n.length - b[1].n.length).map(e => e[1]); C.dudosa = dudosa; C.justa = C.length && !dudosa && sobra(C[0]) === 0; return C;
  }
  // null si no es una dirección. `si`: ese portal; `no`: los más cercanos cuando falta; `falta`: qué calle no lo tiene
  busca(q) {
    const d = direccion(q); if (!d) return null; let C = this.calles(d.calle); if (!C.length) return null; const { dudosa, justa } = C;
    // «burgos 3» es la calle Burgos: si el nombre está completo, las que solo lo contienen no estorban
    if (justa) C = C.filter(e => e.w.every(w => VACIAS.has(w) || VIAS.has(w) || utiles(d.calle).includes(w)));
    const p = (e, k) => ({ t: 'sitio', k: 'portal', n: `${e.n} ${k.toUpperCase()}`, x: e.N.get(k)[0], y: e.N.get(k)[1] }), si = [];
    for (const e of C) { const k = [d.num + d.letra, d.num].find(k => e.N.has(k)); if (k) si.push(p(e, k)); }
    if (si.length) return { si: si.slice(0, 6), no: [], dudosa, falta: '' };
    const e = C[0], v = parseInt(d.num), K = [...e.N.keys()], mismo = K.filter(k => parseInt(k) === v), sigue = K.filter(k => k.startsWith(d.num) && !mismo.includes(k)).slice(0, 3), cerca = K.filter(k => (parseInt(k) - v) % 2 === 0 && !mismo.includes(k)).sort((a, b) => Math.abs(parseInt(a) - v) - Math.abs(parseInt(b) - v)).slice(0, 3);
    return { si: [], no: [...new Set([...mismo.slice(0, 4), ...cerca, ...sigue])].map(k => p(e, k)), dudosa, falta: e.n, num: d.num };
  }
}
// Coordenadas sueltas o dentro de un enlace largo de Google o Apple Maps: { lat, lon } o null
export function coordenadas(q) { const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(q) || /[@=:(\s](-?\d{1,2}\.\d{3,})\s*(?:,|%2C|\s)\s*(-?\d{1,3}\.\d{3,})/i.exec(' ' + q); return m ? { lat: +m[1], lon: +m[2] } : null; }
// ¿lo que ha devuelto un buscador de fuera se llama de verdad como lo que se pidió?
export const seLlama = (q, nombre) => { const N = palabras(nombre); return utiles(q).every(w => /^\d+[a-z]?$/.test(w) || w === 'avila' || N.includes(w)); };
