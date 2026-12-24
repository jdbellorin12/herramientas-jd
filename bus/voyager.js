// Tus sitios guardados en Voyager. Se quedan solo en este aparato: ni el código ni la web los llevan.
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, pon = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const REPO = 'jdbellorin12/voyager-datos', K = 'tb:voyager', C = 'tb:voyager.clave', G = 'tb:voyager.geo';
export const voy = { get d() { return lee(K, null); }, get clave() { return !!lee(C, null); }, olvida() { [K, C, G, 'tb:voyager.agenda'].forEach(k => pon(k, null)); } };
async function donde(q, calle) {
  const m = String(q).match(/^\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*$/); if (m) return { lat: +m[1], lon: +m[2] };
  const g = lee(G, {})[q] || lee('voyager.geo', {})[q]; if (g) return g;
  try { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000), r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=es&q=' + encodeURIComponent(q), { signal: c.signal }); clearTimeout(t); const j = await r.json(); if (r.ok && j[0]) { const p = { lat: +j[0].lat, lon: +j[0].lon }; pon(G, { ...lee(G, {}), [q]: p }); await new Promise(s => setTimeout(s, 1100)); return p; } } catch {}
  return /vila\b/i.test(q) ? calle(q) : null;   // sin buscador: la mitad de la calle, con el mapa propio
}
// j: los datos de Voyager. Solo se miran los destinos y cuáles tienes fijados
async function mete(j, calle) {
  if (!Array.isArray(j?.destinations)) throw new Error('Ese archivo no es una copia de Voyager'); const pin = j.destPin || {}, L = [];
  for (const x of j.destinations) { if (!x?.name || !x.query) continue; const p = await donde(x.query, calle); L.push({ id: String(x.id ?? x.name), n: String(x.name), lat: p?.lat ?? null, lon: p?.lon ?? null, v: pin[x.id]?.v || 0 }); }
  L.sort((a, b) => b.v - a.v); pon(K, { t: Date.now(), L }); return L;
}
export const deArchivo = async (f, calle) => { let j; try { j = JSON.parse(await f.text()); } catch { throw new Error('Ese archivo no es una copia de Voyager'); } return mete(j, calle); };
export async function deClave(clave, calle) {
  const k = clave || lee(C, null); if (!k) return null;
  const r = await fetch(`https://api.github.com/repos/${REPO}/contents/voyager.json?t=${Date.now()}`, { headers: { Authorization: 'Bearer ' + k, Accept: 'application/vnd.github.raw' }, cache: 'no-store' });
  if (r.status === 401 || r.status === 403 || r.status === 404) throw new Error('GitHub no acepta esa clave'); if (!r.ok) throw new Error('GitHub no responde ahora');
  const L = await mete(await r.json(), calle); if (clave) pon(C, clave); return L;
}
// En el mismo navegador donde ya usas Voyager no hay que hacer nada; con clave, se renueva solo cada 6 horas
export async function alAbrir(calle) { const a = lee('voyager.v1', null); if (a?.destinations?.length) return mete(a, calle); if (voy.clave && Date.now() - (voy.d?.t || 0) > 6 * 36e5) return deClave(null, calle); return null; }
// Citas con lugar que Voyager guarda en tus datos privados; solo si este aparato tiene la clave o ya las tiene Voyager
let agT = 0; export async function agenda() {
  if (voy.clave && Date.now() - agT > 36e5) { agT = Date.now(); try { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), r = await fetch(`https://api.github.com/repos/${REPO}/contents/agenda.json?t=${Date.now()}`, { headers: { Authorization: 'Bearer ' + lee(C, null), Accept: 'application/vnd.github.raw' }, cache: 'no-store', signal: c.signal }); clearTimeout(t); if (r.ok) pon('tb:voyager.agenda', await r.json()); } catch {} }
  const n = Date.now(), j = lee('tb:voyager.agenda', null) || lee('voyager.agenda', null); return (j?.citas || []).filter(c => c?.l && c.f > n - 36e5 && c.t < n + 14 * 864e5).sort((a, b) => a.t - b.t).slice(0, 25);
}
