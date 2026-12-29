// Tus viajes en bus: con la ruta en pantalla, la app pregunta y apunta a qué hora pasa de verdad. Todo se queda en este aparato.
export function creaDiario(A) {
  const { N, ahora, hm, esc, pdl, nom, lee, guarda, pinta, di } = A;
  let L = lee('diario', []), preg = null, seguro = false, toca_ = null;
  const salva = () => guarda('diario', L.slice(-600));
  const min = m => { const h = ((Math.round(m) % 1440) + 1440) % 1440; return hm(h); };
  const tarde = r => r > 0 ? `${r} min tarde` : r < 0 ? `${-r} min antes` : 'en hora';
  // retrasos vistos por ti, en el mismo formato que usa el cálculo de rutas: { línea: { min: veces } }
  const medidas = l => L.reduce((o, v) => { if (v.l === l && v.llego != null) { const m = Math.max(0, v.llego - v.plan); o[m] = (o[m] || 0) + 1; } return o; }, {});

  // tramos: los de la ruta que está en pantalla. Se pregunta por el primero que toca y aún no has contestado
  function banda(tramos, f) {
    toca_ = null;
    if (preg != null && L[preg]) return `<div class="gc n"><div class="ggg">Apuntado: ${tarde(L[preg].llego - L[preg].plan)}</div><p>¿Cómo va?</p></div><div class="dos"><button class="bt k" data-di="lleno:con sitio">Hay sitio</button><button class="bt k" data-di="lleno:de pie">De pie</button></div><div class="dos" style="margin-bottom:14px"><button class="bt k" data-di="lleno:no subo">Lleno, no subo</button><button class="bt k" data-di="lleno:">Saltar</button></div>`;
    const h = ahora(); if (!tramos || f !== h.f) return '';
    for (const s of tramos) {
      const r = N.rutas[s.i], plan = N.dia(f).v[s.i][s.k]?.[s.ja];
      if (plan == null || h.m < plan - 4 || h.m > plan + 30 || L.some(v => v.f === f && v.p === s.a && v.l === r.l && v.plan === plan)) continue;
      toca_ = { f, p: s.a, l: r.l, s: r.s, plan, avanza: N.retraso[f + '|' + s.i + '|' + s.k] ? Math.round(plan + N.ret(f, s.i, s.k, s.ja)) : null };
      return `<div class="gc n"><div class="ggg">¿Ha llegado el ${esc(r.l)}?</div><p>El de las ${min(plan)} en ${nom(s.a)}.</p></div><button class="bt" data-di="llego">Ya está aquí</button>${h.m >= plan + 5 ? '<button class="bt k" data-di="nopasa" style="margin-top:8px">No ha pasado</button>' : ''}<div style="height:14px"></div>`;
    }
    return '';
  }

  function lista() {
    if (!L.length) return '';
    const hechos = L.filter(v => v.llego != null), media = hechos.length ? hechos.reduce((a, v) => a + v.llego - v.plan, 0) / hechos.length : 0;
    return `<h2>Tus viajes: ${L.length}</h2>${hechos.length ? `<p class="s">De media, ${tarde(Math.round(media))}.</p>` : ''}${L.slice(-8).reverse().map(v => `<div class="fi">${pdl(v.l)}<span><b>${nom(v.p)}</b><span class="s">${new Date(v.f + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}, el de las ${min(v.plan)}${v.lleno ? ', ' + esc(v.lleno) : ''}</span></span><span class="d"><small>${v.llego != null ? tarde(v.llego - v.plan) : 'no pasó'}</small></span></div>`).join('')}<button class="bt k" data-di="manda" style="margin-top:12px">Compartir mis viajes</button><button class="bt k" data-di="borra" style="margin-top:8px">${seguro ? 'Toca otra vez para borrar el último' : 'Borrar el último'}</button>`;
  }

  const tabla = () => 'fecha;linea;sentido;parada;nombre;previsto;avanza;pasó;como_iba\n' + L.map(v => [v.f, v.l, v.s, v.p, N.p[v.p]?.n, min(v.plan), v.avanza != null ? min(v.avanza) : '', v.llego != null ? min(v.llego) : 'no', v.lleno || ''].join(';')).join('\n');

  function toca(t) {
    const [k, a] = t.split(':');
    if (k !== 'borra') seguro = false;
    if ((k === 'llego' || k === 'nopasa') && toca_) { L.push({ ...toca_, llego: k === 'llego' ? Math.round(ahora().m) : null }); toca_ = null; preg = k === 'llego' ? L.length - 1 : null; salva(); if (k === 'nopasa') di('Apuntado: no ha pasado'); return pinta(); }
    if (k === 'lleno') { if (L[preg]) L[preg].lleno = a; preg = null; salva(); di('Gracias'); return pinta(); }
    if (k === 'borra') { if (!seguro) { seguro = true; return pinta(); } seguro = false; L.pop(); preg = null; salva(); return pinta(); }
    if (k === 'manda') { const x = tabla(); if (navigator.share) return void navigator.share({ title: 'Mis viajes en bus', text: x }).catch(() => {}); return void navigator.clipboard?.writeText(x).then(() => di('Copiado'), () => di('No se ha podido copiar')); }
  }

  return { banda, lista, toca, medidas };
}
