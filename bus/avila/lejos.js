// La ciudad entera vista de lejos: cada trozo de 480 m es una sola malla con todo dentro (suelos, casas, tejados y muralla).
// Los cuadrados que ya están hechos con detalle se quitan de la malla cambiando sus grupos.
import * as THREE from 'three';
import { bend, rng } from './escena/comun.js?v=115';
import { Ciudad } from './escena/ciudad.js?v=115';
import { SUELO } from './escena/avila.js?v=115';
import { materiales } from './escena/escenarios.js?v=115';

const enRed = Ciudad.prototype.enRed, i16 = b => new Int16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
const CAPA = { asf: [0, 9], adq: [0, 5], tie: [0, 7.5], ace: [0.13, 2], pav: [0.125, 4], ces: [0.12, 5], sue: [-0.03, 7.5], isl: [0.17, 5], ...SUELO };
const PI = Math.PI, u16 = b => new Uint16Array(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
export const FOTO = { cerca: { value: null }, lejos: { value: null }, r: { value: new THREE.Vector4() }, noche: { value: 0 } };
export const COL = { revoco: [0xe9d9b4, 0xf1ead9, 0xdcc49a, 0xe6cfa9, 0xd9b48c, 0xefe3cb], piso: [0xffffff, 0xf0ddd0, 0xe6cbb8, 0xfff0e2, 0xd9c2b2], piedra: [0xf3e6c8, 0xe9dcc2], chapa: [0xe9ebec, 0xcfd6da, 0xd8d2c4] };
// alto de una casa igual que en la de detalle
export const alto = ([k, f, , , , z = [0, 0]]) => z[0] / 100 + (k === 'chapa' ? 6.5 : (f || k === 'piso' ? 3.4 : 2.9) + f * 3);

// paredes de una casa: [principio, fin, medianera], con sus patios; igual que en ciudad.js
const lados = (P, X) => { const L = [], o = new Set(X && X.o), m = new Set(X && X.m); let a = 0; for (const b of (X && X.r) || [P.length / 2]) { for (let i = a; i < b; i++) if (!o.has(i)) L.push([i, i + 1 < b ? i + 1 : a, m.has(i)]); a = b; } return L; };
const COLM = { revoco: [0xe9d9b4, 0xf1ead9, 0xe6cfa9], piedraV: [0xf3e6c8, 0xe9dcc2], piso: [0xffffff, 0xe6cbb8], piedra: [0xefe0be], hormigon: [0xe0dcd2] };   // monumentos

// río, caminos, pistas y aparcamientos vistos de lejos: una malla lisa por trozo (de cerca los pone detalle.js)
const SUPL = { agua: [.16, 0x46574f], pasarela: [.6, 0xb59a78], piscina: [.17, 0x4fb3cf], borde: [.155, 0xc9c3b6], asfalto: [.15, 0x4b4d50], camino: [.14, 0xbdb5a5], senda: [.13, 0xcdbb98], bici: [.147, 0xa8513f], caucho: [.152, 0x9a5a42], cesped: [.143, 0x6f8248], dura: [.149, 0x7d8f86], tierra: [.146, 0xb4643f], azul: [.148, 0x3d6f9e], arena: [.142, 0xd6c298], balasto: [.12, 0x8d857b] };
let matSup = null; const b32 = (b, T) => new T(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer);
export function suelosLejos(sup, t, h, medida) {
  const [X, Y] = t.split('_').map(v => v * 480), P = [], C = [], I = [], c = new THREE.Color(); for (const k in sup) { const [dy, col] = SUPL[k] || [.14, 0xbdb5a5], V = b32(sup[k][0], Int32Array), J = b32(sup[k][1], Uint32Array), o = P.length / 3; c.set(col); for (let i = 0; i < V.length; i += 2) { const x = X + V[i] / 100, y = Y + V[i + 1] / 100; P.push(x, h(x, y) + dy, -y); C.push(c.r, c.g, c.b); }
    for (let i = 0; i < J.length; i += 3) { const [r, s, w] = [J[i], J[i + 1], J[i + 2]], cx = X + (V[r * 2] + V[s * 2] + V[w * 2]) / 300, cy = Y + (V[r * 2 + 1] + V[s * 2 + 1] + V[w * 2 + 1]) / 300; if (k !== 'agua' && medida(cx, cy)) continue; const z = (V[s * 2] - V[r * 2]) * (V[w * 2 + 1] - V[r * 2 + 1]) - (V[s * 2 + 1] - V[r * 2 + 1]) * (V[w * 2] - V[r * 2]); z > 0 ? I.push(o + r, o + s, o + w) : I.push(o + r, o + w, o + s); } }
  if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); matSup = matSup || bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .3 }), '', false, 1); const m = new THREE.Mesh(g, matSup); m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
}

