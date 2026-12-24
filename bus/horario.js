// Convierte las listas de horas por parada que publica Avanza en viajes completos.
// Lo usan tanto la preparación de datos como la propia app cuando descarga el horario del día.
export const min = t => +t.slice(0, 2) * 60 + +t.slice(2, 4);
export const lista = s => { const r = []; for (let i = 0; i + 4 <= s.length; i += 4) r.push(min(s.slice(i, i + 4))); return r; };
// horas[j]: minutos ordenados en la parada j. dist[j]: metros desde el inicio hasta la parada j.
export function viajes(horas, dist) {
  const n = horas.length, V = [];
  for (let j = 0; j < n - 1; j++) {
    const usados = new Set();
    for (const t of horas[j] || []) {
      let m = null;
      for (const v of V) {
        if (usados.has(v) || v.u > t) continue;
        const tope = 5 + (dist[j] - dist[v.j]) / 250;
        if (t - v.u > tope) continue;
        if (!m || v.u > m.u) m = v;
      }
      if (!m) { m = { h: Array(n).fill(null), u: t, j }; V.push(m); }
      m.h[j] = t; m.u = t; m.j = j; usados.add(m);
    }
  }
  // En la última parada Avanza publica la salida de la cabecera, no la llegada: se estima por distancia.
  for (const v of V) { const d = dist[n - 1] - dist[v.j]; v.h[n - 1] = v.u + Math.max(1, Math.round(d / (d > 3000 ? 560 : 330))); }
  return V.filter(v => v.h.filter(x => x != null).length > 1).map(v => v.h).sort((a, b) => a.find(x => x != null) - b.find(x => x != null));
}
