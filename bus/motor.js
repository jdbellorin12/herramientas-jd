// Motor de rutas: andar por las calles reales + autobuses con transbordos (hasta 4 autobuses).
export const PASO = 75; // metros por minuto andando
export const RODEO = [15, 200, .15]; // para ir por unas escaleras mecánicas se admite andar 15 m más por cada metro que suben, sin pasar de 200 m ni del 15 %
export const SUAVE = 12; // con «menos cuestas», metros de más que se admiten por cada metro que se deja de subir a pie
class Monton { constructor() { this.a = []; } get n() { return this.a.length; } mete(p, v) { const a = this.a; let i = a.length; a.push([p, v]); while (i) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } } saca() { const a = this.a, r = a[0], u = a.pop(); if (a.length) { a[0] = u; let i = 0; for (;;) { let k = i; const l = 2 * i + 1; if (l < a.length && a[l][0] < a[k][0]) k = l; if (l + 1 < a.length && a[l + 1][0] < a[k][0]) k = l + 1; if (k === i) break; [a[i], a[k]] = [a[k], a[i]]; i = k; } } return r; } }

export class Pie {
  constructor(M) {
    const n = M.n.length / 2; this.X = new Float32Array(n); this.Y = new Float32Array(n);
    for (let i = 0; i < n; i++) { this.X[i] = M.n[2 * i] / 10; this.Y[i] = M.n[2 * i + 1] / 10; }
    this.ady = Array.from({ length: n }, () => []); this.nm = M.nm; const h = i => M.h ? M.h[i] / 10 : 0; this.h = h; this.red = new Map(); this.B = 80;
    for (const w of [...M.w, ...(M.p || []).map(([esc, nom, ...v]) => [esc ? 10 : 9, 0, nom, ...v])]) { if (w[0] === 0) continue; for (let i = 4; i < w.length; i++) { const a = w[i - 1], b = w[i], l = Math.hypot(this.X[a] - this.X[b], this.Y[a] - this.Y[b]); if (l < .01) continue;
      const t = { a, b, l, nom: w[2], cl: w[0] }, d = h(b) - h(a); this.ady[a].push([b, l, d, t]); this.ady[b].push([a, l, -d, t]);
      const v = new Set(), m = Math.ceil(l / 30); for (let q = 0; q <= m; q++) v.add(Math.floor((this.X[a] + (this.X[b] - this.X[a]) * q / m) / this.B) + '_' + Math.floor((this.Y[a] + (this.Y[b] - this.Y[a]) * q / m) / this.B)); for (const k of v) { if (!this.red.has(k)) this.red.set(k, []); this.red.get(k).push(t); } } }
    // escaleras mecánicas: solo de subida, y solo las que estén en `usa` (en marcha a esa hora y sin avería)
    this.esc = (M.esc || []).map(e => ({ ...e, l: e.v.slice(1).reduce((s, b, i) => s + Math.hypot(this.X[b] - this.X[e.v[i]], this.Y[b] - this.Y[e.v[i]]), 0), sube: Math.round(h(e.v.at(-1)) - h(e.v[0])) })); this.usa = new Set(); this.mecA = new Map(); this.mecDe = new Map();
    for (const e of this.esc) { const a = e.v[0], b = e.v.at(-1); this.mecA.set(a, { j: b, e }); this.mecDe.set(b, { j: a, e }); }
    this.principal();
  }
  // solo se engancha a la red conectada grande, no a caminos sueltos
  principal() { const n = this.X.length, c = new Int32Array(n).fill(-1); let mej = -1, tam = 0; for (let s = 0, k = 0; s < n; s++) { if (c[s] >= 0 || !this.ady[s].length) continue; const P = [s]; c[s] = k; let q = 0; while (P.length) { const i = P.pop(); q++; for (const [j] of this.ady[i]) if (c[j] < 0) { c[j] = k; P.push(j); } } if (q > tam) { tam = q; mej = k; } k++; } this.ok = i => c[i] === mej; }
  // a igualdad, mejor una calle que un camino suelto: hay sendas junto a una acera que dan un rodeo para salir
  engancha(x, y) { const I = Math.floor(x / this.B), J = Math.floor(y / this.B); let m = null; for (let r = 1; r < 14 && !(m && m.o < (r - 1) * this.B); r += 2) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) for (const t of this.red.get((I + a) + '_' + (J + b)) || []) { if (!this.ok(t.a)) continue; const ax = this.X[t.a], ay = this.Y[t.a], dx = this.X[t.b] - ax, dy = this.Y[t.b] - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (t.l * t.l))), px = ax + dx * k, py = ay + dy * k, d = Math.hypot(px - x, py - y), o = d + (t.cl > 8 ? 12 : 0); if (!m || o < m.o) m = { t, x: px, y: py, d, o, s: k * t.l }; } return m; }
  calle(x, y) { const e = this.engancha(x, y); if (!e) return ''; let m = null; const I = Math.floor(x / this.B), J = Math.floor(y / this.B); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const t of this.red.get((I + a) + '_' + (J + b)) || []) { if (!this.nm[t.nom]) continue; const ax = this.X[t.a], ay = this.Y[t.a], dx = this.X[t.b] - ax, dy = this.Y[t.b] - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (t.l * t.l))), d = Math.hypot(ax + dx * k - x, ay + dy * k - y); if (d < 70 && (!m || d < m.d)) m = { d, n: this.nm[t.nom] }; } return m ? m.n : ''; }
  // lo que se sube al andar l metros por t: en el sentido a→b (s = 1) o b→a (s = -1)
  cuesta(t, l, s) { return Math.max(0, s * (this.h(t.b) - this.h(t.a))) * l / t.l; }
  // Lo más corto desde un punto o, con `alReves`, desde cualquier sitio hasta él. D: metros; S: metros que se suben a pie; U: los que suben las mecánicas.
  // Cada nudo sale dos veces: i, sin escaleras mecánicas, e i + n, habiendo pasado por alguna. Entre los dos decide `punta`.
  // `suave`: cuánto pesa cada metro de subida al elegir. Con 0 sale lo más corto. C: lo que se compara (metros y subida juntos).
  desde(x, y, tope, alReves = false, suave = this.suave || 0) {
    const e = this.engancha(x, y), D = new Map(), S = new Map(), U = new Map(), C = new Map(), de = new Map(), por = new Map(), R = { D, S, U, C, de, por, e, x, y, alReves, suave }; if (!e) return R; const M = new Monton(), hecho = new Set(), n = this.X.length, v = alReves ? -1 : 1, mec = alReves ? this.mecDe : this.mecA;
    const mete = (i, l, s, p, m) => { const c = l + suave * s; if (l <= tope && !(C.get(i) <= c)) { C.set(i, c); D.set(i, l); S.set(i, s); U.set(i, (U.get(p) || 0) + (m ? m.sube : 0)); de.set(i, p); por.set(i, m); M.mete(c, i); } };
    mete(e.t.a, e.d + e.s, this.cuesta(e.t, e.s, -v), null); mete(e.t.b, e.d + e.t.l - e.s, this.cuesta(e.t, e.t.l - e.s, v), null);
    while (M.n) { const [, i] = M.saca(); if (hecho.has(i)) continue; hecho.add(i); const c = D.get(i), s0 = S.get(i), z = i % n, k = i - z; for (const [j, l, d] of this.ady[z]) mete(j + k, c + l, s0 + Math.max(0, v * d), i); const q = mec.get(z); if (q && this.usa.has(q.e.id)) mete(q.j + n, c + q.e.l, s0, i, q.e); }
    return R;
  }
  // por qué punta del tramo se llega mejor a p: { i: nudo, m: metros, s: subida a pie }
  punta(R, g) {
    const v = R.alReves ? -1 : 1, n = this.X.length, una = k => [[g.t.a, g.s, v], [g.t.b, g.t.l - g.s, -v]].map(([i, l, w]) => ({ i: i + k, m: (R.D.get(i + k) ?? Infinity) + l, s: (R.S.get(i + k) ?? 0) + this.cuesta(g.t, l, w) })).sort((a, b) => a.m + R.suave * a.s - b.m - R.suave * b.s)[0];
    const pie = una(0), mec = una(n); if (pie.m === Infinity) return { i: null, m: Infinity, s: 0 }; if (R.suave && mec.m + R.suave * mec.s < pie.m + R.suave * pie.s) return mec;
    // las mecánicas, si el rodeo es pequeño y se sube menos a pie. Si el viaje entero es cuesta arriba tienen prioridad: basta con no subir 3 m más
    // (criterio de Jesús, 28/12/2026: de la calle Burgos al Mercado Chico, el rodeo por las del Centro de Visitantes compensa)
    const sube = v * (this.h(g.t.a) - this.h(R.e.t.a)) > 0; return mec.m - pie.m <= Math.min(R.U.get(mec.i) * RODEO[0], RODEO[1], pie.m * RODEO[2]) && mec.s < pie.s + (sube ? 3 : -1) ? mec : pie;
  }
  hasta(R, p) { const g = p.g === undefined ? (p.g = this.engancha(p.x, p.y)) : p.g; if (!g || !R.e) return Infinity; if (g.t === R.e.t) return g.d + R.e.d + Math.abs(g.s - R.e.s); return g.d + this.punta(R, g).m; }
  // metros que se suben a pie en ese camino
  subida(R, p) { const g = p.g || this.engancha(p.x, p.y); if (!g || !R.e) return 0; if (g.t === R.e.t) return this.cuesta(g.t, Math.abs(g.s - R.e.s), (R.alReves ? -1 : 1) * Math.sign(g.s - R.e.s)); return this.punta(R, g).s; }
  // de R a p, siempre en ese orden (si R es «al revés», se anda en el contrario)
  camino(R, p) { return this.trazado(R, p).P; }
  // el nombre de una acera o senda es el de la calle que lleva al lado, si va paralela y pegada
  nombre(t) { if (this.nm[t.nom]) return this.nm[t.nom]; if (t.cerca !== undefined) return t.cerca; const x = (this.X[t.a] + this.X[t.b]) / 2, y = (this.Y[t.a] + this.Y[t.b]) / 2, ux = (this.X[t.b] - this.X[t.a]) / t.l, uy = (this.Y[t.b] - this.Y[t.a]) / t.l, I = Math.floor(x / this.B), J = Math.floor(y / this.B); let m = null; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) for (const q of this.red.get((I + a) + '_' + (J + b)) || []) { if (!this.nm[q.nom]) continue; const ax = this.X[q.a], ay = this.Y[q.a], dx = this.X[q.b] - ax, dy = this.Y[q.b] - ay; if (Math.abs(ux * dx + uy * dy) < .87 * q.l) continue; const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (q.l * q.l))), d = Math.hypot(ax + dx * k - x, ay + dy * k - y); if (d < 16 && (!m || d < m.d)) m = { d, n: this.nm[q.nom] }; } return t.cerca = m ? m.n : ''; }
  // { P: puntos, E: de cada tramo su calle y su escalera mecánica, cruce: si en ese punto se juntan más de dos calles }
  trazado(R, p) {
    const g = p.g || this.engancha(p.x, p.y), sin = { nom: '', esc: null }; if (!g || !R.e) return { P: [[R.x, R.y], [p.x, p.y]], E: [sin], cruce: [false, false] };
    const F = [[p.x, p.y], [g.x, g.y]], E = [sin], cr = [false, false], n = this.X.length, pon = (x, y, e, c) => { F.push([x, y]); E.push(e); cr.push(c); }, calle = { nom: this.nombre(g.t), esc: null };
    if (g.t !== R.e.t) { let i = this.punta(R, g).i, sig = calle; while (i != null) { const z = i % n; pon(this.X[z], this.Y[z], sig, this.ady[z].length > 2); const m = R.por.get(i), j = R.de.get(i); if (m) { const V = m.v.slice(1, -1); sig = { nom: '', esc: m.id }; for (const k of R.alReves ? V : V.reverse()) pon(this.X[k], this.Y[k], sig, false); } else if (j != null) { let t = null; for (const q of this.ady[z]) if (q[0] === j % n && (!t || q[1] < t[1])) t = q; sig = { nom: t ? this.nombre(t[3]) : '', esc: null }; } else sig = { nom: this.nombre(R.e.t), esc: null }; i = j; } pon(R.e.x, R.e.y, sig, false); } else pon(R.e.x, R.e.y, calle, false);
    pon(R.x, R.y, sin, false); return { P: F.reverse(), E: E.reverse(), cruce: cr.reverse() };
  }
  // escaleras mecánicas por las que pasa ese camino
  mecanicas(R, p) { const g = p.g || this.engancha(p.x, p.y), S = []; if (!g || !R.e || g.t === R.e.t) return S; for (let i = this.punta(R, g).i; i != null; i = R.de.get(i)) if (R.por.get(i)) S.push(R.por.get(i)); return R.alReves ? S : S.reverse(); }
}