// color medio de una textura (o de una franja, para coger pared sin ventanas)
const medio = (m, x1 = 1) => { const i = m && m.map && m.map.image; if (!i) return m ? m.color.clone() : new THREE.Color(1, 1, 1); const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, i.width * x1, i.height, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data, r = new THREE.Color(0, 0, 0), q = new THREE.Color(); for (let k = 0; k < 256; k += 4) { q.setRGB(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, THREE.SRGBColorSpace); r.r += q.r / 64; r.g += q.g / 64; r.b += q.b / 64; } return r.multiply(m.color); };
let TONO = null; const tonos = mat => { if (TONO) return TONO; const M = materiales(); TONO = {}; for (const k in mat) TONO[k] = medio(mat[k]); for (const k of ['revoco', 'piso', 'piedraV', 'piedra']) TONO['p_' + k] = medio(M[k], k === 'piedra' ? 1 : 0.03); for (const k of ['revocoB', 'pisoB', 'piedraB', 'chapa', 'teja', 'hormigon']) TONO['p_' + k] = medio(M[k]); return TONO; };

// ---- material único: aK dice qué es cada cara (0 liso, 1 foto aérea, 2 pared de casa, 3 pared de pisos, 4 piedra con ventanas)
export function matLejos() {
  const m = bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.45 }), '', false, 1), b = m.onBeforeCompile; m.customProgramCacheKey = () => 'lejos';
  m.onBeforeCompile = s => { b(s); s.uniforms.uFoto = FOTO.cerca; s.uniforms.uFR = FOTO.r; s.uniforms.uNoche = FOTO.noche;
    s.vertexShader = 'attribute float aK; attribute vec2 aV; varying float vK; varying vec2 vV; varying vec2 vF; uniform vec4 uFR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vK=aK; vV=aV; { vec3 w=(modelMatrix*vec4(position,1.)).xyz; vF=vec2((w.x-uFR.x)/uFR.z,(-w.z-uFR.y)/uFR.w); }');
    s.fragmentShader = 'varying float vK; varying vec2 vV; varying vec2 vF; uniform sampler2D uFoto; uniform float uNoche; float hv(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
 float ven=0.; vec2 vc=floor(vV);
 { vec3 ft=texture2D(uFoto,vF).rgb; vec2 fw=fwidth(vV);
 if(vK>.5&&vK<1.5) diffuseColor.rgb=ft*.86;
 else if(vK>1.5){ vec2 g=fract(vV)*3.; float an=vK>2.5&&vK<3.5?.75:.53, y0=vK>2.5&&vK<3.5?.4:.45, y1=y0+(vK>2.5&&vK<3.5?1.35:1.75); vec2 e=max(fw*3.,.02);
  ven=smoothstep(an+e.x*.5,an-e.x*.5,abs(g.x-1.5))*smoothstep(y0-e.y*.5,y0+e.y*.5,g.y)*smoothstep(y1+e.y*.5,y1-e.y*.5,g.y)*step(0.,vV.y);
  float lejos=smoothstep(.25,.9,max(fw.x,fw.y)); ven=mix(ven,vV.y>0.?.2:0.,lejos); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.10,.12,.14),vec3(.42,.38,.32),step(.55,hv(vc+7.))),ven*.85); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=uNoche*ven*step(.62,hv(vc+3.))*vec3(1.,.66,.3)*.9;'); };
  return m;
}
// ---- mismo truco para el suelo de los patios de cerca: foto aérea con el grano de la tierra
export function matFoto(base) {
  const m = bend(new THREE.MeshStandardMaterial({ map: base.map, vertexColors: true, roughness: 1, envMapIntensity: 0.3 }), '', false, 1), b = m.onBeforeCompile, g = medio(base); m.customProgramCacheKey = () => 'patio';
  m.onBeforeCompile = s => { b(s); s.uniforms.uFoto = FOTO.cerca; s.uniforms.uFR = FOTO.r; s.uniforms.uG = { value: g };
    s.vertexShader = 'varying vec2 vF; varying float vD; uniform vec4 uFR;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { vec3 w=(modelMatrix*vec4(position,1.)).xyz; vF=vec2((w.x-uFR.x)/uFR.z,(-w.z-uFR.y)/uFR.w); vD=distance(w,cameraPosition); }');
    s.fragmentShader = 'varying vec2 vF; varying float vD; uniform sampler2D uFoto; uniform vec3 uG;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(vec3(1.),clamp(diffuseColor.rgb/uG,0.,2.),.6)*mix(texture2D(uFoto,vF,3.2).rgb,texture2D(uFoto,vF).rgb,smoothstep(20.,110.,vD))*.86;'); };
  return m;
}

