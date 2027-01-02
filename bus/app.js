import { dst } from './destinos.js';
import * as CMP from './comparador.js';
import * as RG from './rutas-guardadas.js';
import { alertasRuta, htmlAvisos } from './avisos-ruta.js';
import { creaDiario } from './diario.js';
import { mejorRuta } from './recalcula.js';
import { voy, deArchivo, deClave, alAbrir, agenda } from './voyager.js';
import * as JUL from './julian.js';
import { Pie, Red, SUAVE, cuestan, planifica, planCita, accesos, fiabilidad, esperaMax, reparto, iso, tipoDia, PASO } from './motor.js';
import { Mapa, tinta } from './mapa.js';
import { vivo, llegadas, antenas, aplica, posiciones, horarioDia } from './vivo.js';
import { FLOTA, MODELO, modeloDe } from './flota.js';
import * as SON from './sonido.js';
import { tabla, mueve as mueveP } from './plano.js';
import { guia, situa, flecha, frase, metros } from './andar.js';
import { Buscador, Portales, direccion, plano, tipoDe, seLlama, coordenadas } from './lugares.js';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), cont = $('cont');
const hm = t => { t = Math.round(t); const d = t >= 1440 ? ' (+1)' : ''; t = ((t % 1440) + 1440) % 1440; return String(t / 60 | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0') + d; };
const SV = { pie: '<svg viewBox="0 0 24 24"><circle cx="13.5" cy="4" r="2.3"/><path d="M12 7.2 8 9.4l-.8 4 1.8.4.6-2.8 1.5-.8-1.3 5.3-3 5 1.8 1.2 3.3-5.4.7-2.2 2.2 2.4.8 5 2-.3-.9-5.9-2.4-2.7.8-3.2 1.2 1.9 3 1 .6-1.7-2.4-.9-1.9-3.2c-.5-.8-1.4-1.3-2.600-1.300z"/></svg>', atras: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', cam: '<svg viewBox="0 0 24 24"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/></svg>', est: f => `<svg viewBox="0 0 24 24"><path ${f ? 'fill="currentColor"' : ''} d="M12 3.6l2.6 5.300 5.800.8-4.200 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800L3.600 9.700l5.800-.8z"/></svg>` };
const [M, D, DP, EX, LD] = await Promise.all([...['mapa.json', 'red.json'].map(f => fetch(f).then(r => r.json())), fetch('portales.json').then(r => r.json()).catch(() => ({})), fetch('externos.json').then(r => r.json()).catch(() => ({ L: [] })), fetch('lado.json').then(r => r.json()).catch(() => ({}))]); M.sitios.push(...EX.L);
const N = new Red(D), P = new Pie(M), mapa = new Mapa($('m2'), M, N); let m3 = null, act = mapa;
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem('tb:' + k)) ?? d; } catch { return d; } }, guarda = (k, v) => { try { localStorage.setItem('tb:' + k, JSON.stringify(v)); } catch {} };
const S = { t: 'ir', desde: null, hasta: null, modo: 'ahora', hora: '10:00', fecha: null, colchon: 10, exig: 1, favs: [], suave: false, ...lee('estado', {}) }; let avisos = { avisos: [], revisado: '' }, medidas = lee('retrasos', {}), res = null, sel = null, yo = null, pide = null, vista = null, marcha = lee('marcha', null);
const salva = () => guarda('estado', { t: S.t, desde: S.desde?.t === 'yo' ? null : S.desde, hasta: S.hasta?.t === 'yo' ? null : S.hasta, modo: S.modo, hora: S.hora, fecha: S.fecha, colchon: S.colchon, exig: S.exig, favs: S.favs, suave: S.suave });
const ahora = () => { const d = new Date(); return { f: iso(d), m: d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 }; }, masDias = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const pdl = (l, g) => `<span class="pdl${g ? ' g' : ''}" style="${cl(l)}">${esc(l)}</span>`, nom = id => esc(N.p[id].n), col = l => N.linea[l].col, cl = l => `--c:${col(l)};--ct:${tinta(col(l))}`;
const di = t => { const e = $('tostada'); e.textContent = t; e.classList.add('si'); clearTimeout(di.t); di.t = setTimeout(() => e.classList.remove('si'), 3600); };
const dec = m => m < 1 ? 'ya' : m < 60 ? Math.round(m) + ' min' : hm(ahora().m + m), dia = f => { const h = ahora().f; return f === h ? 'hoy' : f === masDias(h, 1) ? 'mañana' : new Date(f + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }); };

// ————— avisos: cortan paradas o líneas del cálculo mientras están vigentes —————
const vigente = (a, f, t) => { if (a.desde && f < a.desde) return false; if (a.hasta && f > a.hasta) return false; if (a.horas && t != null) { const [x, y] = a.horas.split('-').map(h => +h.slice(0, 2) * 60 + +h.slice(3, 5)); if (t < x - 10 || t > y + 10) return false; } return true; };
const corteDe = (f, t) => { const X = new Set(), L = new Set(); for (const a of avisos.avisos) if (vigente(a, f, t)) { for (const s of a.sinServicio || []) X.add(s.linea + '|' + (s.sentido || '') + '|' + s.parada); for (const l of a.suspendidas || []) L.add(l); } return (r, s) => L.has(r.l) || X.has(r.l + '||' + s) || X.has(r.l + '|' + r.s + '|' + s); };
async function traeAvisos() { try { const j = await (await fetch('avisos.json?' + Date.now(), { cache: 'no-store' })).json(); if (Array.isArray(j.avisos)) avisos = j; } catch {} const { f, m } = ahora(), V = avisos.avisos.filter(a => vigente(a, f) && a.tipo !== 'info'); $('navi').hidden = !V.length; mapa.capas.cortadas = new Set(V.filter(a => vigente(a, f, m)).flatMap(a => (a.sinServicio || []).map(s => s.parada))); act.pinta(); if (S.t === 'avisos' || (S.t === 'ir' && (res || marcha))) pinta(); }

// ————— lugares —————
const GR = (() => { const G = new Map(); for (const p of N.paradas) { const k = plano(p.n), l = G.get(k) || []; const g = l.find(q => Math.hypot(q.x - p.x, q.y - p.y) < 260); if (g) { g.ids.push(p.id); g.x = g.ids.reduce((s, i) => s + N.p[i].x, 0) / g.ids.length; g.y = g.ids.reduce((s, i) => s + N.p[i].y, 0) / g.ids.length; } else l.push({ t: 'parada', n: p.n, ids: [p.id], x: p.x, y: p.y }); G.set(k, l); } return [...G.values()].flat(); })();
const ALIAS = { RENFE: 'estacion de tren trenes', 'Estación de Autobuses': 'bus alsa madrid', 'Hospital Nuestra Señora de Sonsoles': 'urgencias hospital nuevo', 'Centro de Recepción de Visitantes': 'turismo oficina avilabus', 'San Vicente': 'muralla basilica centro', 'Puente Adaja': 'cuatro postes', 'Centro Universitario': 'cites uned canteros' };
const CAL = new Map(); for (const w of M.w) { const n = M.nm[w[2]]; if (!n) continue; let l = 0; for (let i = 4; i < w.length; i++) l += Math.hypot(M.n[2 * w[i]] - M.n[2 * w[i - 1]], M.n[2 * w[i] + 1] - M.n[2 * w[i - 1] + 1]); const k = w[3 + ((w.length - 3) >> 1)]; if (!(CAL.get(n)?.l >= l)) CAL.set(n, { t: 'calle', n, l, x: M.n[2 * k] / 10, y: M.n[2 * k + 1] / 10 }); }
// calles que solo conocen los portales (peatonales, sobre todo): se enseñan por el portal de en medio
let POR = new Portales(DP); { const hay = new Set([...CAL.keys(), ...M.sitios.map(s => s[0]), ...GR.map(p => p.n)].map(plano)); for (const e of POR.L) if (!hay.has(plano(e.n))) { const v = [...e.N.values()], [x, y] = v[v.length >> 1]; CAL.set(e.n, { t: 'calle', n: e.n, l: 0, x, y }); } }
const MENOS = new Set(['post_box', 'parking', 'drinking_water', 'playground', 'atm', 'defibrillator', 'toilets']);
// Lo que corriges tú, solo en este aparato: { id, n, x, y, k, de: [nombre, x, y] del mapa o null si lo has añadido, quita: ya no existe }
let COR = lee('correcciones', []), SIT = [], BUS; const esDe = (c, [n, x, y]) => c.de && c.de[0] === n && c.de[1] === x && c.de[2] === y;
function ponCOR() {
  SIT = M.sitios.filter(s => !COR.some(c => esDe(c, s))).map(([n, x, y, k, d]) => ({ t: 'sitio', n, x, y, k, d })); POR = new Portales(DP);
  for (const c of COR) { const v = c.k === 'portal' && POR.parte(c.n); if (v) { if (c.quita) v.e.N.delete(v.num); else v.e.N.set(v.num, [c.x, c.y]); } else if (!c.quita) SIT.push({ t: 'sitio', n: c.n, x: c.x, y: c.y, k: c.k, cor: c.id }); }
  BUS = new Buscador([...GR.map(p => ({ p, n: p.n, otros: ALIAS[p.n], r: 0 })), ...SIT.map(p => ({ p, n: p.n, k: p.k, r: p.cor ? .5 : MENOS.has(p.k) ? 1.8 : 1 })), ...[...CAL.values()].map(p => ({ p, n: p.n, r: 2 }))]);
}
ponCOR(); const corDe = p => COR.find(c => !c.quita && (p.cor === c.id || c.n === p.n && Math.hypot(c.x - p.x, c.y - p.y) < 1)), encuentra = q => {
  const pc = coordenadas(q); if (pc) { const p = aXY(pc), L = Math.hypot(p.x, p.y) < 9000 ? [puntoEn(p.x, p.y)] : []; if (!L.length) L.nota = 'Eso está fuera de Ávila.'; return L; }
  const d = POR.busca(q), R = BUS.busca(q); if (!d || d.dudosa && (z => z.length && !z.dudosa)(BUS.busca(direccion(q).calle))) { const w = direccion(q); if (w && R.length && !R.dudosa && R.every(p => (p.t === 'calle' || p.k === 'plaza') && !plano(p.n).includes(w.num))) R.nota = 'No tengo sus números:'; return R; } const calles = R.filter(p => p.t === 'calle'), L = [...d.si, ...d.no, ...(d.si.length ? R.filter(p => p.t !== 'calle') : calles).filter(p => plano(p.n).includes(direccion(q).num) || p.t === 'calle')];
  L.portal = d.si.length === 1 && !d.dudosa; L.nota = d.falta ? `No tengo el ${d.num}. Los más cercanos:` : d.dudosa ? 'Lo más parecido:' : ''; return L; };
