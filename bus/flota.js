// La flota real de Ávila (busesmadrid.es, 09/2025). El servicio en directo identifica cada autobús con este número.
export const MODELO = {
  man: { n: "MAN Lion's City", motor: 'diesel', t: 'Diésel', largo: 10.5, alto: 2.98 },
  volvo: { n: 'Volvo 7900 Hybrid', motor: 'hibrido', t: 'Híbrido: arranca en eléctrico', largo: 10.6, alto: 3.02 },
  citarok: { n: 'Mercedes Citaro K Hybrid', motor: 'suave', t: 'Híbrido', largo: 10.6, alto: 3.0 },
  citaro: { n: 'Mercedes Citaro Hybrid', motor: 'suave', t: 'Híbrido', largo: 12.1, alto: 3.0 },
};
export const FLOTA = { 2432: 'man', 2433: 'man', 2434: 'man', 2435: 'man', 2436: 'volvo', 2437: 'volvo', 2438: 'volvo', 2439: 'citarok', 2440: 'citarok', 2441: 'citarok', 2442: 'citaro', 2443: 'citaro', 2444: 'citaro' };
const K = Object.values(FLOTA);
// un autobús sin identificar (posición por horario) toma un modelo de la flota, siempre el mismo para el mismo viaje
export const modeloDe = ref => { if (FLOTA[ref]) return FLOTA[ref]; let h = 7; for (const c of String(ref)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return K[h % K.length]; };