export const FESTIVOS = new Set(['2026-12-25', '2027-01-01', '2027-01-06', '2027-03-25', '2027-03-26', '2027-04-23', '2027-05-01', '2027-10-12', '2027-10-15', '2027-11-01', '2027-12-06', '2027-12-08', '2027-12-25']);
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export function tipoDia(f) { if (FESTIVOS.has(f)) return 'F'; const d = new Date(f + 'T12:00').getDay(); return d === 0 ? 'D' : d === 6 ? 'S' : 'L'; }
export const viajesDia = (r, tipo) => r.tr[tipo === 'F' ? (r.l === '4' ? 'S' : 'D') : tipo];

export class Red {
  constructor(R) { this.lineas = R.lineas; this.linea = Object.fromEntries(R.lineas.map(l => [l.id, l])); this.paradas = R.paradas; this.p = Object.fromEntries(R.paradas.map(p => [p.id, p])); this.rutas = R.rutas; this.tras = {}; for (const p of R.paradas) { p.r = []; this.tras[p.id] = []; } R.rutas.forEach((r, i) => { r.i = i; r.st.forEach((s, j) => this.p[s].r.push([i, j])); }); for (let i = 0; i < R.tras.length; i += 3) this.tras[R.tras[i]].push([String(R.tras[i + 1]), R.tras[i + 2]]); this.dias = {}; this.retraso = {}; }
  // horario de una fecha: el bajado hoy de Avanza si lo hay; si no, el guardado
  dia(f) { return this.dias[f] ||= { origen: 'guardado', v: this.rutas.map(r => viajesDia(r, tipoDia(f))) }; }
  lineasDe(id) { return [...new Set(this.p[id].r.map(([i]) => this.rutas[i].l))]; }
  salidas(id, f, desde = 0, cuantas = 99, corte = () => false) { const o = []; for (const [i, j] of this.p[id].r) { const r = this.rutas[i]; if (j === r.st.length - 1 || corte(r, id)) continue; this.dia(f).v[i].forEach((v, k) => { if (v[j] == null) return; const t = v[j] + this.ret(f, i, k, j); if (t >= desde) o.push({ t, plan: v[j], l: r.l, i, k, j, fin: r.st.at(-1) }); }); } return o.sort((a, b) => a.t - b.t).slice(0, cuantas); }
  ret(f, i, k, j) { const q = this.retraso[f + '|' + i + '|' + k]; return q && j >= q.j - 8 ? q.m : 0; }
}

