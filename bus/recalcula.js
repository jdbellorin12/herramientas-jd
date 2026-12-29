// Con la ruta en marcha: ¿hay ahora una forma de llegar antes? Vale esperando, andando o ya dentro del autobús.
import { barrido, viste, PASO } from './motor.js';
export const GANA = 3; // minutos que hay que ganar para proponer un cambio

// hora de un viaje en su parada j, con el retraso que se sepa
const hora = (N, f, s, j) => N.dia(f).v[s.i][s.k][j] + N.ret(f, s.i, s.k, j);

// a qué hora se llega siguiendo lo previsto, con los retrasos de ahora. perdido: un transbordo ya no da tiempo
export function llegada(N, f, q, i, pieDest) {
  let t = hora(N, f, q.tramos[i], q.tramos[i].jb), perdido = false;
  for (let n = i + 1; n < q.tramos.length; n++) {
    const s = q.tramos[n], c = q.tr[n - 1], lim = c.misma ? t : t + c.w;
    if (!c.misma && hora(N, f, s, s.ja) < lim) {
      perdido = true; const v = N.dia(f).v[s.i]; let k = -1;
      for (let x = 0; x < v.length; x++) if (v[x][s.ja] != null && v[x][s.jb] != null && v[x][s.ja] + N.ret(f, s.i, x, s.ja) >= lim && (k < 0 || v[x][s.ja] < v[k][s.ja])) k = x;
      if (k < 0) return { t: t + pieDest(q.tramos[n - 1].b), perdido };
      t = hora(N, f, { ...s, k }, s.jb);
    } else t = hora(N, f, s, s.jb);
  }
  return { t: t + q.egr[1], perdido };
}

// o = { f, t, q, i (tramo actual), dentro (posición entre paradas o null si aún no se ha subido), acc (paradas a mano desde donde estás), egr, pieDest(parada), corte }
export function mejorRuta(N, o) {
  const { f, t, q, i, egr, pieDest } = o, corte = o.corte || (() => false), s = q.tramos[i], r = N.rutas[s.i], actual = llegada(N, f, q, i, pieDest);
  const C = []; // candidatas: { arr, baja (índice en el autobús actual o null), J (autobuses nuevos o null) }
  const busca = (desde, acc, baja) => {
    for (const x of barrido(N, f, desde, acc, egr, corte, 3)) {
      const J = viste(N, f, x, corte); if (!J) continue;
      const a = J.tramos[0]; if (baja != null && a.i === s.i && a.k === s.k) continue; // eso es no bajarse
      C.push({ arr: J.arr, baja, J });
    }
  };
  if (o.dentro != null) {
    for (let j = Math.floor(o.dentro) + 1; j < r.st.length; j++) {
      const v = N.dia(f).v[s.i][s.k]; if (v[j] == null) continue;
      const tj = hora(N, f, s, j), p = r.st[j]; if (tj < t || corte(r, p)) continue;
      const pie = pieDest(p); if (isFinite(pie) && pie <= 45) C.push({ arr: tj + pie, baja: j, J: null });
      busca(Math.ceil(tj), [[p, 0], ...N.tras[p].map(([d, m]) => [d, Math.ceil(m / PASO)])], j);
    }
  } else busca(Math.floor(t), o.acc, null);
  if (!C.length) return null;
  const min = Math.min(...C.map(c => c.arr));
  // entre las que llegan casi a la vez, la de menos autobuses y antes de bajarse
  const c = C.filter(x => x.arr <= min + 1).sort((a, b) => (a.J?.tramos.length || 0) - (b.J?.tramos.length || 0) || (a.J?.acc[1] || 0) - (b.J?.acc[1] || 0) || a.arr - b.arr)[0];
  const gana = actual.t - c.arr; if (gana < GANA) return null;
  // que sea por algo que ha pasado hoy: si con el horario en la mano ya ganaba lo mismo, la ruta se eligió así
  if (!o.teorico && !actual.perdido) { const R = N.retraso; N.retraso = {}; let x; try { x = mejorRuta(N, { ...o, teorico: true }); } finally { N.retraso = R; } if (x && gana - x.gana < GANA) return null; }
  let baja = c.baja == null ? null : r.st[c.baja], bus = c.J?.tramos[0] || null, mismo = false;
  if (bus && bus.i === s.i && bus.k === s.k) { mismo = true; baja = bus.b; bus = c.J.tramos[1] || null; }
  const anda = c.baja == null && !mismo ? c.J.acc[1] : 0;
  return { gana: Math.round(gana), perdido: actual.perdido, arr: c.arr, q: monta(N, o, c), baja, bus, mismo, anda };
}

// la ruta nueva: lo ya hecho, el autobús actual hasta donde toca bajarse y lo nuevo
function monta(N, o, c) {
  const { f, q, i, pieDest } = o, J = c.J, hechos = q.tramos.slice(0, i), tr = q.tr.slice(0, i);
  if (c.baja != null) {
    const s = q.tramos[i], p = N.rutas[s.i].st[c.baja], act = { ...s, b: p, jb: c.baja, h1: hora(N, f, s, c.baja) };
    if (!J) return { ...q, tramos: [...hechos, act], tr, egr: [p, pieDest(p)], arr: c.arr };
    const a = J.tramos[0], m = p === a.a ? 0 : (N.tras[p].find(z => z[0] === a.a) || [0, 0])[1], w = Math.ceil(m / PASO);
    return { ...q, tramos: [...hechos, act, ...J.tramos], tr: [...tr, { m, w, mar: a.h0 - act.h1 - w, misma: false, sig: null }, ...J.tr], egr: J.egr, arr: J.arr };
  }
  // aún no se ha subido: lo nuevo sustituye desde el tramo actual
  const a = J.tramos[0], antes = i ? [{ ...(q.tr[i - 1]), w: J.acc[1], mar: a.h0 - hechos[i - 1].h1 - J.acc[1], misma: false }] : [];
  return { ...q, tramos: [...hechos, ...J.tramos], tr: [...tr.slice(0, Math.max(0, i - 1)), ...antes, ...J.tr], acc: i ? q.acc : J.acc, egr: J.egr, arr: J.arr };
}
