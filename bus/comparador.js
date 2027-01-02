// Comparación voluntaria puerta a puerta. No es un navegador ni certifica que un acceso esté autorizado.
const BASE='https://jdbellorin12.github.io/voyager-app/', BICI='https://jdbellorin12.github.io/herramientas-jd/bici/', HANDOFF='jd:mobility-handoff:v1', FARES={ordinary:1.30,bono:.70,joven:.30,monthly:0}, KEY='tb:comparador';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const money=n=>Number.isFinite(n)?n.toLocaleString('es-ES',{style:'currency',currency:'EUR'}):'sin confirmar';
const min=n=>Math.max(0,Math.round(n))+' min', km=n=>(n/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+' km', valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon);
const d=(a,b)=>Math.hypot((a.lat-b.lat)*110540,(a.lon-b.lon)*111320*Math.cos(a.lat*Math.PI/180));
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f;}catch{return f;}};
const pref=()=>{const p=read(KEY,{});return {fare:Object.hasOwn(FARES,p.fare)?p.fare:'ordinary',stay:[30,60,120,240].includes(p.stay)?p.stay:60};};
function cleanHandoffPoint(p){if(!valid(p)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||typeof p.name!=='string'||!p.name.trim()||p.name.length>120||/[\u0000-\u001f]/.test(p.name))return null;return {lat:+p.lat.toFixed(7),lon:+p.lon.toFixed(7),name:p.name.trim()};}
export function sendHandoff(spec,go=url=>location.assign(url)){const a=cleanHandoffPoint(spec?.a),b=cleanHandoffPoint(spec?.b);if(!a||!b)return false;const t=Date.now(),when=Number.isFinite(spec.when)&&spec.when>=t-600000&&spec.when<=t+10*86400000?spec.when:undefined;try{const to=spec?.to==='bici'?'bici':'voyager';localStorage.setItem(HANDOFF,JSON.stringify({v:1,to,a,b,t,...(when?{when}:{}),...(to==='bici'&&spec?.mode==='bikebus'?{mode:'bikebus'}:{})}));go((to==='bici'?BICI:BASE)+'#handoff');return true;}catch{return false;}}
function cleanBikeHandoff(x,a,b){if(x?.v!==1||!['out','back'].includes(x.direction)||typeof x.boarding!=='string'||typeof x.alighting!=='string'||!/^\d{1,5}$/.test(x.boarding)||!/^\d{1,5}$/.test(x.alighting))return null;const rack=cleanHandoffPoint(x.rack);if(!rack||d(rack,x.direction==='out'?a:b)>35)return null;return {v:1,rack,boarding:x.boarding,alighting:x.alighting,direction:x.direction,lines:Array.isArray(x.lines)?x.lines.map(String).filter(l=>/^\d{1,3}$/.test(l)).slice(0,4):[]};}
export function consumeHandoff(){const u=new URL(location.href);if(u.hash!=='#handoff'&&u.searchParams.get('handoff')!=='1')return null;try{if(u.hash==='#handoff')u.hash='';u.searchParams.delete('handoff');history.replaceState(null,'',u.pathname+u.search+u.hash);}catch{}let h;try{h=JSON.parse(localStorage.getItem(HANDOFF)||'null');if(h?.to==='bus')localStorage.removeItem(HANDOFF);}catch{return null;}if(!h||h.v!==1||h.to!=='bus'||!Number.isFinite(h.t)||h.t>Date.now()+60000||Date.now()-h.t>600000)return null;const a=cleanHandoffPoint(h.a),b=cleanHandoffPoint(h.b);if(!a||!b)return null;const when=Number.isFinite(h.when)&&h.when<=Date.now()+10*86400000?h.when:undefined;const bike=cleanBikeHandoff(h.bike,a,b);if(h.bike&&!bike)return null;return {a,b,when,bike};}
export function carStartMode(){const x=read('tb:car-start',{});return x.here===true&&Date.now()-x.t>=0&&Date.now()-x.t<15*60000?'here':'auto';}
export function setCarStartMode(v){try{localStorage.setItem('tb:car-start',JSON.stringify({here:v==='here',t:Date.now()}));}catch{}}
export function parkedFingerprint(db){const p=db?.car?.parked;return valid(p)?[p.lat.toFixed(5),p.lon.toFixed(5),p.t,p.at,p.q,p.acc].join(','):'';}
export function liveCarOrigin(spec){return !!spec.currentOrigin&&Number.isFinite(spec.when)&&Math.abs(spec.when-Date.now())<=30*60000;}
export function carOrigin(spec,db,mode=carStartMode()){
 const base={point:spec.a,walk:0,meters:0,kind:'origin'};
 if(!liveCarOrigin(spec))return base;
 if(mode==='here'||spec.driving)return {...base,kind:'here'};
 const p=db?.car?.parked;
 if(!valid(p)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||!Number.isFinite(p.t)||p.t>Date.now()+60000)return {...base,kind:'unknown',walk:3,meters:null,approx:true};
 if(d(p,spec.a)<=35)return {...base,kind:'parked-near'};
 const point={lat:p.lat,lon:p.lon},w=spec.walkFrom?.(point);
 if(!Number.isFinite(w?.meters)||!Number.isFinite(w?.minutes))return {...base,point,kind:'unreachable',walk:null,meters:null};
 return {point,walk:w.minutes,meters:w.meters,kind:'parked',approx:!!p.q||p.acc>35};
}
function savePref(p){try{localStorage.setItem(KEY,JSON.stringify(p));}catch{}}
export function fuelProfile(db=read('voyager.v1',{})){
  // Igual que Voyager, solo la parte variable del gasóleo observado; evita cargar seguros/ITV como ahorro marginal.
  const trips=(db.diary||[]).filter(x=>Number.isFinite(x.km)&&x.km>.3&&Number.isFinite(x.fuelEur)&&x.fuelEur>0).slice(-40),n=trips.reduce((a,x)=>a+x.km,0);
  if(n>5){const all=trips.filter(x=>Number.isFinite(x.eur)&&x.eur>=x.fuelEur),nk=all.reduce((a,x)=>a+x.km,0);return {rate:trips.reduce((a,x)=>a+x.fuelEur,0)/n,allRate:nk>5?all.reduce((a,x)=>a+x.eur,0)/nk:null,source:'Media de gasóleo de Voyager'};}
  return {rate:.135,source:'Supuesto: 9 L/100 km × 1,50 €/L'};
}
export function busCost(q,fare){
  const legs=q?.tramos||[];if(!legs.length)return 0;if(fare==='monthly')return 0;
  let charged=1,start=legs[0].h0,line=legs[0].l;
  for(let i=1;i<legs.length;i++){if(q.tr?.[i-1]?.misma)continue;
    // Billete ordinario no es el bono. Tarjeta: transbordos gratuitos entre líneas distintas durante 45 minutos.
    const s=legs[i];if(fare==='ordinary'||s.l===line||s.h0-start>45){charged++;start=s.h0;}line=s.l;
  }return charged*FARES[fare];
}
export function busFacts(spec,p=pref()){
  const q=spec.bus;if(!q)return null;
  const wait=spec.mode==='llegar'?0:Math.max(0,(spec.depart-spec.when)/60000);
  const ride=Number.isFinite(q.fia?.tipica)?q.fia.tipica-q.dep:q.arr-q.dep;
  const worst=Number.isFinite(q.fia?.peor)?q.fia.peor-q.dep:NaN;
  return {time:Math.max(0,ride)+wait,worst:Number.isFinite(worst)?Math.max(0,worst)+wait:null,wait,walk:q.pie||0,cost:busCost(q,p.fare),dep:spec.depart,arrival:spec.depart+Math.max(0,ride)*60000,late:spec.deadline!=null&&spec.depart+Math.max(0,ride)*60000>spec.deadline};
}
let engineP=null;
async function request(url,ms=12000){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);return await r.json();}finally{clearTimeout(t);}
}
async function script(w,url){
  await new Promise((resolve,reject)=>{const s=w.document.createElement('script'),timer=setTimeout(()=>reject(Error('Engine timeout')),15000);s.src=url;s.onload=()=>{clearTimeout(timer);resolve();};s.onerror=()=>{clearTimeout(timer);reject(Error('No se puede cargar '+url));};w.document.body.append(s);});
}
async function engines(){
 if(engineP)return engineP;
 engineP=(async()=>{
   let v;try{v=(await request(BASE+'version.json',5000)).v;}catch{throw Error('No se pudo confirmar la versión de Voyager.');}
   if(!Number.isFinite(+v))throw Error('Versión Voyager desconocida.');
   const f=document.createElement('iframe');f.hidden=true;f.title='Motor de comparación de Voyager';f.setAttribute('aria-hidden','true');
   // Solo motores, no index.html, gestor de datos, GPS, auth, diario ni viajes.
   f.srcdoc='<!doctype html><meta charset="utf-8"><base href="'+BASE+'"><div id="dash" hidden></div><div class="tabs"></div>';const loaded=new Promise((res,rej)=>{f.onload=res;f.onerror=rej;});document.body.append(f);await loaded;
   const w=f.contentWindow, get=()=>({parkingEdits:read('voyager.v1',{}).parkingEdits||{},car:{}});
   w.VoyagerDB={db:get};w.VoyagerApp={gps:()=>null};
   const file=n=>BASE+n+'?v='+encodeURIComponent(v);
   for(const n of ['zbe-datos.js','restricciones-datos.js','zbe.js','aparcar-datos.js','aparcar.js','parking-editor.js'])await script(w,file(n));
   // Incidencias de ocupación/cierre del dispositivo: módulo opcional de versiones nuevas, no escribe al consultar.
   try{await script(w,file('parking-incidencias.js'));}catch{}
   try{await script(w,file('vueltas.js'));}catch{}
   if(!w.VoyagerZBE?.forRoute||!w.VoyagerZBE?.at||!w.VOY_RESTRICCIONES||!w.VoyagerAparcar?.opciones||!w.VoyagerParkingEditor?.parkingRows)throw Error('Motor incompleto de Voyager.');
   return {z:w.VoyagerZBE,parking:w.VoyagerAparcar,streets:w.VoyagerVueltas,editor:w.VoyagerParkingEditor,dt:w.VOY_APARCAR,rev:w.VoyagerZBE.rev(),parkingRev:w.VOY_APARCAR?.v||''};
 })().catch(e=>{engineP=null;throw e;});
 return engineP;
}
function decodePoly(s,precision=6){let i=0,lat=0,lon=0,out=[],f=10**precision;while(i<s.length){for(let k=0;k<2;k++){let b,sh=0,r=0;do{if(i>=s.length)return [];b=s.charCodeAt(i++)-63;r|=(b&31)<<sh;sh+=5;}while(b>=32);const v=r&1?~(r>>1):r>>1;if(k===0)lat+=v;else lon+=v;}out.push([lat/f,lon/f]);}return out;}
const geom=g=>typeof g==='string'?decodePoly(g):Array.isArray(g?.coordinates)?g.coordinates.map(([lon,lat])=>[lat,lon]):[];
function parseRoute(j){
 const r=j?.routes?.[0], leg=r?.legs?.[0];if(!r||!leg||!Number.isFinite(r.duration)||r.duration<=0)return null;
 let pts=geom(r.geometry);if(pts.length<2){pts=[];for(const s of leg.steps||[])for(const p of geom(s.geometry)){if(!pts.length||pts.at(-1)[0]!==p[0]||pts.at(-1)[1]!==p[1])pts.push(p);}}if(pts.length<2||pts.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))return null;
 const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum.at(-1)+d({lat:pts[i-1][0],lon:pts[i-1][1]},{lat:pts[i][0],lon:pts[i][1]}));const total=cum.at(-1);
 if(total<=0||!leg.steps?.length)return null;
 const sum=leg.steps.reduce((a,s)=>a+(s.distance||0),0)||total;let at=0,t=0;
 const steps=leg.steps.map(s=>{const q={at:at*total/sum,t,name:s.name||'',ref:s.ref||'',dist:s.distance||0,dur:s.duration||0};at+=s.distance||0;t+=s.duration||0;return q;});
 // No se extrapola una referencia de autopista a rampas ni calles de precisión desconocida.
 return {pts,cum,total,dur:r.duration,steps,tf:1};
}
export function checked(engine,R,t){
 if(!R||!engine?.z?.forRoute)return null;
 try{const h=engine.z.forRoute(R,t);return Array.isArray(h)?h:null;}catch{return null;}
}
async function drive(engine,a,b,t,fetcher=request){
  const skip=[],seen=new Set();for(let i=0;i<4;i++){
    const q={locations:[{lat:a.lat,lon:a.lon},{lat:b.lat,lon:b.lon}],costing:'auto',costing_options:{auto:{use_tolls:0,use_living_streets:0}},directions_options:{units:'kilometers',language:'es-ES'},format:'osrm',...(skip.length?{exclude_locations:skip}:{})};
    let R;try{R=parseRoute(await fetcher('https://valhalla1.openstreetmap.de/route?json='+encodeURIComponent(JSON.stringify(q))));}catch{return null;}
    const h=checked(engine,R,t);if(!h)return null;const bad=h.filter(x=>x.bites);if(!bad.length){try{const A=engine.parking, np=A?.ciudades?.(...R.pts[0]).flatMap(x=>x.c.np||[])||[];if(R.steps.some(x=>x.dist>15&&x.at>60&&np.includes(x.name)))return null;}catch{return null;}return R;}
    for(const x of bad){const p=x.exactPoint||x.point||x.p;if(!Array.isArray(p)||!p.every(Number.isFinite))continue;const k=p.map(n=>n.toFixed(5)).join(',');if(seen.has(k))continue;seen.add(k);skip.push({lat:p[0],lon:p[1]});}
    if(!skip.length||skip.length>30)return null;
  }return null;
}
function opts(engine,b,t,stay){try{return engine.parking.opciones(b.lat,b.lon,t,stay,1500).filter(o=>!o.zbe&&valid(o)&&!['private','no','customers','permit'].includes(o.p?.access)&&!o.p?.restricted);}catch{return [];}}
function same(a,b){return a.tipo===b.tipo&&a.n===b.n&&d(a,b)<35;}
function search(o){return o.tipo==='zona'?[0,15]:o.p?.availability==='hard'?[0,15]:o.p?.availability==='easy'?[0,5]:[0,10];}
// A distant catalogue parking is not the only option: use Voyager's own
// mapped street-search material, not an imaginary guaranteed space at the door.
async function nearbyStreets(engine,spec,t,stay){
 const V=engine.streets||window.VoyagerVueltas, A=engine.parking, E=engine.editor||window.VoyagerParkingEditor;
 if(!V?.calles||!V?._t?.valora||!A.avisos||!A.zonaEn)return [];
 try{
   const T=V._t.valora((await V.calles(spec.b.lat,spec.b.lon)).filter(x=>valid(x)&&d(x,spec.b)<=350&&x.w>=5),spec.b,t,false);
   const L=T.filter(x=>x.v>0&&!x.otro&&!x.nunca&&x.n&&!A.zonaEn(x.lat,x.lon)&&!x.fee)
      .filter(x=>!E?.bloqueadoEn({...x,name:x.n},t,stay)&&!A.avisos(x.lat,x.lon,t,stay).length)
      .map(x=>({...x,tipo:'calle-estimada',d:d(x,spec.b),wlk:spec.walk?.(x)}))
      .filter(x=>Number.isFinite(x.wlk?.meters)&&Number.isFinite(x.wlk?.minutes)&&x.wlk.minutes<=6)
      .sort((a,b)=>a.wlk.minutes-b.wlk.minutes||a.d-b.d||b.v-a.v);
   const out=[]; for(const x of L){if(out.every(y=>d(x,y)>50&&x.n!==y.n))out.push(x);if(out.length===3)break;}return out;
 }catch{return [];}
}
export async function estimateCar(spec,p=pref(),dependencies={}){
 if(!valid(spec.a)||!valid(spec.b))return {error:'Origen o destino no disponible.'};
 const engine=dependencies.engine||await engines();
 const db=dependencies.db||read('voyager.v1',{}), origin=carOrigin(spec,db,p.carStart||carStartMode());
 if(origin.kind==='unreachable')return {error:'Ubicación del coche guardada, pero no hay camino a pie calculable hasta él. Confirma dónde está en Voyager.'};
 const get=dependencies.route||((a,b,t)=>drive(engine,a,b,t)), t=spec.when+(origin.walk||0)*60000;
 if(!engine?.z||!engine?.parking)return {error:'No se pudo confirmar el motor de restricciones y aparcamiento.'};
 const candidates=opts(engine,spec.b,t,p.stay), future=opts(engine,spec.b,t+20*60000,p.stay);
 const C=[...candidates,...future.filter(o=>!candidates.some(x=>same(x,o)))].sort((a,b)=>a.d-b.d).slice(0,5);
 const L=[], E=engine.editor||window.VoyagerParkingEditor, A=engine.parking;
 async function evaluate(a){
   if(!valid(a))return;
   const street=a.tipo==='calle-estimada',w=a.wlk||spec.walk?.(a);
   if(!Number.isFinite(w?.meters)||!Number.isFinite(w?.minutes))return;
   const r=await get(origin.point,a,t);if(!r)return;
   const h=checked(engine,r,t);if(!h||h.some(x=>x.bites))return;
   // The routing API can snap to a road quite far away from its requested point.
   const end=r.pts?.at(-1);if(end&&d({lat:end[0],lon:end[1]},a)>65)return;
   const floor=Math.max(1,Math.ceil(r.dur*1.15/60)), arrival=t+floor*60000, range=street?[0,8]:search(a), latest=arrival+range[1]*60000;
   let parking=null;
   try{
     if(engine.z.at(a.lat,a.lon,arrival).some(h=>h.bites)||engine.z.at(a.lat,a.lon,latest).some(h=>h.bites))return;
     if(E?.bloqueadoEn({...a,name:a.n},arrival,p.stay)||E?.bloqueadoEn({...a,name:a.n},latest,p.stay))return;
     if(street){
       if(A.avisos(a.lat,a.lon,arrival,p.stay).length||A.avisos(a.lat,a.lon,latest,p.stay).length||A.zonaEn(a.lat,a.lon))return;
       // Only an explicitly free street is free; unmapped tariff stays unknown.
       if(a.fee===false)parking=0;
     }else{
       const o1=opts(engine,spec.b,arrival,p.stay).find(x=>same(x,a)), o2=opts(engine,spec.b,latest,p.stay).find(x=>same(x,a));
       if(!o1||!o2)return;
       parking=Number.isFinite(o1.eur)&&Number.isFinite(o2.eur)?Math.max(o1.eur,o2.eur):null;
     }
   }catch{return;}
   const fuel=fuelProfile(db), fuelCost=r.total/1000*fuel.rate;
   L.push({name:street?'Buscar en '+a.n+' (estimado)':a.tipo==='zona'?a.n+' · '+(a.calle||'calle'):a.n,street,remote:w.minutes>8,originKind:origin.kind,originApprox:origin.approx,preWalk:origin.walk,preMeters:origin.meters,drive:floor,search:range,walk:w.minutes,meters:w.meters,km:r.total,fuel:fuelCost,fuelSource:fuel.source,allCost:Number.isFinite(fuel.allRate)&&parking!=null?r.total/1000*fuel.allRate+parking:null,parking,cost:parking==null?null:parking+fuelCost,low:floor+range[0]+w.minutes+origin.walk,high:floor+range[1]+w.minutes+origin.walk,rev:engine.rev,parkingRev:engine.parkingRev});
 }
 // Evaluate close catalogue candidates (including the hospital interior) first.
 for(const a of C) {try{await evaluate(a);}catch{}}
 // With only distant parking (or none), check nearby streets in the same barrio.
 // The existing street model knows possible search streets, NOT free spaces.
 if(!L.some(x=>x.walk<=6)){
   const streets=await nearbyStreets(engine,spec,t,p.stay);
   for(const a of streets){try{await evaluate(a);}catch{}}
 }
 if(!L.length)return {error:'Sin itinerario en coche con acceso y aparcamiento comprobables. Abre Voyager para explorar alternativas.'};
 L.sort((a,b)=>(a.low+a.high)-(b.low+b.high)||(a.cost??1e9)-(b.cost??1e9));return L[0];
}
function recommendation(bus,car,pie,spec){
 if(pie&&(!bus||bus.late||pie.minutes<=bus.time)&&(!car||car.error||pie.minutes<=car.high+5))return 'A pie: '+min(pie.minutes)+' y 0 €. Evitas sacar el coche.';
 if(!bus){return pie?'A pie evitas sacar el coche.':'No hay una opción de autobús comprobada para esta hora.';}
 if(bus.late)return 'El autobús no llega dentro de tu margen: revisa otra salida.';
 if(!car||car.error)return 'El autobús es una opción disponible sin sacar el coche.';
 const diff=bus.time-car.high, delta=car.cost==null?null:car.cost-bus.cost;
 const text=diff<=10?'El bus evita sacar el coche'+(diff>0?' y tarda unos '+min(diff)+' más que el extremo alto de la estimación del coche':' con tiempos comparables o mejores')+'.': 'El coche puede ahorrar tiempo en esta estimación, pero el bus evita buscar aparcamiento.';
 return text+(delta==null?'':delta>.05?' Con el bus ahorras aproximadamente '+money(delta)+' de gasto directo.':delta<-.05?' El bus cuesta aproximadamente '+money(-delta)+' más de gasto directo, sin incluir desgaste ni costes fijos del coche.':' Gasto directo parecido.');
}
const modeIcons={bikebus:'<svg width="24" height="18" viewBox="0 0 32 24" fill="none" aria-hidden="true"><g stroke="#226b63" stroke-width="1.5"><circle cx="4" cy="16" r="3.2"/><circle cx="14" cy="16" r="3.2"/><path d="M4 16l3-7 4 7H4m3-7h4l3 7"/></g><rect x="19" y="5" width="12" height="14" rx="2" fill="#087ac0"/><rect x="21" y="7" width="8" height="6" rx="1" fill="#eaf7ff"/><circle cx="22" cy="16" r="1.2" fill="white"/><circle cx="28" cy="16" r="1.2" fill="white"/></svg>',bike:'<svg width="20" height="18" viewBox="0 0 28 24" fill="none" stroke="#226b63" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="17" r="4.3"/><circle cx="22" cy="17" r="4.3"/><path d="M6 17l5-9 5 9H6m5-9h7l4 9m-6 0 3-11h-3M8 8h5"/></svg>',
 bus:'<svg width="20" height="18" viewBox="0 0 28 24" aria-hidden="true"><path d="M5 4Q5 2 8 2h12q3 0 3 2v15H5z" fill="#087ac0"/><rect x="7.5" y="4.5" width="13" height="7.5" rx="1.4" fill="#eaf7ff"/><path d="M14 4.5v7.5" stroke="#087ac0" stroke-width=".8"/><rect x="7" y="13.8" width="14" height="2.2" rx=".7" fill="#116299"/><circle cx="8.5" cy="17" r="1.2" fill="#f3f8ff"/><circle cx="19.5" cy="17" r="1.2" fill="#f3f8ff"/><rect x="7" y="19" width="4" height="3" rx="1" fill="#22364a"/><rect x="17" y="19" width="4" height="3" rx="1" fill="#22364a"/></svg>',
 car:'<svg width="22" height="18" viewBox="0 0 36 24" aria-hidden="true"><path d="M2 17v-6l1-5Q3 4 6 4h18l5 5.5 4 1.8 1.3 4.8-1 2H31a4 4 0 0 0-7.5 0H12a4 4 0 0 0-7.5 0H3z" fill="#545d72"/><path d="M5.5 6h7v5H5zm8.3 0h7v5h-7zm8.3 0h1.7l4.8 5h-6.5z" fill="#dbe9f5"/><path d="M4 13h25" stroke="#9299a6" stroke-width="1"/><path d="M31 12h2" stroke="#fff4b7" stroke-width="1.2"/><circle cx="8.2" cy="18.2" r="3" fill="#293340"/><circle cx="27.3" cy="18.2" r="3" fill="#293340"/><circle cx="8.2" cy="18.2" r="1.3" fill="#b9c3cf"/><circle cx="27.3" cy="18.2" r="1.3" fill="#b9c3cf"/></svg>',
 walk:'<svg width="20" height="18" viewBox="0 0 24 24" fill="#168149" aria-hidden="true"><circle cx="13.2" cy="3.3" r="2.3"/><path d="M12 6.2q2.2-.5 3.1 1.3l2.2 4.1 3-1.5 1.1 2.2-4.9 2.5-2.1-3.1-1 4.1 4.4 5.4-2.1 1.6-5.2-6.2-4.1 5.8-2.3-1.3 5.1-8 1-4-2.8 1.8-1.7 3.2-2.2-1.1 2.2-4.4z"/></svg>'
};
function miniRow(mode,label,available=true){const colors={bus:['#174b76','#e4f2ff'],car:['#5c4167','#f4eafa'],walk:['#22583c','#e6f5e8'],bike:['#226b63','#d9f3f0'],bikebus:['#195b5e','#dff0f4']}[mode];const style='display:flex;gap:6px;align-items:center;margin:3px 0;padding:4px 7px;border-radius:6px;color:'+colors[0]+';background:'+colors[1]+';font-weight:650;text-align:left;width:100%;font-size:13px;border:0;';const action={bus:'bus',car:'handoff',walk:'walk',bike:'bici',bikebus:'bikebus'}[mode],name={bus:'Ver opciones de autobús',car:'Abrir ruta en coche en Voyager',walk:'Abrir ruta andando en Apple Maps',bike:'Calcular ruta en Bici',bikebus:'Calcular combinación bicicleta y autobús en Bici'}[mode];return '<button type="button" data-cmp="'+action+'" aria-label="'+name+'" title="'+name+'" style="'+style+'min-height:32px;"'+(available?'':' disabled')+'>'+modeIcons[mode]+'<span style="flex:1">'+esc(label)+'</span><span aria-hidden="true">'+(mode==='bus'?'›':'↗')+'</span></button>';}
function miniRecommendation(bus,car,pie,spec){if(pie&&(!bus||bus.late||pie.minutes<=bus.time)&&(!car||car.error||pie.minutes<=car.high+5))return 'A pie: '+min(pie.minutes)+' · 0 €. Evitas sacar el coche.';if(!bus||bus.late)return '';if(!car||car.error)return 'El bus evita sacar el coche.';const d=car.cost==null?null:car.cost-bus.cost;if(d!=null&&d>.05)return 'Bus: ahorras ~'+money(d)+'.';return 'Con el bus evitas buscar plaza.';}
let pending='', timer=null, desired=null;const results=new Map();
function key(spec,p){return spec?[spec.a?.lat.toFixed(5),spec.a?.lon.toFixed(5),spec.b?.lat.toFixed(5),spec.b?.lon.toFixed(5),Math.floor(spec.when/600000),p.stay,liveCarOrigin(spec)?[carStartMode(),parkedFingerprint(read('voyager.v1',{})),!!spec.driving].join(':'):'planned'].join('|'):'';}
function cached(k){const x=results.get(k);return x && Date.now()-x.t<(x.car.error?90000:300000)?x.car:null;}
function enqueue(spec,p,repaint,force=false){
 const k=key(spec,p);if(!k||!repaint)return;if(force)results.delete(k);if(cached(k)||pending===k)return;
 if(desired?.k===k)return;
 desired={k,spec,p,repaint};clearTimeout(timer);if(!pending)timer=setTimeout(run,500);
}
async function run(){
 timer=null;if(pending||!desired)return;const job=desired;desired=null;
 if(cached(job.k))return;pending=job.k;let car;
 try{car=await estimateCar(job.spec,job.p);}catch{car={error:'No se pudo consultar Voyager o el motor de rutas. No hay un supuesto de coche seguro.'};}
 results.set(job.k,{t:Date.now(),car});while(results.size>8)results.delete(results.keys().next().value);
 pending='';job.repaint();if(desired&&!timer)timer=setTimeout(run,500);
}
let bikeModule=null;const bikeResults=new Map();
function bikeLabel(spec,repaint){if(!valid(spec?.a)||!valid(spec?.b))return 'Bici · calcular ruta';const k=[spec.a.lat,spec.a.lon,spec.b.lat,spec.b.lon].map(n=>n.toFixed(5)).join(','),old=bikeResults.get(k);if(old&&Date.now()-old.t<120000)return old.r?'Bici · '+min(old.r.minutes)+' (estimación)':'Bici · calcular ruta';if(!repaint)return 'Bici · calcular ruta';bikeResults.set(k,{t:Date.now(),r:null});while(bikeResults.size>8)bikeResults.delete(bikeResults.keys().next().value);(bikeModule ||= import(BICI+'comparador-bici.mjs').catch(()=>null)).then(M=>M?.estimateBike(spec.a,spec.b)).then(r=>{bikeResults.set(k,{t:Date.now(),r});if(r)repaint();}).catch(()=>{});return 'Bici · calcular ruta';}
export function render(spec,repaint){
 if(!spec)return '';
 const p=pref(),k=key(spec,p),bus=busFacts(spec,p),Car=cached(k);if(!Car)enqueue(spec,p,repaint);const load=!Car;
 const opts=Object.entries({ordinary:'Billete ordinario (1,30 €)',bono:'Bono ordinario (0,70 €)',joven:'Bono joven (0,30 €)',monthly:'Abono mensual ya pagado (0 € marginal)'}).map(([v,n])=>'<option value="'+v+'"'+(p.fare===v?' selected':'')+'>'+n+'</option>').join('');
 const B=bus?'<div style="padding:10px 0"><b>Bus · '+min(bus.time)+' · '+money(bus.cost)+'</b><p class="s">'+km(bus.walk)+' a pie'+(bus.wait>=1?' · espera '+min(bus.wait):'')+(bus.worst!=null?' · mal día '+min(bus.worst):'')+'</p></div>':'<p class="s">Sin ruta de bus para esta hora.</p>';
 const initial=Car?.originKind==='parked'?'Hasta el coche '+min(Car.preWalk)+' ('+km(Car.preMeters)+')'+(Car.originApprox?' aprox.':'')+' · ':Car?.originKind==='unknown'?'Hasta el coche 3 min (estimado; ubicación no disponible) · ':'';
 const W=spec.pie?'<div style="padding:8px 0"><b>A pie · '+min(spec.pie.minutes)+' · 0 €</b><p class="s">'+km(spec.pie.meters)+'</p></div>':'';
 let C=Car?(Car.error?'<div class="cons n"><b>Coche sin estimación validada</b>'+esc(Car.error)+'</div>':'<div style="padding:10px 0"><b>Coche · '+min(Car.low)+'–'+min(Car.high)+(Car.originKind==='unknown'?' aprox.':'')+(Car.remote?' vía parking lejano':Car.street&&Car.originKind!=='unknown'?' aprox.':'')+' · '+(Car.cost==null?money(Car.fuel)+' de gasóleo + parking sin confirmar':money(Car.cost))+'</b><p class="s">'+esc(Car.name)+(Car.remote?' (aparcamiento alejado)':'')+' · '+km(Car.km)+' de conducción</p><p class="s">'+initial+'Conducir '+min(Car.drive)+' · buscar plaza '+min(Car.search[0])+'–'+min(Car.search[1])+' · caminar '+min(Car.walk)+' ('+km(Car.meters)+')</p><p class="s">Gasóleo '+money(Car.fuel)+' ('+esc(Car.fuelSource)+'); aparcamiento '+money(Car.parking)+' para '+p.stay+' min. Disponibilidad no comprobada; sin tráfico vivo. '+(Car.street?'Estimación de búsqueda en calles del circuito de Voyager, no una plaza confirmada. La señal manda. ':'')+' Para una ruta planificada se supone el coche en el origen; en viajes inmediatos se usa el último aparcamiento guardado o, si no está disponible, se suman 3 min estimados. '+(Car.allCost!=null?'Coste total imputado por Voyager (también incluye costes fijos): '+money(Car.allCost)+'. ':'')+'Cobertura de restricciones parcial: '+esc(Car.rev||'fecha no disponible')+'; catálogo parking '+esc(Car.parkingRev||'fecha no disponible')+'.</p></div>'):'';
 return '<section class="cons n" style="margin-top:10px;padding:10px 12px">'+miniRow('bus',bus?'Bus · '+min(bus.time)+' · '+money(bus.cost):'Bus · sin opción a esta hora',!!bus)+miniRow('car',Car?(Car.error?'Coche · sin estimación validada':'Coche · '+min(Car.low)+'–'+min(Car.high)+(Car.originKind==='unknown'?' aprox.':'')+(Car.remote?' vía parking lejano':Car.street&&Car.originKind!=='unknown'?' aprox.':'')+' · '+(Car.cost==null?money(Car.fuel)+' + parking sin confirmar':money(Car.cost))):'Coche · calculando…')+miniRow('walk',spec.pie?'Andando · '+min(spec.pie.minutes)+' · 0 €':'Andando · sin estimación · 0 €')+miniRow('bike',bikeLabel(spec,repaint))+miniRow('bikebus','Bici + bus · calcular combinación')+''+(spec.walkAlert||'')+'<details style="margin-top:7px"><summary>Desglose</summary>'+'<label class="s" style="display:block;margin:8px 0">Tarifa de bus<select class="campo" data-cmp-pref="fare" style="width:100%">'+opts+'</select></label><label class="s" style="display:block;margin:8px 0">Tiempo que estarás aparcado<select class="campo" data-cmp-pref="stay" style="width:100%">'+[30,60,120,240].map(v=>'<option value="'+v+'"'+(v===p.stay?' selected':'')+'>'+v+' min</option>').join('')+'</select></label>'+
 (liveCarOrigin(spec)?'<label class="s" style="display:block;margin:8px 0">Salida en coche<select class="campo" data-cmp-pref="carStart" style="width:100%"><option value="auto"'+(carStartMode()==='auto'?' selected':'')+'>Último aparcamiento de Voyager</option><option value="here"'+(carStartMode()==='here'?' selected':'')+'>Tengo el coche aquí (15 min)</option></select></label>':'')+'<button class="bt k" data-cmp="calc"'+(load?' disabled':'')+'>'+ (load?'Consultando Voyager…':'Recalcular coche')+'</button>'+C+
 '<p class="s">Comparación de ida. Para el coche se consultan únicamente las coordenadas del trayecto al servicio público de rutas; no se comparten tus destinos guardados. Las tarifas se pueden cambiar. <a href="https://avila.avanzagrupo.com/tarifas" target="_blank" rel="noopener">Tarifas publicadas por Avanza</a>.</p></details></section>';
}
export function walkingURL(spec){if(!valid(spec?.a)||!valid(spec?.b)||Math.abs(spec.a.lat)>90||Math.abs(spec.a.lon)>180||Math.abs(spec.b.lat)>90||Math.abs(spec.b.lon)>180)return null;return 'https://maps.apple.com/?saddr='+spec.a.lat.toFixed(7)+','+spec.a.lon.toFixed(7)+'&daddr='+spec.b.lat.toFixed(7)+','+spec.b.lon.toFixed(7)+'&dirflg=w';}
export function click(ev,spec,repaint,selectBus){const bus=ev.target.closest?.('[data-cmp="bus"]');if(bus){if(spec?.bus)selectBus?.(spec.bus);return true;}const walk=ev.target.closest?.('[data-cmp="walk"]');if(walk){const url=walkingURL(spec);if(url)location.assign(url);return true;}const combined=ev.target.closest?.('[data-cmp="bikebus"]');if(combined){if(!sendHandoff({...spec,to:'bici',mode:'bikebus'}))combined.textContent='No se pudo transferir. Abre Bici manualmente.';return true;}const bici=ev.target.closest?.('[data-cmp="bici"]');if(bici){if(!sendHandoff({...spec,to:'bici'}))bici.textContent='No se pudo transferir. Abre Bici manualmente.';return true;}const out=ev.target.closest?.('[data-cmp="handoff"]');if(out){if(!sendHandoff(spec))out.textContent='No se pudo transferir. Abre Voyager manualmente.';return true;}const b=ev.target.closest?.('[data-cmp="calc"]');if(!b)return false;if(spec){enqueue(spec,pref(),repaint,true);repaint();}return true;}
export function change(ev,repaint){const f=ev.target.dataset?.cmpPref;if(!f)return false;const p=pref(),v=ev.target.value;if(f==='carStart'){setCarStartMode(v);repaint();return true;}if(f==='fare'&&Object.hasOwn(FARES,v))p.fare=v;else if(f==='stay'&&[30,60,120,240].includes(+v))p.stay=+v;savePref(p);repaint();return true;}
export const _test={parseRoute,drive,engines,opts,search,recommendation,key};