// Un barrido desde una hora de salida: para cada número de autobuses, la llegada más temprana
export function barrido(N, f, t0, acc, egr, corte, tope) {
  const D = N.dia(f).v, mejor = {}, K = [{}]; for (const [s, w] of acc) { K[0][s] = { t: t0 + w, w }; mejor[s] = t0 + w; }
  const sal = []; let marca = new Set(acc.map(a => a[0])), techo = Infinity;
  for (let k = 1; k <= tope && marca.size; k++) {
    const L = {}, q = new Map(); for (const s of marca) for (const [i, j] of N.p[s].r) if (!(q.get(i) <= j)) q.set(i, j);
    for (const [i, j0] of q) { const r = N.rutas[i]; let v = null, vk = -1, sube = -1;
      for (let j = j0; j < r.st.length; j++) { const s = r.st[j], cerrada = corte(r, s);
        if (v && v[j] != null && !cerrada) { const t = v[j] + N.ret(f, i, vk, j); if (t < (mejor[s] ?? Infinity) && t < techo) { mejor[s] = t; L[s] = { t, bus: { i, k: vk, a: sube, b: j } }; } }
        const e = K[k - 1][s]; if (e && !cerrada && j < r.st.length - 1) { // 1 min de margen al cambiar, salvo seguir en la misma línea en cabecera
          const mar = k === 1 || (e.bus && N.rutas[e.bus.i].l === r.l) ? 0 : 1, lim = e.t + mar; let c = -1; for (let x = 0; x < D[i].length; x++) { const h = D[i][x][j]; if (h != null && h + N.ret(f, i, x, j) >= lim) { c = x; break; } }
          if (c >= 0 && (!v || v[j] == null || D[i][c][j] < v[j])) { v = D[i][c]; vk = c; sube = j; } } } }
    // andar entre paradas
    const A = {}; for (const s in L) for (const [d, m] of N.tras[s]) { const t = L[s].t + Math.ceil(m / PASO); if (t < (mejor[d] ?? Infinity) && t < (A[d]?.t ?? Infinity)) A[d] = { t, pie: { de: s, m } }; }
    const T = { ...L }; for (const d in A) { mejor[d] = A[d].t; if (!T[d] || A[d].t < T[d].t) T[d] = { ...A[d], bus0: L[d] }; }
    K[k] = T; let fin = null; for (const [s, w] of egr) { const e = L[s]; if (e && e.t + w < (fin?.t ?? Infinity)) fin = { t: e.t + w, s, w }; }
    if (fin && fin.t < techo) { techo = fin.t; const P = []; let s = fin.s, kk = k, e = L[s]; for (;;) { P.unshift(e); const de = N.rutas[e.bus.i].st[e.bus.a]; kk--; const p = K[kk][de]; if (kk === 0) { sal.push({ acc: [de, p.w], egr: [fin.s, fin.w], bus: P.map(z => z.bus), arr: fin.t }); break; } if (p.pie) { const q = K[kk][p.pie.de]; e = q.bus ? q : q.bus0; } else e = p; if (!e?.bus) { break; } } }
    marca = new Set(Object.keys(T));
  }
  return sal;
}

