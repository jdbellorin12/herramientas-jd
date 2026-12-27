// Ávila en 3D: el modelo de la app Voyager, suelto, para ponerlo en cualquier escena de three.js.
// escena/ y ciudad/ no se tocan aquí: las trae solas reparte.py, de avila-modelo, el modelo común de todas las apps.
// Este archivo y lejos.js solo deciden qué se dibuja y cuándo.
// Coordenadas fijas: X = metros al este, Y = altura, Z = -metros al norte.
//   const A = new Avila(); escena.add(A.G); await A.prepara(x, y); … cada fotograma: A.paso(x, y, { detalle, lejos });
//   A.altura(x, y) · A.clima({ noche, nieve, mojado }) · opciones: { renderer, viste(material), quita: ['f', …], pasos, foto }
import * as THREE from 'three';
import { Ciudad } from './escena/ciudad.js?v=112';
import { Mundo } from './escena/mundo.js?v=112';
import { NIEVE, MOJADO, TIME, mergeG } from './escena/comun.js?v=112';
import { materiales, Obra, farola } from './escena/escenarios.js?v=112';
import { SENAL, tex } from './escena/cosas.js?v=112';
import { Pie } from './escena/pie.js?v=112';
import { Trozo, FOTO, COL, alto, suelosLejos } from './lejos.js';

export { Obra, materiales, farola, mergeG };
const C = 120, L = 480, i16 = b => new Int16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), dist = (c, x, y, t) => Math.hypot(Math.max(c[0] - x, 0, x - c[0] - t), Math.max(c[1] - y, 0, y - c[1] - t));

// cede el paso al navegador; a diferencia de setTimeout, no se frena si la pestaña está oculta
const can = new MessageChannel(), espe = []; can.port1.onmessage = () => espe.shift()(); export const turno = () => new Promise(r => { espe.push(r); can.port2.postMessage(0); });

