// Tus destinos, guardados solo en este aparato. Los de Voyager llevan vk; si los editas o borras aquí, se respeta.
const K = 'tb:destinos', lee = () => { try { return JSON.parse(localStorage.getItem(K)) || null; } catch { return null; } };
let D = lee() || { L: [], fuera: [] }; const salva = () => { try { localStorage.setItem(K, JSON.stringify(D)); } catch {} }, id = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const dst = {
  get L() { return D.L; },
  migra(L) { if (!lee() && L?.length) this.funde(L); },
  pon({ id: i, n, lat, lon }) { const q = D.L.find(q => q.id === i); if (q) Object.assign(q, { n, lat, lon, ed: 1 }); else D.L.push({ id: id(), n, lat, lon }); salva(); },
  borra(i) { const q = D.L.find(q => q.id === i); if (q?.vk) D.fuera.push(q.vk); D.L = D.L.filter(q => q.id !== i); salva(); },
  funde(V) { const vk = v => v.id ?? v.n, ya = new Set(); for (const v of V) { const k = vk(v); if (D.fuera.includes(k) || D.fuera.includes(v.n)) continue; const q = D.L.find(q => q.vk && (q.vk === k || q.vk === v.n)); if (!q) D.L.push({ id: id(), vk: k, n: v.n, lat: v.lat, lon: v.lon }); else { q.vk = k; if (!q.ed) { q.n = v.n; if (v.lat != null) { q.lat = v.lat; q.lon = v.lon; } } } ya.add(k); } D.L = D.L.filter(q => !q.vk || q.ed || ya.has(q.vk)); salva(); },
  sinVoyager() { D = { L: D.L.filter(q => !q.vk), fuera: [] }; salva(); },
  cerca({ lat, lon }) { return D.L.some(q => q.lat != null && Math.hypot((q.lat - lat) * 111200, (q.lon - lon) * 84300) < 40); }
};