// `alza` (solo con «menos cuestas»): metros que se suben a pie, { acc: {parada}, egr: {parada}, tr(a, b) }. El autobús es el ascensor: cada metro que ahorra vale .3 min,
// así que por no subir los 55 m del Rollo al Mercado Chico se espera hasta un cuarto de hora
export const cuestan = m => m * .3;
// Planificador completo. o = { f, modo:'salir'|'llegar', t, acc, egr, andar (metros directos), corte, maxBus }
export function planifica(N, o) {
  const { f, t, acc, egr } = o, corte = o.corte || (() => false), vistos = new Map(), n = o.maxBus || 4, z = o.alza, su = p => z ? p.sube : 0;
  const [a, b] = o.modo === 'llegar' ? [Math.max(0, t - 110), t] : [t, t + 75];
  const mete = q => { const J = viste(N, f, q, corte); if (!J || (o.modo === 'llegar' && J.arr > t) || J.dep < a) return; if (z) J.sube = Math.round((z.acc[J.acc[0]] || 0) + (z.egr[J.egr[0]] || 0) + J.tr.reduce((s, c, i) => s + (c.m ? z.tr(J.tramos[i].b, J.tramos[i + 1].a) : 0), 0)); const c = J.tramos.map(x => x.l + x.a + '-' + x.b + '@' + x.h0).join('|'); if (!vistos.has(c)) vistos.set(c, J); };
  const cerca = [acc, egr].map(L => { const m = Math.min(...L.map(z => z[1])); return L.filter(z => z[1] <= Math.max(5, m + 1)); });
  // las paradas a las que se llega sin apenas subir, aunque no sean las que antes llegan
  const llanas = z && [[acc, z.acc], [egr, z.egr]].map(([L, m]) => { const k = Math.min(...L.map(q => m[q[0]] ?? 0)); return L.filter(q => (m[q[0]] ?? 0) <= k + 6); });
  for (let x = a; x <= b; x += 2) { if (z) for (const [p, r] of [[acc, llanas[1]], [llanas[0], egr], llanas]) for (const q of barrido(N, f, x, p, r, corte, 2)) mete(q); for (const q of barrido(N, f, x, acc, egr, corte, n)) mete(q); if (cerca[0].length < acc.length || cerca[1].length < egr.length) for (const q of barrido(N, f, x, cerca[0], cerca[1], corte, n)) mete(q); for (const q of barrido(N, f, x, acc, egr, corte, 1)) mete(q); }
  let J = [...vistos.values()];
  // fuera lo que otra opción mejora en todo
  J = J.filter(p => !J.some(q => q !== p && q.dep >= p.dep && q.arr <= p.arr && q.buses <= p.buses && q.pie <= p.pie + 90 && su(q) <= su(p) + 4 && (q.dep > p.dep || q.arr < p.arr || q.buses < p.buses || q.pie < p.pie - 90 || su(q) < su(p) - 4)));
  const nota = p => (o.modo === 'llegar' ? t - p.dep : p.arr - t) + (p.arr - p.dep) * .25 + (p.buses - 1) * 3 + p.pie / PASO * .5 + (p.justo ? 3 : 0) + cuestan(su(p));
  J.forEach(p => p.nota = nota(p)); J.sort((p, q) => p.nota - q.nota);
  const dir = J.filter(p => p.buses === 1).sort((p, q) => o.modo === 'llegar' ? q.dep - p.dep : p.arr - q.arr)[0];
  const pieMin = o.andar <= 5200 ? Math.ceil(o.andar / PASO) : null;
  for (const p of J) { if (p.buses > 1) { p.ahorro = dir ? (o.modo === 'llegar' ? p.dep - dir.dep : dir.arr - p.arr) : null; p.soloTras = !dir; } p.lento = pieMin != null && p.arr - p.dep > pieMin; }
  return { op: J.slice(0, 7), pieMin, dir };
}
export function viste(N, f, q, corte) {
  const D = N.dia(f).v, T = q.bus.map(b => { const r = N.rutas[b.i], v = D[b.i][b.k]; return { l: r.l, i: b.i, k: b.k, ja: b.a, jb: b.b, a: r.st[b.a], b: r.st[b.b], h0: v[b.a] + N.ret(f, b.i, b.k, b.a), h1: v[b.b] + N.ret(f, b.i, b.k, b.b) }; });
  if (T.some(x => x.jb <= x.ja)) return null;
  let pie = (q.acc[1] + q.egr[1]) * PASO, justo = false; const tr = [];
  for (let i = 1; i < T.length; i++) { const A = T[i - 1], B = T[i]; const m = A.b === B.a ? 0 : (N.tras[A.b].find(z => z[0] === B.a) || [0, 0])[1], w = Math.ceil(m / PASO), mar = B.h0 - A.h1 - w; if (mar < 0) return null; const misma = A.l === B.l && A.b === B.a; const sig = N.salidas(B.a, f, B.h0 + 1, 99, corte).find(z => z.l === B.l && z.i === B.i); tr.push({ m, w, mar, misma, sig: sig ? sig.t : null }); pie += m; if (mar < 3 && !misma) justo = true; }
  // la misma línea circular que sigue no cuenta como cambio
  return { tramos: T, tr, dep: T[0].h0 - q.acc[1], arr: T.at(-1).h1 + q.egr[1], acc: q.acc, egr: q.egr, buses: T.length - tr.filter(x => x.misma).length, pie: Math.round(pie), justo };
}
export function accesos(P, N, x, y, tope = 1100, alReves = false) { const R = P.desde(x, y, 5200, alReves), L = []; if (!R.e) { for (const s of N.paradas) { const d = Math.hypot(s.x - x, s.y - y) * 1.3; if (d <= tope) L.push([s.id, Math.ceil(d / PASO)]); } return { R, L }; } for (const s of N.paradas) { const d = P.hasta(R, s); if (d <= tope) L.push([s.id, Math.ceil(d / PASO)]); } if (!L.length) { const c = N.paradas.map(s => [s.id, P.hasta(R, s)]).sort((a, b) => a[1] - b[1]).slice(0, 4).filter(z => z[1] < 3600); for (const [i, d] of c) L.push([i, Math.ceil(d / PASO)]); } return { R, L }; }