// ---- mallas del campo de alrededor con la foto aérea encima
export function campo(D, cual, hueco) {
  const { x, y, d, n, m } = D, h = D.h, p = new Float32Array(n * m * 3), u = new Float32Array(n * m * 2), ix = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i; p[k * 3] = x + i * d; p[k * 3 + 1] = h[k] / 20; p[k * 3 + 2] = -(y + j * d); u[k * 2] = i / (n - 1); u[k * 2 + 1] = j / (m - 1);
    if (i + 1 < n && j + 1 < m) { const a = x + (i + .5) * d, b = y + (j + .5) * d; if (hueco && a > hueco[0] && a < hueco[2] && b > hueco[1] && b < hueco[3]) continue; ix.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
  const M = new THREE.Mesh(g, bend(new THREE.MeshStandardMaterial({ map: FOTO[cual].value, color: 0xdcdcdc, roughness: 1, envMapIntensity: 0.3 }), '', false, 1)); M.receiveShadow = true; M.matrixAutoUpdate = false; return M;
}
export const en = (D, x, y) => { const u = (x - D.x) / D.d, v = (y - D.y) / D.d; if (u < 0 || v < 0 || u > D.n - 1 || v > D.m - 1) return null; const i = Math.min(D.n - 2, u | 0), j = Math.min(D.m - 2, v | 0), p = u - i, q = v - j, k = j * D.n + i, h = D.h; return ((h[k] * (1 - p) + h[k + 1] * p) * (1 - q) + (h[k + D.n] * (1 - p) + h[k + D.n + 1] * p) * q) / 20; };

// ---- árbol de lejos: una copa de pocas caras
const COPA = (() => { const L = []; for (const [cy, r, ry, c0, c1] of [[3.3, 2.5, 2, 0x4c5b2c, 0x74824a], [3.2, 2.4, 1.9, 0x4d5c2e, 0x7a8650], [4.6, 1.6, 3.6, 0x2c4026, 0x4d6440], [5.4, 2.6, 2.7, 0x55702f, 0x8ea653]]) { const g = new THREE.IcosahedronGeometry(1, 0).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), a = new THREE.Color(c0).multiplyScalar(.6), b = new THREE.Color(c1), q = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i); n.setXYZ(i, p.getX(i), y * .8 + .25, p.getZ(i)); q.copy(a).lerp(b, y * .5 + .5); c[i * 3] = q.r; c[i * 3 + 1] = q.g; c[i * 3 + 2] = q.b; } g.scale(r, ry, r); g.translate(0, cy, 0); g.setAttribute('normal', n.clone()); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); L.push(g); } return L; })();
let matCopa = null;

