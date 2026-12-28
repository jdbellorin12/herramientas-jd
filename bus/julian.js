// JuLIÁn en los autobuses. Contesta el PC de Jesús, con el mismo código que usa en Voyager. Él entiende y habla; las horas y las rutas
// las calcula esta app: si necesita un dato escribe una orden entre [[ ]], la app la hace aquí y se lo devuelve.
import './julian-chat.js';
const JC = window.JulianChat, R = JC.remoto('voyager');
export const cara = JC.FOTOS.julian, lista = () => R.lista();
const ORDENES = `Hablas desde la app de Jesús para los AUTOBUSES URBANOS DE ÁVILA. Aquí no va del coche: nada de repostajes, km ni mantenimiento, y no apuntes nada en la memoria salvo que lo pida.
En los datos tienes la hora, dónde está, sus destinos, sus citas, las líneas con sus paradas, los avisos y las próximas salidas. La app calcula rutas y horarios de verdad. Si te hace falta, contesta en «mensaje» SOLO con órdenes, hasta 4, cada una en su línea, y te devuelve el resultado:
[[calcula desde=aquí; hasta=Hospital Provincial; antes=10:00; dia=2026-12-28]] Rutas con transbordos y lo que se tarda andando. desde, antes, salir y dia son opcionales: «antes» es la hora a la que tiene que haber llegado; «salir», la hora de salida.
[[horario linea=4; parada=San Vicente; dia=2026-12-28]] Todas las horas de paso. Vale solo línea o solo parada.
Cuando ya puedas contestar, contesta normal, y puedes añadir al final botones:
[[ir desde=aquí; hasta=…; antes=…; salir=…; dia=…]] Abre esa ruta. Ponlo siempre que recomiendes un viaje.
[[parada nombre=…]] [[linea n=4]] Abren esa pantalla.
[[guarda nombre=Dentista; sitio=calle o lugar]] Si pide guardar un destino.
Reglas: nunca digas una hora, línea, parada o duración que no salga en los datos o en un resultado; si falta, calcúlalo o dilo. Los autobuses suelen ir de 2 a 5 minutos tarde y a veces 10 o más: da también la llegada de un mal día y, si hay riesgo, hasta cuándo esperar antes de irse andando. A una cita, que llegue con margen. Si andando gana, dilo. Los precios no están en los datos. Breve: se lee en el móvil. En «hasta» y «desde» pon el sitio con las palabras que ha usado él, nunca una plaza o calle parecida. Si la app no lo encuentra, díselo y pídele la calle; no supongas dónde está. Las órdenes van tal cual, sin comillas dobles. Los sitios, con su nombre o su calle, en Ávila.
PREGUNTA: `;
const conTope = (p, ms = 90000) => { let t; return Promise.race([p, new Promise((_, ko) => { t = setTimeout(() => ko(new Error('JuLIÁn está tardando demasiado. Prueba otra vez.')), ms); })]).finally(() => clearTimeout(t)); };
export function trocea(m) { const o = []; const texto = String(m || '').replace(/\[\[\s*([a-záéíóú]+)\b([^\]]*)\]\]/gi, (_, k, r) => { const a = { k: k.toLowerCase() }; for (const x of r.split(';')) { const i = x.indexOf('='); if (i > 0) a[x.slice(0, i).trim().toLowerCase().replace('día', 'dia').replace('línea', 'linea')] = x.slice(i + 1).trim().replace(/^["«']|["»']$/g, ''); } o.push(a); return ''; }).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); return { texto, ordenes: o.slice(0, 6) }; }

// A: { contexto(texto), orden(o) → texto con el resultado, boton(o) → acción o null, describir, aplicar }
export function montar(caja, A) {
  const enviar = async b => {
    if (b.op === 'peticion') return R.enviar({ ...b, titulo: 'Autobuses: ' + b.titulo });
    if (b.op !== 'hablar') return R.enviar(b);
    const hechos = []; let r, t;
    for (let v = 0; v < 4; v++) {
      const fin = v === 3 ? 'Ya no puedes pedir más cálculos: contesta con lo que hay. ' : hechos.length ? 'Abajo, en «resultados», tienes lo que pediste. Contesta ya, o pide lo que falte. ' : '';
      r = await conTope(R.enviar({ ...b, texto: (ORDENES + fin + b.texto).slice(0, 3990), contexto: hechos.length ? { resultados: hechos, ...b.contexto } : b.contexto })); t = trocea(r.mensaje);
      const pide = t.ordenes.filter(o => o.k === 'calcula' || o.k === 'horario'); if (!pide.length || v === 3) break;
      for (const o of pide.slice(0, 4)) { let x; try { x = await A.orden(o); } catch (e) { x = 'No se ha podido: ' + (e.message || e); } hechos.push({ pedido: Object.entries(o).filter(([k]) => k !== 'k').map(([k, w]) => k + ': ' + w).join(', '), resultado: x }); }
    }
    const acciones = []; for (const o of t.ordenes) { const a = await A.boton(o); if (a) acciones.push(a); }
    for (const a of r.acciones || []) { if (a?.tipo === 'destino') { const x = await A.boton({ k: 'ir', hasta: a.nombre, _dir: a.direccion }); if (x) acciones.push(x); } else if (a?.tipo === 'peticion') acciones.push(a); }
    return { mensaje: t.texto || (acciones.length ? 'Aquí lo tienes.' : ''), acciones: acciones.slice(0, 5) };
  };
  caja.replaceChildren(); const c = document.createElement('div'); caja.append(c);
  if (!lista()) { const p = document.createElement('p'); p.className = 's'; p.style.marginBottom = '12px'; p.textContent = 'Pega aquí el mismo código de Voyager; no hace falta uno nuevo.'; caja.prepend(p); JC.conectar(c, R, () => montar(caja, A)); return null; }
  return JC.montar(c, { app: 'autobus', torp: false, pista: 'Pregúntame por los autobuses', saludo: 'Pregúntame lo que quieras sobre los autobuses, como se lo dirías a un amigo. Las horas las saca la app, yo no me las invento.',
    ejemplos: ['¿Cómo llego al Hospital Provincial mañana antes de las 10?', '¿A qué hora pasa el último 4 hacia El Pinar?', '¿Me renta esperar al bus o me voy andando a casa?', '¿Qué línea me deja cerca de la estación de tren?'], enviar, contexto: A.contexto, describir: A.describir, aplicar: A.aplicar });
}

// En el buscador: de «el sitio donde me arreglan las gafas» a un punto del mapa
export async function busca(q, contexto) {
  const texto = `Jesús busca un destino en la app de los AUTOBUSES de Ávila y ha escrito: «${q}». Mira sus citas, sus destinos y lo que sepas de él, y dime a qué sitio concreto de Ávila quiere ir. Contesta con una acción «destino» por sitio, la más probable primero y tres como mucho: en nombre, el nombre del sitio como sale en un mapa, o el de su destino guardado o la parada si es eso; en direccion, la calle de verdad con su número y Ávila (si puedes buscar en internet, búscala antes de contestar); si no estás seguro de la calle, pon solo Ávila. En el mensaje, una sola frase corta con el porqué. Si no está en Ávila o no lo sabes, dilo y no propongas nada. Es solo una búsqueda: no apuntes nada en la memoria.`;
  const r = await conTope(R.enviar({ op: 'hablar', texto, archivos: [], historial: [], contexto }), 75000);
  return { porque: trocea(r.mensaje).texto.split('\n')[0].slice(0, 220), sitios: (r.acciones || []).filter(a => a?.tipo === 'destino' && a.nombre).slice(0, 3) };
}
