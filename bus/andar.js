// Indicaciones a pie: de un camino de la red a «gira a la derecha por Calle Burgos», y por dónde va uno.
const PI = Math.PI, dif = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), grados = r => r * 180 / PI;
// rumbo en radianes, 0 al norte y en el sentido del reloj
const rumbo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);

// tr: { P: puntos, E: de cada tramo, { nom, esc } } (de Pie.trazado). Devuelve { P, A: metros hasta cada punto, m, pasos: [{ s, x, y, giro, calle }] }
export function guia({ P: P0, E: E0, cruce }) {
  const P = [P0[0]], E = [], cr = [true]; for (let i = 1; i < P0.length; i++) if (Math.hypot(P0[i][0] - P.at(-1)[0], P0[i][1] - P.at(-1)[1]) > .3) { P.push(P0[i]); E.push(E0[i - 1]); cr.push(cruce[i]); }
  const A = [0]; for (let i = 1; i < P.length; i++) A.push(A[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const m = A.at(-1), en = s => { s = Math.max(0, Math.min(m, s)); let i = 1; while (i < A.length - 1 && A[i] < s) i++; const k = (s - A[i - 1]) / (A[i] - A[i - 1] || 1); return P[i] ? [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k] : P[0]; };
  // la calle que manda entre dos puntos del camino: la que más metros lleva
  const calle = (a, b) => { const T = new Map(); let l = 0; for (let i = 1; i < P.length; i++) { const d = Math.min(b, A[i]) - Math.max(a, A[i - 1]); if (d > 0) { l += d; const n = E[i - 1].nom; if (n) T.set(n, (T.get(n) || 0) + d); } } const [n, d] = [...T].sort((x, y) => y[1] - x[1])[0] || ['', 0]; return d > l * .4 ? n : ''; };
  const giro = (a, b) => dif(rumbo(en(b + 2), en(b + 16)), rumbo(en(a - 16), en(a - 2)));
  // giros de verdad: en un cruce o esquina marcada. Los que van seguidos (cruzar de acera) cuentan como uno
  let C = []; for (let i = 1; i < P.length - 1; i++) { if (A[i] < 8 || m - A[i] < 14) continue; const g = Math.abs(grados(giro(A[i], A[i]))); if (g > (cr[i] ? 38 : 62)) C.push([A[i], A[i]]); }
  const J = []; for (const c of C) if (J.length && c[0] - J.at(-1)[1] < 16) J.at(-1)[1] = c[1]; else J.push([...c]); C = J.filter(([a, b]) => Math.abs(grados(giro(a, b))) > 32);
  // la escalera mecánica es un paso por sí sola
  const X = []; for (let i = 0; i < E.length; i++) if (E[i].esc && (!i || E[i - 1].esc !== E[i].esc)) { let j = i; while (j < E.length && E[j].esc === E[i].esc) j++; X.push([A[i], A[j], E[i].esc]); } C = C.filter(([a, b]) => !X.some(([c, d]) => b > c - 8 && a < d + 8));
  let S = [...C.map(([a, b]) => ({ s: a, fin: b, g: grados(giro(a, b)) })), ...X.map(([a, b, e]) => ({ s: a, fin: b, esc: e }))].sort((a, b) => a.s - b.s);
  const nombra = () => S.forEach((q, i) => { if (!q.esc) q.calle = calle(q.fin, S[i + 1]?.s ?? m); }), ini = () => calle(0, S[0]?.s ?? m); nombra();
  // una calle que se tuerce sin cambiar de nombre no es un giro
  for (let i = 0; i < S.length; i++) { const antes = i ? S[i - 1].calle : ini(); if (!S[i].esc && antes && S[i].calle === antes && Math.abs(S[i].g) < 60) { S.splice(i--, 1); nombra(); } }
  const tipo = g => { const a = Math.abs(g), l = g > 0 ? 'der' : 'izq'; return a > 150 ? 'vuelta' : a < 50 ? 'leve-' + l : l; }, pasos = [{ s: 0, giro: 'recto', calle: ini() }, ...S.map(q => q.esc ? { s: q.s, giro: 'mecanica', esc: q.esc, calle: '' } : { s: q.s, giro: tipo(q.g), calle: q.calle }), { s: m, giro: 'fin', calle: '' }];
  for (const p of pasos) [p.x, p.y] = en(p.s); return { P, A, m, pasos };
}
// dónde está uno en el camino: { s: metros andados, d: a cuánto está de él, r: hacia dónde sigue, paso: el siguiente }
export function situa(G, p, antes = 0) {
  let m = null; for (let i = 1; i < G.P.length; i++) { const [a, b] = [G.P[i - 1], G.P[i]], dx = b[0] - a[0], dy = b[1] - a[1], l = G.A[i] - G.A[i - 1] || 1, k = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (l * l))), d = Math.hypot(a[0] + dx * k - p.x, a[1] + dy * k - p.y), s = G.A[i - 1] + l * k, o = d + (s < antes - 25 ? 15 : 0); if (!m || o < m.o) m = { o, d, s, r: rumbo(a, b) }; }
  if (!m) return { s: 0, d: 0, r: 0, paso: G.pasos.length - 1 }; let j = G.pasos.findIndex((q, i) => i && q.s > m.s + 4); if (j < 0) j = G.pasos.length - 1; return { ...m, paso: j };
}
export const metros = m => m < 95 ? Math.max(10, Math.round(m / 10) * 10) + ' m' : m < 950 ? Math.round(m / 50) * 50 + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km';
const F = { der: 'M8 20v-8a3 3 0 0 1 3-3h8M15 4.500 19.500 9 15 13.500', recto: 'M12 20V4.500M7 9.500l5-5 5 5', 'leve-der': 'M8 20v-5l8.500-8.500M10 5.500h7.500V13', vuelta: 'M17 20V9a4.500 4.500 0 0 0-9 0v7M4 12l4 4.500L12 12', mecanica: 'M3 19h5L17 7h4M12 5l0 0M9 9l0 0', fin: 'M12 21s7-6.300 7-11.500A7 7 0 0 0 5 9.500C5 14.700 12 21 12 21z' };
export const flecha = g => `<svg class="fle" viewBox="0 0 24 24" aria-hidden="true"><path d="${F[g] || F[g.replace('izq', 'der')]}"${/izq/.test(g) ? ' transform="matrix(-1 0 0 1 24 0)"' : ''}/></svg>`;
export const frase = (p, dest) => ({ der: 'Derecha', izq: 'Izquierda', 'leve-der': 'Un poco a la derecha', 'leve-izq': 'Un poco a la izquierda', vuelta: 'Da la vuelta', recto: 'Todo recto', mecanica: 'Escaleras mecánicas', fin: dest || 'Has llegado' })[p.giro];