export class Trozo {
  constructor(celdas, W) { this.W = W; this.pend = celdas.slice(); this.P = []; this.N = []; this.C = []; this.K = []; this.V = []; this.I = []; this.n = 0; this.gr = new Map(); this.arb = [[], [], [], []]; this.T = tonos(W.mat); }
  // hace un cuadrado; devuelve true si queda faena
  paso() { const c = this.pend.shift(); if (c) this.celda(c); if (this.pend.length) return true; this.cierra(); return false; }
  pon(p, n, c, k, v) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0] * 127, n[1] * 127, n[2] * 127); this.C.push(Math.min(255, c.r * 255), Math.min(255, c.g * 255), Math.min(255, c.b * 255)); this.K.push(k); this.V.push(v ? v[0] : 0, v ? v[1] : 0); return this.n++; }
  celda(c0) {
    const c = this.W.medida(c0), T = this.T, i0 = this.I.length, X = c.x, Y = c.y, H0 = c.h, R = rng((c.x * 7 + c.y * 13) | 0), hc = (e, f) => enRed(H0, e, f), q = new THREE.Color(), S = c.z3 ? 3 : 2, nor = (e, f) => { const s = 7.5, a = Math.min(112.5, Math.max(s, e)), b = Math.min(112.5, Math.max(s, f)), x = -(hc(a + s, f) - hc(a - s, f)) / 15, z = (hc(e, b + s) - hc(e, b - s)) / 15, l = Math.hypot(x, 1, z); return [x / l, 1 / l, z / l]; };
    const tapa = (P, I, y, col, k, suelo, s = 2) => { const o = this.n; for (let i = 0; i < P.length; i += s) { const e = P[i] / 100, f = P[i + 1] / 100; this.pon([X + e, s === 3 ? y + P[i + 2] / 100 : suelo ? y + hc(e, f) : y, -(Y + f)], suelo ? nor(e, f) : [0, 1, 0], col, k); } for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], d = I[i + 2], z = (P[b * s] - P[a * s]) * (P[d * s + 1] - P[a * s + 1]) - (P[b * s + 1] - P[a * s + 1]) * (P[d * s] - P[a * s]); z > 0 ? this.I.push(o + a, o + b, o + d) : this.I.push(o + a, o + d, o + b); } };
    for (const k0 in c.l) { const k = k0.split('#')[0], [y, , cc] = CAPA[k]; q.set(cc || (k === 'tie' ? 0xd8c9ae : k === 'pav' ? 0xd9d6cd : 0xffffff)).multiply(T[k] || T.asf); tapa(i16(c.l[k0][0]), u16(c.l[k0][1]), y, q, k === 'sue' || k === 'tie' ? 1 : 0, true, S); }
    const pared = (P, y0, y1, col, k, base, suelo, F) => { for (const [i, j, me] of lados(P, F)) { const a = P[i * 2] / 100, b = P[i * 2 + 1] / 100, d = P[j * 2] / 100, e = P[j * 2 + 1] / 100, l = Math.hypot(d - a, e - b); if (l < 0.05) continue; const ha = suelo ? hc(a, b) : 0, hd = suelo ? hc(d, e) : 0, n = [(e - b) / l, 0, (d - a) / l], U = l < 2.2 ? 0 : Math.max(1, Math.round(l / 3)), kk = U && !me ? k : 0, v0 = (y0 - base) / 3, v1 = (y1 - base) / 3, o = this.pon([X + a, y0 + ha, -(Y + b)], n, col, kk, [0, v0]); this.pon([X + d, y0 + hd, -(Y + e)], n, col, kk, [U, v0]); this.pon([X + d, y1 + hd, -(Y + e)], n, col, kk, [U, v1]); this.pon([X + a, y1 + ha, -(Y + b)], n, col, kk, [0, v1]); this.I.push(o, o + 1, o + 2, o, o + 2, o + 3); } };
    const w = new THREE.Color(), t3 = (a, b, d, col) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1, n = [x / l, y / l, z / l], o = this.pon(a, n, col, 0); this.pon(b, n, col, 0); this.pon(d, n, col, 0); this.I.push(o, o + 1, o + 2); };
    for (const b of c.b) { const [k, f, P, I, t, [z0, zm] = [0, 0], F] = b, r0 = R(), col = COL[k][F && F.n != null ? F.n % COL[k].length : (r0 * COL[k].length) | 0], S0 = z0 / 100, H = alto(b), p1 = k === 'chapa' ? H : S0 + (f || k === 'piso' ? 3.4 : 2.9); w.set(0xb5ada0).multiply(T.p_hormigon); if (z0 - zm > 5) pared(P, zm / 100 - 0.4, S0, w, 0, 0, false, F);
      pared(P, S0, p1, w.set(col).multiply(T[k === 'chapa' ? 'p_chapa' : 'p_' + k + 'B']), 0, 0, false, F); if (p1 < H) pared(P, p1, H, w.set(col).multiply(T[k === 'piedra' ? 'p_piedraV' : 'p_' + k]), k === 'piso' ? 3 : k === 'piedra' ? 4 : 2, p1, false, F);
      if (t) { const cc = w.set([0xffffff, 0xf0e0d4, 0xe2cbbd][(R() * 3) | 0]).multiply(T.p_teja).clone(), W2 = (t[4] + .7) / 2, D2 = (t[3] + .5) / 2, h = 0.9 + t[4] * 0.2, th = t[2] - PI / 2, ca = Math.cos(th), sa = Math.sin(th), V = [[-W2, 0, D2], [W2, 0, D2], [0, h, D2], [-W2, 0, -D2], [W2, 0, -D2], [0, h, -D2]].map(([x, y, z]) => [t[0] + x * ca + z * sa, H - .06 + y, -t[1] - x * sa + z * ca]), qd = (a, b, d, e) => { t3(V[a], V[b], V[d], cc); t3(V[a], V[d], V[e], cc); }; qd(0, 2, 5, 3); qd(1, 4, 5, 2); t3(V[0], V[1], V[2], cc); t3(V[4], V[3], V[5], cc); }
      tapa(P, I, H - (t ? .08 : 0), k === 'chapa' || k === 'piso' ? w.set(k === 'piso' ? 0xb9b2a6 : 0xffffff).multiply(T.p_hormigon) : w.set(0xffffff).multiply(T.p_teja), 0); }
    // Catedral, San Vicente y demás edificios hechos aparte (monumentos.js los pinta de cerca)
    (c.e || []).forEach((e, n) => { const L = COLM[e.m], col = new THREE.Color(L[n % L.length]).multiply(T['p_' + e.m]), s = e.s || 0, z0 = s + e.z[0], z1 = s + e.z[1], tj = new THREE.Color(e.piz ? 0x8797a0 : 0xf3e4d8).multiply(T[e.piz ? 'p_hormigon' : 'p_teja']), rel = R => R.map((v, i) => (v - (i % 2 ? Y : X)) * 100), k = { revoco: 2, piso: 3, piedraV: 4 }[e.m] || 0;
      for (const Q of e.r) pared(rel(Q), z0, z1, col, k, s + (e.m === 'revoco' ? 2.9 : 3.4)); const Q = e.r[0], N = Q.length / 2, V = [...Array(N)].map((_, i) => [Q[i * 2], z1, -Q[i * 2 + 1]]);
      if (e.t === 'dos' && N === 4) { const d = i => Math.hypot(V[i][0] - V[(i + 1) % 4][0], V[i][2] - V[(i + 1) % 4][2]); let g = d(0) + d(2) > d(1) + d(3) ? 0 : 1; if (e.al) g = 1 - g; const [a, b, o, f] = [0, 1, 2, 3].map(i => V[(i + g) % 4]), m1 = [(b[0] + o[0]) / 2, z1 + e.h, (b[2] + o[2]) / 2], m2 = [(a[0] + f[0]) / 2, z1 + e.h, (a[2] + f[2]) / 2]; t3(a, b, m1, tj); t3(a, m1, m2, tj); t3(o, f, m2, tj); t3(o, m2, m1, tj); t3(b, o, m1, col); t3(f, a, m2, col); }
      else if (e.t === 'punta' && e.h) { const m = [V.reduce((q, v) => q + v[0] / N, 0), z1 + e.h, V.reduce((q, v) => q + v[2] / N, 0)]; for (let i = 0; i < N; i++) t3(V[i], V[(i + 1) % N], m, tj); }
      else tapa(rel(e.r.flat()), e.i, z1, e.t === 'teja' ? tj : new THREE.Color(0xc4beb2).multiply(T.p_hormigon), 0); });
    for (const [puerta, RS, P, I] of c.w) { const y0 = puerta ? 5.4 : -2, H = 11.5, pie = w.set(0xd9ccb0).multiply(T.p_piedra).clone(), m = new THREE.Color(0xf3e6c8).multiply(T.p_piedra); tapa(P, I, H, pie, 0, true); if (puerta) { const n = this.I.length; tapa(P, I, y0, pie, 0, true); for (let i = n; i < this.I.length; i += 3) [this.I[i], this.I[i + 1]] = [this.I[i + 1], this.I[i]]; }
      for (const Q of RS) { pared(Q, y0, H, m, 0, 0, true); for (let i = 0; i < Q.length; i += 2) { const j = (i + 2) % Q.length, a = Q[i] / 100, b = Q[i + 1] / 100, d = Q[j] / 100, e = Q[j + 1] / 100, l = Math.hypot(d - a, e - b); if (l < 0.9 || [0, 120].some(z => (Math.abs(a - z) < 0.05 && Math.abs(d - z) < 0.05) || (Math.abs(b - z) < 0.05 && Math.abs(e - z) < 0.05))) continue; const n = Math.max(1, Math.round(l / 1.9)), nx = (e - b) / l * .55, ny = -(d - a) / l * .55, ux = (d - a) / l * .52, uy = (e - b) / l * .52;
          for (let g = 0; g < n; g++) { const f = (g + .5) / n, x = a + (d - a) * f, y = b + (e - b) * f, z = hc(a, b) + (hc(d, e) - hc(a, b)) * f + H; pared([x - ux, y - uy, x + ux, y + uy, x + ux - nx, y + uy - ny, x - ux - nx, y - uy - ny].map(v => v * 100), z, z + 1.3, m, 0, 0); } } } }
    for (const [x, y, k] of c.t) this.arb[k].push([x, hc(x - X, y - Y), y, (k === 3 ? 0.75 : 0.85) + R() * 0.4, R() * 7, c0]);
    this.gr.set(c0, [i0, this.I.length - i0]);
  }
  cierra() {
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.N), 3, true)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.C), 3, true)); g.setAttribute('aK', new THREE.BufferAttribute(new Uint8Array(this.K), 1)); g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(this.V), 2)); g.setIndex(this.n < 65536 ? new THREE.BufferAttribute(new Uint16Array(this.I), 1) : new THREE.BufferAttribute(new Uint32Array(this.I), 1)); g.computeBoundingSphere();
    this.tri = this.I.length / 3; this.P = this.N = this.C = this.K = this.V = this.I = null; this.W.mLejos = this.W.mLejos || matLejos(); this.m = new THREE.Mesh(g, [this.W.mLejos]); this.m.castShadow = this.m.receiveShadow = true; this.m.matrixAutoUpdate = false; this.G = new THREE.Group(); this.G.add(this.m);
    matCopa = matCopa || bend(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.25 }), '', false, 1); const q = new THREE.Quaternion(), M = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    this.cop = this.arb.map((L, k) => { if (!L.length) return null; const im = new THREE.InstancedMesh(COPA[k], matCopa, L.length), F = L.map(([x, h, y, e, a]) => M.compose(new THREE.Vector3(x, h, -y), q.setFromAxisAngle(up, a), new THREE.Vector3(e, e, e)).toArray()); L.forEach((_, i) => im.instanceMatrix.array.set(F[i], i * 16)); im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = false; im.userData.F = F; im.userData.L = L; this.G.add(im); return im; });
    this.sin(new Set());
  }
  // quita los cuadrados que ya se ven con detalle
  sin(S) {
    const g = this.g; g.clearGroups(); let a = -1, b = 0; for (const [c, [i, n]] of this.gr) { if (S.has(c)) continue; if (a >= 0 && i === b) b = i + n; else { if (a >= 0) g.addGroup(a, b - a, 0); a = i; b = i + n; } } if (a >= 0) g.addGroup(a, b - a, 0);
    for (const im of this.cop) if (im) { let n = 0; im.userData.L.forEach((l, i) => { if (!S.has(l[5])) im.instanceMatrix.array.set(im.userData.F[i], 16 * n++); }); im.count = n; im.instanceMatrix.needsUpdate = true; }
  }
}
