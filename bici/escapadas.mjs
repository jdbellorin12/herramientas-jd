// Escapadas Bici: no red, no credenciales, no geolocalización externa.
// Datos de rutas y aparcamientos públicos de OSM; fuentes oficiales en cada ficha.
import moruchas from './moruchas-datos.mjs';
const RED='https://www.avila.es/areas-destacadas/medio-ambiente/item/4312-red-de-carriles-bici-en-avila';
const NATURAL='https://caminosnaturales.es/es/red-de-caminos-naturales/camino-detalle/sector-centro/campo-azalvaro';
const RUTAS='https://www.avila.es/areas-destacadas/medio-ambiente/item/5371-rutas-autoguiadas-conocer-para-cuidar';
const OSM='https://www.openstreetmap.org/copyright';
const P=(lat,lon,name,osmId)=>({lat,lon,name,...(osmId?{osmId}: {})});
const moruchasEntry=P(40.6599768,-4.6616766,'Acceso Moruchas por Países Bajos',633163945);
const moruchasTrail=P(40.6602215,-4.6573049,'Inicio Camino Natural de Campo Azálvaro',1424280534);
const parkingMoruchas=P(40.66568472,-4.66514674,'Aparcamiento de Las Hervencias (OSM)',629583695);
const parkingOeste=P(40.660006309,-4.711508991,'Aparcamiento público junto a los Cuatro Postes (OSM)',50899485);
const parkingSoto=P(40.6421607,-4.7066436,'Aparcamiento junto a El Soto (OSM, acceso por confirmar)',50957732);
export const CATALOGO_ESCAPADAS=[
 {id:'soto',nombre:'Un rato junto al Soto',descripcion:'Ida y vuelta hacia la entrada del parque. Usa las vías ciclables y baja de la bici donde corresponda.',waypoints:[P(40.6425838,-4.7061929,'El Soto')],parking:parkingOeste,fuente:'Ayuntamiento de Ávila + OSM',fuenteUrl:RUTAS,sourceMap:RED,grupo:'ribera',rural:false},
 {id:'adaja',nombre:'Ribera del Adaja',descripcion:'Pasa por el puente Romano y el acceso de la ribera del Adaja antes de volver.',waypoints:[P(40.6571536,-4.7090924,'Puente Romano',242687661),P(40.6510263,-4.7052727,'Acceso ribera del Adaja')],parking:parkingSoto,fuente:'Ayuntamiento de Ávila + OSM',fuenteUrl:RED,grupo:'ribera',rural:false},
 {id:'encarnacion',nombre:'Carril norte y Encarnación',descripcion:'Paseo por el entorno del carril norte, con retorno al punto de inicio.',waypoints:[P(40.6630364,-4.69248,'Carril norte este',305251312),P(40.6653198,-4.7063235,'Carril norte oeste',305251312)],parking:parkingOeste,fuente:'Ayuntamiento de Ávila + OSM',fuenteUrl:RED,grupo:'norte',rural:false},
 {id:'gansino',nombre:'Camino del Gansino',descripcion:'Salida por el corredor ciclista hacia el Gansino. No presupone llegar hasta Naturávila.',waypoints:[P(40.6489456,-4.6726092,'Inicio corredor de Naturávila',325315321)],parking:parkingSoto,fuente:'Ayuntamiento de Ávila + OSM',fuenteUrl:RED,grupo:'este',rural:false},
 {id:'aldea-rey-nino',nombre:'Carril hacia Aldea del Rey Niño',descripcion:'Escapada recreativa de ida y vuelta por el carril de la AV-900. Carril bidireccional desde glorieta del parking por lado este confirmado localmente; su trazado exacto y el enlace segregado intermedio faltan en OSM. Vista previa alternativa, no navegación.',waypoints:[P(40.6425419,-4.7060677,'Acceso cartografiado El Soto'),P(40.5857443,-4.7450127,'Aldea del Rey Niño'),P(40.6425419,-4.7060677,'Acceso cartografiado El Soto')],parking:parkingSoto,parkingSource:'https://www.avila.es/ciudad/feder/comunicacion/item/5855-reforma-y-acondicionamiento-de-la-ribera-del-rio-adaja-y-el-parque-de-el-soto',fuente:'Junta de Castilla y León + OpenStreetMap',fuenteUrl:'https://sirdoc.ccyl.es/sirdoc/PDF/PUBLOFI/BO/CCL/11L/BOCCL1100468A.pdf#page=8',grupo:'aldea',rural:false,turnaround:P(40.5857443,-4.7450127,'Aldea del Rey Niño'),minimumLevel:'medio',previewOnly:true,requiredCyclewayM:12000,cyclewayIds:[1546089799,1546089796,1546089798,1546089797]},
 {id:'moruchas-3',nombre:'Cañada de las Moruchas · paseo corto',descripcion:'Primeros 3 km aproximados del Camino Natural y regreso por la misma vía; encinar y pistas.',trackKm:3,parking:parkingMoruchas,fuente:'Ministerio de Agricultura y Ayuntamiento de Ávila + OSM',fuenteUrl:NATURAL,grupo:'moruchas',rural:true},
 {id:'moruchas-6',nombre:'Campo Azálvaro · Bernuy-Salinero',descripcion:'Ida y vuelta hasta la Plaza de la Constitución de Bernuy-Salinero por el carril de Moruchas; acceso por Países Bajos.',trackKm:6.25,trackEndWay:48285768,parking:parkingMoruchas,fuente:'Ministerio de Agricultura y Ayuntamiento de Ávila + OSM',fuenteUrl:NATURAL,grupo:'moruchas',rural:true},
 {id:'moruchas-completa',nombre:'Campo Azálvaro · Urraca-Miguel',descripcion:'Camino Natural de campo Azálvaro completo, ida y vuelta por la ruta oficial señalizada.',trackKm:Infinity,parking:parkingMoruchas,fuente:'Ministerio de Agricultura y Ayuntamiento de Ávila + OSM',fuenteUrl:NATURAL,grupo:'moruchas',rural:true}
];
export const DESCUBRIR_ESCAPADAS=[
 {nombre:'Camino Natural de Campo Azálvaro',descripcion:'Trazado ciclista oficial entre Ávila y Urraca-Miguel. Descargas GPX y recomendaciones del Ministerio.',url:NATURAL,tipo:'Ruta señalizada'},
 {nombre:'Vía Verde del Valle del Eresma',descripcion:'Antiguo ferrocarril de Segovia. Consulta la etapa ciclista oficial e importa su GPX; no está precalculada en este catálogo.',url:'https://caminosnaturales.es/es/red-de-caminos-naturales/camino-detalle/sector-centro/valle-del-eresma/etapa1',tipo:'Explorar / GPX'},
 {nombre:'Red de carriles bici de Ávila',descripcion:'Los seis corredores descritos por el Ayuntamiento.',url:RED,tipo:'Fuente municipal'},
 {nombre:'Adaja y Fuentes Claras',descripcion:'Ruta municipal por ribera y embalse; acceso ciclista y firme por comprobar.',url:'https://www.avila.es/areas-destacadas/medio-ambiente/c-permanentes/item/5274-r3-adaja-fuentes-claras',tipo:'Explorar / verificar acceso'},
 {nombre:'Camino del Molino: Brieva–Vicolozano',descripcion:'Itinerario de campo municipal, verificar acceso en bici.',url:'https://www.avila.es/areas-destacadas/medio-ambiente/c-permanentes/item/5892-ruta-camino-del-molino-de-brieva-a-vicolozano',tipo:'Explorar / verificar acceso'},
 {nombre:'Aldeagordillo–Sonsoles',descripcion:'Itinerario municipal de naturaleza, pendiente de verificar pasos y firme.',url:'https://www.avila.es/areas-destacadas/medio-ambiente/c-permanentes/item/6333-r7-de-aldeagordillo-a-sonsoles',tipo:'Explorar / verificar acceso'},
 {nombre:'Descubrir en Strava',descripcion:'Busca recorridos de la comunidad y exporta un GPX autorizado. Bici no lee ni copia datos de Strava automáticamente.',url:'https://www.strava.com/maps',tipo:'Abrir Strava'}
];
function num(v){return typeof v==='number'&&Number.isFinite(v)}
function pos(p){return p&&num(p.lat)&&num(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180}
function pt(a){return Array.isArray(a)&&a.length>=2&&num(a[0])&&num(a[1])&&Math.abs(a[0])<=90&&Math.abs(a[1])<=180}
function arr(p){return [p.lat,p.lon]}
function hav(a,b){
 const R=6371008.8,k=Math.PI/180,dy=(b[0]-a[0])*k,dx=(b[1]-a[1])*k;
 const h=Math.sin(dy/2)**2+Math.cos(a[0]*k)*Math.cos(b[0]*k)*Math.sin(dx/2)**2;
 return R*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
const totalDistance=p=>p.slice(1).reduce((s,b,i)=>s+hav(p[i],b),0);
function elevate(points,known){
 const d=[0],h=new Array(points.length);
 for(let i=1;i<points.length;i++) d.push(d[i-1]+hav(points[i-1],points[i]));
 for(let i=1;i<known.length;i++){
  const [a,v]=known[i-1],[b,w]=known[i],dist=d[b]-d[a];
  for(let j=a;j<=b;j++)h[j]=v+(w-v)*(dist?(d[j]-d[a])/dist:0);
 }
 return h;
}
const trailH=elevate(moruchas.points,moruchas.alturas);
const maxFor={inicial:{km:15,asc:170,vel:12},medio:{km:38,asc:550,vel:15},avanzado:{km:70,asc:1200,vel:18}};
const normLevel=s=>['inicial','medio','avanzado'].includes(s)?s:({bajo:'inicial',principiante:'inicial',suave:'inicial',intermedio:'medio',alto:'avanzado',experto:'avanzado'}[s]||'inicial');
function edgeSegment(id,way,name,a,b,h0,h1,mode='bici',surface=null,direction='forward'){
 const m=hav(a,b),dh=h1-h0;
 return {id,edgeId:id,way,name,from:a,to:b,points:[a,b],direction,memoryDirection:direction==='forward'?'ab':'ba',mode,distance:m,distanceM:m,m,grade:dh/Math.max(20,m),elevationStartM:h0,elevationEndM:h1,elevUnknown:false,ascenso:Math.max(0,dh),descenso:Math.max(0,-dh),surface};
}
function fromTrail(maxKm,level,endWay=null){
 const p=moruchas.points,h=trailH,edges=[];
 let i=0,dist=0;
 outer:for(const w of moruchas.ways){
  for(let j=1;j<w.points.length;j++){
   const a=p[i],b=p[i+1];i++;
   const e=edgeSegment('osm-'+w.way+':'+i,w.way,w.name,a,b,h[i-1],h[i],'bici',w.surface||null);
   if(!endWay&&dist>1000&&dist+e.m>maxKm*1000)break outer;
   dist+=e.m;
   edges.push(e);
  }
  if(endWay&&w.way===endWay)break outer;
 }
 if(!edges.length)return null;
 const rev=edges.slice().reverse().map(e=>({...e,id:e.id+'-reverse',edgeId:e.edgeId+'-reverse',from:e.to,to:e.from,points:[e.to,e.from],direction:'reverse',memoryDirection:'ba',grade:-e.grade,elevationStartM:e.elevationEndM,elevationEndM:e.elevationStartM,ascenso:e.descenso,descenso:e.ascenso}));
 const all=edges.concat(rev);
 const asc=all.reduce((s,e)=>s+e.ascenso,0),desc=all.reduce((s,e)=>s+e.descenso,0);
 const vel=maxFor[level].vel;
 const min=dist*2/1000/vel*60+asc*.10+3;
 const points=[...edges.map(e=>e.from),...rev.map(e=>e.from),rev.at(-1).to];
 return {points,km:dist*2/1000,min,ascenso:asc,descenso:desc,segments:all,walk_m:0,destino:P(...edges.at(-1).to,endWay===48285768?'Plaza de la Constitución de Bernuy-Salinero':'Punto de retorno en la Cañada'),warnings:[
  'Trazado oficial cartografiado en OSM; orientación estimada, señalización y estado del firme prevalecen.',
  'Camino compartido: ganado, pasos canadienses y pasarela de la AV-500. Si hay peligro, desmonta.',
  'Desnivel aproximado con modelo de elevación público (Open-Meteo DEM).'],
  navigationReady:false};
}
function publicConnector(index){
 const c=moruchas.connectors[index],h=elevate(c.points,c.alturas),p=c.points;
 const segments=p.slice(1).map((b,i)=>edgeSegment('moruchas-enlace-'+index+'-'+i,null,'Enlace ciclista de Las Hervencias',p[i],b,h[i],h[i+1]));
 return {points:p,km:c.km,min:c.min,ascenso:segments.reduce((s,e)=>s+e.ascenso,0),descenso:segments.reduce((s,e)=>s+e.descenso,0),segments,walk_m:0,warnings:['Enlace público calculado con Valhalla: incluye cruces y glorietas; confirma señalización.'],navigationReady:false};
}
const joinToleranceM=1;
function align(a,b,t=joinToleranceM){return pt(a)&&pt(b)&&hav(a,b)<=t}
function validLeg(r){return !!r&&Array.isArray(r.points)&&r.points.length>=2&&r.points.every(pt)&&num(r.km)&&r.km>0&&num(r.min)&&r.min>0&&Array.isArray(r.segments)&&r.segments.length>0&&
 r.segments.every(e=>pt(e.from)&&pt(e.to)&&(e.points===undefined||Array.isArray(e.points)&&e.points.length>=2&&e.points.every(pt)&&align(e.from,e.points[0])&&align(e.to,e.points.at(-1))))&&align(r.points[0],r.segments[0].from)&&align(r.points.at(-1),r.segments.at(-1).to)}
async function legBetween(a,b,route,perfil){
 if(hav(arr(a),arr(b))<3)return null;
 try{
  const r=await route(a,b,{perfil});
  if(!validLeg(r)||hav(arr(a),r.points[0])>45||hav(arr(b),r.points.at(-1))>45)return null;
  return r;
 }catch{return null}
}
function merge(legs){
 if(!legs.length||legs.some(r=>!validLeg(r)))return null;
 const p=[],seg=[],warnings=new Set();let km=0,min=0,asc=0,desc=0,missing=false,walk=0,unknownElevationM=0;
 for(const r of legs){
  // Require topology continuity, normalize only coordinate-rounding differences of <=1 m.
  // Never insert a new geometric straight-line connector between independent routed pieces.
  for(const raw of r.segments){
   const geom=(raw.points||[raw.from,raw.to]).map(x=>[x[0],x[1]]);
   if(p.length&&!align(p.at(-1),raw.from))return null;
   const start=p.length?p.at(-1):geom[0];
   geom[0]=start;geom[geom.length-1]=raw.to;
   const e={...raw,from:start,to:raw.to,points:geom};
   p.push(...(p.length?geom.slice(1):geom));
   seg.push(e);
  }
  unknownElevationM+=num(r.unknownElevationM)?r.unknownElevationM:r.segments.reduce((s,e)=>s+(e.elevUnknown?(e.distanceM||0):0),0);
  km+=r.km;min+=r.min;walk+=num(r.walk_m)?r.walk_m:0;
  if(num(r.ascenso)&&num(r.descenso)){asc+=r.ascenso;desc+=r.descenso;}else missing=true;
  for(const w of r.warnings||[])if(typeof w==='string')warnings.add(w);
 }
 if(p.length<2||!align(p[0],p.at(-1)))return null; // Actual closed excursion, not a one-way itinerary.
 if(p.at(-1)[0]!==p[0][0]||p.at(-1)[1]!==p[0][1]){
  const z=seg.at(-1);z.to=p[0];z.points[z.points.length-1]=p[0];p[p.length-1]=p[0];
 }
 return {points:p,km,min,ascenso:missing?null:asc,descenso:missing?null:desc,walk_m:walk,unknownElevationM,maxUphillGrade100mPct:sustainedGrade(seg),segments:seg,warnings:[...warnings],navigationReady:false};
}
/**
 * Compose an excursion from the car's REAL confirmed parking, mapping both connectors.
 * Do not fabricate a link: existing routed endpoints must meet within 1 m.
 * An actual parked location up to 8 m from a mapped endpoint is reported as a snap.
 */
export function unirCircuitoEscapada({ruta,pre=null,back=null,aparcado}={}){
 if(!pos(aparcado)||!validLeg(ruta))return null;
 const a=arr(aparcado),needPre=hav(a,ruta.points[0])>8,needBack=hav(ruta.points.at(-1),a)>8;
 if((needPre&&!pre)||(needBack&&!back))return null;
 const legs=[pre,ruta,back].filter(Boolean),r=merge(legs);
 if(!r)return null;
 const startSnapM=hav(a,r.points[0]),endSnapM=hav(a,r.points.at(-1));
 if(startSnapM>8||endSnapM>8)return null;
 const warnings=[...r.warnings];
 if(Math.max(startSnapM,endSnapM)>1)warnings.push('El circuito se inicia y termina a '+Math.round(Math.max(startSnapM,endSnapM))+' m del coche, en la vía cartografiada. Confirma el acceso corto.');
 const min=Math.ceil(r.min),restMin=Math.max(5,Math.round(min*.1));
 return {...ruta,...r,km:round1(r.km),min,restMin,totalMin:null,budgetConfirmed:false,navigationReady:false,roundTrip:true,origin:{...aparcado},destination:{...aparcado},origen:{...aparcado},destino:{...aparcado},parkingReal:{...aparcado},startSnapM:round1(startSnapM),endSnapM:round1(endSnapM),walkPct:Math.round(r.walk_m/(r.km*1000)*100),dificultad:difficulty(r),warnings:[...new Set(warnings)],planningOnly:true};
}
async function urban(candidate,origin,route,perfil){
 const stops=[origin,...candidate.waypoints,origin],legs=[];
 for(let i=1;i<stops.length;i++){
  if(hav(arr(stops[i-1]),arr(stops[i]))<3)continue;
  const r=await legBetween(stops[i-1],stops[i],route,perfil);
  if(!r)return null;
  legs.push(r);
 }
 return merge(legs);
}
async function signedRoute(candidate,origin,route,perfil,level){
 const main=fromTrail(candidate.trackKm,level,candidate.trackEndWay||null);if(!main)return null;
 const legs=[],stops=[origin,moruchasEntry,moruchasTrail];
 for(let i=1;i<stops.length;i++){if(hav(arr(stops[i-1]),arr(stops[i]))<3)continue;
  const r=await legBetween(stops[i-1],stops[i],route,perfil);if(!r)return null;
  if(i===2&&(!r.segments.some(z=>z.way===1557400679&&z.mode==='pie')||!r.segments.some(z=>z.way===730333394)))return null;legs.push(r);}
 legs.push(main);
 for(let i=stops.length-1;i>0;i--){if(hav(arr(stops[i]),arr(stops[i-1]))<3)continue;
  const r=await legBetween(stops[i],stops[i-1],route,perfil);if(!r)return null;
  if(i===2&&(!r.segments.some(z=>z.way===1557400679&&z.mode==='pie')||!r.segments.some(z=>z.way===730333394)))return null;legs.push(r);}
 const combined=merge(legs);
 if(combined){combined.destino=main.destino;combined.warnings.push('Acceso por descampado de Países Bajos: senda sin permiso ciclista explícito, desmonta hasta el carril. No es aparcamiento.');}
 return combined;
}
// Approximate civil daylight (solar zenith 90.833°) when provider sunrise/sunset absent.
// Formula based on NOAA solar geometry; not a promise of illumination.
function sunAltitude(date,p){
 const rad=Math.PI/180;
 const y=date.getUTCFullYear(),day=(Date.UTC(y,date.getUTCMonth(),date.getUTCDate())-Date.UTC(y,0,1))/86400000+1;
 const hr=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600;
 const g=2*Math.PI/365*(day-1+(hr-12)/24);
 const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
 const decl=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
 const hour=((hr*60+eq+4*p.lon)/4-180)*rad,lat=p.lat*rad;
 return Math.asin(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(hour))/rad;
}
function asDate(x){if(x===undefined||x===null)return null;const t=new Date(x);return Number.isFinite(t.getTime())?t:null}
// Open-Meteo's Europe/Madrid timestamps omit offset. Interpret them in that zone instead
// of the device zone (e.g. user travelling or test harness UTC).
function spanishSolarDate(x){
 if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(x))return asDate(x);
 try{
  const target=Date.parse(x+'Z'),fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  let v=target;
  for(let i=0;i<3;i++){const f=Object.fromEntries(fmt.formatToParts(new Date(v)).filter(z=>z.type!=='literal').map(z=>[z.type,Number(z.value)]));v+=target-Date.UTC(f.year,f.month-1,f.day,f.hour,f.minute,f.second);}
  return asDate(v);
 }catch{return null;}
}
function daylight(clima,now,p,min){
 const sunrise=spanishSolarDate(clima?.sunrise),sunset=spanishSolarDate(clima?.sunset);
 const end=new Date(now.getTime()+(min+15)*60000);
 if(sunrise&&sunset&&sunset>sunrise&&now>=new Date(sunrise.getTime()-12*3600000)&&now<=new Date(sunset.getTime()+12*3600000))return now>=sunrise&&end<=sunset;
 // Check every 30 minutes as well as end for long rides.
 for(let t=now.getTime();t<=end.getTime();t+=1800000){if(sunAltitude(new Date(t),p)<-.833)return false}
 return sunAltitude(end,p)>=-.833;
}
export function filtroMeteo(clima={}){
 const c=clima||{}, temp=c.temperature??c.temperature_2m, wind=c.windSpeed??c.wind_speed_10m, gust=c.gusts??c.wind_gusts_10m, prec=c.precipitation, code=c.weatherCode??c.weather_code;
 const avisos=[],severe=[];
 if([56,57,66,67,71,73,75,77,85,86,95,96,99].includes(code))severe.push('Nieve, hielo, lluvia engelante o tormenta: aplaza la salida.');
 if(num(temp)&&temp<=1)severe.push('Temperatura próxima a heladas; comprueba el riesgo de hielo y aplaza si no es seguro.');
 if(num(wind)&&wind>=35||num(gust)&&gust>=50)severe.push('Viento fuerte: no recomendamos salir en bici.');
 if(num(prec)&&prec>=3||[65,67,82].includes(code))severe.push('Lluvia fuerte: aplaza la salida.');
 if(num(temp)&&temp>=36)severe.push('Calor intenso: evita la salida en estas condiciones.');
 if(num(wind)&&wind>=20||num(gust)&&gust>=30)avisos.push('Viento moderado: prioriza una salida corta y protegida.');
 if(num(prec)&&prec>0||[51,53,55,61,63,80,81].includes(code))avisos.push('Hay lluvia o firme posiblemente mojado; reduce la duración y evita zonas expuestas.');
 if(num(temp)&&temp>30)avisos.push('Calor: reduce esfuerzo y lleva agua.');
 const requiereConfirmacionMeteo=![temp,wind,gust,prec,code].every(num);
 if(requiereConfirmacionMeteo)avisos.push('Meteorología no disponible o incompleta: comprueba las condiciones y confirma antes de iniciar.');
 return {severo:severe.length>0,avisos:[...severe,...avisos],requiereConfirmacionMeteo,reducir:avisos.some(a=>a.startsWith('Viento moderado')||a.startsWith('Hay lluvia')||a.startsWith('Calor'))};
}
/**
 * Final departure guard: call using fresh weather and actual composed bike route,
 * including its return and rest allowance. Unknown climate is advisory but requires
 * explicit user confirmation; severe weather or insufficient daylight blocks.
 */
export function validarSalidaEscapada({ruta,clima,ahora=new Date(),origen,extraMin=0,confirmacionMeteo=false,fase='inicio'}={}){
 if(ruta?.previewOnly)return {ok:false,severo:false,sinLuz:false,requiereConfirmacionMeteo:false,bloqueado:true,avisos:['Recorrido Aldea en vista previa: confirma acceso segregado y glorieta antes de navegar.']};
 const m=filtroMeteo(clima),avisos=[...m.avisos],date=asDate(ahora);
 const origin=origen||ruta?.origin||ruta?.origen||(pt(ruta?.points?.[0])?P(...ruta.points[0],'Inicio'):null);
 const rest=num(ruta?.restMin)?ruta.restMin:Math.max(5,Math.round((ruta?.min||0)*.1));
 const duration=num(ruta?.min)?(fase==='inicio'&&num(ruta?.totalMin)?ruta.totalMin:ruta.min+rest):null;
 if(!date||!pos(origin)||!num(duration)||duration<=0||!num(extraMin)||extraMin<0)return {ok:false,severo:m.severo,sinLuz:false,requiereConfirmacionMeteo:false,bloqueado:true,avisos:[...avisos,'No hay duración e inicio verificables.']};
 if(ruta?.modo==='voyager'&&fase==='inicio'&&ruta?.budgetConfirmed===false)return {ok:false,severo:m.severo,sinLuz:false,requiereConfirmacionMeteo:false,bloqueado:true,avisos:[...avisos,'Confirma ida, vuelta y aparcamiento en Voyager.']};
 if(!validLeg(ruta)||!align(ruta.points[0],ruta.points.at(-1))||ruta.segments.some((e,i)=>i>0&&!align(ruta.segments[i-1].to,e.from)))return {ok:false,severo:m.severo,sinLuz:false,requiereConfirmacionMeteo:false,bloqueado:true,avisos:[...avisos,'El circuito no tiene conexión cartográfica cerrada y verificable.']};
 const tolerance=fase==='bici-aparcado'?8:45;
 if(hav(arr(origin),ruta.points[0])>tolerance||hav(arr(origin),ruta.points.at(-1))>tolerance)return {ok:false,severo:m.severo,sinLuz:false,requiereConfirmacionMeteo:false,bloqueado:true,avisos:[...avisos,'El inicio o el regreso queda fuera del punto de salida confirmado.']};
 const hasDaylight=daylight(clima,date,origin,duration+extraMin);
 if(!hasDaylight)avisos.push('No hay margen de luz natural para completar la escapada y regresar.');
 const safe=!m.severo&&hasDaylight;
 return {ok:safe&&(!m.requiereConfirmacionMeteo||confirmacionMeteo===true),severo:m.severo,sinLuz:!hasDaylight,requiereConfirmacionMeteo:m.requiereConfirmacionMeteo&&!confirmacionMeteo,avisos};
}
function round1(x){return num(x)?Math.round(x*10)/10:null}
// Uphill over a continuous 100m window, not a short GPS/DEM spike. Only bike-mounted segments.
function sustainedGrade(seg){
 let run=[],x=0,best=0;
 function calc(){if(run.length<2)return;let j=1;for(let i=0;i<run.length;i++){const t=run[i][0]+100;while(j<run.length&&run[j][0]<t)j++;if(j>=run.length)break;const [da,ha]=run[j-1],[db,hb]=run[j];if(db>da){const h=ha+(hb-ha)*(t-da)/(db-da);best=Math.max(best,(h-run[i][1]));}}}
 for(const s of seg){if(s.mode!=='bici'||s.elevUnknown||!num(s.elevationStartM)||!num(s.elevationEndM)||!num(s.distanceM)){calc();run=[];continue;}
  // Integrate relative height increments, avoiding false grades at provider DEM datum seams.
  if(!run.length)run.push([x,0]);const prev=run.at(-1)[1];x+=s.distanceM;run.push([x,prev+s.elevationEndM-s.elevationStartM]);
 }
 calc();return round1(best);
}
function difficulty(r){if(r.walk_m/(r.km*1000)>.25)return 'Mixta (bici/a pie)';if(!num(r.ascenso)||r.unknownElevationM>r.km*200)return 'Desnivel parcial';if(r.km<=15&&r.ascenso<=170&&r.maxUphillGrade100mPct<8)return 'Suave';if(r.km<=30&&r.ascenso<=430&&r.maxUphillGrade100mPct<12)return 'Moderada';return 'Exigente'}
async function planAuto(plan,origin,candidate,now,cycleMin){
 if(typeof plan!=='function')return {status:'pending-in-voyager',parking:candidate.parking,warning:'Abre Voyager para comprobar aparcamiento y calcular trayectos en coche.'};
 try{
  const r=await plan({origin,origen:origin,trailStart:candidate.parking,parking:candidate.parking,when:now,ahora:now,durationMin:cycleMin});
  if(!r||typeof r!=='object')throw new Error('No plan');
  return {...r,parking:candidate.parking};
 }catch{return {status:'pending-in-voyager',parking:candidate.parking,warning:'Voyager no está disponible todavía; tiempos y restricciones pendientes.'}}
}
/**
 * Recommends actual routed round trips. No network calls.
 * calcularRuta = (p1,p2,opts) => route motor result; may return null or Promise.
 * planVoyager = optional Voyager derived estimate. Pending drive => totalMin=null, no budget claim.
 * nivel inicial/medio/avanzado; mode casa/voyager; dates may be Date or ISO string.
 */
export async function recomendarEscapadas({origen,modo='casa',maxMin=120,nivel='inicial',perfil='equilibrio',clima,ahora=new Date(),calcularRuta,planVoyager,limite=4}={}){
 const avisos=[],rutas=[],now=asDate(ahora);
 if(!pos(origen)||!now||!['casa','voyager'].includes(modo))return {rutas:[],avisos:['Elige un punto de salida para calcular la escapada.']};
 if(typeof calcularRuta!=='function')return {rutas:[],avisos:['No está disponible el motor de rutas.']};
 const cfg=maxFor[normLevel(nivel)],level=normLevel(nivel),m=filtroMeteo(clima);
 avisos.push(...m.avisos);
 if(m.severo)return {rutas:[],avisos};
 let max=num(maxMin)?Math.max(10,Math.min(maxMin,720)):120;
 const weatherCap=m.reducir ? .8 : 1;
 const cached=new Map();
 const route=(a,b,o)=>{
  const key=[a.lat,a.lon,b.lat,b.lon,o?.perfil].join(',');
  if(!cached.has(key))cached.set(key,Promise.resolve().then(()=>calcularRuta(a,b,o)));
  return cached.get(key);
 };
 for(const c of CATALOGO_ESCAPADAS){
  if(c.minimumLevel==='medio'&&level==='inicial')continue;
  const base=modo==='voyager'?c.parking:origen;
  const rr=c.rural?await signedRoute(c,base,route,perfil,level):await urban(c,base,route,perfil);
  if(!rr||rr.km<.6||rr.km>cfg.km*weatherCap||num(rr.ascenso)&&rr.ascenso>cfg.asc*weatherCap)continue;
  if(c.requiredCyclewayM){
   const laneM=rr.segments.reduce((s,e)=>s+(e.mode==='bici'&&c.cyclewayIds.includes(e.way)?(e.distanceM||0):0),0);
   if(laneM<c.requiredCyclewayM)continue; // do not suggest a road shortcut instead of the mapped lane
  }
  const walkShare=rr.walk_m/(rr.km*1000),dificultad=difficulty(rr);
  if(walkShare>.40)continue; // A walking-majority outing is not a cycling recommendation.
  // Tranquilo never presents a moderate/difficult excursion as beginner-friendly.
  if(level==='inicial'&&(dificultad!=='Suave'||walkShare>.25))continue;
  if(perfil==='suave'&&(rr.ascenso??Infinity)>cfg.asc*.85)continue;
  // Add a small break and margin, keep cycling duration distinct from whole outing.
  const min=Math.ceil(rr.min*(level==='inicial'?1.1:1)),restMin=Math.max(5,Math.round(min*.1));
  const cycleTotal=min+restMin;
  let voyager=null,totalMin=cycleTotal,budgetConfirmed=true,salirAhora=true;
  if(modo==='voyager'){
   if(cycleTotal+12>max*weatherCap)continue;
   voyager=await planAuto(planVoyager,origen,c,now,cycleTotal);
   // Don't infer return drive or use straight-line car distances. Parking must be consistent.
   const actual=voyager.parkingReal||voyager.parkingConfirmado;
   const coherent=pos(actual)&&hav(arr(actual),arr(c.parking))<=8;
   if(coherent&&num(voyager.idaMin)&&num(voyager.vueltaMin)&&voyager.idaMin>=0&&voyager.vueltaMin>=0&&voyager.status!=='pending-in-voyager'){
    totalMin=Math.ceil(cycleTotal+voyager.idaMin+voyager.vueltaMin+12);
   }else{
    totalMin=null;budgetConfirmed=false;salirAhora=false;
   }
  }
  if(num(totalMin)&&totalMin>max*weatherCap||!num(totalMin)&&cycleTotal+12>max*weatherCap)continue;
  const light=daylight(clima,now,base,totalMin??cycleTotal+12);
  const warnings=[...rr.warnings];
  if(c.previewOnly){salirAhora=false;warnings.push('Vista previa recreativa: acceso segregado directo desde El Soto y pasos de glorieta pendientes de comprobación. No iniciar navegación. El rodeo urbano evita una puerta sin acceso confirmado.');}
  const startSnapM=hav(arr(base),rr.points[0]),endSnapM=hav(rr.points.at(-1),arr(base));
  if(startSnapM>45||endSnapM>45)continue;
  if(startSnapM>8||endSnapM>8)warnings.push('El circuito empieza y termina en la vía cartografiada, a '+Math.round(Math.max(startSnapM,endSnapM))+' m del punto elegido. El acceso corto no está calculado.');
  if(walkShare>.1)warnings.push('Incluye '+Math.round(rr.walk_m)+' m a pie con la bici ('+Math.round(walkShare*100)+'% del recorrido).');
  if(rr.maxUphillGrade100mPct>=8)warnings.push('Incluye una pendiente prolongada de aproximadamente '+rr.maxUphillGrade100mPct+'%; valora desmontar o elegir otra propuesta.');
  if(rr.unknownElevationM>rr.km*200)warnings.push('La dificultad no puede estimarse bien por falta de elevaciones.');

  if(!light){salirAhora=false;warnings.push('No hay margen suficiente de luz natural para completar la escapada ahora. Planifícala para otra hora.');}
  if(!budgetConfirmed)warnings.push('Trayecto, restricciones y tiempo total por confirmar en Voyager. El aparcamiento de la propuesta no garantiza disponibilidad.');
  warnings.push(...m.avisos);
  rutas.push({...rr,id:c.id,nombre:c.nombre,descripcion:c.descripcion,modo,km:round1(rr.km),min,restMin,
   totalMin,ascenso:round1(rr.ascenso),descenso:round1(rr.descenso),dificultad,
   origen:{...base},origin:{...base},destination:{...base},roundTrip:true,puntoRetorno:rr.destino||c.turnaround||c.waypoints.at(-1),
   destino:{...base},startSnapM:round1(startSnapM),endSnapM:round1(endSnapM),walkPct:Math.round(walkShare*100),
   requiereConfirmacionMeteo:m.requiereConfirmacionMeteo,fuente:c.fuente,fuenteUrl:c.fuenteUrl,
   atribucion:'© OpenStreetMap contributors (ODbL)',atribucionUrl:OSM,
   warnings:[...new Set(warnings)],grupo:c.grupo,salirAhora,budgetConfirmed,previewOnly:!!c.previewOnly,planningOnly:!!c.previewOnly,
   ...(modo==='voyager'?{parking:{...c.parking},voyager}:{}),navigationReady:false});
 }
 // Prefer suitable routes and diversity, not the longest or the most extreme.
 const score=r=>{
  const used=(r.totalMin??r.min+r.restMin+12)/max;
  return Math.abs(.68-used)+(r.ascenso??100)/(cfg.asc*8)+Math.max(0,(r.maxUphillGrade100mPct??6)-5)*(perfil==='suave'?.06:.025)+(r.salirAhora?0:.05);
 };
 rutas.sort((a,b)=>score(a)-score(b));
 let selected=[],groups=new Set(),n=num(limite)?Math.min(6,Math.max(1,Math.trunc(limite))):4;
 for(const r of rutas){if(selected.length>=n)break;if(groups.has(r.grupo))continue;selected.push(r);groups.add(r.grupo);}
 for(const r of rutas){if(selected.length>=n)break;if(!selected.includes(r))selected.push(r);}
 if(!selected.length)avisos.push('No hay ninguna escapada calculable dentro de este tiempo y nivel. Prueba otro punto de salida, más tiempo o importa un GPX autorizado.');
 if(selected.some(r=>!r.salirAhora)&&!selected.some(r=>r.salirAhora))avisos.push('Las opciones son para planificar; no hay una salida inmediata confirmada.');
 return {rutas:selected,avisos:[...new Set(avisos)]};
}