const lin = p => p.t === 'parada' ? [...new Set(p.ids.flatMap(i => N.lineasDe(i)))].sort((a, b) => a - b) : [];
const filaLugar = (p, i) => `<button class="fi" data-l="${i}"><span class="ic">${{ parada: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="13" rx="2.500"/><path d="M5 11h14M8 20v-3M16 20v-3"/></svg>', calle: '<svg viewBox="0 0 24 24"><path d="M8 4 5 20M16 4l3 16M12 5v2M12 11v2M12 17v2"/></svg>' }[p.t] || '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.300 7-11.500A7 7 0 0 0 5 9.500C5 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.200"/></svg>'}</span><span><b>${esc(p.n)}</b>${p.t === 'parada' ? `<span class="pds">${lin(p).map(l => pdl(l)).join('')}</span>` : `<span class="s">${{ calle: 'Mitad de la calle', sitio: p.k === 'portal' ? corDe(p) ? 'Portal, tuyo' : 'Portal' : esc([p.cor ? 'Tuyo' : p.ap ? 'Aproximado' : plano(p.n).startsWith(plano(tipoDe(p.k))) ? '' : tipoDe(p.k), p.d || P.calle(p.x, p.y)].filter(Boolean).join(', ')), yo: '', mapa: '' }[p.t] || ''}</span>`}</span><span></span></button>`;
// tus sitios de Voyager que caen a mano de alguna parada
let VO = []; const calleDe = q => { const d = POR.busca(q.split(',').slice(0, 2).join(' ')); if (d?.si.length === 1 && !d.dudosa) return aLL(d.si[0].x, d.si[0].y); const t = plano(q.split(',')[0]).replace(/^(calle|c\.?|avenida|avda\.?|av\.?|paseo|plaza|pza\.?)\s+/, '').replace(/^(de|del|de la|de los)\s+/, '').replace(/\s*\d+\w?$/, '').trim(), c = t && BUS.exacto(t, p => p.t === 'calle' || p.k === 'plaza').p; return c ? { lat: M.lat + c.y / M.ky, lon: M.lon + c.x / M.kx } : null; };
const aXY = q => q.lat == null ? null : { x: (q.lon - M.lon) * M.kx, y: (q.lat - M.lat) * M.ky }, aLL = (x, y) => ({ lat: M.lat + y / M.ky, lon: M.lon + x / M.kx });
const llega = q => { const p = aXY(q); return !!p && Math.min(...N.paradas.map(t => Math.hypot(t.x - p.x, t.y - p.y))) < 1500; };
const ponVO = () => { VO = dst.L.filter(llega).map(q => ({ t: 'sitio', v: q.id, n: q.n, ...aXY(q) })); }; dst.migra(voy.d?.L); ponVO();
const traeVO = async f => { const L = await f(); if (L) { dst.funde(L); ponVO(); if (S.t === 'ir' && !vista && !res && !marcha) pinta(); } return L; };
const puntoEn = (x, y) => { let m = null; for (const s of SIT) { const d = Math.hypot(s.x - x, s.y - y); if (d < 24 && (!m || d < m.d)) m = { d, n: s.n, s }; } return { t: 'punto', sitio: m?.s, n: m?.n || P.calle(x, y) || 'Punto del mapa', x, y }; };
// tus últimos destinos, a un toque
let REC = lee('recientes', []); const recuerda = p => { if (p.t === 'yo') return; const { t, n, x, y, ids, k } = p; REC = [{ t, n, x, y, ids, k }, ...REC.filter(q => q.n !== n)].slice(0, 6); guarda('recientes', REC); };
const deParada = p => ({ t: 'parada', n: p.n, ids: [p.id], x: p.x, y: p.y });
let lista = []; const JQ = { n: 0, r: null };
const filaJul = q => `<button class="fi jq" data-jq="1"><img src="${JUL.cara}" alt=""><span><b>Preguntar a JuLIÁn</b><span class="s">«${esc(q)}»</span></span><span></span></button>`;
// más buscadores: Photon y Nominatim, los dos sobre OpenStreetMap y al día. Solo se les manda lo escrito y solo valen sitios de Ávila
const FUERA = { q: '', n: 0, va: false, L: null }, trae = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw 0; return await r.json(); } finally { clearTimeout(t); } };
async function buscaFuera(q) {
  const n = ++FUERA.n; Object.assign(FUERA, { q, va: true, L: null }); pintaBusca(); const caja = '-4.77,40.61,-4.60,40.70', e = encodeURIComponent(q.replace(/,?\s*[áa]vila\s*$/i, ''));
  const R = await Promise.allSettled([trae(`https://photon.komoot.io/api/?limit=12&lat=${M.lat}&lon=${M.lon}&bbox=${caja}&q=${e}`).then(j => j.features.map(f => ({ n: f.properties.name || [f.properties.street, f.properties.housenumber].filter(Boolean).join(' '), k: f.properties.osm_value, d: [f.properties.street, f.properties.housenumber].filter(Boolean).join(' '), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] }))),
    trae(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=10&countrycodes=es&bounded=1&viewbox=${caja}&q=${e}`).then(j => j.map(f => ({ n: f.name || [f.address?.road, f.address?.house_number].filter(Boolean).join(' '), k: f.type, d: [f.address?.road, f.address?.house_number].filter(Boolean).join(' '), lon: +f.lon, lat: +f.lat })))]);
  if (n !== FUERA.n) return; const L = []; for (const f of R.flatMap(r => r.value || [])) { const p = aXY(f); if (!f.n || !isFinite(p.x) || Math.hypot(p.x, p.y) > 9000 || L.some(o => plano(o.n) === plano(f.n) && Math.hypot(o.x - p.x, o.y - p.y) < 150)) continue; L.push({ t: 'sitio', n: f.n, k: f.k, d: f.d === f.n ? '' : f.d, x: Math.round(p.x), y: Math.round(p.y) }); }
  Object.assign(FUERA, { va: false, L: L.slice(0, 12), mal: R.every(r => r.status === 'rejected') }); if (pide) pintaBusca();
}
const google = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(/vila\b/i.test(q) ? q : q + ', Ávila');
const botonesFuera = q => `<div class="dos" style="margin-top:14px">${FUERA.q === q ? '' : '<button class="bt k" data-fuera="1">Más sitios</button>'}<a class="bt k" href="${esc(google(q))}" target="_blank" rel="noopener">Google Maps</a></div>`;
const filaPon = q => `<button class="fi" data-falta="1"><span class="ic"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></span><span><b>Ponerlo en el mapa</b><span class="s">«${esc(q)}»</span></span><span></span></button>`;
function abreBusca(cual, alElegir) { pide = { cual, alElegir }; $('busca').hidden = false; $('q').value = ''; $('qb').hidden = true; $('q').placeholder = cual === 'desde' ? '¿Desde dónde sales?' : cual === 'hasta' ? '¿A dónde vas?' : cual === 'sitio' ? 'Calle, sitio o parada' : 'Nombre o número de parada'; pintaBusca(); $('q').focus(); pasa(); }
const cierraBusca = () => { JQ.n++; JQ.r = null; $('busca').hidden = true; $('q').blur(); pide = null; };
function pintaBusca() { const q = $('q').value; let L; if (q.trim()) { L = [...VO.filter(p => plano(p.n).includes(plano(q.trim()))), ...encuentra(q)]; if (/^\d+$/.test(q.trim()) && N.p[q.trim()]) { const p = N.p[q.trim()]; L.unshift({ t: 'parada', n: p.n, ids: [p.id], x: p.x, y: p.y }); } if (pide.cual === 'parada') L = L.filter(p => p.t === 'parada'); } else L = [...(pide.cual === 'parada' ? [] : [{ t: 'yo', n: 'Mi ubicación' }, { t: 'mapa', n: 'Elegir en el mapa' }, ...(pide.cual === 'sitio' ? [] : [...REC.filter(q => !VO.some(v => v.n === q.n)).slice(0, 4), ...VO])]), ...S.favs, ...GR.filter(g => lin(g).length > 3).slice(0, 14)]; lista = L; const E = q.trim() && pide.cual !== 'parada' && !VO.some(p => L.includes(p)) ? encuentra(q) : [], dudosa = E.dudosa, nota = E.nota, jul = pide.cual !== 'parada' && INST.web && q.trim().length > 2, jr = JQ.r;
  const qf = q.trim(), fu = pide.cual !== 'parada' && qf.length > 2 && !coordenadas(q), F = fu && FUERA.q === qf ? (FUERA.L || []).filter(p => !L.some(o => plano(o.n) === plano(p.n) && Math.hypot(o.x - p.x, o.y - p.y) < 150)) : []; if (jr?.L) { lista = [...jr.L, ...L]; } lista = [...lista, ...F]; const enlace = /^https?:/i.test(qf) && !L.length; const corte = jr?.L ? jr.L.length : 0, h = lista.map(filaLugar);
  $('ql').innerHTML = (jr ? `<div class="jd"><img src="${JUL.cara}" alt="JuLIÁn"><span>${jr.L ? esc(jr.t) : 'Déjame mirar…'}</span></div>` + h.slice(0, corte).join('') + (corte && h.length > corte ? '<h2>En el mapa</h2>' : '') : '') + (jul && !jr && !L.length ? filaJul(q) : '') + ((nota || dudosa) && L.length ? `<p class="s" style="padding:12px 0 4px">${esc(nota || 'Lo más parecido:')}</p>` : '') + (h.slice(corte, h.length - F.length).join('') || (jr?.L?.length || F.length || fu && FUERA.va ? '' : `<p class="s" style="padding:18px 0">${enlace ? 'Ese enlace no dice dónde es. Pega la dirección.' : 'No lo encuentro. Escribe la calle.'}</p>`)) + (fu && FUERA.q === qf ? FUERA.va ? '<p class="s" style="padding:14px 0">Buscando más…</p>' : F.length ? '<h2>Más sitios</h2>' + h.slice(h.length - F.length).join('') : L.length ? `<p class="s" style="padding:14px 0">${FUERA.mal ? 'Sin conexión.' : 'No hay más.'}</p>` : '' : '') + (jul && !jr && L.length ? filaJul(q) : '') + (pide.cual !== 'parada' && q.trim().length > 2 && (!L.length || dudosa || nota) ? filaPon(q.trim()) : '') + (fu && !enlace ? botonesFuera(qf) : ''); }
async function preguntaJul() { const q = $('q').value.trim(), n = ++JQ.n; if (!q || !pide) return; $('q').blur(); if (!JUL.lista()) { cierraBusca(); di('Primero conecta a JuLIÁn con tu PC'); return abreJul(); } JQ.r = {}; pintaBusca(); $('ql').scrollTop = 0; let t, L = [];
  try { const r = await JUL.busca(q, await ctxJul(q, true)); t = r.porque || 'No lo tengo claro.'; for (const a of r.sitios) { const p = await sitio(a.nombre, a.direccion); if (p && !L.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 40)) L.push(p); } if (r.sitios.length && !L.length) t += ' No lo encuentro en el mapa de Ávila. Dime la calle.'; } catch (e) { t = e.message; }
  if (n !== JQ.n || !pide) return; JQ.r = { t, L }; pintaBusca(); }
$('q').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && pide && pide.cual !== 'parada') { const L = encuentra($('q').value); if (L.portal) { const f = pide; cierraBusca(); return f.alElegir(L[0]); } if (L.nota) return $('q').blur(); }
  if (e.key === 'Enter' && !e.isComposing && pide && pide.cual !== 'parada' && INST.web && $('q').value.trim()) { const q = $('q').value.trim(), L = encuentra(q); if (!L.length || q.split(/\s+/).length > 3) preguntaJul(); else $('q').blur(); } };
$('q').oninput = () => { JQ.n++; JQ.r = null; $('qb').hidden = !$('q').value; FUERA.n++; FUERA.q = ''; FUERA.va = false; pintaBusca(); clearTimeout(FUERA.t); FUERA.t = setTimeout(() => { const q = $('q').value.trim(); if (!pide || pide.cual === 'parada' || q.length < 4 || /^https?:/i.test(q) || coordenadas(q)) return; const L = encuentra(q); if ((!L.length || L.dudosa) && !VO.some(p => plano(p.n).includes(plano(q)))) buscaFuera(q); }, 900); }; $('qx').onclick = cierraBusca; $('qb').onclick = () => { JQ.n++; JQ.r = null; $('q').value = ''; $('qb').hidden = true; pintaBusca(); $('q').focus(); };
$('ql').onclick = async e => { if (e.target.closest('[data-jq]')) return preguntaJul(); if (e.target.closest('[data-fuera]')) return buscaFuera($('q').value.trim()); if (e.target.closest('[data-falta]')) { const q = $('q').value.trim(), n = POR.nombre(q), f = pide; cierraBusca(); return abreCor({ n: n || q[0].toUpperCase() + q.slice(1), k: n ? 'portal' : '', de: null }, f); } const b = e.target.closest('[data-l]'); if (!b) return; let p = lista[b.dataset.l]; const f = pide; cierraBusca(); if (p.t === 'mapa') return abrePunto(null, f.cual, f.alElegir); if (p.t === 'yo') { p = await ubica(); if (!p) return; } f.alElegir(p); };
async function ubica(callado) { if (!navigator.geolocation) return callado || di('Este navegador no da la ubicación'), null; return new Promise(si => navigator.geolocation.getCurrentPosition(g => { const x = (g.coords.longitude - M.lon) * M.kx, y = (g.coords.latitude - M.lat) * M.ky; yo = { x, y, pre: g.coords.accuracy, t: Date.now() }; mapa.capas.yo = yo; act.pinta(); if (Math.hypot(x, y) > 9000 && !callado) di('Estás fuera de Ávila'); si({ t: 'yo', n: 'Mi ubicación', x, y }); }, () => { if (!callado) di('No tengo tu ubicación. Elige una parada o toca el mapa'); si(null); }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 20000 })); }

// ————— cálculo —————
const rep = l => { const m = { ...medidas[l] }; for (const [k, v] of Object.entries(DI.medidas(l))) m[k] = (m[k] || 0) + v; return reparto(m, S.exig); };
// Escaleras mecánicas: cuentan si están abiertas a esa hora, no hay un aviso de avería y no has dicho hoy que no funcionan
const escNo = () => { const h = ahora().f; return Object.entries(lee('escno', {})).filter(([, f]) => f === h).map(([i]) => i); };
const escActivas = (f, t) => { const no = new Set(f === ahora().f ? escNo() : []); for (const a of avisos.avisos) if (vigente(a, f, t)) for (const i of a.escaleras || []) no.add(i); return new Set(P.esc.filter(e => !no.has(e.id) && (e.cierra - e.abre >= 1440 || t >= e.abre && t + 30 <= e.cierra)).map(e => e.id)); };
const yy = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L.at(-1) : L[0] || '', deEsc = I => I.map(i => P.esc.find(e => e.id === i)).filter(Boolean), txtEsc = I => I.length ? `Subes por las ${yy(deEsc(I).map(e => e.n))}.` : '';
const CORTO = { antigua: 'Cuesta Antigua', ajates: 'Ajates', crv: 'CRV' }, escC = I => I.length ? `Escaleras de ${yy(deEsc(I).map(e => CORTO[e.id] || e.n))}`.replace('de CRV', 'del CRV') : '';
const cajaEsc = I => I.length ? `<div class="cons n"><b>${esc(escC(I))}</b>${yy(deEsc(I).map(e => e.cierra - e.abre >= 1440 ? '24 horas' : 'hasta las ' + hm(e.cierra))).replace(/^h/, 'H')}. Puede haber averías.${(res.f !== ahora().f ? [] : deEsc(I)).map(e => `<button class="bt k" data-esc="${e.id}" style="margin-top:10px">Hoy no funcionan${I.length > 1 ? ': ' + esc(CORTO[e.id] || e.n) : ''}</button>`).join('')}</div>` : '';
const accede = (p, alReves) => { const a = accesos(P, N, p.x, p.y, 1100, alReves);
  // A bike stays at this rack. Do not silently substitute a different boarding/
  // alighting stop for the selected intermodal plan. Recalculate times as usual.
  if(p.bikeStop){const stay=String(p.bikeStop),stop=N.p[stay];if(!stop||!a.R.e||a.R.e.d>65)return {...a,L:[]};const g=P.engancha(stop.x,stop.y),m=g&&g.d<=65?P.hasta(a.R,{...stop,g}):Infinity;if(!Number.isFinite(m)||m>1100)return {...a,L:[]};return {...a,L:[[stay,Math.ceil(m/PASO)]]};} if (p.t === 'parada') for (const i of p.ids) { const e = a.L.find(z => z[0] === i); if (e) e[1] = 0; else a.L.push([i, 0]); } return a; };
const alzas = (A, B) => { const R = {}, de = (z, L) => Object.fromEntries(L.map(([s]) => [s, P.subida(z.R, N.p[s])])); return { acc: de(A, A.L), egr: de(B, B.L), tr: (a, b) => { const r = R[a] ||= P.desde(N.p[a].x, N.p[a].y, 900); return isFinite(P.hasta(r, N.p[b])) ? P.subida(r, N.p[b]) : 0; } }; };
// ¿gana ir andando? Con «menos cuestas», también cuenta lo que se sube
const ganaPie = r => { const q = r?.op?.[0], c = m => S.suave ? cuestan(m || 0) : 0; return !!r?.pie && (!q || r.modo !== 'llegar' && r.t + r.pieMin + c(r.pie.sube) <= q.fia.tipica + c(q.sube)); };
// Contextual warnings follow the selected itinerary, not every event in the city.
const memoAvisos = new WeakMap();
function alertasDe(q, contexto = res, desde = -Infinity, guiaViva = null) {
  if (!q) return [];
  const memo = desde === -Infinity && memoAvisos.get(q);
  if (memo && memo.feed === avisos && memo.ctx === contexto) return memo.L;
  const walks = [], add = (x, lo, hi) => { if (x && Number.isFinite(lo) && Number.isFinite(hi) && hi >= lo) walks.push({points:x.P, names:(x.E || []).map(e => e.nom).filter(Boolean),lo,hi}); };
  let Q = q;
  try {
    if (q.andando) {
      const o = contexto?.desde, B = contexto?.B, f = q.f || contexto?.f || ahora().f;
      const lo = Number.isFinite(q.dep) ? q.dep : contexto?.modo === 'llegar' ? contexto.t-contexto.pieMin : contexto?.t ?? ahora().m, hi = Number.isFinite(q.arr) ? q.arr : lo+(contexto?.pieMin || 0);
      Q = { ...q,f,dep:lo,arr:hi,tramos:[] };
      if (B?.R && o) add(P.trazado(B.R,{x:o.x,y:o.y}),lo,hi);
    } else if (q.tramos?.length) {
      const A = q.A || contexto?.A, B = q.B || contexto?.B, a=q.tramos[0], b=q.tramos.at(-1);
      if (q.acc?.[1] && A?.R) add(P.trazado(A.R,N.p[a.a]),q.dep,a.h0);
      if (q.egr?.[1] && B?.R) add(P.trazado(B.R,N.p[b.b]),b.h1,q.arr);
      if (contexto) q.tramos.slice(0,-1).forEach((t,i) => { if (q.tr?.[i]?.m) { const x=N.p[t.b],y=N.p[q.tramos[i+1].a]; if(x&&y)add(P.trazado(P.desde(x.x,x.y,900,false,0),y),t.h1,q.tramos[i+1].h0); } });
    }
    if (guiaViva?.G?.P && Number.isFinite(desde)) {
      const m = Math.max(0,(guiaViva.G.m || 0)-(guiaViva.s || 0))/PASO;
      const G=guiaViva.G, s=guiaViva.s||0, j=Math.max(1,G.A?.findIndex(x=>x>=s)||1);
      const points=G.A?.length&&G.A[j]!=null?[G.P[j-1].map((x,k)=>x+(G.P[j][k]-x)*Math.max(0,Math.min(1,(s-G.A[j-1])/(G.A[j]-G.A[j-1]||1)))),...G.P.slice(j)]:G.P;
      walks.push({ points, names:(G.pasos||[]).slice(Math.max(0,(guiaViva.z?.paso||0)-1)).map(p=>p.calle).filter(Boolean),lo:desde,hi:desde+m });
    }
  } catch {} // No invent a geometric match when route geometry is unavailable.
  const L=alertasRuta(N,M,avisos,Q,{walks,from:desde});
  if (desde===-Infinity) memoAvisos.set(q,{feed:avisos,ctx:contexto,L});
  return L;
}
function alertasMarcha(q) {
  const h=ahora(), f=marcha?.f||h.f, t=h.m+(h.f>f?1440:h.f<f?-1440:0);
  return htmlAvisos(alertasDe(q.andando?{...q,f,dep:t,arr:t+Math.max(0,(GU?.G?.m||0)-(GU?.s||0))/PASO}:q,null,t,GU));
}
async function rutas(Q, sigue = () => true) {
  const h = ahora(); const f = Q.modo === 'ahora' ? h.f : Q.fecha && Q.fecha >= h.f ? Q.fecha : h.f, t = Q.modo === 'ahora' ? Math.floor(h.m) : +Q.hora.slice(0, 2) * 60 + +Q.hora.slice(3, 5);
  P.usa = escActivas(f, t); P.suave = S.suave ? SUAVE : 0; const A = accede(Q.desde), B = accede(Q.hasta, true), origen = { x: Q.desde.x, y: Q.desde.y }, andar = P.hasta(B.R, origen), ids = L => L.map(e => e.id), pieDest = s => Math.ceil(P.hasta(B.R, N.p[s]) / PASO);
  if (f === h.f && Math.abs(t - h.m) < 90 && vivo.estado !== 'no') { const cer = [...A.L].sort((a, b) => a[1] - b[1]).slice(0, 5).map(z => z[0]); await directoDe([...new Set([...cer, ...TODOS()])], f, h.m); }
  if (!sigue()) return null;
  const corte = corteDe(f, t), o = { f, t, acc: A.L, egr: B.L, andar, corte, rep, pieDest, alza: S.suave ? alzas(A, B) : null, colchon: Q.colchon, ahora: f === h.f ? h.m : null }; let r, ff = f;
  let strictBici=null;if(Q.desde.bikeStop||Q.hasta.bikeStop){try{strictBici=(await import('https://jdbellorin12.github.io/herramientas-jd/bici/intermodal.mjs')).validateBusItinerary;if(typeof strictBici!=='function')throw Error('Validación no disponible');}catch{strictBici=()=>false;}}
  const biciOK=q=>!strictBici||strictBici({N,PASO,q:{...q,f:ff},access:A.L,egress:B.L});
  const mete = q => { q.f = ff; q.mec = { acc: q.acc[1] ? ids(P.mecanicas(A.R, N.p[q.tramos[0].a])) : [], egr: q.egr[1] ? ids(P.mecanicas(B.R, N.p[q.tramos.at(-1).b])) : [] }; q.fia ||= fiabilidad(N, q, { ...o, f: ff, cita: Q.modo === 'llegar' ? t : null }); q.esp = esperaMax(q, 0, { cita: Q.modo === 'llegar' ? t : null, pieDest }); return q; };
  const busca = () => {
  if (Q.modo === 'llegar') { r = planCita(N, o); if (f === h.f) r.op = r.op.filter(q => q.dep >= h.m - 1); r.op=r.op.filter(biciOK);r.op.forEach(mete); }
  else { let x = t; for (let i = 0; i < 26; i++) { r = planifica(N, { ...o, f: ff, t: x, modo: 'salir' }); r.op=r.op.filter(biciOK);if (r.op.length) break; x += 75; if (x > 1440) { x = 360; ff = masDias(ff, 1); } } r.op.forEach(mete); if (r.op.length && x !== t) r.tarde = true; const nt = q => q.nota + (q.fia.mala - q.arr) * .35 + q.fia.pierde * 6; r.op.sort((a, b) => nt(a) - nt(b)); }
  };
  busca();
  // el directo de donde habría que cambiar de autobús; si trae algo, se vuelve a calcular
  if (f === h.f && Math.abs(t - h.m) < 90 && vivo.estado !== 'no' && await directoDe([...new Set(r.op.flatMap(q => q.tramos.slice(1).map(s => s.a)))].slice(0, 8), f, h.m)) { if (!sigue()) return null; ff = f; busca(); }
  const avisosBloqueo = [];
  r.op = r.op.filter(q => {
    const L=alertasRuta(N,M,avisos,q).filter(x=>x.impideRuta);
    if(L.length)for(const x of L)if(!avisosBloqueo.some(y=>y.aviso.id===x.aviso.id))avisosBloqueo.push(x);
    return !L.length;
  });
  const sp = S.suave && andar <= 5200 ? P.subida(B.R, origen) : 0, ahorra = q => sp ? sp - q.sube : 0; r.op = r.op.filter(q => !(q.lento && r.pieMin && q.arr - q.dep >= r.pieMin + cuestan(Math.max(0, ahorra(q)))) && !(andar <= 5200 && q.pie > andar * (ahorra(q) > 9 ? 1 : .7))).slice(0, 6);
  if (andar <= 5200) { r.pieMin = Math.ceil(andar / PASO); r.pie = { m: Math.round(andar), mec: ids(P.mecanicas(B.R, origen)), sube: Math.round(P.subida(B.R, origen)) }; const O = P.desde(Q.hasta.x, Q.hasta.y, 5200, true, S.suave ? 0 : SUAVE), om = P.hasta(O, origen); if (om < Infinity) r.otra = { m: Math.round(om), sube: Math.round(P.subida(O, origen)) }; r.op.forEach(q => { q.anda = r.pieMin; }); } return { ...r, t, f: ff, modo: Q.modo, desde: Q.desde, hasta: Q.hasta, A, B, pieDest, corte, avisosBloqueo };
}
const TODOS = () => TODOS.ids ||= antenas(N);
async function directoDe(ids, f, m) { let hay = false; await Promise.all(ids.map(async i => { const L = await llegadas(i); if (L?.length) { hay = true; aplica(N, f, i, L, m); aprende(f, L); } })); return hay; }
async function calcula(calla=false) { if (!S.desde || !S.hasta) { res = null; return; } const n = calcula.n = (calcula.n || 0) + 1, q = await rutas({ desde: S.desde, hasta: S.hasta, modo: S.modo, fecha: S.fecha, hora: S.hora, colchon: S.colchon }, () => n === calcula.n); if (q && n === calcula.n) { res = q; sel = null; if(!calla)busOptionsOpen=false; } }
// aprende los retrasos reales de cada línea cuando un autobús está a punto de pasar
const vistosR = new Set(lee('vistos', [])); function aprende(f, L) { let c = 0; for (const q of L) { if (q.min > 2 || !q.viaje) continue; const k = f + q.viaje.i + '.' + q.viaje.k; if (vistosR.has(k)) continue; vistosR.add(k); const m = Math.max(0, Math.round(q.viaje.d)); (medidas[q.l] ||= {})[m] = (medidas[q.l][m] || 0) + 1; c = 1; } if (c) { guarda('retrasos', medidas); guarda('vistos', [...vistosR].slice(-400)); } }
async function buscaRuta(calla) { if (!S.desde || !S.hasta) return pinta(); if (!calla) { cont.querySelector('#res') && (cont.querySelector('#res').innerHTML = '<p class="s" style="padding:14px 0">Calculando…</p>'); await new Promise(r => setTimeout(r, 20)); } await calcula(calla); if (S.t === 'ir' && !vista) { pinta(); encuadra(); } }
const viaje3 = q => { const T = [], cl = new Set(), pa = new Set(); if (q.andando) { T.push({ pie: true, P: P.camino(res.B.R, { x: S.desde.x, y: S.desde.y }).reverse().map(([x, y]) => [x, -y]) }); return { tramos: T, paradas: pa, clave: cl, lin: new Set() }; } const rA = q.A || res.A, rB = q.B || res.B, pt = L => L.map(([x, y]) => [x, -y]); T.push({ pie: true, P: pt(P.camino(rA.R, N.p[q.tramos[0].a])) }); q.tramos.forEach((s, i) => { const r = N.rutas[s.i], L = []; for (let j = s.ja; j < s.jb; j++) { const g = r.seg[j]; for (let k = 0; k < g.length; k += 2) L.push([g[k] / 10, -g[k + 1] / 10]); } T.push({ P: L, col: col(s.l) }); for (let j = s.ja; j <= s.jb; j++) pa.add(r.st[j]); cl.add(s.a); cl.add(s.b); const c = q.tr[i]; if (c && c.m) { const R = P.desde(N.p[s.b].x, N.p[s.b].y, 900, false, 0); T.push({ pie: true, P: pt(P.camino(R, N.p[q.tramos[i + 1].a])) }); } }); T.push({ pie: true, P: pt(P.camino(rB.R, N.p[q.tramos.at(-1).b])).reverse() }); return { tramos: T, paradas: pa, clave: cl, lin: new Set(q.tramos.map(s => s.l)) }; };
function encuadra() { const c = mapa.capas; c.pines = []; if (S.t !== 'ir') return; if (S.desde) c.pines.push(S.desde); if (S.hasta) c.pines.push(S.hasta); const gp = ganaPie(res) && res.modo !== 'llegar', q = sel || (gp ? { andando: true } : res?.op?.[0]); c.viaje = q && res ? viaje3(q) : null; act.pinta(); if (c.viaje) act.encaja(c.viaje.tramos.flatMap(t => t.P.map(([x, y]) => [x, -y]))); else if (c.pines.length) act.encaja(c.pines.map(p => [p.x, p.y])); }

// ————— pantallas —————
const X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', deLas = h => (/^0?1:/.test(h) ? 'de la ' : 'de las ') + h;
const lugar = (k, et) => `<div class="lugw${S[k] ? ' x' : ''}"><button class="lug" data-p="${k}"><span>${et}</span><b class="${S[k] ? '' : 'v'}">${S[k] ? esc(S[k].n) : k === 'desde' ? 'Elige el origen' : '¿A dónde vas?'}</b></button>${S[k] ? `<button class="lx" data-x="${k}" aria-label="Quitar ${k === 'desde' ? 'el origen' : 'el destino'}">${X}</button>` : ''}</div>`;
const tira = q => { const T = q.arr - q.dep || 1, W = (w, i) => w >= 1 ? `<u title="Andando">${SV.pie}${w}'</u>` : ''; let h = W(q.acc[1]); q.tramos.forEach((s, i) => { h += `<i style="${cl(s.l)};flex:${Math.max(3, s.h1 - s.h0)}">${esc(s.l)}</i>`; const c = q.tr[i]; if (c && !c.misma) h += c.w ? W(c.w) : `<u>${c.mar}'</u>`; }); return `<div class="tira">${h}${W(q.egr[1])}</div>`; };
const chips = q => { const c = []; if (q.fia.aTiempo != null) { const a = Math.round(q.fia.aTiempo * 100); c.push([a >= 94 ? 'b' : a >= 75 ? 'o' : 'm', `${a} % a tiempo`]); } if (q.fia.pierde > .3) c.push(['o', 'Enlace justo']); if (S.suave && q.sube != null) c.push(['', q.sube < 3 ? 'Sin cuestas' : `Subes ${q.sube} m`]); if (q.pie > 900) c.push(['', `${(q.pie / 1000).toFixed(1).replace('.', ',')} km a pie`]); return c.length ? `<div class="chs">${c.map(([k, t]) => `<span class="ch ${k}">${t}</span>`).join('')}</div>` : ''; };
const tarjeta = (q, i, no) => { const h = ahora(), hoy = q.f === h.f, cita = S.modo === 'llegar'; return `<button class="op${i || no ? '' : ' top'}" data-o="${i}"><div class="h"><b>${cita ? 'Sal ' : ''}${hm(q.dep)}</b><span>→ ${hm(q.arr)}</span><em>${hoy && q.dep - h.m < 60 && q.dep >= h.m - 1 ? (q.dep - h.m < 1 ? 'ya' : 'en ' + Math.round(q.dep - h.m) + ' min') : q.arr - q.dep + ' min'}</em></div>${tira(q)}<p class="don"><b>${hm(q.tramos[0].h0)}</b><span>${nom(q.tramos[0].a)}</span><i>Mal día ${hm(q.fia.peor)}</i></p>${chips(q)}${htmlAvisos(alertasDe(q),{compact:true})}</button>`; };

const INST = { ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), ya: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, web: /github\.io$|^127\./.test(location.hostname) };
const instala = () => INST.ios && !INST.ya && INST.web && !lee('sininst', false) ? `<div class="cons n inst"><b>Ponla en tu pantalla de inicio</b><ol><li>Toca Compartir ${'<svg viewBox="0 0 24 24"><path d="M12 15V3.500M8 7l4-4 4 4M7 10.500H5.500v10h13v-10H17"/></svg>'} en Safari. Si no lo ves, está en el botón de los tres puntos.</li><li>Elige «Añadir a pantalla de inicio».</li><li>Deja activado «Abrir como app web» y toca Añadir.</li></ol><button class="bt k" data-a="noinst">No volver a mostrar</button></div>` : '';
const casa = () => dst.L.find(q => /^(mi )?casa$/.test(plano(q.n).trim()) && q.lat != null);
const misSitios = () => `<button class="bt${casa() ? '' : ' k'}" data-a="casa" style="margin-top:14px">${casa() ? 'A casa' : 'Poner mi casa'}</button><div class="hd"><h2>Destinos</h2><button class="atr" data-a="abrevoy">${dst.L.length ? 'Editar' : 'Añadir'}</button></div>${VO.length ? `<div class="sit">${VO.map((p, i) => `<button data-vo="${i}">${esc(p.n)}</button>`).join('')}</div>` : ''}${(q => q.length ? `<h2>Recientes</h2><div class="sit">${q.map(p => `<button data-re="${REC.indexOf(p)}">${esc(p.n)}</button>`).join('')}</div>` : '')(REC.filter(p => !VO.some(v => v.n === p.n)).slice(0, 4))}${COR.length ? '<button class="bt k" data-a="abrecor" style="margin-top:12px">Tu mapa</button>' : ''}`;
const IL = '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.300 7-11.500A7 7 0 0 0 5 9.500C5 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.200"/></svg>', IE = '<svg viewBox="0 0 24 24"><path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/></svg>';
const donde = q => { const p = aXY(q); return !p ? 'Sin situar en el mapa' : !llega(q) ? 'Lejos del autobús urbano' : P.calle(p.x, p.y) || 'Ávila'; };
const pVoy = () => `<button class="atr" data-a="cierravoy">${SV.atras}Volver</button><h1>Destinos</h1><p class="s" style="margin-top:6px">Solo en este aparato.</p>${dst.L.map(q => `<button class="fi" data-ed="${esc(q.id)}"><span class="ic">${IL}</span><span><b>${esc(q.n)}</b><span class="s">${esc(donde(q))}</span></span><span class="lap">${IE}</span></button>`).join('')}<button class="bt" data-a="nuevod" style="margin-top:16px">Añadir destino</button><details class="voyd"><summary>Traer de Voyager${voy.clave ? ' (conectado)' : ''}</summary>${voy.d ? `<p class="s">Última vez: ${new Date(voy.d.t).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Lo que cambies aquí no se toca al traerlos otra vez, ni cambia en Voyager.</p>` : ''}<h2>Con una copia</h2><p class="s">En Voyager, abre «Historial y copias» y toca «Guardar en iCloud». Luego elige aquí ese archivo.</p><label class="bt k" style="margin-top:10px;cursor:pointer">Elegir la copia<input id="voyf" type="file" accept=".json,application/json" hidden></label><h2>Con tu clave de GitHub</h2><p class="s">La misma que pusiste en Voyager para sincronizar. Los cambios llegan solos.</p><input id="voyk" type="password" autocomplete="off" autocapitalize="off" placeholder="Clave de GitHub" aria-label="Clave de GitHub" class="campo"><button class="bt k" data-a="voyclave" style="margin-top:8px">Conectar</button>${voy.d || voy.clave ? '<button class="bt k" data-a="voyolvida" style="margin-top:24px">Quitar los que vienen de Voyager</button>' : ''}</details>`;
// poner bien, añadir o quitar un sitio del mapa. `f`: la búsqueda de la que viene, para seguir con ella al guardar
function abreCor(b, f) { vista = { ed: { id: null, ...b, ...(b.x == null ? { lat: null, lon: null } : aLL(b.x, b.y)), cor: true }, f, de: vista?.pt !== undefined ? vista.de : { t: S.t, v: vista } }; S.t = 'ir'; pinta(); alto('medio'); if (b.x != null) act.encaja([[b.x, b.y]]); else act.pinta(); }
const corrige = p => { const c = corDe(p); abreCor(c ? { ...c } : p.t === 'sitio' && !p.ap ? { n: p.n, k: p.k, x: p.x, y: p.y, de: [p.n, p.x, p.y] } : { n: '', k: '', x: p.x, y: p.y, de: null }); };
function guardaCor(quita) {
  const v = vista, e = v.ed, q = aXY(e), c = { id: e.id || 'c' + Date.now().toString(36), n: e.n, k: e.k || '', x: Math.round(q.x), y: Math.round(q.y), de: e.de || null, ...(quita ? { quita: 1 } : {}) };
  COR = COR.filter(z => z.id !== c.id && !(c.k === 'portal' && z.n === c.n)); if (!quita || c.de) COR.push(c); guarda('correcciones', COR); ponCOR(); REC = REC.filter(z => z.n !== c.n && z.n !== e.de?.[0]); guarda('recientes', REC);
  const p = { t: 'sitio', n: c.n, x: c.x, y: c.y, k: c.k, ...(c.k === 'portal' ? {} : { cor: c.id }) }; if (quita) { const era = e.de?.[0] || e.n; atras(); for (const k of ['desde', 'hasta']) if (S[k]?.n === era) { if (k === 'hasta') inicio(); else { S.desde = null; res = null; salva(); pinta(); } } return di('Quitado de tu mapa'); }
  vista = v.de?.v ?? null; S.t = v.de?.t || 'ir'; di('Guardado en tu mapa'); if (v.f) return v.f.alElegir(p);
  const era = e.de?.[0] || e.n, toca = ['desde', 'hasta'].filter(k => S[k]?.n === era || S[k]?.cor === c.id); for (const k of toca) S[k] = p; salva(); if (toca.length) { res = null; sel = null; pinta(); return buscaRuta(); } pinta(); encuadra();
}
const pCor = () => `<button class="atr" data-a="cierravoy">${SV.atras}Volver</button><h1>Tu mapa</h1><p class="s" style="margin-top:6px">Solo en este aparato.</p>${COR.map(c => `<button class="fi" data-cor="${esc(c.id)}"><span class="ic">${IL}</span><span><b>${esc(c.n)}</b><span class="s">${c.quita ? 'Quitado' : c.de ? 'Movido o con otro nombre' : 'Añadido'}</span></span><span class="lap">Deshacer</span></button>`).join('') || '<p class="s" style="margin-top:16px">No queda nada corregido.</p>'}`;
function pEdCor() { const b = vista.ed, port = b.k === 'portal'; return `<button class="atr" data-a="atras">${SV.atras}Cancelar</button><h1>${b.de || b.id ? 'Corregir sitio' : 'Añadir al mapa'}</h1>${port ? `<p style="margin-top:12px"><b>${esc(b.n)}</b></p>` : `<label class="s" for="edn" style="display:block;margin-top:14px">Nombre</label><input id="edn" class="campo" style="margin-top:4px" maxlength="60" autocomplete="off" placeholder="Nombre del sitio" value="${esc(b.n)}">`}<div class="edl" style="margin-top:10px"><span class="ic">${IL}</span><b>${b.lat == null ? 'Toca el mapa donde está' : esc(donde(b))}</b></div>${b.lat == null ? '' : '<p class="s">Toca el mapa para moverlo.</p>'}<div class="${b.de || b.id ? 'dos' : ''}" style="margin-top:8px">${b.de || b.id ? `<button class="bt k mal" data-a="corquita">${vista.seguro ? '¿Seguro? Quitar' : b.de ? 'Ya no existe' : 'Quitar'}</button>` : ''}<button class="bt" data-a="corguarda">Guardar</button></div>`; }
function pEd() { const b = vista.ed; if (b.cor) return pEdCor(); return `<button class="atr" data-a="atras">${SV.atras}Cancelar</button><h1>${b.id ? 'Editar destino' : 'Nuevo destino'}</h1><label class="s" for="edn" style="display:block;margin-top:14px">Nombre</label><input id="edn" class="campo" style="margin-top:4px" maxlength="40" autocomplete="off" placeholder="Casa, trabajo…" value="${esc(b.n)}"><div class="edl" style="margin-top:10px"><span class="ic">${IL}</span><b>${b.lat == null ? 'Sin situar todavía' : esc(donde(b))}</b></div><p class="s">Toca el mapa para moverlo.</p><button class="bt k" data-a="edbusca" style="margin-top:8px">Buscar una calle o un sitio</button><div class="${b.id ? 'dos' : ''}" style="margin-top:8px">${b.id ? `<button class="bt k mal" data-a="edborra">${vista.seguro ? '¿Seguro? Borrar' : 'Borrar'}</button>` : ''}<button class="bt" data-a="edguarda">Guardar</button></div>`; }
function pPt() { const q = vista.pt, k = vista.cual; return `<button class="atr" data-a="atras">${SV.atras}${k ? 'Cancelar' : 'Volver'}</button>${q ? `<h1>${esc(q.n)}</h1><p class="s">${q.t === 'parada' ? 'Parada ' + esc(q.ids[0]) + '. ' : ''}</p>${k ? `<button class="bt" data-a="ptusa" style="margin-top:12px">${k === 'desde' ? 'Salir de aquí' : k === 'hasta' ? 'Ir aquí' : 'Usar este sitio'}</button>` : '<div class="dos"><button class="bt k" data-a="ptdesde">Salir de aquí</button><button class="bt" data-a="pthasta">Ir aquí</button></div><button class="bt k" data-a="ptguarda" style="margin-top:8px">Guardar en Destinos</button>' + (q.t === 'parada' ? '' : `<button class="bt k" data-a="ptcor" style="margin-top:8px">${q.sitio ? 'Corregir este sitio' : 'Falta un sitio aquí'}</button>`)}` : `<h1>Toca el mapa</h1>`}`; }
function abrePunto(pt, cual, alElegir) { const de = vista?.pt !== undefined ? vista.de : { t: S.t, v: vista }; S.t = 'ir'; vista = { pt, cual, alElegir, de }; pinta(); alto('corto'); act.pinta(); }
const abreEd = (b, de) => { vista = { ed: { id: null, n: '', lat: null, lon: null, ...b }, de: de || { t: S.t, v: vista } }; S.t = 'ir'; pinta(); alto('medio'); const p = aXY(vista.ed); if (p) act.encaja([[p.x, p.y]]); else act.pinta(); };
const guardaPt = q => abreEd({ n: '', ...aLL(q.x, q.y), sug: q.n });
// Saved bus plans are inputs, not an old itinerary or a cached bus departure.
const rgStore=RG.createStore();
let rgEditId=null, rgNote='', rgSerial=0;
function rgPunto(p){
  if(p.dynamic)return null;
  if(p.v){
    const v=dst.L.find(x=>String(x.id)===p.v), q=v&&aXY(v);
    if(q)return {...p,...q,n:v.n};
  }
  if(p.cor){
    const v=COR.find(x=>String(x.id)===p.cor&&!x.quita);
    if(v)return {...p,x:v.x,y:v.y,n:v.n};
  }
  if(p.t==='parada'&&p.ids?.length){
    const ids=p.ids.filter(i=>N.p[i]);if(ids.length)return {...p,ids,x:ids.reduce((s,i)=>s+N.p[i].x,0)/ids.length,y:ids.reduce((s,i)=>s+N.p[i].y,0)/ids.length};
    // A disappeared stop is a saved map point, not a fictional live stop.
    const {ids:old,...q}=p;return {...q,t:'sitio'};
  }
  return {...p};
}
function pRutasGuardadas(){
  if(vista.rg==='edit')return RG.editor(vista.draft,ahora(),!!vista.id);
  return RG.lista(rgStore.list(),ahora(),vista.confirm);
}
function rgCaptura(){
  if(vista?.rg!=='edit')return;
  const d=vista.draft;
  if($('rg-name'))d.nombre=$('rg-name').value;
  if($('rg-mode'))d.modo=$('rg-mode').value;
  if($('rg-date'))d.fecha=$('rg-date').value;
  if($('rg-hour'))d.hora=$('rg-hour').value;
  if($('rg-margin'))d.colchon=Number($('rg-margin').value);
  if($('rg-slope'))d.suave=$('rg-slope').checked;
  if($('rg-time'))$('rg-time').hidden=d.modo==='ahora';
}
function rgGuardaActual(){
  const d=RG.borrador(S,ahora());if(!d)return di('Elige origen y destino, y calcula de nuevo');
  const id=rgEditId, old=id&&rgStore.get(id);
  if(old)d.nombre=old.nombre;
  vista={rg:'edit',draft:d,id:old?.id||null,desdePlanner:true};
  pinta();alto('todo');
}
async function rgAbre(id,editar=false){
  const r=rgStore.get(id),h=ahora(),p=RG.paraAbrir(r,h);if(!p)return di('No encuentro esa ruta guardada');
  const ticket=++rgSerial;calcula.n=(calcula.n||0)+1;
  S.t='ir';vista=null;sel=null;res=null;rgEditId=editar?id:null;
  S.desde=rgPunto(p.desde);S.hasta=rgPunto(p.hasta);
  S.modo=p.modo;S.fecha=p.fecha;S.hora=p.hora||hm(h.m).slice(0,5);
  S.colchon=p.colchon;S.suave=p.suave;S.exig=p.exig;
  rgNote=p.caducado?'La hora guardada ya pasó. Recalculo para salir ahora.':'Ruta guardada: calculo con el horario de '+(p.modo==='ahora'?'ahora':'la fecha y hora elegidas')+'.';
  if(editar)rgNote+=' Cambia el trayecto y toca Actualizar ruta guardada.';
  salva();pinta();encuadra();alto('medio');
  if(p.desde.dynamic){
    const objetivo=S.hasta,revision=calcula.n;
    di('Buscando tu ubicación…');const q=await ubica(true);
    if(ticket!==rgSerial||S.hasta!==objetivo||S.desde||calcula.n!==revision||vista||S.t!=='ir')return;
    if(!q){rgNote='No tengo tu ubicación. Elige el origen; no reutilizo una posición antigua.';pinta();return di('Elige el origen para calcular');}
    S.desde=q;salva();pinta();encuadra();
  }
  await buscaRuta();
}
function rgToca(d){
  if(d.rgUse)return rgAbre(d.rgUse);
  if(d.rgEdit){const r=rgStore.get(d.rgEdit);if(r){vista={rg:'edit',id:r.id,draft:{...r}};pinta();alto('todo');}return;}
  if(d.rgRemove){
    if(vista.confirm!==d.rgRemove){vista.confirm=d.rgRemove;pinta();return;}
    if(rgStore.remove(d.rgRemove)){vista.confirm=null;pinta();di('Ruta quitada');}else di('No se pudo quitar la ruta');
    return;
  }
  if(d.rg==='new')return rgGuardaActual();
  if(d.rg==='list'){vista={rg:'list'};pinta();alto('todo');return;}
  if(d.rg==='back'){vista=null;pinta();alto('medio');return;}
  if(d.rg==='cancel-edit'){rgEditId=null;rgNote='';pinta();return;}
  if(d.rg==='edit-trip'){
    const id=vista.id;return rgAbre(id,true);
  }
  if(d.rg==='save'){
    rgCaptura();const d=vista.draft,h=ahora();
    // Name is required; invalid date/time and full/storage errors must not claim success.
    if(!d.nombre?.trim()){di('Ponle un nombre');$('rg-name')?.focus();return;}
    const r=rgStore.save(d,vista.id||null,h);
    if(!r)return di('No se pudo guardar. Revisa la hora, el espacio y el nombre.');
    const planner=vista.desdePlanner;rgEditId=null;
    vista=planner?null:{rg:'list'};pinta();alto(planner?'medio':'todo');di('Ruta guardada');return;
  }
}
let busOptionsOpen=false;
function pIr() {
  const h = ahora(); let s = `<div class="lugares"><div class="c">${lugar('desde', 'Desde')}${lugar('hasta', 'Hasta')}</div><button class="ic" data-a="cambia" aria-label="Intercambiar origen y destino">${SV.cam}</button></div><div class="seg tres3">${[['ahora', 'Salir ya'], ['salir', 'Salir a las'], ['llegar', 'Llegar antes de']].map(([k, t]) => `<button data-m="${k}" class="${S.modo === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  if (S.modo !== 'ahora') s += `<div class="cuando"><input id="hora" type="time" value="${esc(S.hora)}" aria-label="Hora"><select id="fecha" aria-label="Día">${Array.from({ length: 10 }, (_, i) => masDias(h.f, i)).map(f => `<option value="${f}"${f === (S.fecha || h.f) ? ' selected' : ''}>${dia(f)[0].toUpperCase() + dia(f).slice(1)}</option>`).join('')}</select></div>`;
  if (S.modo === 'llegar') s += `<div class="margen"><span>Margen</span>${[0, 5, 10, 15].map(m => `<button data-c="${m}" class="${S.colchon === m ? 'on' : ''}">${m}'</button>`).join('')}</div>`;
  if(S.desde&&S.hasta)s+='<div class="hd"><button class="bt k" type="button" data-rg="new">'+(rgEditId?'Actualizar ruta guardada':'Guardar ruta')+'</button>'+(rgEditId?'<button class="atr" type="button" data-rg="cancel-edit">Cancelar edición</button>':'')+'</div>';
  if(rgNote)s+='<p class="s" aria-live="polite">'+esc(rgNote)+'</p>';
  const savedPlans=rgStore.list();if(savedPlans.length)s=RG.accesoRapido(savedPlans,ahora())+s;
  s += '<div id="res">'; const av = avisos.avisos.filter(a => vigente(a, res?.f || h.f) && a.tipo !== 'info'); if (!res && av.length) s += `<button class="cons" data-a="avisos" style="width:100%"><b>${esc(av[0].titulo)}</b>${av.length > 1 ? 'Y ' + (av.length - 1) + ' más' : ''}</button>`;
  if (res) {
    if (res.avisosBloqueo?.length) s += '<div class="cons m"><b>Se han descartado rutas por avisos publicados a su hora.</b></div>'+htmlAvisos(res.avisosBloqueo);
    if (!res.op.length && !res.pie) s += '<div class="cons n"><b>No hay ruta en autobús</b>Prueba otra hora.</div>';
    if (res.tarde && res.op.length) s += `<p class="s" style="margin-top:12px">A esa hora no hay. El primero, ${dia(res.f)}:</p>`;
    if (res.modo === 'llegar' && !res.op.length) s += '<div class="cons m"><b>En autobús no llegas a tiempo</b></div>';
    const pc = v => `<button class="op${v ? ' top' : ''}" data-o="pie"><div class="h"><b>Andando</b><span>${(res.pie.m / 1000).toFixed(1).replace('.', ',')} km</span><em>${res.pieMin} min</em></div><div class="chs" style="margin-top:9px">${[res.modo === 'llegar' ? `Sal a las ${hm(res.t - res.pieMin)}` : `Llegas ${hm((res.modo === 'ahora' ? h.m : res.t) + res.pieMin)}`, esc(escC(res.pie.mec)), res.pie.sube > 4 ? `Subes ${res.pie.sube} m` : ''].filter(Boolean).map(t => `<span class="ch">${t}</span>`).join('')}</div>${htmlAvisos(alertasDe({andando:true}),{compact:true})}</button>`;
    s += CMP.render(specCompara(),pinta);
    if(busOptionsOpen&&res.op.length){const gana=ganaPie(res);s += '<div id="bus-options" tabindex="-1"><h2 style="margin-top:12px">Opciones de autobús</h2>'+res.op.slice(0,res.mas?99:3).map((q,i)=>tarjeta(q,i,gana)).join('');if(!res.mas&&res.op.length>3)s+=`<button class="bt k" data-a="mas" style="margin-top:10px">Ver ${res.op.length - 3} más</button>`;s+='</div>';}
    s += botonSuave();
    const bs = [S.hasta && S.hasta.t !== 'yo' && !dst.cerca(aLL(S.hasta.x, S.hasta.y)) && ['guardahasta', 'Guardar destino'], S.hasta?.t === 'sitio' && !S.hasta.v && !S.hasta.ap && ['corhasta', 'Corregir sitio']].filter(Boolean); if (bs.length) s += `<div class="${bs.length > 1 ? 'dos' : ''}" style="margin-top:12px">${bs.map(([k, t]) => `<button class="bt k" data-a="${k}">${t}</button>`).join('')}</div>`;
    const eno = escNo(); if (eno.length) s += `<button class="bt k" data-a="escsi" style="margin-top:12px">Ya funcionan: ${esc(yy(eno.map(i => CORTO[i] || i)))}</button>`;
    s += `<p class="nota">${estadoVivo()}</p>`;
  } else s += misSitios() + instala();
  return s + '</div>';
}
// Comparador: los tiempos de bus son exactamente los del motor, no otra estimación.
function specCompara(q=res?.op?.[0]) {
  if(!res||!res.desde||!res.hasta)return null;
  const h=ahora(), time=(f,m)=>new Date(f+'T00:00:00').getTime()+m*60000, requested=S.modo==='ahora'?h.f:(S.fecha||h.f);
  const a={...aLL(res.desde.x,res.desde.y),name:res.desde.n||'Origen'}, b={...aLL(res.hasta.x,res.hasta.y),name:res.hasta.n||'Destino'}, dep=q?time(q.f||res.f,q.dep):null, end=S.modo==='llegar'?time(requested,res.t):null;
  const when=S.modo==='llegar'?(dep??Math.max(Math.floor(Date.now()/60000)*60000,end-30*60000)):time(requested,res.t);
  const target={x:res.hasta.x,y:res.hasta.y}, suave=S.suave?SUAVE:0;let G,H;
  return {a,b,currentOrigin:S.desde?.t==='yo'||res.desde.t==='yo'||res.desde.n==='Mi ubicación',walkFrom(o){const p=aXY(o);if(!p)return null;H ||= P.desde(res.desde.x,res.desde.y,2500,false,suave);const m=P.hasta(H,p);return Number.isFinite(m)?{meters:Math.round(m),minutes:Math.ceil(m/PASO)}:null;},bus:q&&!q.andando?q:null,mode:S.modo,when,depart:dep,deadline:end,walkAlert:res.pie&&typeof htmlAvisos==='function'&&typeof alertasDe==='function'?htmlAvisos(alertasDe({andando:true}),{compact:true}):'',pie:res.pie?{meters:res.pie.m,minutes:res.pieMin}:null,
    walk(o){const p=aXY(o);if(!p)return null;G ||= P.desde(target.x,target.y,2500,true,suave);const m=P.hasta(G,p);return Number.isFinite(m)?{meters:Math.round(m),minutes:Math.ceil(m/PASO)}:null;}};
}
const estadoVivo = () => vivo.estado === 'si' ? '<span class="vv">En directo</span>' : 'Horario oficial, sin directo';
const consejo = (q, i = 0) => { const T = q.tramos[i], e = i ? null : q.esp; if (!e || !e.vale || e.pie > 60) return ''; return `<div class="cons"><b>Espera hasta las ${hm(e.hora)}</b>Si no pasa, andando: ${e.pie} min.</div>`; };
function pasos(q, ya) {
  const L = [], A = S.desde || q.de; const li = (t, c, h, k = '', on) => L.push(`<li class="${k}${on ? ' hoy' : ''}" style="${c ? '--c:' + c : ''}"><span class="t">${t}</span><span class="l"></span><div>${h}</div></li>`); if (q.acc[1]) li(hm(q.dep), '', `<b>Anda hasta ${nom(q.tramos[0].a)}</b><span class="s">${q.acc[1]} min, ${Math.round(q.acc[1] * PASO / 50) * 50} m${q.mec?.acc.length ? '. ' + esc(escC(q.mec.acc)) : ''}</span>`, 'pie');
  q.tramos.forEach((s, i) => { const r = N.rutas[s.i], v = N.dia(q.f).v[s.i][s.k], inter = r.st.slice(s.ja + 1, s.jb), cp = q.tr[i - 1], rt = N.ret(q.f, s.i, s.k, s.ja); li(hm(s.h0), col(s.l), `<b>${cp?.misma ? 'Sigue en el' : 'Sube al'} ${pdl(s.l)}</b><span class="s">${nom(s.a)} (${esc(s.a)})<br>Hacia ${nom(r.st.at(-1))}</span>${N.retraso[q.f + '|' + s.i + '|' + s.k] ? `<span class="s ${rt > 2 ? 'tar' : 'vv'}">En directo: ${rt > .9 ? '+' + Math.round(rt) + ' min' : 'en hora'}</span>` : ''}${inter.length ? `<details><summary>${inter.length + 1} paradas, ${s.h1 - s.h0 | 0} min</summary>${inter.map((p, j) => `<span class="s">${v?.[s.ja + 1 + j] != null ? hm(v[s.ja + 1 + j] + rt) : ''} ${nom(p)}</span>`).join('')}</details>` : `<span class="s">Una parada</span>`}`);
    const c = q.tr[i]; li(hm(s.h1), '', c ? c.misma ? `<b>Quédate en ${nom(s.b)}</b><span class="s">Sigue a las ${hm(q.tramos[i + 1].h0)}. Pregunta al conductor.</span>` : `<b>Baja en ${nom(s.b)}</b><span class="s">${c.m ? `Anda ${c.w} min hasta ${nom(q.tramos[i + 1].a)}. ` : ''}Margen: ${Math.round(c.mar)} min. ${c.sig ? `Siguiente: ${hm(c.sig)}.` : 'Es el último.'}</span>` : `<b>Baja en ${nom(s.b)}</b>${q.egr[1] ? `<span class="s">Andando ${q.egr[1]} min${q.mec?.egr.length ? '. ' + esc(escC(q.mec.egr)) : ''}</span>` : ''}`, c && !c.m ? '' : 'pie'); });
  if (q.egr[1]) li(hm(q.arr), '', `<b>${esc((S.hasta || q.a).n)}</b>`); return `<ol class="pas">${L.join('')}</ol>`;
}
// menos cuestas: vale para todo lo que se anda, también hasta la parada
const difSuave = () => { const a = res?.pie, b = res?.otra; if (!a || !b) return ''; const [c, l] = S.suave ? [b, a] : [a, b], baja = c.sube - l.sube, mas = l.m - c.m; return baja < 3 ? 'Aquí no cambia' : `Subes ${l.sube} m en vez de ${c.sube}${mas < 10 ? '' : `. Andas ${Math.round(mas / 10) * 10} m más`}`; };
const botonSuave = () => `<button class="intr" role="switch" aria-checked="${!!S.suave}" data-a="suave"><span><b>Menos cuestas</b><span class="s">${difSuave()}</span></span><i></i></button>`;
function pDet() { const q = sel; if (q.andando) return `<button class="atr" data-a="atras">${SV.atras}Rutas</button><h1>Andando, ${res.pieMin} min</h1><p class="s">${(res.pie.m / 1000).toFixed(1).replace('.', ',')} km${res.pie.sube > 4 ? `, subes ${res.pie.sube} m` : ''}</p>${botonSuave()}${htmlAvisos(alertasDe(q))}${cajaEsc(res.pie.mec)}${listaPie(guia(P.trazado(P.desde(S.desde.x, S.desde.y, 6000, false, S.suave ? SUAVE : 0), { x: S.hasta.x, y: S.hasta.y })), 0, S.hasta.n)}<button class="bt" data-a="empieza">Empezar</button>`; const c = S.modo === 'llegar'; return `<button class="atr" data-a="atras">${SV.atras}Rutas</button><h1>${c ? `Sal a las ${hm(q.dep)}` : `${hm(q.dep)} → ${hm(q.arr)}`}</h1><p class="s">${dia(q.f)[0].toUpperCase() + dia(q.f).slice(1)}${c ? `, antes ${deLas(hm(res.t))}` : `, ${q.arr - q.dep} min`}</p><div class="tres"><div><span>En hora</span><b>${hm(q.arr)}</b></div><div><span>Normal</span><b>${hm(q.fia.tipica)}</b></div><div><span>Mal día</span><b class="${c && q.fia.peor > res.t ? 'tar' : ''}">${hm(q.fia.peor)}</b></div></div>${chips(q)}${htmlAvisos(alertasDe(q))}${consejo(q)}${pasos(q)}${cajaEsc([...new Set([...q.mec.acc, ...q.mec.egr])])}${CMP.render(specCompara(q),pinta)}<button class="bt" data-a="empieza">Empezar</button>`; }

// ————— viaje en marcha —————
// Andar con indicaciones: hasta la parada, en los transbordos, al bajar o el camino entero.
// GU: el camino de ahora { k: a dónde, G: guía, s: metros andados, fuera: veces seguidas que el GPS cae lejos }
let GU = null, brujula = null; const suaveK = () => S.suave ? SUAVE : 0;
const listaPie = (G, j, n) => `<ol class="gir">${G.pasos.slice(j).map((p, i) => { const sig = G.pasos[j + i + 1]; return `<li>${flecha(p.giro)}<div><b>${esc(frase(p, n))}</b>${p.calle ? `<span class="s">${esc(p.calle)}</span>` : p.esc ? `<span class="s">${esc(CORTO[p.esc] || p.esc)}</span>` : ''}</div><em>${sig ? metros(sig.s - p.s) : ''}</em></li>`; }).join('')}</ol>`;
const conGPS = () => yo && Date.now() - yo.t < 25000 && yo.pre < 120;
function guiaA(b, de) {
  const k = [b.x, b.y, suaveK()].join(), g = conGPS(), o = g ? yo : de; if (!o) return null; let z = GU?.k === k ? situa(GU.G, o, GU.s) : null;
  // solo se recalcula si dos lecturas seguidas y nuevas caen lejos del camino, o si el camino se hizo sin GPS
  if (z && g && GU.t !== yo.t) { GU.fuera = z.d > 150 ? 2 : z.d > 28 + Math.min(35, yo.pre * .6) ? GU.fuera + 1 : 0; GU.t = yo.t; }
  if (!z || g && (!GU.g || GU.fuera > 1)) { const R = P.desde(o.x, o.y, 7000, false, suaveK()), p = { x: b.x, y: b.y }; if (!isFinite(P.hasta(R, p))) return GU = null; const era = GU?.k === k && GU.fuera > 1; GU = { k, g, s: 0, fuera: 0, t: yo?.t, G: guia(P.trazado(R, p)) }; z = situa(GU.G, o); if (era) di('Camino nuevo'); viajeMarcha(); }
  GU.s = z.s; GU.z = z; return { ...z, G: GU.G, quedan: GU.G.m - z.s, g };
}
function viajeMarcha() { const q = marcha.q, r = q.andando ? { tramos: [], paradas: new Set(), clave: new Set(), lin: new Set() } : { tramos: q.tramos.map(s => { const r = N.rutas[s.i], L = []; for (let j = s.ja; j < s.jb; j++) { const g = r.seg[j]; for (let k = 0; k < g.length; k += 2) L.push([g[k] / 10, -g[k + 1] / 10]); } return { P: L, col: col(s.l) }; }), paradas: new Set(q.tramos.flatMap(s => N.rutas[s.i].st.slice(s.ja, s.jb + 1))), clave: new Set(q.tramos.flatMap(s => [s.a, s.b])), lin: new Set(q.tramos.map(s => s.l)) }; if (GU) r.tramos.push({ pie: true, P: GU.G.P.map(([x, y]) => [x, -y]) }); mapa.capas.viaje = r; if (marcha.a) mapa.capas.pines = [marcha.a]; act.pinta(); }
function pGuia(b, de, n, hora) {
  const z = guiaA(b, de); if (!z) return ''; const p = z.G.pasos[z.paso], sg = z.G.pasos[z.paso + 1], m = p.s - z.s, ya = z.g && z.quedan < 22 && z.d < 45, bot = `<div class="dos gb"><button class="tog" role="switch" aria-checked="${!!S.suave}" data-a="gsuave">Menos cuestas</button><button class="tog" role="switch" aria-checked="${!!marcha.gira && !marcha.libre}" data-a="gira">Girar mapa</button></div>`;
  if (ya) return `<div class="gc gui"><div class="ggg">Has llegado</div><p>${esc(n)}</p></div>`;
  const min = Math.max(1, Math.ceil(z.quedan / PASO)), pie = `<p class="gq"><b>${min} min</b><span>${metros(z.quedan)}</span><span>Llegas ${hm(ahora().m + min)}</span></p>`;
  if (!z.g) return `<div class="gc gui"><div class="ggg">${esc(n)}</div><p>Sin GPS. Sigue la lista.</p></div>${pie}${bot}${listaPie(z.G, 0, n)}`;
  const recto = m > 150 && z.G.pasos[z.paso - 1]?.calle;
  return `<div class="gc gui"><div class="gg">${flecha(p.giro)}<div><div class="ggg">${m < 18 ? 'Ahora' : metros(m)}</div><p><b>${esc(frase(p, n))}</b>${p.calle ? `<br>${esc(p.calle)}` : p.esc ? `<br>${esc(CORTO[p.esc] || p.esc)}` : ''}</p></div></div>${recto ? `<p class="gd">Sigue por ${esc(recto)}</p>` : sg && sg.s - p.s < 90 ? `<p class="gd">Luego: ${esc(frase(sg, n).toLowerCase())}</p>` : ''}</div>${pie}${bot}<details class="gl"><summary>Todas las indicaciones</summary>${listaPie(z.G, z.paso, n)}</details>`;
}
// El mapa mira hacia donde andas: lo dice el GPS si te mueves; parado, la brújula; y si no hay, el propio camino
const alRumbo = e => { const r = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (r == null || e.webkitCompassAccuracy < 0) return; brujula = { r: (r + (screen.orientation?.angle || 0)) * Math.PI / 180, t: Date.now() }; if (yo && marcha && Math.abs(Math.atan2(Math.sin(brujula.r - (yo.r ?? 9)), Math.cos(brujula.r - (yo.r ?? 9)))) > .07 && Date.now() - (alRumbo.t || 0) > 180) { alRumbo.t = Date.now(); if (!(yo.v > .7)) yo.r = brujula.r; sigueme(); } };
async function pideBrujula() { try { const E = window.DeviceOrientationEvent; if (!E) return; if (E.requestPermission && await E.requestPermission() !== 'granted') return; for (const k of ['deviceorientation', 'deviceorientationabsolute']) { removeEventListener(k, alRumbo); addEventListener(k, alRumbo); } } catch {} }
function sigueme(ya) {
  if (!marcha || vista !== 'marcha' || !conGPS() || marcha.libre || !GU) return act.pinta(); const r = marcha.gira ? yo.r ?? GU.z?.r ?? 0 : 0; if (!ya && !marcha.gira && sigueme.p && Math.hypot(sigueme.p.x - yo.x, sigueme.p.y - yo.y) < 6) return act.pinta(); sigueme.p = { x: yo.x, y: yo.y };
  if (act === m3) { const d = m3.v.d > 450 || ya ? 190 : m3.v.d, e = Math.atan2(Math.sin(r - m3.v.a), Math.cos(r - m3.v.a)); m3.va({ x: yo.x + Math.sin(r) * d * .16, y: yo.y + Math.cos(r) * d * .16, d, i: .85, a: m3.v.a + e }); } else { const z = ya || mapa.v.z < .7 ? 1.7 : mapa.v.z, k = marcha.gira ? Math.max(20, (mapa.h - mapa.pad.b) * .2) / z : 0; mapa.va({ x: yo.x + Math.sin(r) * k, y: -yo.y - Math.cos(r) * k, z, a: r }); }
}
{ let d = null; const M0 = $('mapa'); M0.addEventListener('pointerdown', e => { d = [e.clientX, e.clientY]; }); M0.addEventListener('pointermove', e => { if (d && marcha && !marcha.libre && vista === 'marcha' && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 12) { marcha.libre = true; pinta(); } }); for (const k of ['pointerup', 'pointercancel']) M0.addEventListener(k, () => { d = null; }); }
function empieza(q) { if(!q.andando&&alertasDe(q).some(x=>x.impideRuta)){di('Hay un aviso confirmado para esta ruta. Calcula otra.');sel=null;buscaRuta();return;} GU = null; pideBrujula(); if (q.andando) { marcha = { q: { andando: true, tramos: [] }, f: ahora().f, de: S.desde, a: S.hasta, gira: true }; guarda('marcha', marcha); vista = 'marcha'; sel = q; alto('medio'); pinta(); gps(true); return despierta(); } const f = L => ({ x: L.x, y: L.y }); marcha = { q: { ...q, A: null, B: null }, mobilityTripId:globalThis.crypto?.randomUUID?.()||('bus-'+Date.now()+'-'+Math.random().toString(36).slice(2)), mobilityStarted:Date.now(), f: q.f, cita: res.modo === 'llegar' ? res.t : null, de: S.desde, a: S.hasta, pies: Object.fromEntries(q.tramos.flatMap(s => [s.a, s.b]).map(s => [s, res.pieDest(s)])), gira: true }; guarda('marcha', marcha); vista = 'marcha'; sel = q; alto('medio'); pinta(); gps(true); despierta(); }
const despierta = () => { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} };
let gid = null; function gps(v) { gps.ya = 0; if (gid != null) { navigator.geolocation.clearWatch(gid); gid = null; } if (v && navigator.geolocation) gid = navigator.geolocation.watchPosition(g => { yo = { x: (g.coords.longitude - M.lon) * M.kx, y: (g.coords.latitude - M.lat) * M.ky, pre: g.coords.accuracy, t: Date.now() }; const v = g.coords.speed, r = g.coords.heading; yo.v = v; yo.r = v > .7 && r >= 0 ? r * Math.PI / 180 : brujula && Date.now() - brujula.t < 5000 ? brujula.r : null; mapa.capas.yo = yo; if (vista === 'marcha') { pinta(); sigueme(!gps.ya && !!GU); if (GU) gps.ya = 1; } else act.pinta(); }, () => {}, { enableHighAccuracy: true, maximumAge: 4000 }); }
const busArrivalOK=()=>!!marcha?.q?.tramos?.length&&!!marcha.mobilityTripId&&Number.isFinite(marcha.mobilityStarted)&&Date.now()>marcha.mobilityStarted&&!!yo&&yo.pre<=35&&Date.now()-yo.t<25000&&Number.isFinite(marcha.a?.x)&&Math.hypot(yo.x-marcha.a.x,yo.y-marcha.a.y)<=80;
function recordBusArrival(){if(!busArrivalOK())return false;const key='jd:mobility:bus-completed:v1';try{const old=JSON.parse(localStorage.getItem(key)||'null'),arrivals=old?.v===1&&Array.isArray(old.arrivals)?old.arrivals:[];if(arrivals.some(x=>x.id===marcha.mobilityTripId))return true;const elapsed=(Date.now()-marcha.mobilityStarted)/60000;if(!Number.isFinite(elapsed)||elapsed<.5||elapsed>1440)return false;localStorage.setItem(key,JSON.stringify({v:1,arrivals:[...arrivals,{id:marcha.mobilityTripId,t:Date.now(),min:Math.round(elapsed),confirmed:true}].slice(-600)}));return true;}catch{return false;}}
function pMarcha() {
  if (marcha.q.andando) return `<button class="atr" data-a="acaba">${SV.atras}Salir</button>${pGuia(marcha.a, marcha.de, marcha.a.n) || '<div class="gc n"><div class="ggg">No hay camino</div></div>'}${alertasMarcha(marcha.q)}<button class="bt" data-a="acaba" style="margin-top:12px">Terminar</button>`; let ir = '';
  const q = marcha.q, h = ahora(), t = h.m + (h.f > marcha.f ? 1440 : 0) - (h.f < marcha.f ? 1440 : 0); let c = '', k = 'n';
  const real = s => { const r = N.rutas[s.i], v = N.dia(marcha.f).v[s.i][s.k]; return { h0: (v?.[s.ja] ?? s.h0) + N.ret(marcha.f, s.i, s.k, s.ja), h1: (v?.[s.jb] ?? s.h1) + N.ret(marcha.f, s.i, s.k, s.jb), viv: !!N.retraso[marcha.f + '|' + s.i + '|' + s.k] }; }, fresco = yo && Date.now() - yo.t < 25000 && yo.pre < 120;
  let i = q.tramos.findIndex(s => t < real(s).h1 + .5); const fin = i < 0; if (!fin) { const s = q.tramos[i], r = real(s), ruta = N.rutas[s.i], v = N.dia(marcha.f).v[s.i][s.k], rt = N.ret(marcha.f, s.i, s.k, s.ja), pie = marcha.pies[s.a];
    if (t < r.h0 + .4) { const fal = r.h0 - t, lej = fresco ? Math.hypot(yo.x - N.p[s.a].x, yo.y - N.p[s.a].y) : null, and = i ? q.tr[i - 1].w : q.acc[1], salir = r.h0 - and - 2 - t; const lim = marcha.cita != null ? marcha.cita - pie : s.h0 + Math.max(0, pie - (q.arr - s.h0)), llegaBus = r.h1 + (q.arr - s.h1);
      if (isFinite(pie) && pie <= 60 && (t >= lim || (r.viv && r.h0 > lim))) { k = 'm'; c = `<div class="gc" style="--c:#b00d0d"><div class="ggg">Vete andando</div><p>${r.viv && r.h0 > lim ? `El ${esc(s.l)} pasa a las ${hm(r.h0)}. ` : ''}${pie} min. Llegas ${hm(Math.max(t, 0) + pie)}.</p></div>`; }
      else if (salir > .5 && !(lej != null && lej < 70)) c = `<div class="gc n"><div class="ggg">Sal ${salir < 90 ? 'en ' + Math.round(salir) + ' min' : 'a las ' + hm(r.h0 - and - 2)}</div><p>${nom(s.a)}, a ${and} min</p></div>`;
      else c = `<div class="gc" style="${cl(s.l)}"><div class="ggg">${lej != null && lej < 70 ? 'Espera al' : 'Ve a por el'} ${esc(s.l)}: ${fal < 1 ? 'llega ya' : Math.ceil(fal) + ' min'}</div><p>${nom(s.a)}, hacia ${nom(ruta.st.at(-1))}. ${r.viv ? (rt > 1 ? `En directo, ${Math.round(rt)} min tarde.` : 'En directo, en hora.') : 'Sin directo.'}</p>${ladoDe(s.a, s.i) ? `<p class="gla">${txtLado(ladoDe(s.a, s.i))}</p>` : ''}</div>`;
      if (k === 'm') ir = pGuia(marcha.a, conGPS() ? yo : N.p[s.a], marcha.a.n); else if (and && (lej == null || lej > 40)) ir = pGuia(N.p[s.a], i ? N.p[q.tramos[i - 1].b] : marcha.de, N.p[s.a].n);
      if (k !== 'm' && isFinite(pie) && pie <= 60 && lim > t) c += `<div class="cons"><b>Espera hasta las ${hm(lim)}</b>Si no pasa, andando: ${pie} min.</div>`; }
    else { let jj = s.ja; if (fresco) { let m = 1e9; for (let j = s.ja; j <= s.jb; j++) { const d = Math.hypot(N.p[ruta.st[j]].x - yo.x, N.p[ruta.st[j]].y - yo.y); if (d < m) { m = d; jj = j; } } if (m > 60 && jj < s.jb) { const a = N.p[ruta.st[jj]], b = N.p[ruta.st[jj + 1]]; if (Math.hypot(b.x - yo.x, b.y - yo.y) < Math.hypot(b.x - a.x, b.y - a.y)) jj += .5; } } else for (let j = s.ja; j <= s.jb; j++) if (v?.[j] != null && v[j] + rt <= t) jj = j; const qd = Math.ceil(s.jb - jj); c = `<div class="gc" style="${qd <= 1 ? '--c:#b00d0d' : cl(s.l)}"><div class="ggg">${qd <= 1 ? 'Baja en la próxima' : `Baja en ${qd} paradas`}</div><p>${nom(s.b)}, ${hm(r.h1)}${fresco ? '' : '. Sin GPS: mira la pantalla del autobús.'}</p></div>`; if (qd <= 1 && pMarcha.v !== i) { pMarcha.v = i; try { navigator.vibrate?.([200, 100, 200]); } catch {} } }
    const sg = q.tramos[i + 1]; if (sg) { const c2 = q.tr[i], r2 = real(sg), mar = r2.h0 - r.h1 - c2.w; c += c2.misma ? `<div class="cons n"><b>Después, sigue en el ${esc(sg.l)}</b>No bajes en ${nom(s.b)}.</div>` : `<div class="cons ${mar < 0 ? 'm' : mar < 3 ? '' : 'b'}"><b>${mar < 0 ? `Pierdes el ${esc(sg.l)} de las ${hm(sg.h0)}` : `Enlace con el ${esc(sg.l)}: ${Math.round(mar)} min de margen`}</b>${mar < 0 ? (c2.sig ? `El siguiente pasa a las ${hm(c2.sig)}. ` : 'No hay más hoy. ') + (isFinite(marcha.pies[s.b]) && marcha.pies[s.b] <= 60 ? `Andando desde ${nom(s.b)} son ${marcha.pies[s.b]} min.` : '') : `En ${nom(sg.a)}, a las ${hm(r2.h0)}.`}</div>`; } }
  else { ir = q.egr[1] ? pGuia(marcha.a, N.p[q.tramos.at(-1).b], marcha.a.n) : ''; if (!ir) c = `<div class="gc n"><div class="ggg">Ya casi estás</div><p>${esc(marcha.a?.n)}</p></div>`; }
  if (!ir && GU) { GU = null; viajeMarcha(); act.encaja(mapa.capas.viaje.tramos.flatMap(t => t.P.map(([x, y]) => [x, -y]))); }
  return `<button class="atr" data-a="acaba">${SV.atras}Salir</button>` + c + alertasMarcha(q) + ir + (fin ? '' : ir ? `<details class="gl"><summary>El viaje entero</summary>${pasos(q)}</details>` : pasos(q)) + (busArrivalOK()?'<button class="bt" data-a="busdone">He llegado en bus</button>':'') + '<div class="dos"><button class="bt k" data-a="replan">Otra ruta</button><button class="bt" data-a="acaba">Terminar</button></div>';
}

// ————— ruta mejor sobre la marcha —————
let propuesta = null; const noQuiero = new Set(); let destino = null;
const llave = p => (p.baja || '') + '|' + (p.bus ? p.bus.i + '.' + p.bus.k : 'pie');
function recalcula() {
  const antes = propuesta && llave(propuesta); propuesta = null;
  const h = ahora(); if (!marcha || marcha.q.andando || marcha.f !== h.f) return;
  const q = marcha.q, f = marcha.f, hr = (s, j) => N.dia(f).v[s.i][s.k][j] + N.ret(f, s.i, s.k, j), i = q.tramos.findIndex(s => h.m < hr(s, s.jb) + .5); if (i < 0) return;
  if (destino?.de !== marcha.a) { P.usa = escActivas(f, Math.floor(h.m)); P.suave = 0; destino = { de: marcha.a, B: accede(marcha.a, true) }; }
  const B = destino.B, pieDest = p => Math.ceil(P.hasta(B.R, N.p[p]) / PASO);
  const s = q.tramos[i], st = N.rutas[s.i].st, gps = yo && Date.now() - yo.t < 25000 && yo.pre < 120 ? yo : null, lejos = j => Math.hypot(N.p[st[j]].x - gps.x, N.p[st[j]].y - gps.y);
  // dentro del autobús: por el GPS si lo hay; si no, por la hora
  let dentro = null, acc = null;
  if (h.m >= hr(s, s.ja) + .4 && !(gps && lejos(s.ja) < 70)) { let j = s.ja; if (gps) { for (let x = s.ja; x <= s.jb; x++) if (lejos(x) < lejos(j)) j = x; } else for (let x = s.ja; x <= s.jb; x++) if (N.dia(f).v[s.i][s.k][x] != null && hr(s, x) <= h.m) j = x; dentro = j; }
  else if (gps) acc = accede({ x: gps.x, y: gps.y }).L;
  else acc = !i && h.m < hr(s, s.ja) - q.acc[1] && marcha.de ? accede(marcha.de).L : [[s.a, 0]];
  const p = mejorRuta(N, { f, t: h.m, q, i, dentro, acc, egr: B.L, pieDest, corte: corteDe(f, Math.floor(h.m)) });
  if (!p || noQuiero.has(llave(p))) return;
  propuesta = { ...p, pieDest }; if (antes !== llave(p)) try { navigator.vibrate?.([120, 80, 120]); } catch {}
}
function pPropuesta() {
  const p = propuesta; if (!p) return ''; const b = p.bus, baja = p.baja ? `${p.mismo ? `En el ${esc(p.q.tramos.find(s => s.b === p.baja)?.l || '')} baja` : 'Baja'} en ${nom(p.baja)}` : '';
  const que = !b ? `${baja} y ve andando.` : p.baja ? `${baja} y coge el ${esc(b.l)} de las ${hm(b.h0)}${b.a === p.baja ? '' : ` en ${nom(b.a)}`}.` : `Coge el ${esc(b.l)} de las ${hm(b.h0)} en ${nom(b.a)}${p.anda > 1 ? ` (a ${p.anda} min)` : ''}.`;
  return `<div class="gc" style="--c:#00552a;--ct:#fff"><div class="ggg">${p.perdido ? 'Pierdes el enlace' : `Llegas ${p.gana} min antes`}</div><p>${que} Llegas ${hm(p.arr)}.</p></div><div class="dos" style="margin-bottom:14px"><button class="bt" data-a="cambiar">Cambiar</button><button class="bt k" data-a="sigo">Sigo igual</button></div>`;
}
function cambia() {
  const p = propuesta; if (!p) return; propuesta = null;
  marcha = { ...marcha, q: p.q, cita: null, pies: Object.fromEntries(p.q.tramos.flatMap(s => [s.a, s.b]).map(s => [s, p.pieDest(s)])) }; guarda('marcha', marcha); sel = p.q; viajeMarcha(); pinta(); act.pinta();
}

// ————— paradas —————
const esFav = p => S.favs.some(f => f.ids?.[0] === p);
function pParadas() { const L = yo ? [...N.paradas].map(p => ({ p, d: Math.hypot(p.x - yo.x, p.y - yo.y) })).sort((a, b) => a.d - b.d).slice(0, 8) : []; const f = p => `<button class="fi" data-s="${p.id}"><span class="ic" style="font-weight:800">${esc(p.id)}</span><span><b>${esc(p.n)}</b><span class="pds">${N.lineasDe(p.id).map(l => pdl(l)).join('')}</span></span><span class="d">${prox(p.id)}</span></button>`; return `<button class="lug" data-a="bparada" style="grid-template-columns:1fr"><b class="v">Buscar parada</b></button>${S.favs.length ? '<h2>Favoritas</h2>' + S.favs.flatMap(g => g.ids).map(i => f(N.p[i])).join('') : ''}${L.length ? '<h2>Cerca de ti</h2>' + L.map(q => f(q.p)).join('') : `<h2>Principales</h2>${['51', '35', '52', '48', '37', '1', '87', '116'].map(i => f(N.p[i])).join('')}`}` + DI.lista(); }
const prox = id => { const h = ahora(), s = N.salidas(id, h.f, h.m, 1, corteDe(h.f, h.m))[0]; return s ? dec(s.t - h.m) + `<small>el ${esc(s.l)}</small>` : ''; };
// en qué acera se espera: hacia dónde van los coches y qué se ve enfrente o detrás. Lo escribe taller/lado.py
const FLL = '<svg viewBox="0 0 24 24"><path d="M3 12h17M13 5l7 7-7 7"/></svg>', veo = g => g.e ? `Enfrente, ${esc(g.e)}` : g.d ? `Detrás, ${esc(g.d)}` : '';
const ladoDe = (id, i) => (LD[id] || []).find(g => g.r.includes(N.rutas[i].l + N.rutas[i].s));
const txtLado = g => g ? [g.h && `En el lado que va hacia ${esc(g.h)}`, veo(g)].filter(Boolean).join('. ') + '.' : '';
const cajaLado = id => (LD[id] || []).map((g, _, T) => `<div class="lado">${FLL}<span>${T.length > 1 ? `<span class="pds">${[...new Set(g.r.map(x => x.slice(0, -1)))].map(l => pdl(l)).join('')}</span>` : ''}${g.h ? `<b>En el lado que va hacia ${esc(g.h)}</b>` : ''}${veo(g) ? `<span class="s">${veo(g)}</span>` : ''}</span></div>`).join('');
function pParada(id) { const p = N.p[id], h = ahora(), co = corteDe(h.f, h.m), L = N.salidas(id, h.f, h.m - .5, 7, co), op = N.paradas.filter(q => q !== p && plano(q.n) === plano(p.n) && Math.hypot(q.x - p.x, q.y - p.y) < 320); const lv = L.map(s => { const v = N.retraso[h.f + '|' + s.i + '|' + s.k], r = s.t - s.plan; return `<div class="fi">${pdl(s.l)}<span><b>${nom(s.fin)}</b><span class="s ${v ? (r > 2 ? 'tar' : 'vv') : ''}">${v ? (r > .9 ? `${Math.round(r)} min tarde (${hm(s.plan)})` : r < -.9 ? `${Math.round(-r)} min antes (${hm(s.plan)})` : 'En hora, en directo') : ''}</span></span><span class="d">${dec(s.t - h.m)}${s.t - h.m < 60 ? `<small>${hm(s.t)}</small>` : ''}</span></div>`; }).join('');
  return `<button class="atr" data-a="atras">${SV.atras}Paradas</button><div style="display:grid;grid-template-columns:1fr 48px;gap:10px;align-items:center"><div><h1>${esc(p.n)}</h1><p class="s">Parada ${esc(id)}</p></div><button class="ic" data-a="fav" aria-label="Guardar en favoritas" aria-pressed="${esFav(id)}">${SV.est(esFav(id))}</button></div>${mapa.capas.cortadas.has(id) ? '<div class="cons m"><b>Parada con aviso</b>Míralo en Avisos.</div>' : ''}${cajaLado(id)}<div class="dos"><button class="bt k" data-a="desdeaqui">Salir de aquí</button><button class="bt k" data-a="hastaaqui">Ir aquí</button></div><div style="margin-top:8px"></div>${lv || '<p class="s">No quedan autobuses hoy.</p>'}<p class="nota">${estadoVivo()}</p>${op.length ? '<h2>Con el mismo nombre</h2>' + op.map(q => `<button class="fi" data-s="${q.id}"><span class="ic" style="font-weight:800">${esc(q.id)}</span><span><b>${esc(q.n)}</b><span class="s">${LD[q.id]?.length === 1 && LD[q.id][0].h ? txtLado(LD[q.id][0]) : `Hacia ${[...new Set(q.r.map(([i]) => nom(N.rutas[i].st.at(-1))))].join(', ')}`}</span></span><span></span></button>`).join('') : ''}${horario(id)}`; }
function horario(id) { const tt = pParada.tipo || tipoDia(ahora().f), h = ahora(); if (pParada.hor !== id) return `<button class="bt k" data-a="hor" style="margin-top:16px">Horario completo</button>`; let s = `<h2>Horario completo</h2><div class="seg">${[['L', 'Laborable'], ['S', 'Sábado'], ['F', 'Festivo']].map(([k, n]) => `<button data-d="${k}" class="${(tt === 'D' ? 'F' : tt) === k ? 'on' : ''}">${n}</button>`).join('')}</div>`; const hoy = (tt === 'D' ? 'F' : tt) === (q => q === 'D' ? 'F' : q)(tipoDia(h.f)); for (const [i, j] of N.p[id].r) { const r = N.rutas[i]; if (j === r.st.length - 1) continue; const L = (tt === 'L' ? r.tr.L : tt === 'S' ? r.tr.S : r.l === '4' && tt === 'F' ? r.tr.S : r.tr.D).map(v => v[j]).filter(x => x != null); s += `<div style="display:flex;gap:10px;align-items:center;margin:18px 0 6px">${pdl(r.l)}<b>${nom(r.st.at(-1))}</b></div>`; if (!L.length) { s += '<p class="s">Sin servicio este día.</p>'; continue; } const G = {}; L.forEach(x => (G[x / 60 | 0] ||= []).push(x)); const px = hoy ? L.find(x => x >= h.m) : null; s += `<div class="hor">${Object.entries(G).map(([a, b]) => `<b style="padding-top:5px">${String(a).padStart(2, '0')}</b><div>${b.map(x => `<span class="${hoy && x < h.m ? 'p' : x === px ? 'prox' : ''}">${String(x % 60).padStart(2, '0')}</span>`).join('')}</div>`).join('')}</div>`; } return s; }

// ————— tus viajes: la app pregunta cuando coges el bus —————
const DI = creaDiario({ N, ahora, hm, esc, pdl, nom, lee, guarda, di, pinta: () => pinta() });
// la ruta que está en pantalla: en marcha, o la que has elegido en los resultados
const rutaVista = () => S.t !== 'ir' ? null : vista === 'marcha' && marcha && !marcha.q.andando ? { t: marcha.q.tramos, f: marcha.f } : !vista && sel && !sel.andando ? { t: sel.tramos, f: sel.f } : null;
setInterval(() => { if (!document.hidden && rutaVista()) pinta(); }, 30000);

// ————— líneas y avisos —————
function pLineas() { const h = ahora(), co = corteDe(h.f, h.m), n = l => { const c = N.rutas.reduce((s, r, i) => s + (r.l === l ? N.dia(h.f).v[i].filter(v => { const a = v.find(x => x != null), b = v.at(-1); return a <= h.m && b >= h.m; }).length : 0), 0); return c; }; return '<h1>Líneas</h1>' + D.lineas.map(l => { const R = N.rutas.filter(r => r.l === l.id), k = n(l.id), hay = R.some(r => N.dia(h.f).v[r.i].length); return `<button class="fi" data-n="${l.id}">${pdl(l.id, 1)}<span><b>${esc(l.nom)}</b><span class="s">${!R.length ? 'Sin horario publicado' : !hay ? 'Hoy no circula' : k ? `${k} ${k > 1 ? 'autobuses' : 'autobús'} en marcha` : 'Ninguno ahora'}</span></span><span></span></button>`; }).join('') + flota() + `<p class="nota">${estadoVivo()}</p>`; }
function pLinea(l) { const R = N.rutas.filter(r => r.l === l), L = N.linea[l], h = ahora(); const s = pLinea.s && R.some(r => r.s === pLinea.s) ? pLinea.s : R[0]?.s, r = R.find(q => q.s === s); let x = `<button class="atr" data-a="atras">${SV.atras}Líneas</button><div style="display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center">${pdl(l, 1)}<h1>${esc(L.nom)}</h1></div>`; if (!r) return x + '<div class="cons n" style="margin-top:16px"><b>Servicio especial</b>Sin horario fijo. Llama al <a href="tel:+34920252411">920 25 24 11</a>.</div>'; x += `<div class="seg" style="margin-top:14px">${R.map(q => `<button data-v="${q.s}" class="${q.s === s ? 'on' : ''}">Hacia ${nom(q.st.at(-1))}</button>`).join('')}</div>`; const co = corteDe(h.f, h.m), ret = Object.entries(medidas[l] || {}), nn = ret.reduce((a, [, c]) => a + c, 0); if (nn >= 5) x += `<div class="cons n"><b>Retraso medio: ${(ret.reduce((a, [m, c]) => a + m * c, 0) / nn).toFixed(1).replace('.', ',')} min</b>${nn} autobuses medidos.</div>`; return x + '<ol class="pas">' + r.st.map((p, j) => { const sg = N.salidas(p, h.f, h.m, 40, co).filter(q => q.i === r.i).slice(0, 2); return `<li style="--c:${L.col}"><span class="t">${sg[0] ? hm(sg[0].t) : ''}</span><span class="l"></span><button data-s="${p}"><b>${nom(p)}</b><span class="s">${co(r, p) ? 'Sin servicio por un aviso' : sg[1] ? 'luego ' + hm(sg[1].t) : j === r.st.length - 1 ? 'Final' : sg[0] ? 'Último del día' : 'No quedan hoy'}</span></button></li>`; }).join('') + '</ol>'; }
function pAvisos() { const h = ahora(), V = avisos.avisos.filter(a => vigente(a, h.f)), F = avisos.avisos.filter(a => a.desde > h.f), c = (a, v) => `<article data-avi="1" class="avi${v && a.tipo !== 'info' ? ' v' : ''}"><span class="pds">${(a.lineas || []).filter(l => N.linea[l]).map(l => pdl(l)).join('')}</span><h3>${esc(a.titulo)}</h3><p class="cor">${esc(a.texto)}</p><p class="s" style="margin-top:6px">${a.desde ? (a.desde === a.hasta ? dia(a.desde) : 'Desde ' + dia(a.desde) + (a.hasta ? ' hasta ' + dia(a.hasta) : ', sin fecha de fin')) : ''}${a.horas ? ', ' + esc(a.horas) : ''}</p>${/^https:\/\//.test(a.url || '') ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.fuente || 'Ver el aviso')}</a>` : ''}</article>`; return `<h1>Avisos</h1><p class="s">Revisado ${avisos.revisado ? new Date(avisos.revisado).toLocaleString('es-ES', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : 'sin fecha'}</p>${V.length ? V.map(a => c(a, 1)).join('') : '<div class="cons b"><b>Sin cortes ni desvíos</b></div>'}${F.length ? '<h2>Próximos</h2>' + F.map(a => c(a)).join('') : ''}<h2>Avanza</h2><div class="avi"><a href="https://avila.avanzagrupo.com/noticias" target="_blank" rel="noopener">Noticias</a><br><a href="https://x.com/avanzaenAvila" target="_blank" rel="noopener">X</a><p class="s"><a href="tel:+34920252411">920 25 24 11</a> · <a href="tel:+34900922680">900 922 680</a></p></div><p class="nota">App no oficial. Datos: Avanza, OpenStreetMap, Overture Maps, Catastro.</p>`; }

// ————— JuLIÁn: él entiende y habla; las horas y las rutas salen de aquí —————
let JU = null; const HM = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/, hora = v => { const m = HM.exec(String(v || '').trim()); return m ? m[1].padStart(2, '0') + ':' + m[2] : null; }, fecha = v => /^\d{4}-\d\d-\d\d$/.test(v || '') && !isNaN(new Date(v + 'T12:00')) ? v : null;
const aqui = async () => yo && Date.now() - yo.t < 180000 ? { t: 'yo', n: 'Mi ubicación', x: yo.x, y: yo.y } : Promise.race([ubica(true), new Promise(s => setTimeout(s, 6000, null))]);
const limpiaN = s => plano(String(s || '')).replace(/^(la|el|los|las|mi|a|al)\s+/, '').trim();
// de un nombre suelto a un punto: tus destinos, las paradas y calles de la app y, si no, el buscador de OpenStreetMap, solo en Ávila
async function sitio(n, dir) { const k = limpiaN(n); if (!k) return null; if (/^(aqui|mi ubicacion|ubicacion|donde estoy|ubicacion actual)$/.test(k)) return aqui();
  const mio = VO.find(p => limpiaN(p.n) === k) || VO.find(p => limpiaN(p.n).includes(k) || (k.length > 4 && k.includes(limpiaN(p.n)))); if (mio) return mio; const pt = POR.busca(k); if (pt && !pt.dudosa) return pt.si.length === 1 ? pt.si[0] : null; const g = GR.find(p => plano(p.n) === k) || BUS.exacto(k).p; if (g) return (g.t === 'calle' || g.k === 'plaza') && direccion(k) && !plano(g.n).includes(direccion(k).num) ? { ...g, ap: 1 } : g;
  const V = BUS.exacto(k).varios; if (V.length) { const z = dir && calleDe(dir), q = z && aXY(z), m = q && V.map(p => [Math.hypot(p.x - q.x, p.y - q.y), p]).sort((a, b) => a[0] - b[0])[0]; return m && m[0] < 400 ? m[1] : null; }
  const red = async q => { try { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000), r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=es&bounded=1&viewbox=-4.77,40.70,-4.60,40.61&q=' + encodeURIComponent(q), { signal: c.signal }); clearTimeout(t); const j = r.ok && await r.json(); if (!j?.[0] || !seLlama(q, j[0].display_name)) return null; const p = aXY({ lat: +j[0].lat, lon: +j[0].lon }); return Math.hypot(p.x, p.y) < 9000 ? { t: 'sitio', n: String(n).slice(0, 60), ...p } : null; } catch { return null; } };
  const q = await red(n + ', Ávila'); if (q) return q; const c = calleDe(n); if (c) return { t: 'sitio', n: String(n).slice(0, 60), ...aXY(c) };
  // no está por su nombre: solo queda la calle que diga JuLIÁn, y se enseña como aproximada para que la elija él
  const d = dir && !/^\s*[áa]vila\s*$/i.test(dir) ? dir : ''; if (!d) return null; const z = calleDe(d), e = z ? { t: 'sitio', n: String(n).slice(0, 60), ...aXY(z) } : await red(/vila\b/i.test(d) ? d : d + ', Ávila'); return e ? { ...e, n: String(n).slice(0, 60), ap: 1 } : null; }
async function viajeDe(o) { const [a, b] = [o.desde ? await sitio(o.desde) : await aqui(), await sitio(o.hasta, o._dir)]; const an = hora(o.antes), sa = hora(o.salir); return { a, b, modo: an ? 'llegar' : sa || fecha(o.dia) && o.dia !== ahora().f ? 'salir' : 'ahora', hora: an || sa || '08:00', dia: fecha(o.dia) || ahora().f }; }
const cuentaRuta = r => { if (!r) return 'No se ha podido calcular.'; const L = r.op.slice(0, 4).map((q, i) => `${i + 1}) ${dia(r.f)}, salir ${hm(q.dep)}, llegar ${hm(q.arr)} en hora, ${hm(q.fia.tipica)} normal, ${hm(q.fia.peor)} en un mal día${q.fia.aTiempo != null ? `, ${Math.round(q.fia.aTiempo * 100)} % de llegar a tiempo` : ''}. ` + (q.acc[1] ? `Andar ${q.acc[1]} min. ` : '') + q.tramos.map(s => `Línea ${s.l} en ${N.p[s.a].n} a las ${hm(s.h0)}, bajar en ${N.p[s.b].n} a las ${hm(s.h1)}`).join('; luego ') + '. ' + (q.egr[1] ? `Andar ${q.egr[1]} min al final. ` : '') + (q.mec ? [...q.mec.acc, ...q.mec.egr].length ? txtEsc([...q.mec.acc, ...q.mec.egr]) + ' ' : '' : '') + (q.esp?.vale && q.esp.pie <= 60 ? `Esperar como mucho hasta las ${hm(q.esp.hora)}; después, andando ${q.esp.pie} min.` : '')); if (r.tarde) L.unshift('A esa hora ya no hay; esto es lo primero que sale.'); if (!r.op.length) L.push('No hay ruta en autobús que sirva.'); if (r.pieMin) L.push(`Andando todo: ${r.pieMin} min (${(r.pie.m / 1000).toFixed(1)} km). ${txtEsc(r.pie.mec)}`); return L.join('\n'); };
const horasDe = (r, j, f) => N.dia(f).v[r.i].map(v => v[j]).filter(x => x != null).sort((a, b) => a - b);
const noEsta = q => { const d = POR.busca(limpiaN(q)); if (d?.falta && !d.dudosa) return `No tengo el número ${d.num} de ${d.falta}. Díselo; los más cercanos que sí tengo: ${d.no.map(p => p.n).join(', ')}. No elijas por él.`; if (d?.si.length > 1) return `«${q}» puede ser: ${d.si.map(p => p.n).join('; ')}. Pregúntale cuál.`; const V = BUS.exacto(limpiaN(q)).varios; return V.length ? `«${q}» puede ser más de un sitio: ${V.map(p => `${p.n} (${P.calle(p.x, p.y) || 'sin calle'})`).join('; ')}. Pregúntale cuál.` : `No encuentro «${q || ''}» en el mapa de Ávila. Díselo y pídele la calle; no calcules a otro sitio por suposición.`; };
async function ordenJul(o) {
  if (o.k === 'calcula') { const v = await viajeDe(o); if (!v.a) return o.desde ? noEsta(o.desde) : 'No tengo su ubicación: pregúntale desde dónde sale.'; if (!v.b) return noEsta(o.hasta); const r = await rutas({ desde: v.a, hasta: v.b, modo: v.modo, fecha: v.dia, hora: v.hora, colchon: S.colchon }); return `De ${v.a.n} a ${v.b.n}${v.modo === 'llegar' ? `, para estar antes de las ${v.hora} con ${S.colchon} min de margen` : ''}:\n` + cuentaRuta(r); }
  const f = fecha(o.dia) || ahora().f, l = String(o.linea || '').replace(/\D/g, ''), k = o.parada && plano(o.parada), G = k ? GR.find(p => plano(p.n) === k) || GR.find(p => plano(p.n).includes(k)) : null; if (o.parada && !G) return `No hay ninguna parada que se llame «${o.parada}».`; if (l && !N.linea[l]) return `No existe la línea ${l}.`; if (!l && !G) return 'Falta la línea o la parada.';
  const out = []; for (const r of N.rutas) { if (l && r.l !== l) continue; const J = G ? r.st.map((s, j) => G.ids.includes(s) ? j : -1).filter(j => j >= 0 && j < r.st.length - 1) : [0]; for (const j of J) { const H = horasDe(r, j, f); out.push(`Línea ${r.l} hacia ${N.p[r.st.at(-1)].n}, en ${N.p[r.st[j]].n}, ${dia(f)}: ${H.length ? H.map(hm).join(' ') : 'sin servicio'}`); } }
  return (out.join('\n') || (l && G ? `La línea ${l} no para en ${G.n}.` : 'Sin horario publicado.')).slice(0, 5000);
}
async function botonJul(o) {
  if (o.k === 'ir') { const v = await viajeDe({ ...o, desde: o.desde && !/^(aqu[ií]|mi ubicaci[oó]n)$/i.test(o.desde) ? o.desde : null }).catch(() => null); return v?.b ? { tipo: 'ir', desde: o.desde && v.a?.t !== 'yo' ? v.a : null, hasta: v.b, modo: v.modo, hora: v.hora, dia: v.dia } : null; }
  if (o.k === 'parada') { const k = plano(o.nombre || o.parada || ''), g = k && (GR.find(p => plano(p.n) === k) || GR.find(p => plano(p.n).includes(k))); return g ? { tipo: 'parada', id: g.ids[0] } : null; }
  if (o.k === 'linea') { const l = String(o.n || o.linea || '').replace(/\D/g, ''); return N.linea[l] ? { tipo: 'linea', l } : null; }
  if (o.k === 'guarda' && o.nombre) { const p = await sitio(o.sitio || o.nombre); return p && p.t !== 'yo' ? { tipo: 'guarda', nombre: o.nombre.slice(0, 40), en: p.t === 'calle' || p.t === 'parada' ? p.n : P.calle(p.x, p.y) || p.n, x: p.x, y: p.y } : null; } return null;
}
const describeJul = a => a.tipo === 'ir' && a.hasta ? { titulo: 'Ruta a ' + a.hasta.n, detalle: [a.hasta.ap && 'Sitio aproximado: ' + (P.calle(a.hasta.x, a.hasta.y) || 'compruébalo en el mapa'), a.desde && 'Desde ' + a.desde.n, a.modo === 'llegar' ? 'Antes ' + deLas(a.hora) : a.modo === 'salir' ? 'Salir a las ' + a.hora : 'Salir ya', a.modo !== 'ahora' && dia(a.dia)].filter(Boolean).join(', '), directo: true, cerrado: a.dia < ahora().f } : a.tipo === 'parada' && N.p[a.id] ? { titulo: 'Parada ' + N.p[a.id].n, detalle: 'Próximos autobuses y horario', directo: true } : a.tipo === 'linea' && N.linea[a.l] ? { titulo: 'Línea ' + a.l, detalle: N.linea[a.l].nom, directo: true } : a.tipo === 'guarda' ? { titulo: 'Guardar «' + a.nombre + '»', detalle: a.en } : null;
function aplicaJul(a) { if (a.tipo === 'guarda') { dst.pon({ n: a.nombre, ...aLL(a.x, a.y) }); ponVO(); return 'Guardado en Destinos'; } if (a.tipo === 'parada') { S.t = 'paradas'; pParada.tipo = null; ve({ p: a.id }); return alto('medio'); } if (a.tipo === 'linea') { S.t = 'lineas'; pLinea.s = null; ve({ l: a.l }); return alto('medio'); } if (a.tipo === 'ir') { S.desde = a.desde; S.modo = a.modo; S.hora = a.hora; S.fecha = a.dia; pon('hasta', a.hasta); } }
const montaJul = () => { if (!INST.web) { $('jul').innerHTML = '<h1>JuLIÁn</h1><p class="s" style="margin-top:8px">Dentro de Claude no puede hablar con tu PC. Ábrelo en la app de tu pantalla de inicio.</p>'; return; } JU = JUL.montar($('jul'), { contexto: t => ctxJul(t), orden: ordenJul, boton: botonJul, describir: describeJul, aplicar: aplicaJul }); };
async function ctxJul(texto, corto) {
  const h = ahora(), co = corteDe(h.f, h.m), y = await aqui(), ag = await agenda().catch(() => []), T = plano(texto || ''), sale = (ids, n) => ids.flatMap(i => N.salidas(i, h.f, h.m, n, co)).sort((a, b) => a.t - b.t).slice(0, n).map(s => `${s.l} hacia ${N.p[s.fin].n} ${hm(s.t)}${N.retraso[h.f + '|' + s.i + '|' + s.k] ? ' (en directo)' : ''}`), cer = p => [...GR].map(g => ({ g, d: Math.hypot(g.x - p.x, g.y - p.y) })).sort((a, b) => a.d - b.d).slice(0, 4);
  const c = { ahora: `${dia(h.f)} ${h.f}, ${hm(h.m)}`, tipo_de_dia: { L: 'laborable', S: 'sábado', D: 'domingo', F: 'festivo' }[tipoDia(h.f)], datos: vivo.estado === 'si' ? 'con llegadas en directo' : 'horario oficial, sin tiempo real ahora', donde_esta: y ? { calle: P.calle(y.x, y.y) || 'fuera de Ávila', paradas_cerca: cer(y).map(q => ({ parada: q.g.n, metros: Math.round(q.d / 10) * 10, lineas: lin(q.g), proximos: corto ? undefined : sale(q.g.ids, 5) })) } : 'no se sabe',
    destinos: dst.L.map(q => ({ nombre: q.n, sitio: donde(q) })), citas: ag.map(q => ({ cita: q.n, lugar: q.l, cuando: new Date(q.t).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) })) };
  if (corto) return { ...c, paradas: GR.map(g => g.n).join(', ') };
  const cit = GR.filter(g => plano(g.n).length > 3 && T.includes(plano(g.n))).slice(0, 3); if (cit.length) c.paradas_que_nombra = cit.map(g => ({ parada: g.n, lineas: lin(g), proximos: sale(g.ids, 8) }));
  if (res && res.op) c.ruta_en_pantalla = `De ${res.desde.n} a ${res.hasta.n}: ` + cuentaRuta(res).slice(0, 1800); if (marcha) c.viaje_en_marcha = marcha.q.andando ? `Andando hacia ${marcha.a?.n}` : `Hacia ${marcha.a?.n}, con ` + marcha.q.tramos.map(s => `línea ${s.l} en ${N.p[s.a].n} a las ${hm(s.h0)}`).join(', luego ');
  c.avisos = avisos.avisos.filter(a => !a.hasta || a.hasta >= h.f).map(a => ({ titulo: a.titulo, texto: a.texto, desde: a.desde, hasta: a.hasta, lineas: a.lineas })); c.avisos_revisados = avisos.revisado;
  c.lineas = N.rutas.map(r => { const F = k => { const H = (k === 'D' && r.l === '4' ? r.tr.S : r.tr[k]).map(v => v[0]).filter(x => x != null).sort((a, b) => a - b); if (!H.length) return 'no circula'; const g = H.slice(1).map((x, i) => x - H[i]).sort((a, b) => a - b); return `${H.length} viajes, de ${hm(H[0])} a ${hm(H.at(-1))}` + (g.length ? `, cada ${g[g.length >> 1]} min` : ''); }; return { linea: r.l, hacia: N.p[r.st.at(-1)].n, laborable: F('L'), sabado: F('S'), festivo: F('D'), paradas: [...new Set(r.st.map(i => N.p[i].n))].join(', ') }; }); return c;
}

// ————— mapa del sistema —————
const PL = { v: { x: 1370, y: 1120, w: 900 }, ve: 'mapa', l: '', svg: '' };
function pPlano() { return `<div class="seg pls">${[['mapa', 'Plano'], ['tabla', 'Tabla']].map(([k, n]) => `<button data-pl="${k}" class="${PL.ve === k ? 'on' : ''}">${n}</button>`).join('')}</div>${PL.ve === 'tabla' ? tabla(N, pdl, esc) + '<p class="nota">La 3 y la 5 dan la vuelta en sentidos contrarios. La 2, solo laborables.</p>' : `<div class="pll">${['1', '2', '3', '4', '5', '6', '11'].map(l => `<button data-pll="${l}" class="${PL.l && PL.l !== l ? 'no' : ''}" aria-pressed="${PL.l === l}">${pdl(l)}</button>`).join('')}</div><div id="zp"${PL.l ? ' class="una"' : ''}>${PL.svg || '<p class="s">Cargando…</p>'}</div>`}`; }
async function montaPlano() { if (PL.ve !== 'mapa') return; if (!PL.svg) { try { const r = await fetch('plano.svg'); if (!r.ok) throw 0; PL.svg = await r.text(); } catch { return di('No se ha podido abrir el plano'); } if (S.t !== 'plano' || vista) return; return pinta(); } const z = $('zp'); if (PL.l) z.querySelectorAll(`[data-l="${PL.l}"]`).forEach(g => g.classList.add('si')); mueveP(z, PL.v, id => { pParada.tipo = null; ve({ p: id }); alto('medio'); }); }

// ————— pintar y tocar —————
function abreJul(texto) { S.t = 'julian'; vista = null; sel = null; pinta(); act.pinta(); alto('todo'); if (texto) JU?.escribir(texto); }
function pinta() {
  $('jul').hidden = S.t !== 'julian'; cont.hidden = S.t === 'julian'; if (S.t === 'julian') { document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === S.t); b.setAttribute('aria-selected', b.dataset.t === S.t); }); if (!$('jul').firstChild) montaJul(); mapa.capas.viaje = null; mapa.capas.pines = []; mapa.capas.lineas = null; mapa.capas.elige = false; pinta.cl = 'jul'; return pasa(); }
  document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.t === S.t); b.setAttribute('aria-selected', b.dataset.t === S.t); }); const c = mapa.capas; let h; const y = cont.scrollTop, cl = S.t + (vista?.ed ? 'ed' : vista?.pt !== undefined ? 'pt' : JSON.stringify(vista)) + (sel && vista !== 'marcha' ? 's' : '') + (res ? 'r' : '');
  if (S.t === 'ir') h = vista?.rg ? pRutasGuardadas() : vista === 'voy' ? pVoy() : vista === 'cor' ? pCor() : vista?.ed ? pEd() : vista?.pt !== undefined ? pPt() : vista === 'marcha' && marcha ? pMarcha() : sel ? pDet() : pIr(); else if (S.t === 'paradas') h = vista?.p ? pParada(vista.p) : pParadas(); else if (S.t === 'plano') h = vista?.p ? pParada(vista.p) : pPlano(); else if (S.t === 'lineas') h = vista?.l ? pLinea(vista.l) : vista?.p ? pParada(vista.p) : pLineas(); else h = pAvisos();
  if (S.t === 'ir' && vista === 'marcha' && marcha && !c.viaje) viajeMarcha(); if (S.t !== 'ir') { c.viaje = null; c.pines = []; } c.lineas = vista?.l ? new Set([vista.l]) : null; c.sentido = vista?.l ? pLinea.s || N.rutas.find(r => r.l === vista.l)?.s || null : null; c.sel = vista?.p || null; const ab = [...cont.querySelectorAll('details')].map(d => d.open); { const r = rutaVista(); cont.innerHTML = (S.t === 'ir' && vista === 'marcha' && marcha ? pPropuesta() : '') + DI.banda(r?.t, r?.f) + h; } if (pinta.cl === cl) { cont.scrollTop = y; cont.querySelectorAll('details').forEach((d, i) => { if (ab[i]) d.open = true; }); } else cont.scrollTop = 0; pinta.cl = cl; if (S.t === 'plano' && !vista) montaPlano();
  const pin = vista?.ed ? aXY(vista.ed) : vista?.pt; if (vista?.ed || vista?.pt !== undefined) c.pines = pin ? [pin] : []; c.elige = !!vista?.ed || !!vista?.cual; pasa();
}
const ve = (v, enf = true) => { vista = v; pinta(); act.pinta(); if (!enf) return; if (v?.l) { const Q = N.rutas.filter(r => r.l === v.l), X = N.linea[v.l].sh; act.encaja(Q.length ? Q.flatMap(r => r.st.map(s => [N.p[s].x, N.p[s].y])) : X.flatMap(s => { const o = []; for (let i = 0; i < s.length; i += 2) o.push([s[i] / 10, s[i + 1] / 10]); return o; })); } else if (v?.p) { const p = N.p[v.p]; m3 && act === m3 ? (q => m3.mira(q.cx ?? q.x, q.cy ?? q.y, q.a, 74, .46))(m3.ppi[p.id]) : mapa.va({ x: p.x, y: -p.y, z: .8 }); refresca(); } };
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { S.t = b.dataset.t; vista = S.t === 'ir' && marcha ? 'marcha' : null; if (S.t !== 'ir') sel = null; salva(); pinta(); if (S.t === 'ir') encuadra(); else act.pinta(); if (S.t === 'julian' || S.t === 'plano') return alto('todo'); if (S.t === 'lineas') act.encaja(N.paradas.filter(p => p.y > -3000).map(p => [p.x, p.y])); if (alto.v === 'bajo') alto('medio'); });
// apartado oculto: dejar pulsado «Líneas» abre el mapa de autocares interurbanos
const autocares = () => import('./autocares.js').then(m => m.abre({ ahora, tipoDia })).catch(e => { console.warn(e); di('No se ha podido abrir'); });
{ const b = document.querySelector('#tabs [data-t=lineas]'), ir = b.onclick; let t = 0, ab = false; b.onpointerdown = () => { ab = false; clearTimeout(t); t = setTimeout(() => { ab = true; autocares(); }, 600); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => clearTimeout(t); b.oncontextmenu = e => e.preventDefault(); b.onclick = e => { if (ab) { ab = false; return; } ir.call(b, e); }; }
// un solo camino para volver: lo usan las flechas de la app y el gesto de deslizar desde el borde
const hondo = () => !$('busca').hidden || (vista && vista !== 'marcha') || (vista !== 'marcha' && (sel || S.hasta)) || S.t !== 'ir';
function pasa() { try { if (hondo() && !history.state?.d) history.pushState({ d: 1 }, ''); } catch {} }
function inicio() { rgSerial++;rgNote='';rgEditId=null;calcula.n = (calcula.n || 0) + 1; S.hasta = null; res = null; sel = null; vista = null; salva(); pinta(); encuadra(); alto('medio'); }
function atras() {
  if (!$('busca').hidden) return cierraBusca();
  if(vista?.rg){vista=vista.rg==='edit'&&!vista.desdePlanner?{rg:'list'}:null;pinta();alto(vista?'todo':'medio');return;}
  if (vista === 'voy' || vista === 'cor') { vista = null; pinta(); encuadra(); return alto('medio'); }
  if (vista?.ed || vista?.pt !== undefined) { const d = vista.de || {}; S.t = d.t || 'ir'; vista = d.v ?? null; pinta(); if (S.t === 'ir') encuadra(); else act.pinta(); return alto(vista === 'voy' || vista === 'cor' ? 'todo' : 'medio'); }
  if (vista?.p || vista?.l) { const v = vista.de; ve(v ? { l: v } : null); if (S.t === 'plano') alto('todo'); return; }
  if (sel && vista !== 'marcha') { sel = null; pinta(); return encuadra(); }
  if (S.t !== 'ir') { S.t = 'ir'; vista = marcha ? 'marcha' : null; salva(); pinta(); return encuadra(); }
  if (S.hasta && vista !== 'marcha') inicio();
}
addEventListener('popstate', () => { if (hondo()) { atras(); pasa(); } });
const pon = (k, p) => { if(!rgEditId)rgNote='';rgSerial++;S[k] = p; if (k === 'hasta') recuerda(p); if (p.t === 'parada' && k === 'nada') return; salva(); vista = null; sel = null; res = null; S.t = 'ir'; pinta(); encuadra(); alto('medio');
  if (k === 'hasta' && S.desde?.t === 'yo' && Date.now() - (yo?.t || 0) > 120000) S.desde = null;   // ubicación vieja
  if (k === 'hasta' && !S.desde) { di('Buscando tu ubicación…'); const n = calcula.n; ubica().then(y => { if (y && !S.desde && S.hasta === p && n === calcula.n) { S.desde = y; salva(); if (!vista) pinta(); buscaRuta(); } }); return; } buscaRuta(); };
cont.addEventListener('click', e => { if(CMP.click(e,specCompara(sel&&!sel.andando?sel:res?.op?.[0]),pinta,()=>{sel=null;busOptionsOpen=true;pinta();encuadra();requestAnimationFrame(()=>cont.querySelector('#bus-options')?.scrollIntoView({block:'start',behavior:'smooth'}));}))return; e.target.closest('[data-avi]')?.classList.toggle('todo'); const b = e.target.closest('button,[data-a]'); if (!b) return; const d = b.dataset;
  if(d.rg||d.rgUse||d.rgEdit||d.rgRemove)return rgToca(d);
  if (d.di) return DI.toca(d.di);
  if (d.esc || d.a === 'escsi') { guarda('escno', d.esc ? { ...Object.fromEntries(escNo().map(i => [i, ahora().f])), [d.esc]: ahora().f } : {}); sel = null; res = null; pinta(); buscaRuta(); return di(d.esc ? 'Hoy, sin ellas' : 'Contamos con ellas'); }
  if (d.pl) { PL.ve = d.pl; return pinta(); } if (d.pll) { PL.l = PL.l === d.pll ? '' : d.pll; return pinta(); }
  if (d.son) { const k = d.k; if (sonando === k) return SON.para(); SON.prueba(d.son, () => { sonando = null; if (S.t === 'lineas' && !vista) pinta(); }); sonando = k; pinta(); return; }
  if (d.vo) return pon('hasta', VO[d.vo]); if (d.a === 'inicio') return inicio(); if (d.re) return pon('hasta', REC[d.re]); if (d.a === 'mas') { res.mas = 1; return pinta(); } if (d.a === 'hor') { pParada.hor = vista.p; return pinta(); } if (d.a === 'flota') { flota.ve = 1; return pinta(); }
  if (d.x) { if (d.x === 'hasta') return inicio(); calcula.n = (calcula.n || 0) + 1; S.desde = null; res = null; sel = null; salva(); pinta(); encuadra(); return; }
  if (d.ed) return abreEd({ ...dst.L.find(q => q.id === d.ed) }); if (d.a === 'nuevod') { const v = { t: 'ir', v: 'voy' }; return abreBusca('sitio', p => abreEd({ ...aLL(p.x, p.y), sug: p.n }, v)); }
  if (d.a === 'edbusca') { const e = vista; return abreBusca('sitio', p => { Object.assign(e.ed, aLL(p.x, p.y)); vista = e; S.t = 'ir'; pinta(); alto('medio'); act.encaja([[p.x, p.y]]); }); }
  if (d.a === 'edborra') { if (!vista.seguro) { vista.seguro = true; return pinta(); } dst.borra(vista.ed.id); ponVO(); atras(); return di('Destino borrado'); }
  if (d.a === 'edguarda') { const e = vista.ed; e.n = $('edn').value.trim() || e.sug || ''; if (!e.n) { $('edn').focus(); return di('Ponle un nombre'); } if (e.lat == null) return di('Toca el mapa o busca el sitio'); dst.pon({ id: e.id, n: e.n, lat: e.lat, lon: e.lon }); ponVO(); atras(); return di('Destino guardado'); }
  if (d.a === 'ptcor') return corrige(vista.pt.sitio || vista.pt); if (d.a === 'corhasta') return corrige(S.hasta); if (d.a === 'abrecor') { vista = 'cor'; pinta(); return alto('todo'); } if (d.cor) { COR = COR.filter(c => c.id !== d.cor); guarda('correcciones', COR); ponCOR(); pinta(); return di('Vuelve a estar como en el mapa'); }
  if (d.a === 'corguarda') { const e = vista.ed; if (e.k !== 'portal') e.n = $('edn').value.trim(); if (!e.n) { $('edn').focus(); return di('Ponle un nombre'); } if (e.lat == null) return di('Toca el mapa donde está'); return guardaCor(); } if (d.a === 'corquita') { if (!vista.seguro) { vista.seguro = true; return pinta(); } return guardaCor(true); }
  if (d.a === 'casa') { const c = casa(); if (!c) return abreBusca('sitio', p => abreEd({ n: 'Casa', ...aLL(p.x, p.y) }, { t: 'ir', v: null })); S.desde = null; S.modo = 'ahora'; return pon('hasta', { t: 'sitio', v: c.id, n: c.n, ...aXY(c) }); } if (d.a === 'gsuave') { S.suave = !S.suave; salva(); pinta(); return sigueme(); } if (d.a === 'gira') { pideBrujula(); if (marcha.libre) { marcha.libre = false; marcha.gira = true; } else marcha.gira = !marcha.gira; guarda('marcha', { ...marcha, libre: false }); pinta(); return conGPS() ? sigueme(true) : act === m3 ? m3.va({ a: 0 }) : mapa.va({ ...mapa.v, a: marcha.gira ? GU?.z?.r || 0 : 0 }); } if (d.a === 'suave') { S.suave = !S.suave; salva(); sel = null; res = null; pinta(); return buscaRuta(); }
  if (d.a === 'guardahasta') return guardaPt(S.hasta); if (d.a === 'ptguarda') return guardaPt(vista.pt); if (d.a === 'ptdesde' || d.a === 'pthasta') return pon(d.a.slice(2), vista.pt);
  if (d.a === 'ptusa') { const v = vista; v.alElegir(v.pt); return; }
  if (d.a === 'abrevoy') { vista = 'voy'; pinta(); alto('todo'); return; } if (d.a === 'cierravoy') return atras(); if (d.a === 'voyolvida') { voy.olvida(); dst.sinVoyager(); ponVO(); pinta(); return; }
  if (d.a === 'voyclave') { const k = $('voyk').value.trim(); if (!k) return di('Falta la clave'); b.textContent = 'Conectando…'; traeVO(() => deClave(k, calleDe)).then(() => { di('Destinos traídos'); pinta(); }, e => { di(e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'Sin conexión con GitHub' : e.message); b.textContent = 'Conectar'; }); return; }
  if (d.p) abreBusca(d.p, p => pon(d.p, p)); else if (d.m) { S.modo = d.m; if (d.m === 'salir' && !res) S.hora = hm(ahora().m).slice(0, 5); res = null; salva(); pinta(); buscaRuta(); } else if (d.c) { S.colchon = +d.c; salva(); res = null; pinta(); buscaRuta(); }
  else if (d.o) { sel = d.o === 'pie' ? { andando: true } : res.op[d.o]; pinta(); encuadra(); }
  else if (d.s) { if (S.t === 'ir') S.t = 'paradas'; pParada.tipo = null; ve({ p: d.s, de: vista?.l }); } else if (d.n) { pLinea.s = null; ve({ l: d.n }); } else if (d.v) { pLinea.s = d.v; ve(vista, false); } else if (d.d) { pParada.tipo = d.d; pinta(); }
  else if (d.a === 'cambia') { [S.desde, S.hasta] = [S.hasta, S.desde]; salva(); res = null; pinta(); buscaRuta(); } else if (d.a === 'atras') atras(); else if (d.a === 'avisos') { S.t = 'avisos'; vista = null; sel = null; pinta(); act.pinta(); } else if (d.a === 'noinst') { guarda('sininst', true); pinta(); } else if (d.a === 'empieza') { if((sel?.f||res?.f)>ahora().f){di('Esta ruta es para otro día. Vuelve a abrirla cuando salgas.');return;} if(!sel?.andando&&sel?.f===ahora().f&&Number.isFinite(sel.dep)&&sel.dep<ahora().m-2){di('Esa salida ya pasó. Recalculo.');sel=null;S.modo='ahora';S.fecha=null;buscaRuta();return;} noQuiero.clear(); propuesta = null; empieza(sel); refresca(); } else if (d.a === 'cambiar') cambia(); else if (d.a === 'sigo') { if (propuesta) noQuiero.add(llave(propuesta)); propuesta = null; pinta(); } else if(d.a==='busdone'){if(!busArrivalOK()||!confirm('¿Confirmas que has realizado este trayecto en autobús?'))return;if(!recordBusArrival()){di('No se pudo registrar la llegada.');return;}marcha=null;guarda('marcha',null);vista=null;sel=null;gps(false);pinta();encuadra();di('Viaje en bus confirmado.');} else if (d.a === 'acaba') { marcha = null; guarda('marcha', null); vista = null; sel = null; gps(false); pinta(); encuadra(); } else if (d.a === 'replan') { marcha = null; guarda('marcha', null); vista = null; sel = null; S.modo = 'ahora'; (async () => { const p = await ubica(true); if (p) S.desde = p; pinta(); buscaRuta(); })(); }
  else if (d.a === 'bparada') abreBusca('parada', p => ve({ p: p.ids[0] })); else if (d.a === 'fav') { const i = vista.p; if (esFav(i)) S.favs = S.favs.filter(f => f.ids[0] !== i); else S.favs.push({ t: 'parada', n: N.p[i].n, ids: [i], x: N.p[i].x, y: N.p[i].y }); salva(); pinta(); } else if (d.a === 'desdeaqui' || d.a === 'hastaaqui') { const p = N.p[vista.p]; pon(d.a === 'desdeaqui' ? 'desde' : 'hasta', { t: 'parada', n: p.n, ids: [p.id], x: p.x, y: p.y }); } });
cont.addEventListener('input', e => { if (e.target.id.startsWith('rg-'))rgCaptura(); if (e.target.id === 'edn' && vista?.ed) vista.ed.n = e.target.value; });
cont.addEventListener('change', e => { if(CMP.change(e,pinta))return; if(e.target.id.startsWith('rg-')){rgCaptura();return;} if (e.target.id === 'voyf') { const f = e.target.files[0]; if (f) { di('Leyendo la copia…'); traeVO(() => deArchivo(f, calleDe)).then(() => { di('Destinos traídos'); pinta(); }, x => di(x.message)); } return; } if (e.target.id === 'hora' && e.target.value) S.hora = e.target.value; else if (e.target.id === 'fecha') S.fecha = e.target.value; else return; salva(); buscaRuta(); });
const tocado = (p, x, y) => {
  if (vista?.ed) { const q = p || (x == null ? null : { x, y }); if (!q) return; Object.assign(vista.ed, aLL(q.x, q.y)); if (!vista.ed.id && !vista.ed.cor) vista.ed.sug = p ? p.n : puntoEn(x, y).n; $('edn')?.blur(); pinta(); return act.pinta(); }
  if (vista?.cual) { if (!p && x == null) return; vista.pt = p ? deParada(p) : puntoEn(x, y); pinta(); return act.pinta(); }
  if (p) { S.t = 'paradas'; pParada.tipo = null; ve({ p: p.id, de: vista?.l }, false); refresca(); if (alto.v === 'bajo' || alto.v === 'corto') alto('medio'); return; }
  if (x == null || vista === 'marcha' || vista === 'voy' || vista === 'cor' || Math.hypot(x, y) > 9000) return; abrePunto(puntoEn(x, y));
}; mapa.alTocar = tocado;

// ————— panel —————
function alto(v) { alto.v = v; const H = innerHeight, an = innerWidth >= 740, h = an ? 0 : v === 'bajo' ? 124 : v === 'corto' ? Math.min(H * .5, 312) : v === 'todo' ? H * .92 : Math.round(H * .54); $('hoja').style.setProperty('--v', (an ? H : h) + 'px'); const p = { b: Math.min(h, H * .6), l: an ? $('hoja').offsetWidth + 24 : 0, t: 0, r: 64 }; mapa.pad = p; if (m3) m3.pad = p; act.pinta(); if (m3) m3.sucio = true; }
{ const a = $('asa'); let y0 = 0, h0 = 0, on = false; a.onpointerdown = e => { on = true; y0 = e.clientY; h0 = parseFloat($('hoja').style.getPropertyValue('--v')); a.setPointerCapture(e.pointerId); $('hoja').style.transition = 'none'; }; a.onpointermove = e => { if (on) $('hoja').style.setProperty('--v', Math.max(100, Math.min(innerHeight * .94, h0 + y0 - e.clientY)) + 'px'); }; a.onpointerup = a.onpointercancel = e => { if (!on) return; on = false; $('hoja').style.transition = ''; const h = h0 + y0 - e.clientY, H = innerHeight; if (Math.abs(y0 - e.clientY) < 6) return alto(alto.v === 'medio' ? 'todo' : alto.v === 'todo' ? 'bajo' : 'medio'); alto(h < H * .3 ? 'bajo' : h > H * .72 ? 'todo' : 'medio'); }; }
addEventListener('resize', () => alto(alto.v));

// ————— autobuses en el mapa: posición real si la hay; si no, la que les toca por horario —————
function busesHorario() { const h = ahora(), o = []; N.rutas.forEach((r, i) => N.dia(h.f).v[i].forEach((v, k) => { let a = -1, b = -1; for (let j = 0; j < v.length; j++) { if (v[j] == null) continue; const t = v[j] + N.ret(h.f, i, k, j); if (t <= h.m) a = j; else { b = j; break; } } if (a < 0 || b < 0) return; const ta = v[a] + N.ret(h.f, i, k, a), tb = v[b] + N.ret(h.f, i, k, b), L = []; for (let j = a; j < b; j++) for (let q = 0; q < r.seg[j].length; q += 2) L.push([r.seg[j][q] / 10, r.seg[j][q + 1] / 10]); let T = 0; for (let q = 1; q < L.length; q++) T += Math.hypot(L[q][0] - L[q - 1][0], L[q][1] - L[q - 1][1]); const D = Math.max(.7, tb - ta), dw = Math.min(.28, D * .3), z = Math.min(1, Math.max(0, (h.m - ta - dw) / (D - dw))); let s = T * (z < .2 ? z * z / .32 : z > .8 ? 1 - (1 - z) * (1 - z) / .32 : (z - .1) / .8); for (let q = 1; q < L.length; q++) { const dx = L[q][0] - L[q - 1][0], dy = L[q][1] - L[q - 1][1], l = Math.hypot(dx, dy); if (l && (s <= l || q === L.length - 1)) { const f = Math.min(1, s / l); o.push({ l: r.l, ref: i + '.' + k, x: L[q - 1][0] + dx * f, y: L[q - 1][1] + dy * f, a: Math.atan2(dy, dx), est: true, des: N.p[r.st.at(-1)].n }); break; } s -= l; } })); return o; }
async function mueve() { if (document.hidden) return; let B = null; if (vivo.estado === 'si') { const Q = vista?.l ? N.rutas.filter(r => r.l === vista.l).flatMap(r => [r.st[0], r.st[r.st.length >> 1]]) : ['1', '87', '222', '51', '171']; B = await posiciones(N, M, [...new Set(Q)]); } if (B) for (const b of B) b.des = N.p[b.fin]?.n || (b.fin === '233' ? 'Aldea del Rey Niño' : ''); mapa.capas.buses = B?.length ? B : busesHorario(); act.pinta === mapa.pinta ? mapa.pinta() : m3 && (m3.sucio = true); if (act === mapa) mapa.pinta(); }
async function refresca() {
  const h = ahora(); if (document.hidden) return;
  const enRuta = S.t === 'ir' && vista === 'marcha' && marcha && !marcha.q.andando && marcha.f === h.f, enLista = S.t === 'ir' && !vista && !sel && !marcha && res && res.f === h.f && Math.abs(res.t - h.m) < 90;
  if (vista?.p) { if (await directoDe([vista.p], h.f, h.m) && vista) pinta(); return; }
  if (enLista) {
    // la lista se rehace con los retrasos de ahora (la búsqueda ya pide el directo)
    if (Date.now() - (refresca.lista || 0) < 40000) return; refresca.lista = Date.now();
    const n = calcula.n, vale = () => n === calcula.n && !sel && !vista && !marcha && S.t === 'ir', q = await rutas({ desde: S.desde, hasta: S.hasta, modo: S.modo, fecha: S.fecha, hora: S.hora, colchon: S.colchon }, vale);
    if (q && vale()) { res = q; pinta(); } return;
  }
  if (!enRuta) return;
  await directoDe([...new Set([...marcha.q.tramos.map(s => s.a), ...TODOS()])], h.f, h.m);
  recalcula(); const b = propuesta?.bus; if (b && await directoDe([b.a], h.f, h.m)) recalcula();
  if (vista) pinta();
}

// ————— 3D —————
async function pon3d(v) { S3(v); guarda('3d', v); if (!v) { act = mapa; m3?.activa(false); $('m3').hidden = $('m3e').hidden = $('bgi').hidden = true; $('m2').hidden = false; $('b3d').textContent = '3D'; mapa.mide(); return; } if (!m3) { const { Mapa3D } = await import('./mapa3d.js'); if (!Mapa3D.puede()) throw new Error('sin WebGL'); const c = $('carga3'); c.hidden = false; $('m3').hidden = $('m3e').hidden = false; $('m3').style.visibility = $('m3e').style.visibility = 'hidden'; const n = new Mapa3D($('m3'), $('m3e'), M, N, mapa.capas); n.pad = mapa.pad; n.alTocar = tocado; n.alSeguir = ficha; try { await n.arranca(k => { c.firstChild.style.width = 6 + 94 * k + '%'; }); } finally { c.hidden = true; $('m3').style.visibility = $('m3e').style.visibility = ''; } m3 = n; } act = m3; m3.pad = mapa.pad; $('m3').hidden = $('m3e').hidden = $('bgi').hidden = false; $('m2').hidden = true; $('b3d').textContent = '2D'; m3.mide(); m3.activa(true); m3.pinta(); if (mapa.capas.viaje) encuadra(); }
const S3 = v => { pon3d.v = v; }; const intenta3d = () => pon3d(true).catch(e => { console.warn(e); m3 = null; pon3d(false); di('Este aparato no puede con el 3D; sigues en 2D'); });
$('b3d').onclick = () => pon3d.v ? pon3d(false) : intenta3d(); $('bgi').onclick = () => m3?.va({ a: m3.v.a + Math.PI / 4 }); $('byo').onclick = async () => { const p = await ubica(); if (p) { act === m3 ? m3.va({ x: p.x, y: p.y, d: 320 }) : mapa.va({ x: p.x, y: -p.y, z: .6 }); if (S.t === 'paradas' && !vista) pinta(); } };

// ————— ficha del autobús que se sigue, con su motor —————
function ficha(b) { const e = $('ficha'); if (!b) { e.hidden = true; m3?.suena(false); SO = false; return; } const k = modeloDe(b.ref), M = MODELO[k]; e.hidden = false; e.innerHTML = `${pdl(b.l)}<span><b>${esc(M.n)}</b><small>${FLOTA[b.ref] ? 'Coche ' + esc(b.ref) : 'Modelo orientativo'}, ${esc(M.t.toLowerCase())}</small></span><button aria-label="${SO ? 'Quitar' : 'Oír'} el motor" aria-pressed="${SO}"><svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/>${SO ? '<path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg></button>`; e.lastElementChild.onclick = () => { SO = !SO; if (SO) SON.abre(); m3?.suena(SO); ficha(b); }; }
let SO = false, sonando = null;
const flota = () => !flota.ve ? '<button class="bt k" data-a="flota" style="margin-top:16px">Oír los motores</button>' : `<h2>Motores</h2><p class="s">Sonido sintetizado.</p>${[['man', 'diesel'], ['volvo', 'hibrido'], ['citarok', 'suave'], ['citaro', 'suave']].map(([k, m]) => `<button class="fi" data-son="${m}" data-k="${k}"><span class="ic">${sonando === k ? IC.para : IC.toca}</span><span><b>${esc(MODELO[k].n)}</b><span class="s">${esc(MODELO[k].t)}. Coches ${Object.keys(FLOTA).filter(f => FLOTA[f] === k).join(', ')}</span></span><span></span></button>`).join('')}<h2>Para comparar</h2><p class="s">En Ávila no circula ninguno de estos dos.</p>${[['gas', 'Autobús de gas natural'], ['electrico', 'Autobús eléctrico']].map(([m, n]) => `<button class="fi" data-son="${m}" data-k="${m}"><span class="ic">${sonando === m ? IC.para : IC.toca}</span><span><b>${n}</b></span><span></span></button>`).join('')}`;
const IC = { toca: '<svg viewBox="0 0 24 24"><path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/></svg>', para: '<svg viewBox="0 0 24 24"><path d="M7 7h10v10H7z" fill="currentColor"/></svg>' };

// ————— transferencia privada desde Voyager: solo abre el planificador, nunca inicia un viaje —————
const marcaMovilidad=()=>location.hash==='#handoff'||new URLSearchParams(location.search).get('handoff')==='1';
function recibeMovilidad(){
  if(!marcaMovilidad())return false;
  const h=CMP.consumeHandoff();
  if(!h){di('Enlace caducado o no disponible. Vuelve a abrirlo desde Voyager o Bici.');return 'ignored';}
  if(marcha&&ahora().f<=marcha.f){di('Hay un viaje en marcha. Termina ese viaje antes de abrir la ruta recibida.');return 'ignored';}
  const a=aXY(h.a),b=aXY(h.b);
  if(!a||!b||Math.hypot(a.x,a.y)>9000||Math.hypot(b.x,b.y)>9000){di('El trayecto recibido queda fuera del mapa urbano de Ávila.');return 'ignored';}
  if(h.bike&&(!N.p[h.bike.boarding]||!N.p[h.bike.alighting])){di('Las paradas seleccionadas ya no están disponibles. Recalcula en Bici.');return 'ignored';}
  // Solo una transferencia válida y sin viaje activo puede reemplazar el plan visible.
  if(marcha){marcha=null;guarda('marcha',null);}
  gps(false);vista=null;sel=null;res=null;S.t='ir';
  S.desde={t:'sitio',n:h.a.name,x:a.x,y:a.y};S.hasta={t:'sitio',n:h.b.name,x:b.x,y:b.y};
  if(h.bike){const board=N.p[h.bike.boarding],end=N.p[h.bike.alighting];if(!board||!end){di('Las paradas seleccionadas ya no están disponibles. Recalcula en Bici.');return 'ignored';}S.desde.bikeStop=board.id;S.hasta.bikeStop=end.id;}
  if(Number.isFinite(h.when)&&h.when>Date.now()+60000){const t=new Date(h.when);S.modo='salir';S.fecha=iso(t);S.hora=hm(t.getHours()*60+t.getMinutes());}else {S.modo='ahora';S.fecha=null;}
  salva();di(h.bike?'Bici + bus: bici atada en origen de la ida. Revisa horarios y paradas elegidas.':'Trayecto recibido de Voyager. Puedes calcularlo o guardar el destino.');return 'accepted';
}
addEventListener('hashchange',()=>{if(recibeMovilidad()==='accepted'){pinta();if(S.desde&&S.hasta)buscaRuta();else encuadra();}});
const desdeVoyager=recibeMovilidad();
// ————— en marcha —————
alto('medio'); if (marcha && ahora().f > marcha.f) { marcha = null; guarda('marcha', null); } if (S.t === 'julian') S.t = 'ir'; if (marcha) { S.t = 'ir'; vista = 'marcha'; res = null; if(!desdeVoyager)gps(true); } pinta(); act.encaja(N.paradas.filter(p => p.y > -3000).map(p => [p.x, p.y])); traeAvisos(); mueve();
if (S.desde && S.hasta && !marcha) buscaRuta(); (async () => { const L = await llegadas('51'); if (L) { const h = ahora(); try { if (await horarioDia(N, h.f)) { for (const l of N.dias[h.f].nuevas) console.info('paradas nuevas en la línea', l); } } catch {} aplica(N, h.f, '51', L, h.m); if (S.desde && S.hasta && !sel && !marcha) buscaRuta(true); else if (S.t !== 'ir') pinta(); mueve(); } })();
if(!desdeVoyager)traeVO(() => alAbrir(calleDe)).catch(() => {}); if (lee('3d', true)) intenta3d(); setInterval(traeAvisos, 300000); setInterval(() => { if (vivo.estado === 'si') mueve(); }, 25000); setInterval(() => { if (vivo.estado !== 'si') mueve(); }, 1500); setInterval(() => { if (vivo.estado !== 'si' && !document.hidden && act === m3 && m3?.v.d < 600) mapa.capas.buses = busesHorario(); }, 120); setInterval(refresca, 20000); setInterval(() => { if (vista === 'marcha' || (vista?.p && !document.hidden)) pinta(); }, 8000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (vista === 'marcha') despierta(); traeAvisos(); mueve(); refresca(); } });
if ('serviceWorker' in navigator && INST.web && document.querySelector('link[rel=manifest]')) { const alEmpezar = Date.now(); let nuevo = null; const ya = () => { if (nuevo) nuevo.postMessage('ya'); }; if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (nuevo) location.reload(); });
  navigator.serviceWorker.register('sw.js').then(g => { const mira = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { nuevo = w; if (Date.now() - alEmpezar < 20000 && !hondo() && !marcha) ya(); } }); if (g.waiting && navigator.serviceWorker.controller) { nuevo = g.waiting; if (!hondo() && !marcha) ya(); } mira(g.installing); g.addEventListener('updatefound', () => mira(g.installing)); document.addEventListener('visibilitychange', () => { if (document.hidden && !marcha) ya(); else g.update().catch(() => {}); }); }).catch(() => {}); }
window.__app = { get marcha() { return marcha; }, get act() { return act; }, get GU() { return GU; }, sitio, ordenJul, encuentra, P, S, N, mapa, get m3() { return m3; }, get res() { return res; }, buscaRuta, pon3d };
