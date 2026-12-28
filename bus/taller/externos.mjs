// Hace externos.json: los sitios de Overture Maps que no estaban ya, con su tipo y puestos en su portal cuando la dirección es buena.
// Uso: node bus/taller/externos.mjs <carpeta de descargas>   (después de externos.py)
// externos.json: { version, L: [[nombre, x, y, tipo, calle]] }, en metros del mapa.
import fs from 'node:fs';
import { Portales, palabras, plano, tipoDe } from '../lugares.js';
const AQUI = new URL('..', import.meta.url).pathname, J = f => JSON.parse(fs.readFileSync(f)), M = J(AQUI + 'mapa.json'), P = new Portales(J(AQUI + 'portales.json')), { version, L } = J(process.argv[2] + '/externos.json');
// de la clasificación de Overture a los tipos del buscador; el primero que casa. null: no se quiere
const TIPO = [
  [/^geographic|land_feature|corporate_or_business_office|b2b_|agricultur|advertising|web_design|graphic_design|marketing|media_service|business_consult|engineering|event_or_party|environmental/, null],
  [/^gym|^fitness_(studio|trainer)|gymnastics|crossfit|martial_arts|pilates|yoga|boxing/, 'fitness_centre'], [/^sports?_(or|and|court|field|complex|team)|stadium|golf|skate|swimming|court$|fitness/, 'sports_centre'],
  [/pharmacy|drug_store|pharmaceutical/, 'pharmacy'], [/dent(al|ist)|orthodont/, 'dentist'], [/physical_therapy|physio|chiropract/, 'physiotherapist'], [/hearing/, 'hearing_aids'], [/optic|eyewear|optometr/, 'optician'], [/veterinar/, 'veterinary'], [/psycho|counsel|mental/, 'x_psicologo'], [/hospital|emergency_room/, 'hospital'], [/^health_care|health_and_medical|clinic|doctor|medical/, 'clinic'],
  [/fast_food|burger|pizz|kebab|sandwich/, 'fast_food'], [/ice_cream|frozen_dessert/, 'ice_cream'], [/coffee|cafe|tea_room/, 'cafe'], [/dance_club/, 'nightclub'], [/^bar$|_bar$|^pub$|brewery|winery|nightlife|lounge/, 'bar'], [/restaurant|diner|food_service|caterer/, 'restaurant'],
  [/convenience|grocery|supermarket/, 'supermarket'], [/baker/, 'bakery'], [/dessert|pastry|candy|chocolate|confection/, 'pastry'], [/butcher|fishmonger|seafood_market|delicatessen|fruit|specialty_food|food_or_beverage|cheese|wine|liquor/, 'deli'],
  [/hair|barber/, 'hairdresser'], [/beauty|spa(\/|$)|nail|tattoo|massage|skin_care|cosmetic|wellness/, 'beauty'], [/shoe/, 'shoes'], [/jewel|watch|cloth|fashion|apparel|bag|lingerie|bridal/, 'clothes'], [/pet_/, 'pet'],
  [/furniture|mattress|home_goods|home_decor|kitchen_and_bath|lighting|curtain/, 'furniture'], [/hardware|home_improvement|paint_store|building_supply|locksmith/, 'hardware'], [/mobile_phone|electronic|computer|telecommunic|it_service|video_game/, 'electronics'], [/book/, 'books'], [/stationery|printing|office_supply|copy/, 'copyshop'], [/toy|gift|souvenir|variety|flower|florist|department_store|bazaar|antique/, 'gift'], [/lottery|newsstand/, 'lottery'], [/tobacco|vape/, 'tobacco'], [/bicycle|outdoor_gear/, 'sports'], [/laundr|dry_clean|sewing/, 'laundry'],
  [/insurance/, 'x_seguros'], [/gas_station|fueling/, 'fuel'], [/charging/, 'charging_station'], [/parking/, 'parking'], [/taxi/, 'taxi'], [/car_wash|car_rental|automotive|auto_|tire|motorcycle|car_dealer|vehicle|auto(\/|$)/, 'car_repair'], [/train_station|bus_station/, 'station'],
  [/atm$/, 'atm'], [/^bank|credit_union/, 'bank'], [/post_office|courier|package_locker|shipping|delivery_service/, 'post_office'], [/real_estate|property_manag/, 'x_inmobiliaria'], [/attorney|legal|notary|law/, 'x_abogado'], [/tax_service|accountant|financial_service|bookkeep/, 'x_gestoria'], [/funeral|cemetery/, 'funeral_directors'], [/travel_(agency|service)|tour_/, 'travel_agency'],
  [/retirement|senior|assisted_living/, 'x_residencia'], [/electrician|plumb|hvac|contractor|carpenter|painting|home_service|home_clean|construction|masonry|glass/, 'x_reformas'], [/architect|interior/, 'architect'],
  [/driving_school/, 'x_autoescuela'], [/language_school|tutoring|vocational|art_school|specialty_school|educational_service/, 'x_academia'], [/music_school|dance_school/, 'music_school'], [/library/, 'library'], [/college|university/, 'university'], [/day_care|preschool|kindergarten|school/, 'school'],
  [/museum|gallery/, 'museum'], [/movie/, 'cinema'], [/theat|music_venue|auditorium|event_venue|performing/, 'theatre'], [/worship|church|religio/, 'place_of_worship'], [/monument|landmark|historic|sculpture|castle|attraction/, 'attraction'], [/park$|garden$|playground/, 'park'], [/hotel|lodging|hostel|bed_and|cottage|country_house|rental_home|resort/, 'hotel'], [/rv_park|campground/, 'camp_site'],
  [/police/, 'police'], [/fire_dep/, 'fire_station'], [/town_hall|government|civic|public_service|employment/, 'government'], [/social|community|non_profit|charity|association|organization/, 'association'], [/^shopping|store|shop/, 'variety_store']];