export class Avila {
  constructor({ viste, quita = [], pasos = {}, foto, dir = 'avila/ciudad/', renderer } = {}) {
    this.viste = viste; this.quita = quita; this.pasos = pasos; this.dir = dir; this.G = new THREE.Group(); this.G.matrixWorldAutoUpdate = false; /* nada se mueve: sus matrices se calculan una vez, al ponerlo */ this.vistos = new WeakSet(); this.lejos = new Map(); this.cola = []; this.pide = new Set(); this.version = 0; this.nf = 0; this.fallos = new Map();
    // la clase de la app, sin su pantalla, su cielo ni su coche: solo sabe levantar manzanas
    const H = this.H = Object.create(Ciudad.prototype); H.s = new THREE.Scene(); H.mundoG = this.G; H.firme = { pon() { }, busca() { } }; H.r = renderer || { domElement: new EventTarget(), initTexture() { } }; H.medida = c => c; H.vela = 0; Mundo.prototype.build.call(H); this.celdas = new Map();
    if (foto) { FOTO.cerca.value = foto.tex; FOTO.r.value.set(foto.x, foto.y, foto.ancho, foto.alto); }
  }
  async baja(f) { for (let i = 0; ; i++) try { const r = await fetch(this.dir + f + '.json'); if (!r.ok) throw new Error('No se ha podido bajar un trozo de Ávila (' + r.status + ')'); return await r.json(); } catch (e) { if (i > 2) throw e; await new Promise(s => setTimeout(s, 700 * (i + 1))); } }
  // mapa de calles, materiales y lo de alrededor del punto de salida; el resto de la ciudad llega después
  async prepara(x, y, avisa) {
    const H = this.H, D = await this.baja('calles'); H.trozo = new Map(); H.viva = new Map(); H.hay = new Set(D.t); H.C = D.C; H.B = D.B; H.lej = D.lejos; H.zonas = D.z || []; H.hayD = new Set(D.d || []); H.ruta = { pos: () => [1e7, 1e7, 0] }; H.suelos(); this.base = this.G.children.at(-1); this.G.remove(this.base);
    const { Barrio } = await import('./escena/avila.js?v=112'); const b = H.barrio = new Barrio(H, f => f === 'medidas' ? this.baja(f).then(K => { const F = new Set((this.pasos.fuera || []).map(String)); if (this.quita.includes('paradas')) for (const k of ['marq', 'poste']) K[k] = []; for (const k of ['coches', 'policia', 'camion']) if (K[k]) K[k] = K[k].filter(c => !F.has(c[0] + ',' + c[1])); return K; }) : this.trozo(f)); b.despeja = () => { };
    // lo de a pie de calle: río, caminos, aparcamientos, bancos… Con quita: ['paradas'], las paradas las pone quien usa esto
    H.pie = new Pie(H, f => this.detalle(f.slice(2)), D.d);
    this.falta = [...H.hay].map(k => [k, ...k.split('_').map(v => v * L)]); await this.espera(x, y, avisa); return this;
  }
  trozo(k) { const H = this.H; let p = H.trozo.get(k); if (p) return p.p; p = { c: null }; H.trozo.set(k, p); return p.p = this.baja(k).then(c => { for (const q of c) { this.celdas.set(q.x + '_' + q.y, q); if (q.z3 && typeof q.h === 'string') { q.h64 = q.h; q.h = i16(q.h); } } p.h = new Map(c.map(q => [q.x + '_' + q.y, q.h])); p.c = c; this.cola.push([k, c]); return c.map(q => q.z3 ? { ...q, h: q.h64 } : q); }).catch(e => { H.trozo.delete(k); throw e; }); }
  detalle(k) { const M = this.det = this.det || new Map(); let p = M.get(k); if (!p) { M.set(k, p = this.baja('d_' + k).then(d => { if (this.quita.includes('paradas')) delete d.par; return d; })); p.catch(() => M.delete(k)); } return p.then(d => ({ ...d })); }
  async espera(x, y, avisa, r = 330) { const K = this.falta.filter(q => dist(q.slice(1), x, y, L) < r); let n = 0; await Promise.all(K.map(q => this.trozo(q[0]).then(() => avisa && avisa(.6 * ++n / K.length)))); const N = this.cola.length || 1; while (this.cola.length) { this.faena(40); if (avisa) avisa(.6 + .4 * (1 - this.cola.length / N)); await turno(); } this.cintas(); }
  altura(x, y) { return this.H.altura(x, y); }
  // ¿es una de las calles medidas con vídeo? (llevan sus propios rótulos)
  medida(x, y) { const c = this.celdas.get(Math.floor(x / C) * C + '_' + Math.floor(y / C) * C); return !!c && !!c.z3; }
  // da a los materiales de la app la luz de quien la usa (faros, niebla…), una vez cada uno
  estrena(G) { G.traverse(m => { if (m.material && m.userData.firme != null) m.visible = false; if (this.viste && m.material) for (const q of [].concat(m.material)) if (!this.vistos.has(q)) { this.vistos.add(q); this.viste(q); } }); }
  // una manzana con detalle, con lo que se haya pedido quitar y los pasadizos abiertos
  celda(c) {
    const P = this.pasos[c.x + '_' + c.y], q = { ...c, h: c.h }; for (const k of this.quita) if (k === 'f') q.f = []; else q.s = q.s.filter(s => s[0] !== k);
    if (P) q.b = c.b.map((b, i) => { if (!P[i]) return b; const [z0] = b[5] || [0, 0], h = b[1] || b[0] === 'piso' ? 340 : 290; return [b[0], Math.max(0, b[1] - 1), b[2], b[3], b[4], [z0 + h, z0 + h]]; });
    const G = this.H.celda(q); if (P) G.add(this.pasadizos(c, P)); G.updateMatrixWorld(true); G.traverse(m => { m.matrixAutoUpdate = false; }); this.estrena(G); return G;
  }
  // asfalto de los pasos que la app no dibuja por ir bajo las casas
  cintas() {
    const L = this.pasos.cintas || [], K = v => Math.floor(v / 120) * 120, hecha = this.hechas ||= new Set(); for (const P of L) { if (hecha.has(P) || P.some(([x, y]) => !this.celdas.has(K(x) + '_' + K(y)))) continue; hecha.add(P); const pri = P === L[0], ult = P === L[L.length - 1]; const V = [], U = [], I = []; let d = 0; for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, n = Math.ceil(l / 1.5); for (let k = 0; k <= n; k++) { const s = -1 + (l + 2) * k / n; for (let j = -3; j <= 3; j += 1.5) { const x = a[0] + ux * s - uy * j, y = a[1] + uy * s + ux * j; V.push(x, this.H.altura(x, y) + .18 * Math.min(1, pri ? (s + 1) / .8 : 1, ult && i === P.length - 1 ? (l + 1 - s) / .8 : 1), -y); U.push(j / 9, (d + s) / 9); } if (k) { const o = V.length / 3 - 10; for (let j = 0; j < 4; j++) I.push(o + j, o + 5 + j, o + j + 1, o + j + 1, o + 5 + j, o + 6 + j); } } d += l; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.setIndex(I.map((_, i) => I[i - i % 3 + [0, 2, 1][i % 3]])); g.computeVertexNormals(); } const m = new THREE.Mesh(g, this.H.mat.asf); m.receiveShadow = true; this.G.add(m); m.updateMatrixWorld(true); this.estrena(m); }
  }
  // bajos abiertos a la calle: las paredes que quedan, los lados del paso y su techo
  pasadizos(c, P) {
    const o = new Obra(materiales()), cara = (mat, V, uv, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V.flatMap(p => [p[0] - c.x, p[2], -(p[1] - c.y)]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); o.add(mat, g, col); };
    for (const i in P) { const b = c.b[i], [z0, zm] = (b[5] || [0, 0]).map(v => v / 100), y1 = z0 + (b[1] || b[0] === 'piso' ? 3.4 : 2.9) + .01, m = b[0] === 'chapa' ? 'chapa' : b[0] + 'B', col = COL[b[0]][0];
      for (const [p, q] of P[i].F) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = l < 2.2 ? 0 : Math.max(1, Math.round(l / 3)) / 4; cara(m, [[...p, z0], [...q, z0], [...q, y1], [...p, y1]], [[0, 0], [u, 0], [u, 1], [0, 1]], col); if (z0 - zm > .05) cara('hormigon', [[...p, zm - .4], [...q, zm - .4], [...q, z0], [...p, z0]], [[0, 0], [l / 12, 0], [l / 12, .1], [0, .1]], 0xb5ada0); }
      for (const [p, q, h] of P[i].T) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = (q[0] - p[0]) / l, y = (q[1] - p[1]) / l, U = [[0, 0], [l / 12, 0], [l / 12, .3], [0, .3]], at = (r, s, z) => [r[0] - y * h * s, r[1] + x * h * s, z]; cara('piedra', [at(p, 1, zm - 1), at(q, 1, zm - 1), at(q, 1, y1), at(p, 1, y1)], U, 0xd6c8ac); cara('piedra', [at(q, -1, zm - 1), at(p, -1, zm - 1), at(p, -1, y1), at(q, -1, y1)], U, 0xd6c8ac); cara('mate', [at(p, 1.2, y1 - .03), at(q, 1.2, y1 - .03), at(q, -1.2, y1 - .03), at(p, -1.2, y1 - .03)], U, 0x78604a); } }
    for (const k in o.L) o.L[k].forEach(g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); }); const G = new THREE.Group(); o.fin(G); G.traverse(m => { m.frustumCulled = true; }); return G;
  }
  // mallas de lejos de los trozos que van llegando, sin dar tirones
  faena(ms) { const t0 = performance.now(); while (this.cola.length && performance.now() - t0 < ms) { const [k, c] = this.cola[0]; this.obra = this.obra || new Trozo(c, this.H); if (this.obra.paso()) continue; const T = this.obra; this.obra = null; this.cola.shift(); this.lejos.set(k, T); T.G.position.y = -.06; T.G.updateMatrixWorld(true); T.o = k.split('_').map(v => v * L); this.G.add(T.G); this.estrena(T.G); this.cambio = true;
    if (this.H.hayD.has(k)) this.detalle(k).then(d => { const g = d.sup && suelosLejos(d.sup, k, (e, f) => this.H.altura(e, f), (e, f) => this.medida(e, f)); if (!g) return; T.sup = g; T.G.add(g); g.updateMatrixWorld(true); this.estrena(T.G); this.cambio = true; }).catch(() => { }); } }
  // detalle: metros con manzanas completas; lejos: metros con ciudad; ms: tiempo que puede gastar por fotograma
  paso(x, y, { detalle = 220, lejos = 4000, ms = 4, t = 0 } = {}) {
    const H = this.H, V = H.viva; TIME.value = t; this.nf++; if (!this.falta) return;
    if (this.nf % 15 === 1) { const S = this.falta.map(q => [dist(q.slice(1), x, y, L), q[0]]).filter(q => q[0] < lejos && !H.trozo.has(q[1]) && !(this.fallos.get(q[1]) > Date.now())).sort((a, b) => a[0] - b[0]); for (const [, k] of S.slice(0, Math.max(0, 3 - this.pide.size))) { this.pide.add(k); this.trozo(k).catch(() => this.fallos.set(k, Date.now() + 8000)).finally(() => this.pide.delete(k)); } }
    if (this.cola.length) { this.faena(ms); if (!this.cola.length) this.cintas(); }
    for (const [c, g] of V) if (dist([c.x, c.y], x, y, C) > detalle + 60) { this.G.remove(g); g.traverse(m => { if (m.isInstancedMesh) m.dispose(); else if (m.isMesh) m.geometry.dispose(); }); V.delete(c); this.cambio = true; }
    const S = []; for (let i = Math.floor((x - detalle) / C) * C; i <= x + detalle; i += C) for (let j = Math.floor((y - detalle) / C) * C; j <= y + detalle; j += C) { const c = this.celdas.get(i + '_' + j); if (c && !V.has(c) && this.lejos.has(Math.floor(i / L) + '_' + Math.floor(j / L))) { const d = dist([i, j], x, y, C); if (d < detalle) S.push([d, c]); } } S.sort((a, b) => a[0] - b[0]); this.faltan = S.length;
    const t0 = performance.now(); let hechas = 0; for (const [, c] of S) { if (hechas && performance.now() - t0 > ms) break; const g = this.celda(c); V.set(c, g); this.G.add(g); g.updateMatrixWorld(true); hechas++; this.cambio = true; this.faltan--; }
    const B = H.barrio, n0 = B.G && B.G.children.length; B.corto = detalle < 150; B.paso(x, y, this.nf % 6 === 0); if (B.G && B.G.children.length !== n0) { this.G.updateMatrixWorld(); this.estrena(B.G); this.version++; }
    // los suelos de cerca y los de lejos no se pintan a la vez
    const P = H.pie; if (P && this.nf % 3 === 0) { if (detalle > 150) { const n = P.G.children.length; P.paso(x, y); P.G.visible = !P.mal; if (P.G.children.length !== n || P.otros) { P.G.updateMatrixWorld(true); this.estrena(P.G); this.version++; } } else P.G.visible = false; for (const [k, T] of this.lejos) if (T.sup) T.sup.visible = !(P.G.visible && P.est.get(k)?.s); }
    if (this.cambio) { this.cambio = false; this.version++; const M = new Map(); for (const c of V.keys()) { const k = Math.floor(c.x / L) + '_' + Math.floor(c.y / L); (M.get(k) || M.set(k, new Set()).get(k)).add(c); } for (const [k, T] of this.lejos) { const s = M.get(k) || new Set(), h = [...s].map(c => c.x + ',' + c.y).sort().join(); if (T.hu !== h) { T.hu = h; T.sin(s); } } }
    if (this.nf % 10 === 0) for (const T of this.lejos.values()) T.G.visible = dist(T.o, x, y, L) < lejos;
  }
  // paredes de las calles medidas con vídeo: [[x, y], [x, y]]
  get paredes() { const B = this.H.barrio; return B && B.puestas ? B.L : []; }
  clima({ noche = 0, nieve = 0, mojado = 0 }) { NIEVE.value = .85 * nieve; MOJADO.value = mojado; FOTO.noche.value = noche; const M = materiales(); for (const k of ['revoco', 'piso', 'piedraV']) M[k].emissiveIntensity = .9 * noche; M.charco.opacity = noche > .3 ? .55 : 0; M.charco.visible = noche > .3; M.luz.color.setScalar(.7 + .9 * noche); }
  // piezas sueltas para que quien quiera las mueva: { material: geometría }, con el poste en el origen
  pieza(k) { const o = new Obra(materiales()), H = this.H; if (k === 'farola' || k === 'farol') farola(o, 0, 0, -1, 7, k === 'farol'); else { o.cyl('metal', 0, 0, -.05, .035, .035, 2.65, 0x9a9da0, 8); const g = new THREE.PlaneGeometry(.72, .72); g.translate(0, 2.3, 0); o.add('p_' + k, g); o.M = { ...o.M, ['p_' + k]: H['p_' + k] || (H['p_' + k] = (() => { const m = materiales().cartel(tex(k, SENAL[k])); m.alphaTest = .5; return m; })()) }; const b = g.clone(); b.index.array.reverse(); b.translate(0, 0, -.012); b.deleteAttribute('color'); o.add('metal', b, 0x8c8f92); } return Object.keys(o.L).map(m => [mergeG(o.L[m].map(g => g)), o.M[m], m]); }
}
export { alto };