// ————— Retrasos —————
// Reparto de partida (minutos → probabilidad) según la experiencia de un usuario habitual: 2-5 min lo normal, 10 o más a menudo.
export const RETRASOS = [[0, .15], [2, .30], [5, .28], [8, .12], [12, .10], [18, .05]];
const EN_VIVO = [[0, .55], [2, .28], [5, .13], [9, .04]]; // si el autobús ya se ve en directo, queda menos incertidumbre
export function reparto(medidas, exig = 1) { // medidas: { min: veces } de esa línea; 60 observaciones pesan igual que la base
  const B = RETRASOS.map(([m, p]) => [Math.round(m * exig), p]); let n = 0; const c = B.map(() => 0); for (const k in medidas || {}) { const m = Math.max(0, +k); let j = 0; B.forEach((b, i) => { if (Math.abs(b[0] - m) < Math.abs(B[j][0] - m)) j = i; }); c[j] += medidas[k]; n += medidas[k]; }
  return B.map(([m, p], i) => [m, (p * 60 + c[i]) / (60 + n)]);
}
// Simula todas las combinaciones de retrasos de un viaje, con transbordos perdidos incluidos.
// o = { f, rep(linea) → reparto, corte, cita (min o null), pieDest(parada) → min andando hasta el destino }
export function fiabilidad(N, J, o) {
  const sal = []; const f = o.f;
  const paso = (i, llego, p, d0, nota) => {
    if (p < 1e-4) return; if (i === J.tramos.length) { sal.push([llego + J.egr[1], p, nota]); return; }
    const T = J.tramos[i], mia = i && J.tr[i - 1].misma, vivo = N.retraso[f + '|' + T.i + '|' + T.k];
    for (const [d, q] of mia ? [[d0, 1]] : vivo ? EN_VIVO : o.rep(T.l)) {
      const lim = i ? llego + (mia ? 0 : J.tr[i - 1].w) : -1; let h0 = T.h0 + d, h1 = T.h1 + d, perdido = false;
      if (h0 < lim && !mia) { perdido = true; const D = N.dia(f).v[T.i]; let c = null; for (const v of D) if (v[T.ja] != null && v[T.jb] != null && v[T.ja] + d >= lim) { c = v; break; }
        const pie = o.pieDest ? llego + o.pieDest(J.tramos[i - 1].b) : Infinity, bus = c ? c[T.jb] + d : Infinity;
        if (pie < bus + J.egr[1]) { sal.push([pie, p * q, 'andando']); continue; } if (bus === Infinity) { sal.push([9999, p * q, 'sin']); continue; } h1 = bus; }
      if (mia) h1 = Math.max(h1, llego + (T.h1 - T.h0)); paso(i + 1, h1, p * q, d, perdido ? 'perdido' : nota); } };
  paso(0, 0, 1, 0, ''); sal.sort((a, b) => a[0] - b[0]); const cuantil = z => { let s = 0; for (const [t, p] of sal) { s += p; if (s >= z - 1e-9) return t; } return sal.at(-1)[0]; };
  const perd = sal.reduce((s, q) => s + (q[2] ? q[1] : 0), 0);
  return { tipica: cuantil(.5), mala: cuantil(.9), peor: cuantil(.95), aTiempo: o.cita == null ? null : sal.reduce((s, q) => s + (q[0] <= o.cita ? q[1] : 0), 0), pierde: J.tr.length ? perd : 0 };
}
// Hasta cuándo esperar en la parada. Con cita: la última hora a la que aún llegas andando. Sin cita: cuando andar ya gana al autobús.
export function esperaMax(J, i, o) {
  const T = J.tramos[i], pie = o.pieDest(T.a); if (!isFinite(pie)) return null; const resto = J.arr - T.h0; // lo que se tarda desde que sube
  if (o.cita != null) { const h = o.cita - pie; return { pie, hora: h, llega: h + pie, vale: h >= T.h0 }; }
  const h = T.h0 + Math.max(0, pie - resto); return { pie, hora: h, llega: h + pie, vale: pie - resto >= 0 && pie <= 60 };
}
// Con cita: busca con colchón y se queda con lo que llega a tiempo incluso en un mal día
export function planCita(N, o) {
  const cita = o.t, col = o.colchon ?? 10; let r = planifica(N, { ...o, modo: 'llegar', t: cita - col }); const F = J => { J.fia = fiabilidad(N, J, { ...o, cita }); return J; }; let L = r.op.map(F);
  const mas = planifica(N, { ...o, modo: 'llegar', t: cita - col - 22 }).op.map(F); const v = new Set(L.map(q => q.dep + '|' + q.arr)); for (const q of mas) if (!v.has(q.dep + '|' + q.arr)) L.push(q);
  const seguro = q => q.fia.aTiempo >= .945; L.sort((a, b) => seguro(b) - seguro(a) || (seguro(a) ? b.dep - cuestan(b.sube || 0) - a.dep + cuestan(a.sube || 0) || a.nota - b.nota : b.fia.aTiempo - a.fia.aTiempo)); L.forEach(q => q.seguro = seguro(q)); return { op: L.slice(0, 7), pieMin: r.pieMin };
}

// Quita idas y vueltas cortas del trazado (paradas que caen fuera de la calzada) para dibujarlo limpio
export function limpia(P) { let Q = P.filter((p, i) => !i || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > .8); for (let v = 0; v < 6; v++) { const R = []; let c = 0; for (let i = 0; i < Q.length; i++) { const a = R.at(-1), b = Q[i], d = Q[i + 1]; if (a && d) { const x = b[0] - a[0], y = b[1] - a[1], u = d[0] - b[0], w = d[1] - b[1], l = Math.hypot(x, y), m = Math.hypot(u, w); if (l && m && (x * u + y * w) / (l * m) < -.8 && Math.min(l, m) < 14) { c++; continue; } } R.push(b); } Q = R; if (!c) break; } return Q; }
