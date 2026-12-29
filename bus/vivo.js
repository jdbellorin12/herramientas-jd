// Datos en directo del servicio público de Avanza: llegadas, posición de los autobuses y horario del día.
import { lista, viajes } from './horario.js';
const API = 'https://apisvt.avanzagrupo.com/lineas/';
export const vivo = { estado: 'probando', ultimo: 0, fallo: 0 };
async function pide(u) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(API + u, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }
const cache = new Map();
export async function llegadas(id) {
  const c = cache.get(id); if (c && Date.now() - c.t < 15000) return c.d;
  if (vivo.estado === 'no' && Date.now() - vivo.fallo < 60000) return null;
  try { const j = await pide('getTraficosParada?empresa=14&parada=' + encodeURIComponent(id) + '&linea='); const d = (j.data?.traficos || []).map(q => ({ l: String(q.coLinea), fin: String(q.coDestino), des: String(q.dsDestino || ''), ref: String(q.ref), min: +q.minres, hora: String(q.llegada || ''), lat: +q.lat, lon: +q.lon })).filter(q => isFinite(q.min)); vivo.estado = 'si'; vivo.ultimo = Date.now(); cache.set(id, { t: Date.now(), d }); return d; } catch { vivo.estado = 'no'; vivo.fallo = Date.now(); return null; }
}
// Paradas desde las que se ven todos los autobuses en marcha: una cada diez, más o menos, de cada línea
export function antenas(N) {
  let faltan = []; N.rutas.forEach((r, i) => { const n = r.st.length; if (n < 8) return; for (let j = 7; j < n + 3; j += 10) faltan.push([i, Math.min(j, n - 2)]); });
  const sirve = (id, [i, j]) => N.p[id].r.some(([a, b]) => a === i && Math.abs(b - j) <= 4), ids = [];
  while (faltan.length) { let m = null, c = 0; for (const id in N.p) { const x = faltan.filter(z => sirve(id, z)).length; if (x > c) { c = x; m = id; } } if (!m) break; ids.push(m); faltan = faltan.filter(z => !sirve(m, z)); }
  return ids;
}
// Une cada llegada en vivo con su viaje del horario y anota el retraso o adelanto
export function aplica(N, f, id, L, ahora) {
  const usado = new Set(); for (const q of L) { const t = q.hora ? +q.hora.slice(0, 2) * 60 + +q.hora.slice(3, 5) + (+q.hora.slice(6, 8) || 0) / 60 : ahora + q.min; let m = null; for (const [i, j] of N.p[id].r) { const r = N.rutas[i]; if (r.l !== q.l || j === r.st.length - 1) continue; const bien = r.st.at(-1) === q.fin; N.dia(f).v[i].forEach((v, k) => { if (v[j] == null || usado.has(i + '|' + k)) return; const e = Math.abs(v[j] - t); if (e <= 14 && (!m || e + (bien ? 0 : 20) < m.e)) m = { e: e + (bien ? 0 : 20), i, j, k, d: t - v[j] }; }); } if (m) { usado.add(m.i + '|' + m.k); const cl = f + '|' + m.i + '|' + m.k, v = N.retraso[cl]; if (!v || m.j <= v.j || Date.now() - v.cuando > 20000) N.retraso[cl] = { j: m.j, m: m.d, cuando: Date.now() }; q.viaje = m; } }
}
export async function posiciones(N, M, ids) { const B = new Map(); const R = await Promise.all(ids.map(llegadas)); for (const L of R) for (const q of L || []) if (q.lat > 40 && q.lon < -4) if (!B.has(q.ref) || q.min < B.get(q.ref).m) B.set(q.ref, { l: q.l, fin: q.fin, m: q.min, x: (q.lon - M.lon) * M.kx, y: (q.lat - M.lat) * M.ky, ref: q.ref }); return [...B.values()]; }
// Horario oficial de una fecha concreta, tal como esté publicado en ese momento
export async function horarioDia(N, f) {
  const cl = 'horario:' + f; let D = null; try { const g = JSON.parse(localStorage.getItem(cl)); if (g && Date.now() - g.t < 6 * 3600e3) D = g.d; } catch {}
  if (!D) { D = {}; const fx = f.replaceAll('-', ''); const ok = await Promise.all(N.rutas.map(async r => { const j = await pide('getTeoricosDia?empresa=14&linea=' + r.l.padStart(3, '0') + '&iv=' + r.s + '&fx=' + fx); const T = j.data || {}, o = {}; for (const k in T) if (k.startsWith('P_') && T[k]?.[0]) o[k.slice(2)] = (Object.values(T[k][0])[0] || []).map(h => h.replace(':', '')).join(''); D[r.l + r.s] = o; return Object.keys(o).length; }));
    if (!ok.some(n => n > 3)) return false; try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k?.startsWith('horario:') && k < 'horario:' + f) localStorage.removeItem(k); } localStorage.setItem(cl, JSON.stringify({ t: Date.now(), d: D })); } catch {} }
  const base = N.dia(f); let nuevas = []; N.dias[f] = { origen: 'hoy', v: N.rutas.map((r, i) => { const T = D[r.l + r.s] || {}; const ex = Object.keys(T).filter(s => !r.st.includes(s) && T[s]); if (ex.length) nuevas.push(r.l); if (!Object.keys(T).length) return []; const V = viajes(r.st.map(s => lista(T[s] || '')), r.d); return V.length ? V : base.v[i]; }) }; N.dias[f].nuevas = [...new Set(nuevas)]; N.retraso = {}; return true;
}