// «servicios/seguros/seguro de coche»: manda lo más concreto que se reconozca, de derecha a izquierda; lo no deseado, en cualquier nivel
const tipo = c => { if (!c || TIPO[0][0].test(c)) return null; for (const p of c.split('/').reverse()) { const r = TIPO.slice(1).find(([e]) => e.test(p)); if (r) return r[1]; } return null; };
// cerrados que Overture todavía da por abiertos. Mercadona se mudó de aquí a Jorge Ruiz de Santayana (avilared.com)
const CERRADOS = [['Mercadona', 'Juan Carlos I, 29']];
// palabras que no distinguen un sitio de otro
const RELLENO = new Set('avila en el la los las de del y e s l sl sa sll slu cb and calle tu bar cafe restaurante hotel farmacia supermercado cafeteria clinica centro tienda peluqueria taller talleres banco'.split(' '));
const propias = n => { const w = palabras(n).filter(w => !RELLENO.has(w)); return w.length ? w : palabras(n); };
const mismo = (a, b) => { const [c, l] = a.length <= b.length ? [a, b] : [b, a]; return c.every(w => l.includes(w)) || c.join('') === l.join(''); };
const ya = M.sitios.map(([n, x, y, k]) => ({ w: propias(n), x, y, k })), S = [], cuenta = { cerrados: 0, dudosos: 0, sinTipo: 0, repetidos: 0, enPortal: 0 };
for (const s of [...L].sort((a, b) => b.f - a.f)) {
  if (s.cerrado || CERRADOS.some(([n, d]) => s.n === n && s.d.includes(d))) { cuenta.cerrados++; continue; }
  const k = tipo(s.c); if (!k) { cuenta.sinTipo++; continue; }
  const n = s.n.replace(/\s+/g, ' ').trim().slice(0, 60), w = propias(n);
  // Solo del registro de empresas y sin más pruebas: puede ser la casa de alguien (los gimnasios no: ahí entra gente). Los profesionales con nombre de persona, tampoco
  const registro = s.de.length === 1 && s.de[0] === 'BrightQuery', oficio = /^x_(abogado|gestoria|psicologo|reformas|inmobiliaria|seguros)|architect|clinic/.test(k);
  if (s.f < .5 || registro && !/^(fitness|sports)_centre$/.test(k) || oficio && !/abogad|asesor|gestor|notar|despacho|bufete|jur[ií]d|legal|cl[ií]nic|centro|m[eé]dic|psico|estudio|segur|inmobil|reform|instal|electric|font|calefac|pint|cristal|construc|carpint|arquitect|mapfre|allianz|axa|generali|\bs\.?l|podolog|logop|salud|hogar|casa|fincas/i.test(n)) { cuenta.dudosos++; continue; }
  let x = (s.lon - M.lon) * M.kx, y = (s.lat - M.lat) * 110540; const lejos = Math.hypot(x, y) > 9000, dir = plano(s.d).replace(/\b\d{5}\b.*/, ' ').replace(/\bcdad\b/g, 'ciudad').replace(/\b(?:local|lc|nave|bajo|piso|km|loc)\b.*/, ' ').replace(/^(\d+[a-z]?) +(\D+)$/, '$2 $1').replace(/\bpol(igono)?\.?( ind(ustrial)?\.?)?( las)? hervencias\b/g, ' '), b = /\d/.test(dir) && P.busca(dir), calle = P.calles(dir.replace(/\d.*/, ''))[0];
  if (b?.si?.length === 1 && !b.dudosa) { x = b.si[0].x; y = b.si[0].y; cuenta.enPortal++; } else if (lejos) continue;
  if ([...ya, ...S].some(q => Math.hypot(q.x - x, q.y - y) < (q.k === k ? 220 : 60) && mismo(q.w, w))) { cuenta.repetidos++; continue; }
  S.push({ n, x: Math.round(x), y: Math.round(y), k, w, d: b?.si?.length === 1 && !b.dudosa ? b.si[0].n : /\d/.test(s.d) && !/s\/n/i.test(s.d) ? s.d.replace(/,?\s*\b\d{5}\b.*/, '').replace(/^C\. del, /, '').trim().slice(0, 45) : '' });
}
const sin = [...new Set(S.map(s => s.k))].filter(k => !tipoDe(k)); if (sin.length) throw new Error('tipos sin nombre en lugares.js: ' + sin);
fs.writeFileSync(AQUI + 'externos.json', JSON.stringify({ version, L: S.map(s => [s.n, s.x, s.y, s.k, s.d]) }));
console.log(S.length, 'sitios nuevos', cuenta, (fs.statSync(AQUI + 'externos.json').size / 1024 | 0) + ' KB'); const c = {}; S.forEach(s => c[tipoDe(s.k)] = (c[tipoDe(s.k)] || 0) + 1); console.log(c);
