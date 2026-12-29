// Tus viajes en bus: la app pregunta y apunta a qué hora pasa de verdad. Todo se queda en este aparato.
const CADUCA = 90; // min: una espera más vieja se olvida
export function creaDiario(A) {
  const { N, ahora, hm, esc, pdl, nom, lee, guarda, ubica, corteDe, directo, pinta, ve, di } = A;
  let L = lee('diario', []), e = lee('espera', null), parada = null, preg = null, seguro = false;
  const salva = () => { guarda('diario', L.slice(-600)); guarda('espera', e); };
  const min = m => { const h = ((Math.round(m) % 1440) + 1440) % 1440; return hm(h); };
  const viva = () => { if (e && (e.f !== ahora().f || ahora().m - e.desde > CADUCA)) { e = null; salva(); } return e; };
  const tarde = r => r > 0 ? `${r} min tarde` : r < 0 ? `${-r} min antes` : 'en hora';
  // retrasos vistos por ti, en el mismo formato que usa el cálculo de rutas: { línea: { min: veces } }
  const medidas = l => L.reduce((o, v) => { if (v.l === l && v.llego != null) { const m = Math.max(0, v.llego - v.plan); o[m] = (o[m] || 0) + 1; } return o; }, {});

  function banda() {
    if (preg != null && L[preg]) return `<div class="gc n"><div class="ggg">Apuntado: ${tarde(L[preg].llego - L[preg].plan)}</div><p>¿Cómo va?</p></div><div class="dos"><button class="bt k" data-di="lleno:con sitio">Hay sitio</button><button class="bt k" data-di="lleno:de pie">De pie</button></div><div class="dos"><button class="bt k" data-di="lleno:no subo">Lleno, no subo</button><button class="bt k" data-di="lleno:">Saltar</button></div>`;
    if (!viva()) return '';
    const h = ahora(), f = Math.round(e.plan - h.m);
    return `<div class="gc n"><div class="ggg">Esperas el ${esc(e.l)} de las ${min(e.plan)}</div><p>${nom(e.p)}. ${f > 0 ? `Faltan ${f} min` : f < 0 ? `Debía pasar hace ${-f} min` : 'Debe pasar ya'}.</p></div><button class="bt" data-di="llego">Ya está aquí</button><div class="dos"><button class="bt k" data-di="nopasa">No ha pasado</button><button class="bt k" data-di="deja">Me equivoqué</button></div><div style="height:14px"></div>`;
  }

  // elegir parada y autobús
  function pagina() {
    const h = ahora(), y = A.yo(); const atras = `<button class="atr" data-a="atras">${A.flecha}Volver</button>`;
    if (!parada) {
      // primero las que ya has usado y tienes a mano; luego las más cercanas
      const usada = new Set(L.map(v => v.p)), cerca = y ? N.paradas.map(p => ({ p, d: Math.hypot(p.x - y.x, p.y - y.y) })).filter(q => q.d < 1500).sort((a, b) => (usada.has(b.p.id) && b.d < 900) - (usada.has(a.p.id) && a.d < 900) || a.d - b.d).slice(0, 10) : [];
      return atras + '<h1>¿Dónde lo coges?</h1>' + (cerca.length ? cerca.map(({ p, d }) => `<button class="fi" data-di="p:${p.id}"><span class="ic" style="font-weight:800">${esc(p.id)}</span><span><b>${esc(p.n)}</b><span class="pds">${N.lineasDe(p.id).map(l => pdl(l)).join('')}</span></span><span class="d"><small>${Math.round(d / 10) * 10} m</small></span></button>`).join('') : '<p class="s">No sé dónde estás. Abre tu parada en «Paradas».</p>') + lista();
    }
    const S = N.salidas(parada, h.f, h.m - 15, 8, corteDe(h.f, h.m));
    return atras + `<h1>¿Cuál esperas?</h1><p class="s">${nom(parada)}</p>` + (S.map(s => `<button class="fi" data-di="s:${s.i}:${s.k}:${s.j}">${pdl(s.l)}<span><b>${nom(s.fin)}</b></span><span class="d">${min(s.plan)}</span></button>`).join('') || '<p class="s">No quedan autobuses hoy.</p>');
  }

  function lista() {
    if (!L.length) return '';
    const hechos = L.filter(v => v.llego != null), media = hechos.length ? hechos.reduce((a, v) => a + v.llego - v.plan, 0) / hechos.length : 0;
    return `<h2>Tus viajes: ${L.length}</h2>${hechos.length ? `<p class="s">De media, ${tarde(Math.round(media))}.</p>` : ''}${L.slice(-8).reverse().map(v => `<div class="fi">${pdl(v.l)}<span><b>${nom(v.p)}</b><span class="s">${new Date(v.f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}, el de las ${min(v.plan)}${v.lleno ? ', ' + esc(v.lleno) : ''}</span></span><span class="d"><small>${v.llego != null ? tarde(v.llego - v.plan) : 'no pasó'}</small></span></div>`).join('')}<button class="bt k" data-di="manda" style="margin-top:12px">Compartir mis viajes</button><button class="bt k" data-di="borra" style="margin-top:8px">${seguro ? 'Toca otra vez para borrar el último' : 'Borrar el último'}</button>`;
  }

  const tabla = () => 'fecha;linea;sentido;parada;nombre;previsto;avanza_al_elegir;pasó;esperando_desde;como_iba\n' + L.map(v => [v.f, v.l, v.s, v.p, N.p[v.p]?.n, min(v.plan), v.avanza != null ? min(v.avanza) : '', v.llego != null ? min(v.llego) : 'no', min(v.desde), v.lleno || ''].join(';')).join('\n');

  async function abre(p) {
    preg = null; seguro = false; parada = p || null; ve();
    if (!parada) { await ubica(true); return pinta(); }
    await directo(parada); pinta();
  }

  function toca(t) {
    const [k, a, b, c] = t.split(':'), h = ahora();
    if (k !== 'borra') seguro = false;
    if (k === 'abre') return abre(a);
    if (k === 'p') return abre(a);
    if (k === 's') { const r = N.rutas[+a], s = N.salidas(parada, h.f, 0, 999).find(x => x.i === +a && x.k === +b && x.j === +c); if (!s) return; e = { f: h.f, p: parada, l: r.l, s: r.s, plan: s.plan, avanza: N.retraso[h.f + '|' + a + '|' + b] ? Math.round(s.t) : null, desde: Math.floor(h.m) }; preg = null; salva(); return A.cierra(); }
    if ((k === 'llego' || k === 'nopasa') && viva()) { L.push({ ...e, llego: k === 'llego' ? Math.round(h.m) : null, hasta: Math.round(h.m) }); e = null; preg = k === 'llego' ? L.length - 1 : null; salva(); if (k === 'nopasa') di('Apuntado: no ha pasado'); return pinta(); }
    if (k === 'deja') { e = null; salva(); return pinta(); }
    if (k === 'lleno') { if (L[preg]) L[preg].lleno = a; preg = null; salva(); di('Gracias'); return pinta(); }
    if (k === 'borra') { if (!seguro) { seguro = true; return pinta(); } seguro = false; L.pop(); salva(); return pinta(); }
    if (k === 'manda') { const x = tabla(); if (navigator.share) return void navigator.share({ title: 'Mis viajes en bus', text: x }).catch(() => {}); return void navigator.clipboard?.writeText(x).then(() => di('Copiado'), () => di('No se ha podido copiar')); }
  }

  return { banda, pagina, toca, medidas, tabla, abre, esperando: () => !!viva() };
}
