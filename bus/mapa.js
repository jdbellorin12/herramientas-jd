import { limpia } from './motor.js';
// Mapa propio dibujado con el callejero real de Ávila (OpenStreetMap). Funciona sin conexión.
const TEMA = { claro: { suelo: '#d3d7db', calle: '#ffffff', borde: '#a9afb6', senda: '#eef0f1', muro: '#8a6529', texto: '#23272d', halo: '#fffffff2', tinta: '#000000', papel: '#ffffff', yo: '#0a6cff' }, oscuro: { suelo: '#0c0e11', calle: '#474d58', borde: '#050607', senda: '#2c3038', muro: '#d6b26e', texto: '#e3e7ed', halo: '#0c0e11f2', tinta: '#ffffff', papel: '#101216', yo: '#58a0ff' } };
// letra negra o blanca, la que más contraste sobre un color
export const tinta = c => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), L = .2126 * r + .7152 * g + .0722 * b; return (L + .05) / .05 > 1.05 / (L + .05) * 1.25 ? '#000' : '#fff'; };
export class Mapa {
  constructor(cv, M, N) {
    this.cv = cv; this.g = cv.getContext('2d'); this.M = M; this.N = N; this.v = { x: -250, y: 0, z: .16 }; this.capas = { lineas: null, sentido: null, viaje: null, buses: [], yo: null, pines: [], sel: null, cortadas: new Set() }; this.pad = { b: 0, l: 0, t: 0 }; this.alTocar = () => {};
    const X = i => M.n[2 * i] / 10, Y = i => -M.n[2 * i + 1] / 10; this.vias = [new Path2D(), new Path2D(), new Path2D()]; const largo = new Map();
    for (const w of M.w) { const p = this.vias[w[0] <= 3 ? 0 : w[0] === 8 ? 2 : 1]; let l = 0; for (let i = 3; i < w.length; i++) { i === 3 ? p.moveTo(X(w[i]), Y(w[i])) : p.lineTo(X(w[i]), Y(w[i])); if (i > 3) l += Math.hypot(X(w[i]) - X(w[i - 1]), Y(w[i]) - Y(w[i - 1])); } const n = M.nm[w[2]]; if (n && l > 60 && !(largo.get(n)?.l >= l)) { let s = l / 2, i = 4; for (; i < w.length - 1; i++) { const k = Math.hypot(X(w[i]) - X(w[i - 1]), Y(w[i]) - Y(w[i - 1])); if (s <= k) break; s -= k; } const a = [X(w[i - 1]), Y(w[i - 1])], b = [X(w[i]), Y(w[i])]; let r = Math.atan2(b[1] - a[1], b[0] - a[0]); if (r > Math.PI / 2) r -= Math.PI; if (r < -Math.PI / 2) r += Math.PI; largo.set(n, { n, l, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r, c: w[0] }); } }
    this.rotulos = [...largo.values()].sort((a, b) => a.c - b.c || b.l - a.l);
    this.muro = new Path2D(); for (const q of M.muralla) { for (let i = 0; i < q.length; i += 2) this.muro[i ? 'lineTo' : 'moveTo'](q[i] / 10, -q[i + 1] / 10); this.muro.closePath(); }
    this.tr = N.rutas.map(r => { const P = []; for (const s of r.seg) for (let i = 0; i < s.length; i += 2) { const p = [s[i] / 10, -s[i + 1] / 10], u = P.at(-1); if (!u || Math.hypot(u[0] - p[0], u[1] - p[1]) > .5) P.push(p); } return limpia(P); });
    this.extra = Object.fromEntries(N.lineas.filter(l => l.sh).map(l => [l.id, l.sh.map(s => { const P = []; for (let i = 0; i < s.length; i += 2) P.push([s[i] / 10, -s[i + 1] / 10]); return P; })]));
    this.gestos(); new ResizeObserver(() => this.mide()).observe(cv); this.mide();
    this.media = matchMedia('(prefers-color-scheme:dark)'); this.media.addEventListener('change', () => this.pinta()); new MutationObserver(() => this.pinta()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  }
  tema() { const t = document.documentElement.dataset.theme; return TEMA[t === 'dark' || (t !== 'light' && this.media?.matches) ? 'oscuro' : 'claro']; }
  mide() { const r = this.cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5); this.w = r.width; this.h = r.height; this.d = d; this.cv.width = r.width * d; this.cv.height = r.height * d; this.pinta(); }
  centro() { return [(this.w + this.pad.l - (this.pad.r || 0)) / 2, (this.h - this.pad.b + this.pad.t) / 2]; }
  aPx(x, y) { const [a, b] = this.centro(); return [a + (x - this.v.x) * this.v.z, b + (y - this.v.y) * this.v.z]; }
  aMundo(px, py) { const [a, b] = this.centro(); return [this.v.x + (px - a) / this.v.z, this.v.y + (py - b) / this.v.z]; }
  encaja(P, z = 1.4) { if (!P.length) return; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, -y); d = Math.max(d, -y); } const W = this.w - this.pad.l - (this.pad.r || 0) - 60, H = this.h - this.pad.b - this.pad.t - 70; this.va({ x: (a + b) / 2, y: (c + d) / 2, z: Math.max(.035, Math.min(z, Math.max(40, W) / Math.max(1, b - a), Math.max(40, H) / Math.max(1, d - c))) }); }
  va(f) { const i = { ...this.v }, t0 = performance.now(), T = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 420; cancelAnimationFrame(this.an); const paso = t => { const k = Math.min(1, (t - t0) / T), e = 1 - (1 - k) ** 3; this.v = { x: i.x + (f.x - i.x) * e, y: i.y + (f.y - i.y) * e, z: i.z * (f.z / i.z) ** e }; this.dibuja(); if (k < 1) this.an = requestAnimationFrame(paso); }; this.an = requestAnimationFrame(paso); }
  zoom(k, px, py) { const [a, b] = this.aMundo(px, py); this.v.z = Math.max(.03, Math.min(4, this.v.z * k)); const [c, d] = this.aMundo(px, py); this.v.x += a - c; this.v.y += b - d; this.pinta(); }
  gestos() {
    const T = new Map(), cv = this.cv; let mov = 0, ult = null, t0 = 0;
    const xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', e => { cancelAnimationFrame(this.an); cv.setPointerCapture(e.pointerId); T.set(e.pointerId, xy(e)); if (T.size === 1) { mov = 0; t0 = e.timeStamp; } ult = null; });
    cv.addEventListener('pointermove', e => { if (!T.has(e.pointerId)) return; const a = T.get(e.pointerId), b = xy(e); T.set(e.pointerId, b); if (T.size === 1) { const dx = b[0] - a[0], dy = b[1] - a[1]; mov += Math.hypot(dx, dy); if (mov > 6) { this.v.x -= dx / this.v.z; this.v.y -= dy / this.v.z; this.pinta(); } } else if (T.size === 2) { mov = 99; const [p, q] = [...T.values()], n = { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; if (ult) { this.v.x -= (n.x - ult.x) / this.v.z; this.v.y -= (n.y - ult.y) / this.v.z; this.zoom(n.d / ult.d, n.x, n.y); } ult = n; } });
    const fin = e => { if (!T.has(e.pointerId)) return; const p = T.get(e.pointerId); T.delete(e.pointerId); ult = null; if (e.type === 'pointerup' && mov <= 6 && !T.size) this.toca(p, e.timeStamp - t0 > 450); };
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0016), ...xy(e)); }, { passive: false });
  }
  visible(p) { const c = this.capas; if (c.viaje) return c.viaje.paradas.has(p.id); if (c.lineas) return p.r.some(([i]) => c.lineas.has(this.N.rutas[i].l) && (!c.sentido || this.N.rutas[i].s === c.sentido)); return this.v.z > .1; }
  toca([px, py], largo) { let m = null; for (const p of this.N.paradas) { if (!this.visible(p)) continue; const [a, b] = this.aPx(p.x, -p.y), d = Math.hypot(a - px, b - py); if (d < 22 && (!m || d < m.d)) m = { d, p }; } const [x, y] = this.aMundo(px, py); this.alTocar(largo ? null : m?.p, x, -y); }
  pinta() { if (this.pend) return; this.pend = requestAnimationFrame(() => { this.pend = 0; this.dibuja(); }); }
  traza(P, col, an, dx = 0) { const g = this.g; g.beginPath(); let n = 0, ax, ay; const Q = []; for (const p of P) { const q = this.aPx(p[0], p[1]); if (n && Math.hypot(q[0] - ax, q[1] - ay) < (dx ? 5 : 1.5)) continue; Q.push(q); [ax, ay] = q; n++; } for (let i = 0; i < Q.length; i++) { let [x, y] = Q[i]; if (dx) { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; x += -(b[1] - a[1]) / l * dx; y += (b[0] - a[0]) / l * dx; } i ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = col; g.lineWidth = an; g.stroke(); }
  dibuja() {
    const g = this.g, d = this.d, t = this.tema(), z = this.v.z, c = this.capas, [ox, oy] = this.centro(); g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = t.suelo; g.fillRect(0, 0, this.w, this.h); g.lineCap = g.lineJoin = 'round';
    g.setTransform(d * z, 0, 0, d * z, d * (ox - this.v.x * z), d * (oy - this.v.y * z)); const an = (m, min) => Math.max(m, min / z);
    if (z > .35) { g.strokeStyle = t.senda; g.lineWidth = an(2, 1); g.stroke(this.vias[2]); }
    g.strokeStyle = t.borde; if (z > .25) { g.lineWidth = an(9, 1.2) + 2 / z; g.stroke(this.vias[1]); g.lineWidth = an(12, 2) + 2 / z; g.stroke(this.vias[0]); }
    g.strokeStyle = t.calle; g.lineWidth = an(9, z < .08 ? .5 : 1); g.stroke(this.vias[1]); g.lineWidth = an(12, 2.2); g.stroke(this.vias[0]);
    g.fillStyle = g.strokeStyle = t.muro; g.lineWidth = an(3, 2.4); g.fill(this.muro); g.stroke(this.muro);
    g.setTransform(d, 0, 0, d, 0, 0);
    const F = n => g.font = n + 'px Overpass,"Segoe UI",sans-serif', rot = [];
    // líneas con su color
    const apagada = !!c.viaje, grueso = z > .5 ? 5 : z > .15 ? 3.6 : 2.6; const orden = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 11: 7, 17: 7, 18: 7 };
    if (!apagada) { this.N.rutas.forEach((r, i) => { if (c.lineas ? !c.lineas.has(r.l) || (c.sentido && r.s !== c.sentido) : r.l === '11') return; const una = c.lineas?.size === 1; this.traza(this.tr[i], this.N.linea[r.l].col, una ? grueso + 1.5 : grueso, una ? 2 : (orden[r.l] - .4) * (grueso * .62)); }); for (const l in this.extra) if (c.lineas?.has(l)) for (const P of this.extra[l]) this.traza(P, this.N.linea[l].col, grueso + 1.5); }
    if (z > .42) { F('700 14'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; let n = 0; for (const q of this.rotulos) { if (n > 60) break; if (z < .9 && q.c > 4) continue; if (q.l * z < 70) continue; const [x, y] = this.aPx(q.x, q.y); if (x < 0 || y < 0 || x > this.w || y > this.h || rot.some(r => Math.abs(r[0] - x) < 90 && Math.abs(r[1] - y) < 22)) continue; rot.push([x, y]); n++; g.save(); g.translate(x, y); g.rotate(q.r); g.strokeStyle = t.halo; g.strokeText(q.n, 0, 0); g.fillStyle = t.texto; g.fillText(q.n, 0, 0); g.restore(); } }
    // viaje elegido
    if (c.viaje) for (const s of c.viaje.tramos) { if (s.pie) { g.setLineDash([.1, 9]); this.traza(s.P, t.tinta, 5); g.setLineDash([]); } else { this.traza(s.P, t.papel, 10); this.traza(s.P, s.col, 6.5); } }
    // paradas
    const r0 = z > .5 ? 6 : z > .2 ? 4.4 : 3.2; F('800 15'); g.textBaseline = 'middle'; g.textAlign = 'left'; const eti = [];
    for (const p of this.N.paradas) { if (!this.visible(p)) continue; const [x, y] = this.aPx(p.x, -p.y); if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) continue; const fuerte = c.viaje?.clave.has(p.id) || c.sel === p.id, r = fuerte ? 8 : r0; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c.cortadas.has(p.id) ? '#c81414' : t.papel; g.fill(); g.lineWidth = fuerte ? 3.6 : 2; g.strokeStyle = t.tinta; g.stroke(); if (fuerte || z > .55 || (c.lineas && z > .28)) eti.push([x, y, p.n, fuerte]); }
    eti.sort((a, b) => b[3] - a[3]); const pu = []; for (const [x, y, n, f] of eti) { const w = g.measureText(n).width; if (pu.some(q => x < q[0] + q[2] && x + w + 12 > q[0] && Math.abs(q[1] - y) < 17)) continue; pu.push([x, y, w + 14]); g.lineWidth = 4; g.strokeStyle = t.halo; g.strokeText(n, x + 12, y); g.fillStyle = t.tinta; g.fillText(n, x + 12, y); }
    // chinchetas, posición y autobuses en vivo
    for (const p of c.pines) { const [x, y] = this.aPx(p.x, -p.y); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 4, y - 10, x - 12, y - 14, x - 12, y - 23); g.arc(x, y - 23, 12, Math.PI, 0); g.bezierCurveTo(x + 12, y - 14, x + 4, y - 10, x, y); g.fillStyle = t.tinta; g.fill(); g.beginPath(); g.arc(x, y - 23, 5, 0, 7); g.fillStyle = t.papel; g.fill(); }
    if (c.yo) { const [x, y] = this.aPx(c.yo.x, -c.yo.y); g.globalAlpha = .16; g.fillStyle = t.yo; g.beginPath(); g.arc(x, y, Math.max(16, Math.min(90, (c.yo.pre || 0) * z)), 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    F('800 14'); g.textAlign = 'center'; for (const b of c.buses) { if ((c.lineas && !c.lineas.has(b.l)) || (c.viaje && !c.viaje.lin.has(b.l))) continue; const [x, y] = this.aPx(b.x, -b.y); g.beginPath(); g.roundRect(x - 15, y - 12, 30, 24, 7); g.fillStyle = this.N.linea[b.l]?.col || t.tinta; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = tinta(this.N.linea[b.l]?.col || t.tinta); g.fillText(b.l, x, y + 1); }
  }
}
