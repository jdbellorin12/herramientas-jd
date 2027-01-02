// Bici intermodal: route calculations and private handoff; no independent copy of transit
// or car restrictions, no sending private coordinates to an external routing service.
// Public transit data/graph are obtained from the existing Ávilabus app.
export const BUS_BASE='https://jdbellorin12.github.io/herramientas-jd/bus/';
export const VOYAGER_BASE='https://jdbellorin12.github.io/voyager-app/';
export const HANDOFF_KEY='jd:mobility-handoff:v1';
export const EXCURSION_KEY='bici:excursion:v1';
export const LOCKED_BIKE_KEY='bici:bike-locked:v1';
const MAX_AGE=10*60000;
const point=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180?{lat:+p.lat.toFixed(7),lon:+p.lon.toFixed(7),name:String(p.name||p.n||'Punto del mapa').replace(/[\x00-\x1f]/g,'').trim().slice(0,100)||'Punto del mapa'}:null;
const distance=(a,b)=>Math.hypot((a.lat-b.lat)*111200,(a.lon-b.lon)*111200*Math.cos(a.lat*Math.PI/180));
const ls=()=>{try{return globalThis.localStorage;}catch{return null;}};
const read=(key,storage=ls())=>{try{return JSON.parse(storage?.getItem(key)||'null');}catch{return null;}};
function write(key,value,storage=ls()){try{if(!storage)return false;storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
const validDate=t=>Number.isFinite(t)&&t>0&&t<9e15;
const clamp=(x,lo,hi,d)=>Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):d;
const foundPoint=(r,p)=>point(r)&&distance(r,p)<=80;

// Optional storage/clock/go injections are only for tests or other local clients.
// No location-bearing query parameters or external messages. The target's own preview
// may use its provider as usual; it never begins navigation automatically.
export function sendMobilityHandoff({to,a,b,when,bike=null}={},go=url=>location.assign(url),storage=ls(),now=Date.now()){
 a=point(a);b=point(b);if(!a||!b||!['voyager','bus'].includes(to)||!validDate(now))return false;
 const bikeMetaValue=bike==null?null:cleanBikeHandoff(bike);
 if(bike!=null&&(!bikeMetaValue||to!=='bus'||distance(bikeMetaValue.rack,bikeMetaValue.direction==='out'?a:b)>35))return false;
 const h={v:1,to,a,b,t:now,...(validDate(when)&&when>=now-MAX_AGE&&when<=now+864000000?{when}:{}),...(bikeMetaValue?{bike:bikeMetaValue}:{})};
 if(!write(HANDOFF_KEY,h,storage))return false;
 try{go((to==='voyager'?VOYAGER_BASE:BUS_BASE)+'#handoff');return true;}catch{return false;}
}

// Madrid wall clock for the same service day used by the local bus app; reject
// invalid service times instead of treating tomorrow as today.
const clock=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function serviceTime(t){if(!validDate(t))return null;const p=Object.fromEntries(clock.formatToParts(t).map(x=>[x.type,x.value]));return {f:p.year+'-'+p.month+'-'+p.day,m:+p.hour*60 + +p.minute};}
const addMin=(t,n)=>t+n*60000;
const epochAt=(f,m,reference)=>{ // derive local time by nearby reference, preserving offset
 if(!Number.isFinite(m)||m<0||m>2880)return null;
 const n=Math.floor(m),fraction=(m-n)*60000,target=new Date(f+'T00:00:00Z').getTime()+n*60000;
 let t=target;
 for(let i=0;i<4;i++){const p=serviceTime(t);if(!p)return null;const v=Date.parse(p.f+'T00:00:00Z')+p.m*60000;const delta=target-v;if(!delta)return t+fraction;t+=delta;}
 const p=serviceTime(t);const v=p?Date.parse(p.f+'T00:00:00Z')+p.m*60000:NaN;return target===v?t+fraction:null;
};
async function getJSON(url){const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);try{const r=await fetch(url,{cache:'no-store',signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}finally{clearTimeout(timer);}}
let intermodalPromise=null;
export function createBusContext({motor,M,R,feed,notices,comparator}){
 if(!motor?.Red||!motor?.Pie||!motor?.planifica||!motor?.barrido||!motor?.viste||!Array.isArray(R?.paradas)||!M?.n)throw Error('Motor urbano no disponible');
 return {motor,M,N:new motor.Red(structuredClone(R)),P:new motor.Pie(M),feed,notices,comparator,validDate:R.valido||null};
}
export function loadIntermodal({busBase=BUS_BASE,fetcher=getJSON,importer=u=>import(u)}={}){
 const run=()=>Promise.all([importer(busBase+'motor.js'),fetcher(busBase+'mapa.json'),fetcher(busBase+'red.json'),fetcher(busBase+'avisos.json').catch(()=>null),importer(busBase+'avisos-ruta.js').catch(()=>null),importer(busBase+'comparador.js').catch(()=>null)]).then(([motor,M,R,feed,notices,comparator])=>createBusContext({motor,M,R,feed,notices,comparator}));
 if(busBase!==BUS_BASE||fetcher!==getJSON)return run();
 return intermodalPromise ||= run().catch(e=>{intermodalPromise=null;throw e;});
}
function ll(ctx,s){return point({lat:ctx.M.lat+s.y/ctx.M.ky,lon:ctx.M.lon+s.x/ctx.M.kx,name:s.n||s.name});}
function xy(ctx,p){return {x:(p.lon-ctx.M.lon)*ctx.M.kx,y:(p.lat-ctx.M.lat)*ctx.M.ky};}
// Walk a real connected foot graph, excluding excessive snap distances and unsupported
// access, rather than fabricating a walk across roads/rails. No escalators active by default.
function walkFrom(ctx,a,reverse=false,max=1800){
 const {P}=ctx,o=xy(ctx,a),R=P.desde(o.x,o.y,max+200,reverse,0);
 if(!R.e||R.e.d>65)return null;
 return b=>{const q=b.x!=null?{...b}:xy(ctx,b);const g=P.engancha(q.x,q.y);if(!g||g.d>65)return null;const m=P.hasta(R,{...q,g});return Number.isFinite(m)&&m<=max?{meters:Math.round(m),min:Math.ceil(m/ctx.motor.PASO)}:null;};
}
function walkStops(ctx,p,reverse=false,max=1100){
 const fn=walkFrom(ctx,p,reverse,max); if(!fn)return [];
 return ctx.N.paradas.map(s=>({stop:s,walk:fn(s)})).filter(x=>x.walk).sort((a,b)=>a.walk.meters-b.walk.meters);
}
// Public mapped positions without an access tag need user confirmation; a rack
// being mapped is not proof that it is secure, accessible or currently has space.
export function normalizeRacks(raw=[]){
 if(!Array.isArray(raw))return [];
 return raw.map(x=>{
  if(Array.isArray(x)){const [id,lat,lon,tags={}]=x;return {id:String(id),lat,lon,name:tags.name||'Aparcabicis OSM',access:tags.access,verified:tags.access==='yes'||tags.access==='public',source:'OpenStreetMap',tags};}
  return x;
 }).map(x=>{const p=point(x);if(!p||['no','private','customers','permit','destination'].includes(x?.access)||['no','private','customers','permit','destination'].includes(x?.tags?.access))return null;return {...p,id:String(x.id??p.lat+','+p.lon),verified:x.verified===true||x.userConfirmed===true,source:String(x.source||'Confirmación del usuario').slice(0,100)};}).filter(Boolean);
}
export function getMappedRacks(graph){return normalizeRacks(graph?.bikeParking||[]);}
function blocked(ctx,f,lo,hi){
 const list=(ctx.feed?.avisos||[]).filter(a=>ctx.notices?.activeDuring?.(a,f,lo,hi));
 return (r,s)=>list.some(a=>((a.suspendidas||[]).some(l=>String(l)===String(r.l))||(a.sinServicio||[]).some(x=>String(x.linea)===String(r.l)&&String(x.parada)===String(s)&&(!x.sentido||String(x.sentido)===String(r.s)))));
}
function transitOK(ctx,r,a,b){
 // Guard both the planner output and its source IDs/times. A complete bus leg
 // whose endpoints have the same published minute is not a usable timed leg:
 // the schedule is minute-resolution, so suppress rather than guess seconds.
 const N=ctx.N,L=r?.tramos,T=r?.tr;
 if(!Array.isArray(L)||!L.length||L.some(l=>!l||typeof l!=='object')||!Array.isArray(T)||T.length!==L.length-1||!Array.isArray(r.acc)||!Array.isArray(r.egr))return false;
 const time=x=>Number.isFinite(x)&&x>=0&&x<=2880,eq=(x,y)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<1e-5;
 if(String(r.acc[0])!==String(a.stop.id)||String(r.egr[0])!==String(b.stop.id)||!eq(r.acc[1],a.walk.min)||!eq(r.egr[1],b.walk.min))return false;
 if(String(L[0].a)!==String(a.stop.id)||String(L.at(-1).b)!==String(b.stop.id)||!time(r.dep)||!time(r.arr)||!eq(r.dep,L[0].h0-a.walk.min)||!eq(r.arr,L.at(-1).h1+b.walk.min))return false;
 for(let i=0;i<L.length;i++){
  const l=L[i],route=N.rutas?.[l.i];
  if(!route||!Number.isInteger(l.i)||!Number.isInteger(l.k)||!Number.isInteger(l.ja)||!Number.isInteger(l.jb)||l.ja<0||l.jb<=l.ja||l.jb>=route.st.length||String(l.l)!==String(route.l)||String(route.st[l.ja])!==String(l.a)||String(route.st[l.jb])!==String(l.b)||!N.p?.[l.a]||!N.p?.[l.b]||!time(l.h0)||!time(l.h1)||l.h1<=l.h0)return false;
  // Do not accept a mismatched or damaged timetable index, or a trip moving
  // backwards in time. Reuse the current Red day and Red.ret (same as Ávilabus).
  const v=N.dia(r.f)?.v?.[l.i]?.[l.k];if(!Array.isArray(v)||!time(v[l.ja])||!time(v[l.jb]))return false;
  if(!eq(l.h0,v[l.ja]+N.ret(r.f,l.i,l.k,l.ja))||!eq(l.h1,v[l.jb]+N.ret(r.f,l.i,l.k,l.jb)))return false;
  let previous=l.h0;
  for(let j=l.ja+1;j<=l.jb;j++){if(v[j]==null)continue;const t=v[j]+N.ret(r.f,l.i,l.k,j);if(!time(t)||t<previous||t>l.h1)return false;previous=t;}
  if(i===0)continue;
  const prev=L[i-1],tr=T[i-1],sameStop=String(prev.b)===String(l.a),sameLine=sameStop&&String(prev.l)===String(l.l);
  if(!tr||!!tr.misma!==sameLine||!Number.isFinite(tr.w)||tr.w<0||!Number.isFinite(tr.m)||tr.m<0||!Number.isFinite(tr.mar)||tr.mar<0)return false;
  let metres=0;if(!sameStop){const link=N.tras?.[prev.b]?.find(z=>String(z[0])===String(l.a));if(!link||!Number.isFinite(link[1])||link[1]<0)return false;metres=link[1];}
  if(!eq(tr.m,metres)||tr.w<Math.ceil(metres/ctx.motor.PASO)||!eq(tr.mar,l.h0-prev.h1-tr.w)||tr.mar<(sameLine?0:1))return false;
 }
 return true;
}
// The Ávilabus receiver uses the very same validation when recalculating a
// transferred Bici + bus itinerary. No duplicate schedule rules.
export function validateBusItinerary({N,PASO,q,access,egress}={}){
 if(!N||!Number.isFinite(PASO)||PASO<=0||!Array.isArray(access)||!Array.isArray(egress))return false;
 const a=access.find(z=>String(z[0])===String(q?.acc?.[0])),b=egress.find(z=>String(z[0])===String(q?.egr?.[0]));if(!a||!b||!N.p?.[a[0]]||!N.p?.[b[0]])return false;
 try{return transitOK({N,motor:{PASO}},q,{stop:N.p[a[0]],walk:{min:a[1]}},{stop:N.p[b[0]],walk:{min:b[1]}});}catch{return false;}
}
function scan(ctx,ready,access,egress){
 if(!access.length||!egress.length)return [];
 const p=serviceTime(ready);if(!p)return [];
 const t=serviceTime(Math.ceil(ready/60000)*60000);if(!t||t.f!==p.f)return [];
 const f=t.f,acc=access.map(x=>[x.stop.id,x.walk.min]),egr=egress.map(x=>[x.stop.id,x.walk.min]),corte=blocked(ctx,f,t.m,t.m+120);
 for(const offset of [0,1,3,7,15,30]){
  if(t.m+offset>=1440)break;
  let q;try{q=ctx.motor.barrido(ctx.N,f,t.m+offset,acc,egr,corte,3).map(r=>ctx.motor.viste(ctx.N,f,r,corte)).filter(Boolean);}catch{return [];}
  const options=q.map(r=>{
   const full={...r,f};const a=access.find(x=>String(x.stop.id)===String(r.acc?.[0])),b=egress.find(x=>String(x.stop.id)===String(r.egr?.[0]));
   if(!a||!b||!transitOK(ctx,full,a,b))return null;
   const boarding=epochAt(f,r.tramos[0].h0,ready),arrival=epochAt(f,r.arr,ready);
   if(!boarding||!arrival||boarding+1<addMin(ready,a.walk.min)||arrival<=boarding)return null;
   let alerts;try{alerts=ctx.notices?.alertasRuta?.(ctx.N,ctx.M,ctx.feed,full)||[];}catch{return null;}if(!Array.isArray(alerts)||alerts.some(x=>x.impideRuta))return null;
   return {route:full,board:{id:a.stop.id,...ll(ctx,a.stop)},alight:{id:b.stop.id,...ll(ctx,b.stop)},accessWalk:a.walk,egressWalk:b.walk,boarding,arrival,waitMin:Math.floor(Math.max(0,(boarding-ready)/60000-a.walk.min)),alerts:alerts.map(x=>x.aviso?.titulo||x.motivos?.[0]).filter(Boolean)};
  }).filter(Boolean).sort((a,b)=>a.arrival-b.arrival||a.route.buses-b.route.buses);
  if(options.length)return options;
 }
 return [];
}
function checkBike(r,a,b,max){
 if(!r||!Number.isFinite(r.min)||r.min<=0||r.min>max||!Number.isFinite(r.km)||r.km<=0||!Array.isArray(r.points)||r.points.length<2)return null;
 const pp=x=>Array.isArray(x)?{lat:x[0],lon:x[1]}:x;
 if(r.points.some(x=>!point(pp(x)))||!foundPoint(pp(r.points[0]),a)||!foundPoint(pp(r.points.at(-1)),b))return null;
 return r;
}
function fareType(storage=ls()){const f=read('tb:comparador',storage)?.fare;return ['ordinary','bono','joven','monthly'].includes(f)?f:'ordinary';}
function cost(ctx,q,fare){try{const euros=ctx.comparator?.busCost(q,fare);return Number.isFinite(euros)?euros:null;}catch{return null;}}
const topMessage='Horario publicado por Ávilabus; confirma las llegadas en directo antes de salir. Plaza de aparcabicis no garantizada.';
export async function planBikeBus({origin,destination,when=Date.now(),returnWhen=null,racks=[],bikeRoute,maxBikeMin=12,lockMin=2,marginMin=2,maxWalkToStop=300,fare=fareType(),includeUnhelpful=false}={},deps={}){
 origin=point(origin);destination=point(destination);const none=(warning,extra={})=>({options:[],source:'Ávilabus',warning,...extra});
 if(!origin||!destination||!validDate(when)||typeof bikeRoute!=='function')return none('Falta origen, destino, fecha o motor ciclista.');
 maxBikeMin=clamp(maxBikeMin,2,30,12);lockMin=clamp(lockMin,1,10,2);marginMin=clamp(marginMin,2,10,2);maxWalkToStop=clamp(maxWalkToStop,50,600,300);
 if(returnWhen!=null&&(!validDate(returnWhen)||returnWhen<=when))return none('Hora de vuelta inválida.');
 const mapped=normalizeRacks(racks),confirmed=mapped.filter((x,i,L)=>x.verified&&!L.slice(0,i).some(y=>y.verified&&distance(x,y)<10));
 if(!confirmed.length)return none('No hay aparcabicis de acceso confirmado. Confirma uno en el mapa para poder calcular Bici + bus.',{racks:mapped});
 let ctx;try{ctx=deps.context||await loadIntermodal(deps);}catch{return none('No se pudo cargar el motor y horarios de Ávilabus.');}
 if(!ctx.feed||!ctx.notices?.activeDuring||!ctx.notices?.alertasRuta)return none('Los avisos de Ávilabus no están disponibles; consulta la app de bus.',{racks:mapped});
 const ordinaryAccess=walkStops(ctx,origin,false,1100),egress=walkStops(ctx,destination,true,1100);
 if(!egress.length)return none('Fuera de la red peatonal y de paradas de Ávilabus.',{racks:mapped});
 const normal=scan(ctx,addMin(when,marginMin),ordinaryAccess,egress)[0]||null;
 const walkingBest=normal?{minutes:Math.ceil((normal.arrival-when)/60000),arrival:normal.arrival,cost:cost(ctx,normal.route,fare),lines:normal.route.tramos.map(s=>s.l),bus:normal}:null;
 const options=[];
 for(const rack of confirmed.filter(p=>distance(origin,p)<=maxBikeMin*500).sort((a,b)=>distance(origin,a)-distance(origin,b)).slice(0,8)){
  let ride;try{ride=checkBike(await bikeRoute(origin,rack),origin,rack,maxBikeMin);}catch{}if(!ride)continue;
  const access=walkStops(ctx,rack,false,maxWalkToStop);if(!access.length)continue;
  const ready=addMin(when,Math.ceil(ride.min)+lockMin+marginMin);
  const out=scan(ctx,ready,access,egress)[0];if(!out)continue;
  const minutes=Math.ceil((out.arrival-when)/60000),waitMin=Math.max(0,Math.floor((out.boarding-when)/60000-Math.ceil(ride.min)-lockMin-out.accessWalk.min));
  // Must pre-plan retrieval of the same rack even if the return stop is another
  // side of that street. A bicycle is never a bus passenger.
  let returnPlan=null;
  if(returnWhen!=null){
    if(returnWhen<out.arrival)continue;
    const fromDest=walkStops(ctx,destination,false,1100),toRack=walkStops(ctx,rack,true,maxWalkToStop);
    const back=scan(ctx,addMin(returnWhen,marginMin),fromDest,toRack)[0];let bikeBack;
    try{bikeBack=checkBike(await bikeRoute(rack,origin),rack,origin,Math.max(30,maxBikeMin));}catch{}
    if(!back||!bikeBack)continue;
    const arrival=addMin(back.arrival,Math.ceil(bikeBack.min)+lockMin);
    returnPlan={bus:back,ride:bikeBack,arrival,minutes:Math.ceil((arrival-returnWhen)/60000),rack,unlockMin:lockMin,cost:cost(ctx,back.route,fare)};
  }
  const saving=walkingBest?walkingBest.minutes-minutes:null, fewerTransfers=walkingBest?out.route.buses<walkingBest.bus.route.buses:false;
  if(!includeUnhelpful&&saving!=null&&saving<=0&&!fewerTransfers)continue;
  options.push({rack,stop:out.board,ride,toBus:out.accessWalk,bus:out,when,origin,destination,arrival:out.arrival,minutes,walkMin:out.accessWalk.min+out.egressWalk.min,waitMin,lockMin,marginMin,cost:cost(ctx,out.route,fare),returnPlan,saving,fewerTransfers,bikeAboard:false});
 }
 options.sort((a,b)=>a.minutes-b.minutes||a.bus.route.buses-b.bus.route.buses||a.ride.min-b.ride.min);
 return {options:options.slice(0,3),walkingBest,racks:mapped,source:'Ávilabus · horario publicado '+(ctx.validDate||'sin fecha'),warning:options.length?topMessage+(returnWhen==null?' Vuelta pendiente: recoge la bici en el mismo aparcabicis.':''):'No se encontró una combinación útil que permita aparcar y recoger la bici. '+topMessage};
}

// Open destination in the real bus app when already parked. Explicit action only;
// its live plan may choose another stop within walking distance of the same rack.
const stopId=s=>typeof s==='string'&&/^\d{1,5}$/.test(s)?s:null;
function cleanBikeHandoff(x){
 const rack=point(x?.rack),boarding=stopId(x?.boarding),alighting=stopId(x?.alighting),direction=x?.direction;
 if(!rack||!boarding||!alighting||!['out','back'].includes(direction)||(x.v!=null&&x.v!==1)||(x.lines!=null&&(!Array.isArray(x.lines)||x.lines.length>4||x.lines.some(l=>!/^\d{1,3}$/.test(String(l))))))return null;
 return {v:1,rack,boarding,alighting,direction,lines:(x.lines||[]).map(String)};
}
function bikeMeta(rack,bus,direction){
 return cleanBikeHandoff({rack,boarding:String(bus?.board?.id),alighting:String(bus?.alight?.id),direction,lines:bus?.route?.tramos?.map(x=>x.l)||[]});
}
export function openBusForOption(opt,direction='out',go,storage=ls(),now=Date.now()){
 const rack=point(opt?.rack),dest=point(opt?.destination);if(!rack||!dest||!['out','back'].includes(direction))return false;
  const bus=direction==='back'?opt.returnPlan?.bus:opt.bus;
 if(!bus)return false;
 const locked=getLockedBike(storage),hasLocked=!!locked&&distance(locked.rack,rack)<=80;
 const r=hasLocked?locked.rack:rack;
 const when=direction==='back'?now:hasLocked?addMin(now,opt.marginMin||2):Math.max(now,addMin(opt.when||now,Math.ceil(opt.ride?.min||0)+(opt.lockMin||2)+(opt.marginMin||2)));
 const bike=bikeMeta(r,bus,direction);if(!bike)return false;
 return sendMobilityHandoff({to:'bus',a:direction==='back'?dest:r,b:direction==='back'?r:dest,when,bike},go,storage,now);
}
export function saveBikeLocked(opt,actualPoint,storage=ls(),now=Date.now()){
 const rack=point(actualPoint),origin=point(opt?.origin),destination=point(opt?.destination);
 if(!rack||!origin||!destination||!validDate(now)||opt?.rack?.verified!==true||!point(opt?.rack)||distance(rack,opt.rack)>80)return false;
 if(read(LOCKED_BIKE_KEY,storage)?.state==='locked')return false;
 return write(LOCKED_BIKE_KEY,{v:1,state:'locked',rack,origin,destination,t:now,returnMeta:opt?.returnPlan?.bus?bikeMeta(rack,opt.returnPlan.bus,'back'):null},storage);
}
export function getLockedBike(storage=ls()){const x=read(LOCKED_BIKE_KEY,storage);return x?.v===1&&x.state==='locked'&&point(x.rack)&&point(x.origin)&&point(x.destination)&&validDate(x.t)?x:null;}
export function openBusToLockedBike(current,go,storage=ls(),now=Date.now()){
 const x=getLockedBike(storage);const p=point(current);return !!x&&!!p&&sendMobilityHandoff({to:'bus',a:p,b:x.rack,when:now,bike:distance(p,x.destination)<=150?x.returnMeta:null},go,storage,now);
}
export function confirmBikeCollected(current,storage=ls(),now=Date.now()){
 const x=getLockedBike(storage),a=point(current);if(!x||!a||distance(a,x.rack)>80)return false;
 return write(LOCKED_BIKE_KEY,{...x,state:'collected',collectedAt:now},storage);
}

// Weekend excursion. Voyager owns every car calculation; store no estimates
// guessed from a straight-line distance. The user may confirm actual parked GPS
// or a fresh parking record from Voyager, then reroute to/from that real point.
export function saveExcursion({origin,trailStart,route,when=Date.now(),durationMin=null}={},storage=ls()){
 origin=point(origin);trailStart=point(trailStart);if(!origin||!trailStart||!validDate(when))return false;
 if(read(EXCURSION_KEY,storage)?.phase==='parked')return false;
 const id=String(route?.id||route?.name||'Escapada').slice(0,100);
 return write(EXCURSION_KEY,{v:1,phase:'planned',origin,trailStart,routeId:id,when,durationMin:Number.isFinite(durationMin)?Math.max(1,durationMin):null,parked:null,created:Date.now()},storage);
}
export function getExcursion(storage=ls()){
 const x=read(EXCURSION_KEY,storage);return x?.v===1&&point(x.origin)&&point(x.trailStart)&&['planned','parked','returned'].includes(x.phase)?x:null;
}
export function openVoyagerForExcursion(plan=getExcursion(),go,storage=ls(),now=Date.now()){
 if(!plan||plan.phase!=='planned')return false;
 return sendMobilityHandoff({to:'voyager',a:plan.origin,b:plan.trailStart,when:Math.max(now,plan.when)},go,storage,now);
}
export function getVoyagerParked(storage=ls(),now=Date.now()){
 // Select only the last parked location, never trip history or credentials. Do
 // not accept stale parking from before the planned journey, and require a user
 // confirmation (setParkedCar) rather than silently updating a cycling route.
 const x=getExcursion(storage);
 if(!x||x.phase!=='planned')return null;
 const p=read('voyager.v1',storage)?.car?.parked;
 const pt=point({...p,name:'Coche (Voyager)'});
 if(!pt||!validDate(p?.t)||p.t>now+60000||p.t<x.created||distance(pt,x.trailStart)>10000)return null;
 return {...pt,t:p.t,accuracy:Number.isFinite(p.acc)?p.acc:null,approx:!!p.q||p.acc>35};
}
export function setParkedCar(actual,storage=ls(),now=Date.now()){
 const x=getExcursion(storage),p=point(actual);if(!x||x.phase!=='planned'||!p)return false;
 return write(EXCURSION_KEY,{...x,phase:'parked',parked:p,parkedAt:now},storage);
}
export function returnToCar(storage=ls()){const x=getExcursion(storage);return x?.phase==='parked'?point(x.parked):null;}
export function openVoyagerHome(current,go,storage=ls(),now=Date.now()){
 const x=getExcursion(storage),p=point(current);if(!x||x.phase!=='parked'||!x.parked||!p||distance(p,x.parked)>80)return false;
 return sendMobilityHandoff({to:'voyager',a:x.parked,b:x.origin,when:now},go,storage,now);
}
export function finishExcursion(current,storage=ls(),now=Date.now()){
 const x=getExcursion(storage),p=point(current);if(!x||x.phase!=='parked'||!p||distance(p,x.origin)>150)return false;
 return write(EXCURSION_KEY,{...x,phase:'returned',returnedAt:now},storage);
}



// Reuse the published Voyager parking and restriction engine through its existing
// comparator loader. Candidate parking ONLY: no route network request, no guarantee
// of road access, no private coordinate traffic. Native Voyager preview makes the
// actual car route and its parking circuit. An injected, offline car estimator
// may supply already-computed figures for both directions without networking.
export async function planVoyager({origin,trailStart,when=Date.now(),durationMin=120}={},deps={}){
 const a=point(origin),b=point(trailStart),stay=clamp(durationMin,15,1440,120),pending={status:'pending-in-voyager',origin:a,trailStart:b,when,durationMin:stay,candidates:[],driveMinutes:null,totalMinutes:null,cost:null,warning:'El trayecto de coche y circuito de aparcamiento se calculan en Voyager. No se envían coordenadas desde Bici.'};
 if(!a||!b||!validDate(when))return {...pending,status:'unavailable',warning:'Falta origen o punto de salida.'};
 try{
  const c=deps.comparator||await import(BUS_BASE+'comparador.js'),E=deps.engine||await c._test.engines();
  if(!E?.parking?.opciones||!E?.z?.at)return pending;
  // Do not call estimateCar/drive by default: their routing service needs coordinates.
  const list=c._test.opts(E,b,when,stay);
  pending.candidates=list.filter(o=>!o.zbe&&!['no','private','customers','permit','destination'].includes(o.p?.access)&&!o.p?.restricted).map(o=>({...point({...o,name:o.n}),distanceM:Math.round(o.d),price:Number.isFinite(o.eur)?o.eur:null,kind:o.tipo,verifiedAt:'Horario consultado al inicio previsto; llegada pendiente'})).filter(o=>Number.isFinite(o.lat)).slice(0,5);
  pending.catalogVersion=E.parkingRev||null;pending.restrictionVersion=E.rev||null;
  if(deps.offlineRoundTrip){
   const estimate=await deps.offlineRoundTrip({a,b,when,stay,engine:E,comparator:c});
   // Only accept explicit engine output for both legs and known candidate. Neither
   // partial estimates nor generic speed/distance guesses create a total.
   if(estimate&&estimate.validated===true&&Number.isFinite(estimate.driveMinutes)&&Number.isFinite(estimate.totalMinutes)&&estimate.totalMinutes>=estimate.driveMinutes&&(!Number.isFinite(estimate.cost)||estimate.cost>=0))return {...pending,status:'estimated-offline',driveMinutes:estimate.driveMinutes,totalMinutes:estimate.totalMinutes,cost:estimate.cost??null,warning:'Estimación de ambas rutas con Voyager; aparcamiento real pendiente.',estimate};
  }
  return pending;
 }catch{return pending;}
}



export const _test={walkStops,scan,checkBike,epochAt,blocked,transitOK};

// Neutral door-to-door comparison for the Bici planner. Only static public city
// assets are fetched and all coordinate-dependent calculations happen locally.
export async function compareMobility({origin,destination,when=Date.now(),bikeRoute=null,bike=null,fare=fareType(),marginMin=2}={},deps={}){
 const a=point(origin),b=point(destination),car={pending:true,label:'Coche · calcular en Voyager'};
 if(!a||!b||!validDate(when))return {bike:null,bus:null,walk:null,car,warning:'Falta origen o destino.'};
 let cycle=bike;
 if(!cycle&&typeof bikeRoute==='function')try{cycle=await bikeRoute(a,b);}catch{}
 const cycleFacts=Number.isFinite(cycle?.min)&&Number.isFinite(cycle?.km)?{minutes:Math.ceil(cycle.min),km:cycle.km,ascenso:cycle.ascenso,estimated:true}:null;
 let ctx;try{ctx=deps.context||await loadIntermodal(deps);}catch{return {bike:cycleFacts,bus:null,walk:null,car,warning:'No disponible el motor urbano de Ávilabus.'};}
 const w=walkFrom(ctx,a,false,9000)?.(b)||null;
 const walk=w?{minutes:w.min,meters:w.meters,cost:0}:null;
 if(!ctx.feed||!ctx.notices?.activeDuring||!ctx.notices?.alertasRuta)return {bike:cycleFacts,bus:null,walk,car,warning:'Avisos del bus no disponibles.'};
 const acc=walkStops(ctx,a,false,1100),egr=walkStops(ctx,b,true,1100);
 const q=scan(ctx,addMin(when,clamp(marginMin,2,10,2)),acc,egr)[0];
 const bus=q?{minutes:Math.ceil((q.arrival-when)/60000),waitMin:q.waitMin,walkingMinutes:q.accessWalk.min+q.egressWalk.min,lines:q.route.tramos.map(s=>s.l),cost:cost(ctx,q.route,fare),boarding:q.boarding,arrival:q.arrival,source:'Ávilabus · horario publicado '+(ctx.validDate||'sin fecha'),alerts:q.alerts}:null;
 return {bike:cycleFacts,bus,walk,car,warning:bus?'Horarios de bus estimados; verifica en directo. Coche se calcula solo al abrir Voyager.':'Sin viaje de bus calculable a esta hora. Coche se calcula al abrir Voyager.'};
}


