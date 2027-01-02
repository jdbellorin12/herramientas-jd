import {normalStreet} from './incidencias-bici.mjs';
// OSM/Ávilabus offline cycle routing. All coordinates remain on-device.
// Route geometry is a previsualization until field validation; never extends a
// path with a straight-line connector through unmapped ground.
import { preference, speedEstimate } from './aprendizaje.mjs';
const R=6371008.8, rad=Math.PI/180, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const rounded=(x,d=1)=>Number(x.toFixed(d));
const asPoint=p=>Array.isArray(p)?p:[p?.lat,p?.lon??p?.lng];
const validPoint=p=>p&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const point=(g,i)=>[g.nodes[i][0]/1e7,g.nodes[i][1]/1e7];
const meters=(a,b)=>Math.hypot((b[0]-a[0])*rad*R,(b[1]-a[1])*rad*R*Math.cos((a[0]+b[0])*rad/2));
const pos=(x,y,t)=>[x[0]+(y[0]-x[0])*t,x[1]+(y[1]-x[1])*t];
const dirAlias=d=>d==='ab'||d==='forward'?'forward':d==='ba'||d==='reverse'?'reverse':d;
const edgeId=(nodes,ways,e)=>ways[e[2]][0]+':'+nodes[e[0]][3]+':'+nodes[e[1]][3];
function majorAvenue(w){
  const name=norm(w[1]);
  // These two corridors have explicit stronger personal rules.
  if(name==='paseo de don carmelo'||name==='calle de la sierpe')return false;
  return /^avenida\b/.test(name)||name==='calle de los hornos caleros'||['trunk','trunk_link','primary','primary_link','secondary','secondary_link'].includes(w[2]);
}
function localAvenueGrades(g){
  const result=new Map(),chains=new Map();
  g.edges.forEach((e,i)=>{if(!majorAvenue(g.ways[e[2]]))return;if(!chains.has(e[2]))chains.set(e[2],[]);const list=chains.get(e[2]);let last=list.at(-1);if(!last||g.edges[last.at(-1)][1]!==e[0]){last=[];list.push(last);}last.push(i);});
  for(const list of [...chains.values()].flat()){
    const first=g.edges[list[0]],samples=[[0,g.nodes[first[0]][2]]];let x=0;
    for(const i of list){const e=g.edges[i];x+=e[3]/10;samples.push([x,g.nodes[e[1]][2]]);}
    const hAt=d=>{let k=0;while(k+1<samples.length&&samples[k+1][0]<d)k++;if(k+1>=samples.length)return samples[k][1];const [a,h]=samples[k],[b,t]=samples[k+1];return h==null||t==null?null:h+(t-h)*clamp((d-a)/Math.max(b-a,.01),0,1);};
    for(let k=0;k<list.length;k++){
      const mid=(samples[k][0]+samples[k+1][0])/2,lo=Math.max(0,mid-30),hi=Math.min(x,mid+30),h0=hAt(lo),h1=hAt(hi);
      if(h0!=null&&h1!=null&&hi-lo>1)result.set(list[k],(h1-h0)/10/(hi-lo));
    }
  }
  return result;
}
const RAIL_WAY=578439401,RAIL_CROSS=1368050125,CONFIRM_MS=2*60*60*1000;
// Public OSM node ids and path ids: actual continuous Adaja/Soto corridor.
// The listed conditional footways have no explicit bicycle=yes or bicycle=no
// in this snapshot. No automatic permission to ride is inferred.
const RIVER_NODES=[2501446412,7366516793,3661003286,649167573];
const RIVER_CONDITIONAL=new Set([242687664,960684976,787922020,366693066,326514457,1304106553,326514456,1304106555,1304106556,1304106554,361644467]);
const RIVER_WAYS=new Set([...RIVER_CONDITIONAL,242687661,450280919,361644473,50906817,194108129,194108128,750613196]);
const NORTH_RIVER_PRIORITY=new Set([...RIVER_WAYS,'manual:carril-norte-comun','manual:carril-norte-subida','manual:carril-norte-bajada','manual:carril-norte-paso-ciclista','manual:carril-sur-mancebo',1343828901,1360431055,1417078171,1417078174,1417078175,1588443296,325315321,801980359,801980358,450025418,305251312]);
const PARK_WAYS=new Set([155737106,1450875169,1450875171,46760325,46760328]);
const PARK_CONDITIONAL=new Set([155737106,1450875169,46760325,46760328,727697303,162620104,1214403835]);
const PARK_RAMP_WAY='manual:old-bus-station-ramp';
const PARK_RAMP_DRAWN=[[40.65717823,-4.68926732],[40.65724494,-4.68918309],[40.65727663,-4.68909886],[40.65730832,-4.68901463],[40.65733501,-4.68893040],[40.65738004,-4.68884617],[40.65741757,-4.68876194]];
const PARK_RAMP_START='manual:old-bus-station-ramp:start';
const PARK_REQUIRED=[627672150,3535345634,1680942355,14396230725,1680942362,1680942367,597614846,1744808200,1680942374];
const roadName=(w,e)=>w[0]===RAIL_WAY?'Camino paralelo a las vías':w[0]===787922020?'Senda del Adaja':w[0]===1304106556?'Paso inferior de la carretera de Toledo':w[1]||((w[4]&2)?'Paso de peatones':e[5]?'Sendero/parque':'Vía sin nombre');
// Approximate geometric solar elevation in Ávila (UTC, no fixed winter/summer clocks).
export function misticaNight(time=Date.now()){
  const elev=t=>{const d=new Date(t),y=d.getUTCFullYear(),day=Math.floor((t-Date.UTC(y,0,1))/86400000)+1,minute=d.getUTCHours()*60+d.getUTCMinutes()+d.getUTCSeconds()/60,gamma=2*Math.PI/365*(day-1+(minute/60-12)/24),eq=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma)),dec=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma),ha=(minute+eq-4.70*4-720)/4*rad;return Math.asin(Math.sin(40.664*rad)*Math.sin(dec)+Math.cos(40.664*rad)*Math.cos(dec)*Math.cos(ha))/rad;};
  return !Number.isFinite(time)||elev(time)<-.833||elev(time+30*60000)<-.833;
}
function validConfirmation(c,options={}){
  const now=Date.now(),when=Number.isFinite(options.time)?Math.max(now,options.time):now;
  return c?.permission===true&&c?.available===true&&Number.isFinite(c.confirmedAt)&&c.confirmedAt<=now+1000&&when-c.confirmedAt>=-1000&&when-c.confirmedAt<=CONFIRM_MS;
}
const facilityCalendar=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});let facilityMinuteKey=null,facilityMinute=0;
export function mechanicalScheduleOpen(id,time=Date.now()){
  if(id==='antigua'||id==='ajates')return true;if(id!=='crv'||!Number.isFinite(time))return false;
  const key=Math.floor(time/60000);if(key!==facilityMinuteKey){const parts=facilityCalendar.formatToParts(new Date(time));facilityMinute=Number(parts.find(p=>p.type==='hour')?.value)*60+Number(parts.find(p=>p.type==='minute')?.value);facilityMinuteKey=key;}
  return facilityMinute>=540&&facilityMinute<1320;
}
function mechanicalOpen(id,options){
  const c=options.mechanical?.[id],time=Number.isFinite(options.time)?options.time:Date.now(),explicitPreview=c?.simulated===true&&!c?.habitual;
  return (explicitPreview||mechanicalScheduleOpen(id,time))&&(c?.habitual?c.simulated===true&&c.permission===true&&c.available===true:validConfirmation(c,options))&&(c.direction??'up')==='up'&&(id!=='ajates'||c.fullConnection===true);
}
function respectsMechanicalSchedule(route,options){let sec=0;const start=Number.isFinite(options.time)?options.time:Date.now();for(const s of route?.segments||[]){const c=options.mechanical?.[s.mechanicalId];if(s.mechanicalId&&!(c?.simulated===true&&!c?.habitual)&&(!mechanicalScheduleOpen(s.mechanicalId,start+1000*sec)||!mechanicalScheduleOpen(s.mechanicalId,start+1000*(sec+s.sec))))return false;sec+=s.sec||0;}return true;}

const candidates=(g,p,e)=>{
  const a=point(g,e[0]),b=point(g,e[1]),m=rad*R,c=m*Math.cos(p[0]*rad);
  const x=(b[1]-a[1])*c,y=(b[0]-a[0])*m,px=(p[1]-a[1])*c,py=(p[0]-a[0])*m;
  const t=clamp((px*x+py*y)/Math.max(x*x+y*y,1e-12),0,1),q=pos(a,b,t);
  return {t,q,d:meters(p,q)};
};
export function prepararGrafo(raw){
  if(raw?.adj&&raw?.byId)return raw;
  if(raw?.v!==1||!Array.isArray(raw.nodes)||!Array.isArray(raw.edges)||!Array.isArray(raw.ways)||!Array.isArray(raw.turns))throw Error('Grafo ciclista inválido');
  // Conditional facilities are distinct directed edges: no snapping or
  // mounting anywhere midway, no riding. Their *mapped corridor* comes
  // from Ávilabus esc plus connected OSM ways, not a straight-line shortcut.
  const g={...raw,nodes:raw.nodes.slice(),ways:raw.ways.slice(),edges:raw.edges.slice(),byId:new Map(),turnAt:new Map()};
  const nodeById=new Map(g.nodes.map((n,i)=>[n[3],i]));
  for(const c of raw.mechanicalCandidates||[]){
    if(!c.routingAvailable||!c.directions?.includes('up')||!Array.isArray(c.coords)||c.coords.length<2||!c.coords.every(validPoint)||!Number.isFinite(c.ascenso))continue;
    const first=nodeById.get(c.osmNodes?.[0]),last=nodeById.get(c.osmNodes?.at(-1));
    if(first==null||last==null||first===last||meters(point(g,first),c.coords[0])>1||meters(point(g,last),c.coords.at(-1))>1)continue;
    const len=c.coords.slice(1).map((p,i)=>meters(c.coords[i],p)),total=len.reduce((a,b)=>a+b,0);if(total<1||len.some(x=>x<.1))continue;
    const ids=[first],h0=g.nodes[first][2],h1=g.nodes[last][2];let acc=0;
    for(let i=1;i<c.coords.length-1;i++){
      acc+=len[i-1];const p=c.coords[i];ids.push(g.nodes.length);g.nodes.push([Math.round(p[0]*1e7),Math.round(p[1]*1e7),h0==null||h1==null?null:Math.round(h0+(h1-h0)*acc/total),'mechanical:'+c.id+':'+i]);
    }
    ids.push(last);const wi=g.ways.length;g.ways.push(['mechanical:'+c.id,c.name,'mechanical',10,32,'']);
    len.forEach((m,k)=>g.edges.push([ids[k],ids[k+1],wi,Math.round(m*10),4,0,c.id,c.ascenso*m/total,k===0]));
  }
  // Local user-drawn ramp, not an OSM-surveyed connection. Snap only to the
  // specified sidewalk/camino, never the nearby trunk or private service road.
  // The trace is an approximate hypothesis shown as walking with the bicycle.
  const rampWestA=nodeById.get(6831847298),rampWestB=nodeById.get(6831847297),rampEast=nodeById.get(11251680970);
  const rampSidewalk=g.edges.find(e=>e[0]===rampWestA&&e[1]===rampWestB&&g.ways[e[2]][0]===729207766&&(e[4]&12)===12);
  if(rampSidewalk&&rampEast!=null){
    const west=candidates(g,PARK_RAMP_DRAWN[0],rampSidewalk),east=point(g,rampEast),eastD=meters(east,PARK_RAMP_DRAWN.at(-1));
    if(west.t>.01&&west.t<.99&&west.d<6&&eastD<3){
      const westH=Math.round(g.nodes[rampWestA][2]+(g.nodes[rampWestB][2]-g.nodes[rampWestA][2])*west.t),start=g.nodes.length;
      g.nodes.push([Math.round(west.q[0]*1e7),Math.round(west.q[1]*1e7),westH,PARK_RAMP_START]);
      // Preserve the original sidewalk edge/ID. The split adds access only to
      // its explicitly pedestrian geometry; no other raw edge changes.
      g.edges.push([rampWestA,start,rampSidewalk[2],Math.round(rampSidewalk[3]*west.t),12,rampSidewalk[5]],[start,rampWestB,rampSidewalk[2],Math.round(rampSidewalk[3]*(1-west.t)),12,rampSidewalk[5]]);
      const points=[point(g,start),...PARK_RAMP_DRAWN.slice(1,-1),east],len=points.slice(1).map((p,i)=>meters(points[i],p)),total=len.reduce((a,b)=>a+b,0),ids=[start];
      let acc=0;for(let i=1;i<points.length-1;i++){acc+=len[i-1];const p=points[i];ids.push(g.nodes.length);g.nodes.push([Math.round(p[0]*1e7),Math.round(p[1]*1e7),null,PARK_RAMP_WAY+':'+i]);}
      ids.push(rampEast);const wi=g.ways.length;g.ways.push([PARK_RAMP_WAY,'Rampa exterior antigua estación (trazo local aproximado)','footway',10,0,'']);
      len.forEach((m,k)=>g.edges.push([ids[k],ids[k+1],wi,Math.round(m*10),12,1]));
      g.parkRampCandidate={id:PARK_RAMP_WAY,name:'Rampa de la antigua estación de autobuses',coords:points,drawnCoords:PARK_RAMP_DRAWN,snapM:[rounded(west.d),rounded(eastD)],wayFrom:729207766,wayTo:1214403835,distanceM:rounded(total),verified:false,source:'Trazado manual local; enlaces aproximados a la acera y camino OSM, verificar continuidad/señalización sobre el terreno'};
    }
  }
  g.adj=Array.from({length:g.nodes.length},()=>[]);
  g.edges.forEach((v,i)=>{
    const [a,b,w,dm,mask]=v;
    if(!g.nodes[a]||!g.nodes[b]||!g.ways[w]||!(dm>0)||!(mask>0))return;
    g.byId.set(edgeId(g.nodes,g.ways,v),i);
    g.adj[a].push({i,v:b,forward:true,frac:1});
    g.adj[b].push({i,v:a,forward:false,frac:1});
  });
  for(const r of g.turns){const k=r[0]+':'+r[1];if(!g.turnAt.has(k))g.turnAt.set(k,[]);g.turnAt.get(k).push(r);}
  g.wayKinds=new Map(g.ways.map(w=>[w[0],w[2]]));
  g.avenueGrades=localAvenueGrades(g);
  return g;
}
export async function cargarGrafo(url='./grafo-bici.json'){
  if(typeof url==='object')return prepararGrafo(url);
  const r=await fetch(url);if(!r.ok)throw Error('No se pudo cargar el mapa ciclista');
  return prepararGrafo(await r.json());
}
function ruleIndex(rules){
  const map=new Map();
  for(const r of Array.isArray(rules)?rules:[]){
    if(!r||!['avoid','prefer','walk'].includes(r.preference))continue;
    const d=dirAlias(r.direction||'both');if(!['forward','reverse','both','ambos'].includes(d))continue;
    map.set(String(r.edgeId)+'#'+(d==='ambos'?'both':d),r.preference);
  }
  return map;
}
function ruleFor(map,id,forward){return map.get(id+'#'+(forward?'forward':'reverse'))??map.get(id+'#both');}
function capabilities(g,i,forward,rules,options={}){
  const e=g.edges[i],w=g.ways[e[2]],id=edgeId(g.nodes,g.ways,e),n=norm(w[1]);
  const manual=ruleFor(rules,id,forward);
  let ride=!!(e[4]&(forward?1:2)),walk=!!(e[4]&(forward?4:8));
  const n403Mask=g.n403Burgohondo?.allowed?.[`${w[0]}:${g.nodes[e[0]][3]}:${g.nodes[e[1]][3]}`];if(n403Mask!==undefined)ride=options.preferN403Road===true&&Boolean(n403Mask&(forward?1:2));
  if(g.southCorridor?.provisionalWest?.wayIds?.includes(w[0])&&(options.previewSouthWest!==true||['avenida de juan pablo ii','carretera de burgohondo'].some(n=>['walk','blocked'].includes(options._temporaryRoads?.get(normalStreet(n)))))){ride=false;walk=false;}
  if(e[6]){ride=false;walk=walk&&forward&&mechanicalOpen(e[6],options);}
  if(w[0]===PARK_RAMP_WAY){ride=false;walk=walk&&(forward||options._parkRampReverse===true)&&options._parkRampActive===true&&validConfirmation(options.parkRampPermission,options);}
  // The mapped footway has no explicit bicycle authorization. A user can
  // confirm actual signage on-site for this exact path; never extend that
  // confirmation to another footway or to the zebra crossing.
  if(g.stationRail?.ridePermission==='unverified'&&w[0]===RAIL_WAY&&walk&&validConfirmation(options.stationRailPermission,options))ride=true;
  if((options._riverActive===true||options.preferNorthRiver===true)&&RIVER_CONDITIONAL.has(w[0])&&walk&&(g.riverConditionalEdges?.[id]&(forward?1:2))&&validConfirmation(options.riverCorridorPermission,options))ride=true;
  if(options._parkActive===true&&PARK_CONDITIONAL.has(w[0])&&walk&&(g.parkConditionalEdges?.[id]&(forward?1:2))&&validConfirmation(options.parkCorridorPermission,options))ride=true;
  const rastroConditional=g.rastroCorridor?.way===w[0]&&options.rastroPermission===true&&walk&&w[2]==='pedestrian';if(rastroConditional)ride=true;
  const alcazarConditional=options.murallaPedestrianPermission===true&&g.alcazarPassage?.conditionalWays?.includes(w[0])&&walk&&w[2]==='pedestrian';if(alcazarConditional)ride=true;
  if(w[0]===RAIL_CROSS)ride=false;
  // Never create a legal passage or riding right from a user preference.
  const madridLocalDescent=options.preferMadridDescent===true&&Boolean(g.madridDescent?.allowed?.[`${w[0]}:${g.nodes[e[0]][3]}:${g.nodes[e[1]][3]}`]&(forward?1:2));if(madridLocalDescent)ride=true;
  const avGrade=g.avenueGrades?.get(i);
  const downhillMadrid=options.avenidaDownhillPreference===true&&n==='avenida de madrid'&&Number.isFinite(avGrade)&&(forward?avGrade:-avGrade)<-.012;
  const northLowerTie=forward&&w[0]===g.northCycleway?.downhill?.endConnector?.way&&g.northCycleway.downhill.endConnector.directedNodePairs?.some(([a,b])=>a===g.nodes[e[0]][3]&&b===g.nodes[e[1]][3]);
  if(manual!=='prefer'&&(n==='paseo de don carmelo'||n==='avenida de madrid'&&!downhillMadrid&&!northLowerTie&&!madridLocalDescent))ride=false;
  const a=point(g,forward?e[0]:e[1]),b=point(g,forward?e[1]:e[0]);
  if(manual!=='prefer'&&n==='calle de la sierpe'&&b[0]<a[0])ride=false;
  if(manual==='avoid'){ride=false;walk=false;}
  if(manual==='walk')ride=false;
  if(Array.isArray(options.walkWays)&&options.walkWays.includes(w[0]))ride=false;
  const puenteDirection=options.preferPuenteDescent===true&&g.puentePreference&&(w[0]===g.puentePreference.gateWay||g.puentePreference.approachWays.includes(w[0]));if(puenteDirection&&!forward)ride=false; const aaElev=g.nodes[e[0]][2],bbElev=g.nodes[e[1]][2];if(options.preferPuenteDescent===true&&n==='calle conde don ramon'&&aaElev!=null&&bbElev!=null&&(forward?bbElev-aaElev:aaElev-bbElev)/Math.max(1,e[3])>.03)ride=false;
  const temporary=options._temporaryRoads?.get(w[1]?normalStreet(w[1]):'');if(temporary==='blocked'){ride=false;walk=false;}else if(temporary==='walk')ride=false;
  return {ride,walk,manual};
}
function edgeDetails(g,i){
  const e=g.edges[i],w=g.ways[e[2]],a=point(g,e[0]),b=point(g,e[1]);
  return {id:edgeId(g.nodes,g.ways,e),edgeId:edgeId(g.nodes,g.ways,e),index:i,way:w[0],name:roadName(w,e),from:a,to:b,points:[a,b],lengthM:e[3]/10,distance:e[3]/10,distanceM:e[3]/10,grade:g.nodes[e[0]][2]==null||g.nodes[e[1]][2]==null?null:(g.nodes[e[1]][2]-g.nodes[e[0]][2])/e[3],access:{rideForward:!!(e[4]&1),rideReverse:!!(e[4]&2),walkForward:!!(e[4]&4),walkReverse:!!(e[4]&8)},surface:w[5]};
}
export function nearestEdges(graph,p,options={}){
  const g=prepararGrafo(graph),q=asPoint(p);if(!validPoint(q))return [];
  const maxM=options.maxM??75,limit=options.limit??8,a=[];
  if(!Number.isFinite(maxM)||maxM<0)return [];
  g.edges.forEach((e,i)=>{if(e[6]||g.ways[e[2]][0]===PARK_RAMP_WAY)return;const s=candidates(g,q,e);if(s.d<=maxM)a.push({...s,i});});
  return a.sort((x,y)=>x.d-y.d).slice(0,limit).map(s=>({...edgeDetails(g,s.i),snapPoint:s.q,snapDistanceM:s.d,t:s.t}));
}
function snaps(g,p,rules,maxM,options){
  const a=[];
  g.edges.forEach((e,i)=>{
    if(e[6]||g.ways[e[2]][0]===PARK_RAMP_WAY)return; // mechanical facility is boarded only at its mapped entrance
    const f=capabilities(g,i,true,rules,options),r=capabilities(g,i,false,rules,options);
    if(!(f.ride||f.walk||r.ride||r.walk))return;
    const s=candidates(g,p,e);if(s.d<=maxM)a.push({...s,i});
  });
  // Prefer the nearest valid mapped edge. Do not silently search far away and
  // connect across streets, walls or the railway; the UI exposes every snap.
  a.sort((x,y)=>x.d-y.d);
  return a.slice(0,3).filter(s=>s.d<=a[0].d+8);
}
class Heap{
  constructor(){this.a=[];}
  push(v){const a=this.a;let i=a.length;a.push(v);while(i){const p=(i-1)>>1;if(a[p].priority<=v.priority)break;a[i]=a[p];i=p;a[i]=v;}}
  pop(){const a=this.a;if(!a.length)return null;const top=a[0],last=a.pop();if(a.length){let i=0;a[0]=last;for(;;){let c=2*i+1;if(c>=a.length)break;if(c+1<a.length&&a[c+1].priority<a[c].priority)c++;if(a[c].priority>=last.priority)break;a[i]=a[c];i=c;a[i]=last;}}return top;}
}
function localGraph(g,o,d){
  const virtual=new Map(),cuts=new Map(),extra=new Map(),cutIds=new Set();
  let next=g.nodes.length;
  const virtualize=s=>{
    const e=g.edges[s.i];
    if(s.t<=1e-6)return e[0];if(s.t>=1-1e-6)return e[1];
    const list=cuts.get(s.i)||[],same=list.find(x=>Math.abs(x.t-s.t)<1e-6);if(same)return same.id;
    const ia=g.nodes[e[0]],ib=g.nodes[e[1]],height=ia[2]==null||ib[2]==null?null:ia[2]+(ib[2]-ia[2])*s.t,id=next++;
    virtual.set(id,{point:s.q,h:height});list.push({t:s.t,id});cuts.set(s.i,list);cutIds.add(s.i);return id;
  };
  const start=virtualize(o),end=virtualize(d);
  const add=(u,v,i,forward,frac)=>{if(!extra.has(u))extra.set(u,[]);extra.get(u).push({i,v,forward,frac});};
  for(const [i,list] of cuts){
    const e=g.edges[i],all=[{id:e[0],t:0},...list.sort((a,b)=>a.t-b.t),{id:e[1],t:1}];
    for(let k=1;k<all.length;k++){const a=all[k-1],b=all[k],f=b.t-a.t;if(f>1e-7){add(a.id,b.id,i,true,f);add(b.id,a.id,i,false,f);}}
  }
  return {start,end,p:i=>virtual.get(i)?.point??point(g,i),h:i=>virtual.has(i)?virtual.get(i).h:g.nodes[i][2],adj:i=>[...(g.adj[i]||[]).filter(e=>!cutIds.has(e.i)),...(extra.get(i)||[])]};
}
const PROFILE={equilibrio:{steep:12,climb:2,traffic:1},suave:{steep:22,climb:18,traffic:1.15},rapido:{steep:7,climb:1,traffic:.7}};
function canTurn(g,s,way,mode,to){
  if(mode!=='bici'||s.mode!=='bici'||s.inway<0)return true;
  const a=g.turnAt.get(s.u+':'+s.inway);if(!a)return true;
  const only=a.filter(x=>x[3].startsWith('only_'));
  if(only.length&&!only.some(x=>x[2]===way&&(x[3]!=='only_u_turn'||to===s.prev)))return false;
  for(const x of a){
    if(!x[3].startsWith('no_')||x[2]!==way)continue;
    if(x[3]==='no_u_turn'&&way===s.inway&&to!==s.prev)continue;
    return false;
  }
  return true;
}
function travel(g,L,s,e,mode,cap,options,prof){
  const raw=g.edges[e.i],w=g.ways[raw[2]],n=norm(w[1]),id=edgeId(g.nodes,g.ways,raw),a=L.p(s.u),b=L.p(e.v),round=!!(w[4]&1),isVill=round&&n==='glorieta de villeneuve sur lot';
  const ride=mode==='bici',dist=raw[3]/10*e.frac,h0=L.h(s.u),h1=L.h(e.v),dh=h0==null||h1==null?null:(h1-h0)/10,grade=dh==null?null:dh/Math.max(12,dist),gcl=clamp(grade??0,-.18,.18),up=Math.max(0,gcl),steep=Math.max(0,gcl-.025);
  // For the explicitly selected two-park itinerary, enter San Antonio
  // from its western entrance, not from its exit and then walk back.
  if(options._parkActive===true&&s.via<(options._parkEntryStage??(options._parkRampActive?8:6))&&[46760325,46760328].includes(w[0]))return null;
  if(options._parkActive===true&&s.via>=(options._parkApproachStage??5)&&s.via<(options._parkEntryStage??(options._parkRampActive?8:6))&&[1367978105,1282992164,22790075].includes(w[0]))return null;
  if(options._parkRampActive===true&&s.via===(options._parkRampStage??6)&&w[0]!==PARK_RAMP_WAY)return null;
  if(ride&&Array.isArray(options.avoidUphillWays)&&options.avoidUphillWays.includes(w[0])&&grade!=null&&grade>.012)return null;
  const hillLimited=!Number.isFinite(options.hillRadiusM)||!options._hillCenter||meters(a,options._hillCenter)<=options.hillRadiusM;
  if(ride&&hillLimited&&Number.isFinite(options.maxRideGrade)&&grade!=null&&grade>options.maxRideGrade)return null;
  if(raw[6]){
    const mechanicalId=raw[6],confirmation=options.mechanical?.[mechanicalId];
    if(ride||!e.forward||!mechanicalOpen(mechanicalId,options))return null;
    // Estimated travel/boarding time, not live speed. Mechanical climb is not
    // muscle-powered elevation, so no steepness or climb effort penalty.
    const transition=s.mode&&s.mode!==mode?22:0,sec=dist/.55+(raw[8]?25:0)+transition,rise=(raw[7]||0)*e.frac;
    const direction='forward',memoryDirection='ab';
    return {nextfer:false,cost:sec,segment:{id,edgeId:id,way:w[0],name:roadName(w,raw),from:a,to:b,points:[a,b],direction,memoryDirection,mode:'pie',distance:dist,distanceM:dist,grade:null,elevationStartM:h0==null?null:h0/10,elevationEndM:h1==null?null:h1/10,ascenso:rise,descenso:0,elevUnknown:false,accessUnverified:true,mechanicalId,mechanicalAscenso:rise,mechanicalKind:(g.mechanicalCandidates||[]).find(c=>c.id===mechanicalId)?.kind,simulated:confirmation?.simulated===true,habitualAssumption:confirmation?.habitual===true,surface:'',walkReason:'infraestructura mecánica',sec}};
  }
  if(ride&&!canTurn(g,s,raw[2],mode,e.v))return null;
  // The user's precise exception: Ferrocarril -> Villeneuve -> downhill Sierpe.
  // Never permit riding other entries/exits via that roundabout.
  if(ride&&isVill&&!s.fer)return null;
  if(ride&&s.inway>=0&&s.fer&&norm(g.ways[s.inway][1])==='glorieta de villeneuve sur lot'&&!isVill&&!(n==='calle de la sierpe'&&b[0]>a[0]))return null;
  const nextfer=ride&&(n==='calle del ferrocarril'||isVill&&s.fer);
  let speed=ride?clamp(16*(1-5*up)+Math.min(.06,Math.max(0,-gcl))*65,6,22):4;
  if(ride&&(w[4]&8))speed/=1.22;
  let memoryFactor=1,direction=e.forward?'forward':'reverse',memoryDirection=e.forward?'ab':'ba';
  const mem=options.memory;
  if(ride&&mem?.version===1&&mem.speed&&Object.keys(mem.speed).length)try{speed=speedEstimate(mem,{grade,surface:w[5],baseKmh:speed,time:options.time??Date.now()})?.kmh??speed;}catch{}
  if(mem?.version===1&&mem.edges?.[id+'#'+memoryDirection])try{memoryFactor=preference(mem,{edgeId:id,direction:memoryDirection,access:'allowed',walkAccess:'allowed',mode:ride?'ride':'walk',time:options.time??Date.now()}).factor??1;}catch{}
  const transition=s.mode&&s.mode!==mode?22:0,sec=dist/(speed/3.6);let traffic=ride?(isVill?1.1:round?4.5:n==='calle de la sierpe'?.75:n==='calle san segundo'?2.4:w[3]/10):1;
  const av=majorAvenue(w),avLocal=g.avenueGrades?.get(e.i),avGrade=av?(Number.isFinite(avLocal)?(e.forward?avLocal:-avLocal):grade):null;
  const avenidaPreference=avGrade==null?'unknown':avGrade<-.012?'downhill':avGrade>.012?'uphill':'flat';
  if(ride&&av&&options.avenidaDownhillPreference===true&&!round){
    if(avenidaPreference==='downhill')traffic=Math.max(.65,Math.min(1,traffic*.5));
    else if(avenidaPreference==='uphill')traffic*=6+clamp(avGrade,.012,.12)*50;
    else traffic*=1.8;
  }
  const ruleFactor=cap.manual==='prefer'?.55:1;
  const soften=ride?(1+steep*(options.easyWeight?Math.max(32,prof.steep):prof.steep)+(up>.045&&(options.perfil==='suave'||options.easyWeight)?(options.easyWeight?7:3)*Math.pow((up-.045)/.1,2):0))*(dh==null?1.25:1):1;
  const walkFactor=['calle arturo dupenier','calle de arturo duperier','calle teatro','calle del teatro'].includes(n)?.82:1.07;
  const cycleFactor=ride&&options.preferCycleway===true&&w[2]==='cycleway'?clamp(options.cyclewayWeight??.35,.15,.9):1;
  const greenFactor=ride&&options.preferRastro===true&&g.rastroCorridor?.way===w[0]?.72:options._parkActive===true&&PARK_WAYS.has(w[0])?.28:options.preferGreen===true&&(raw[5]||PARK_WAYS.has(w[0]))?.78:1;
  const inHillZone=!Number.isFinite(options.hillRadiusM)||!options._hillCenter||meters(a,options._hillCenter)<=options.hillRadiusM;
  const hillFactor=inHillZone&&Number.isFinite(options.hillTolerance)&&grade!=null&&up>options.hillTolerance?1+(ride?options.hillSeverity??14:(options.hillSeverity??14)*.2)*Math.pow((up-options.hillTolerance)/.08,2):1;
  const humanMode=options.humanEffortPreference===true||options.easyWeight===true,climbWeight=options.easyWeight?Math.max(26,prof.climb):humanMode?Math.max(10,prof.climb):prof.climb;
  // Pushing a bicycle uphill is still human effort. Do not trade pedaling for
  // pushing up a steep street merely to improve the pedal-only ascent metric.
  const puenteFactor=options.preferPuenteDescent===true&&g.puentePreference&&(w[0]===g.puentePreference.gateWay||g.puentePreference.approachWays.includes(w[0]))?(e.forward&&ride?.62:!e.forward&&!ride?9:1):options.preferPuenteDescent===true&&n==='calle conde don ramon'&&gcl>.02?4:1;
  const madridSurfaceFactor=options.preferMadridDescent===true&&ride&&norm(w[1])==='avenida de madrid'?.55:options.preferMadridDescent===true&&norm(w[1])==='carretera de la ronda vieja'?3.0:1;
  const n403LocalFactor=ride&&options.preferN403Road===true&&g.n403Burgohondo?.ways?.includes(w[0])?.25:1;
  const northRiverFactor=ride&&options.preferNorthRiver===true&&options.perfil!=='rapido'&&NORTH_RIVER_PRIORITY.has(w[0])?(w[0]===305251312?.80:.52):1;
  // Long climb on Inmaculada: prefer the neighbourhood. Keep the final local access block usable.
  const inmaculadaClimb=options.avenidaDownhillPreference===true&&norm(w[1])==='avenida de la inmaculada concepcion'&&w[0]!==1417016722&&((avGrade??grade??0)>.012);
  const misticaDark=options._misticaNight===true&&(!!g.vinaMistica?.darkEdges?.[id]||g.vinaMistica?.avoidAdjacentTracks?.includes(w[0]));
  const base=(ride?sec*soften*Math.pow(traffic,prof.traffic)+Math.max(0,dh??0)*climbWeight:sec*walkFactor*(humanMode?1+Math.max(0,gcl-.025)*8:1)+Math.max(0,dh??0)*climbWeight*(humanMode?1.35:.24))*ruleFactor*memoryFactor*cycleFactor*hillFactor*greenFactor*puenteFactor*northRiverFactor*madridSurfaceFactor*n403LocalFactor;
  return {nextfer,cost:base+transition+(misticaDark?sec*18:0)+(inmaculadaClimb?sec*4:0),segment:{id,edgeId:id,way:w[0],name:roadName(w,raw),from:a,to:b,points:[a,b],direction,memoryDirection,mode,distance:dist,distanceM:dist,grade,avenidaGrade:avGrade,avenidaPreference:av?avenidaPreference:null,elevationStartM:h0==null?null:h0/10,elevationEndM:h1==null?null:h1/10,ascenso:Math.max(0,dh??0),descenso:Math.max(0,-(dh??0)),elevUnknown:dh==null,accessUnverified:ride&&(!!(w[4]&16)||w[0]===RAIL_WAY||RIVER_CONDITIONAL.has(w[0])||PARK_CONDITIONAL.has(w[0])||g.rastroCorridor?.way===w[0]||g.alcazarPassage?.conditionalWays?.includes(w[0])),surface:w[5],walkReason:!ride?((w[4]&2)?'cruce':(w[4]&4)?'acera aproximada':raw[5]?'parque':'caminar'):null,sec:sec+transition}};
}
// Estimate the steepest sustained 50 m / 100 m uphill window from connected
// mapped elevation samples, with no interpolation across unknown elevations.
// Not a surveyed slope; isolated short spikes are not a sustained climb.
function continuousGrade(segments,window){
  let best=null,run=[],x=0;
  const flush=()=>{
    if(run.length<2||run.at(-1)[0]-run[0][0]<window){run=[];return;}
    let j=0;
    for(let i=0;i<run.length&&run[i][0]+window<=run.at(-1)[0]+1e-6;i++){
      const target=run[i][0]+window;
      while(j+1<run.length&&run[j+1][0]<target)j++;
      if(j+1>=run.length)break;
      const [u,h]=run[j],[v,k]=run[j+1],y=h+(k-h)*clamp((target-u)/Math.max(v-u,1e-6),0,1);
      best=Math.max(best??0,(y-run[i][1])/window,0);
    }
    // Include windows whose ending point, rather than starting point, is a knot.
    j=0;
    for(let i=0;i<run.length;i++){
      const target=run[i][0]-window;if(target<run[0][0]-1e-6)continue;
      while(j+1<run.length&&run[j+1][0]<target)j++;
      if(j+1>=run.length)break;
      const [u,h]=run[j],[v,k]=run[j+1],y=h+(k-h)*clamp((target-u)/Math.max(v-u,1e-6),0,1);
      best=Math.max(best??0,(run[i][1]-y)/window,0);
    }
    run=[];
  };
  for(const s of segments){
    if(s.elevUnknown||s.mechanicalId){flush();x+=s.distanceM;continue;}
    if(!run.length)run.push([x,s.elevationStartM]);
    x+=s.distanceM;run.push([x,s.elevationEndM]);
  }
  flush();return best==null?null:rounded(best,4);
}
function calculate(g,o,d,rules,options){
  const L=localGraph(g,o,d);if(L.start===L.end)return null;
  const profile=options.perfil==='equilibrado'?'equilibrio':options.perfil,prof=PROFILE[profile]??PROFILE.equilibrio;
  const required=(Array.isArray(options.requiredPublicNodes)?options.requiredPublicNodes.slice(0,40):[]).map(id=>g.nodes.findIndex(n=>n[3]===id));if(required.some(i=>i<0))return null;
  const advance=(u,k)=>{while(k<required.length&&required[k]===u)k++;return k;};
  const heap=new Heap(),best=new Map(),parent=new Map(),key=s=>[s.u,s.mode,s.inway,s.prev,s.fer?1:0,s.via].join(':');
  const initial={u:L.start,mode:null,inway:-1,prev:-1,fer:false,via:advance(L.start,0)};initial.key=key(initial);
  const goal=L.p(L.end),remaining=Array(required.length).fill(0);
  for(let i=required.length-1;i>=0;i--)remaining[i]=meters(L.p(required[i]),i+1<required.length?L.p(required[i+1]):goal)+(remaining[i+1]??0);
  // With ordered waypoints, the admissible straight-line lower bound must
  // approach the *next* waypoint rather than the final destination. This
  // prevents the search exploring the rest of the city before each marker.
  const heur=(i,via)=>((via<required.length?meters(L.p(i),L.p(required[via]))+remaining[via]:meters(L.p(i),goal))/7.3*.23);
  best.set(initial.key,0);heap.push({s:initial,cost:0,priority:heur(initial.u,initial.via)});
  let found=null,visits=0;
  while(heap.a.length&&visits++<220000){
    const {s,cost}=heap.pop();if(cost!==best.get(s.key))continue;
    if(s.u===L.end&&s.via===required.length){found=s;break;}
    for(const e of L.adj(s.u)){
      const cap=capabilities(g,e.i,e.forward,rules,options),way=g.edges[e.i][2];
      for(const mode of ['bici','pie']){
        if(mode==='bici'?!cap.ride:!cap.walk)continue;
        const x=travel(g,L,s,e,mode,cap,options,prof);if(!x)continue;
        const ns={u:e.v,mode,inway:way,prev:s.u,fer:x.nextfer,via:advance(e.v,s.via)};ns.key=key(ns);
        const nc=cost+x.cost;if(nc>=(best.get(ns.key)??Infinity))continue;
        best.set(ns.key,nc);parent.set(ns.key,{prev:s.key,segment:x.segment});heap.push({s:ns,cost:nc,priority:nc+heur(e.v,ns.via)});
      }
    }
  }
  if(!found)return null;
  const seg=[];let k=found.key;
  while(k!==initial.key){const p=parent.get(k);if(!p)return null;seg.push(p.segment);k=p.prev;}
  seg.reverse();if(!seg.length)return null;
  return summarize(g,seg,{origin:rounded(o.d),destination:rounded(d.d),originPoint:o.q,destinationPoint:d.q},options);
}
function mechanicalSuggestions(g,seg,options){
  const pts=[seg[0].from,...seg.map(s=>s.to)],used=new Set(seg.filter(s=>s.mechanicalId).map(s=>s.mechanicalId));
  return (g.mechanicalCandidates||[]).filter(c=>{
    if(used.has(c.id))return true;
    if(!c.coords?.length)return false;
    const [a,b]=[c.coords[0],c.coords.at(-1)];
    return pts.some(p=>meters(p,a)<=140)||pts.some(p=>meters(p,b)<=140);
  }).map(c=>({...c,used:used.has(c.id),status:options.mechanical?.[c.id]?.available===false?'cerrada':mechanicalOpen(c.id,options)?'confirmada':'sin confirmar'}));
}
function summarize(g,seg,snap,options,preferred=[]){
  const profile=options.perfil==='equilibrado'?'equilibrio':options.perfil;
  const sum=f=>seg.reduce((a,s)=>a+f(s),0),warnings=['Vista previa: confirmar señalización y accesos sobre el terreno; aún no validada para navegación giro a giro.'];
  if(Math.max(snap.origin,snap.destination)>8)warnings.push('El origen o destino se ajustó a la vía cartografiada; el tramo hasta ella no está incluido.');
  if(seg.some(s=>s.elevUnknown))warnings.push('Hay tramos sin altura estimada; el desnivel es parcial.');
  if(seg.some(s=>s.walkReason==='acera aproximada'))warnings.push('Acera indicada en OSM: trazado aproximado por el eje de calle, no por una acera cartografiada.');
  if(seg.some(s=>s.accessUnverified&&!s.mechanicalId&&s.way!==RAIL_WAY&&!RIVER_CONDITIONAL.has(s.way)&&!PARK_CONDITIONAL.has(s.way)&&s.way!==g.rastroCorridor?.way&&!g.alcazarPassage?.conditionalWays?.includes(s.way)))warnings.push('Glorieta Villeneuve: tramo de calzada sin autorización ciclista explícita en OSM; confirmar señalización antes de usarlo.');
  if(preferred.includes('station-rail')){
    warnings.push('Ida al Puente de la Estación: se prioriza el camino completo paralelo a las vías y se cruza a pie.');
    if(seg.some(s=>s.way===RAIL_WAY&&s.mode==='pie'))warnings.push('Camino paralelo a las vías: a pie por defecto mientras no se confirme autorización ciclista; el tiempo calculado es conservador.');
    else warnings.push('Camino paralelo a las vías: ciclable solo bajo confirmación de autorización actual; el paso de cebra sigue a pie.');
  }
  if(preferred.includes('river-adaja-soto')){
    warnings.push('Corredor Adaja–Soto: Puente Romano, senda, entorno medioambiental, paso inferior cartografiado bajo la carretera de Toledo y camino hacia El Soto.');
    if(seg.some(s=>RIVER_CONDITIONAL.has(s.way)&&s.mode==='pie'))warnings.push('Parte de la senda descrita como carril bici está cartografiada en OSM como footway sin autorización ciclista explícita. A pie hasta confirmación de señalización.');
    if(seg.some(s=>RIVER_CONDITIONAL.has(s.way)&&s.mode==='bici'))warnings.push('Uso ciclista de la senda condicionado a permiso confirmado; no se contabiliza como carril dedicado OSM.');
  }
  if(preferred.includes('duque-recreo-san-antonio')){
    warnings.push(seg.some(s=>s.way===PARK_RAMP_WAY)?'Corredor verde Duque de Alba-Jardín del Recreo-San Antonio: rampa del trazo local aproximado; enlaces pendientes de verificar. No se utiliza la escalera ni una entrada privada.':'Corredor verde Duque de Alba-Jardín del Recreo-San Antonio: acceso por cruces cartografiados. Rampa local pendiente de comprobar continuidad; no se utiliza la escalera ni una entrada privada.');
    if(seg.some(s=>PARK_CONDITIONAL.has(s.way)&&s.mode==='pie'))warnings.push('Caminos de parque cartografiados como peatonales; a pie salvo permiso confirmado.');
    if(seg.some(s=>PARK_CONDITIONAL.has(s.way)&&s.mode==='bici'))warnings.push('Pedaleo por caminos de parque condicionado a permiso confirmado de los tramos exactos; aceras y cruces no incluidos.');
  }
  const mechanicalUsed=[...new Set(seg.filter(s=>s.mechanicalId).map(s=>s.mechanicalId))],simulated=seg.some(s=>s.simulated)||options.parkRampPermission?.simulated===true&&seg.some(s=>s.way===PARK_RAMP_WAY)||options.stationRailPermission?.simulated===true&&seg.some(s=>s.way===RAIL_WAY&&s.mode==='bici')||options.riverCorridorPermission?.simulated===true&&seg.some(s=>RIVER_CONDITIONAL.has(s.way)&&s.mode==='bici')||options.parkCorridorPermission?.simulated===true&&seg.some(s=>PARK_CONDITIONAL.has(s.way)&&s.mode==='bici');
  if(mechanicalUsed.length)warnings.push('Infraestructura mecánica con bici en mano: confirmar permiso, sentido y funcionamiento al llegar. Tiempo de acceso estimado; si no está disponible, recalcular sin ella.');
  const assumedFacilities=[...new Set(seg.filter(s=>s.habitualAssumption&&s.mechanicalId).map(s=>s.mechanicalId))],assumedAntigua=assumedFacilities.includes('antigua');if(assumedFacilities.length)warnings.push('Instalaciones previstas por su horario habitual, sin estado en directo: verifica señalización y funcionamiento al llegar.');if(simulated&&!assumedFacilities.length)warnings.push('SIMULACIÓN HIPOTÉTICA: permiso y funcionamiento no verificados; no es una ruta lista para usar.');
  const walk_m=rounded(sum(s=>s.mode==='pie'?s.distanceM:0));
  const cycleway_m=rounded(sum(s=>s.mode==='bici'&&g.wayKinds?.get(s.way)==='cycleway'?s.distanceM:0));
  if(walk_m>0)warnings.push('Incluye tramos a pie con la bicicleta.');
  const maxUphillGrade=continuousGrade(seg,50),maxUphillGrade100m=continuousGrade(seg,100);
  const route={points:[seg[0].from,...seg.map(s=>s.to)],km:rounded(sum(s=>s.distanceM)/1000,3),min:rounded(sum(s=>s.sec)/60),ascenso:rounded(sum(s=>s.ascenso)),descenso:rounded(sum(s=>s.descenso)),pedalAscenso:rounded(sum(s=>s.mode==='bici'?s.ascenso:0)),walkingAscenso:rounded(sum(s=>s.mode==='pie'&&!s.mechanicalId?s.ascenso:0)),mechanicalAscenso:rounded(sum(s=>s.mechanicalAscenso||0)),mechanical_m:rounded(sum(s=>s.mechanicalId?s.distanceM:0)),mechanicalUsed,mechanicalSuggestions:mechanicalSuggestions(g,seg,options),preferredCorridors:preferred,stationRailM:rounded(sum(s=>s.way===RAIL_WAY?s.distanceM:0)),simulated,walk_m,cycleway_m,cyclewayPct:rounded(cycleway_m/Math.max(1,sum(s=>s.distanceM))*100),unknownElevationM:rounded(sum(s=>s.elevUnknown?s.distanceM:0)),maxUphillGrade,maxUphillGradePct:maxUphillGrade==null?null:rounded(maxUphillGrade*100),maxUphillGrade100m,maxUphillGrade100mPct:maxUphillGrade100m==null?null:rounded(maxUphillGrade100m*100),segments:seg,warnings,snap,perfil:profile??'equilibrio',navigationReady:false};
  route.northCyclewayM=rounded(sum(s=>[g.northCycleway?.uphill?.way,g.northCycleway?.downhill?.way,g.northCycleway?.common?.way,g.northCycleway?.uphillCrossing?.way].includes(s.way)&&s.mode==='bici'?s.distanceM:0));if(route.northCyclewayM>0)warnings.push('Carril bici norte: ejes aproximados de carriles confirmados; los enlaces sin cartografiar se resuelven por pasos existentes, respeta la señalización.');route.southManceboM=rounded(sum(s=>s.way===g.southCorridor?.mancebo?.way&&s.mode==='bici'?s.distanceM:0));if(seg.some(s=>s.way===g.southCorridor?.environmentalCenter?.link))warnings.push('Centro Medioambiental San Nicolás: enlace aproximado, recorrer a pie y verificar el paso.');route.madridDescentM=rounded(sum(s=>norm(s.name)==='avenida de madrid'&&s.mode==='bici'?s.distanceM:0));if(options.preferMadridDescent&&route.madridDescentM>=250&&!seg.some(s=>norm(s.name)==='carretera de la ronda vieja'))route.preferredCorridors=[...(route.preferredCorridors||[]),'casa-soto-madrid'];if(options.preferMadridDescent&&route.madridDescentM>0)warnings.push('Av. de Madrid: descenso habitual comunicado localmente; respeta la señalización y sentidos urbanos.');route.southWestPreviewM=rounded(sum(s=>g.southCorridor?.provisionalWest?.wayIds?.includes(s.way)?s.distanceM:0));if(route.southWestPreviewM>0){route.planningOnly=true;route.simulated=true;warnings.push('Vista previa condicional: el vídeo de referencia satélite confirma el corredor del carril sur, complementando el plano y la ortofoto. Geometría y cruces aún aproximados: comprueba el trazado real. No iniciar navegación.');}route.n403RoadM=rounded(sum(s=>g.n403Burgohondo?.ways?.includes(s.way)&&s.mode==='bici'?s.distanceM:0));if(route.n403RoadM>0)warnings.push('N-403: calzada convencional, giro y sentido comprobados en OSM; verifica la señalización y el tráfico al acceder.');route.assumedAntigua=assumedAntigua;route.assumedFacilities=assumedFacilities;route.cityGatesUsed=(g.cityGates||[]).filter(c=>seg.some(s=>s.way===c.way)).map(c=>({...c,mode:seg.find(s=>s.way===c.way)?.mode}));route.rastroM=rounded(sum(s=>s.way===g.rastroCorridor?.way?s.distanceM:0));route.rastroRideM=rounded(sum(s=>s.way===g.rastroCorridor?.way&&s.mode==='bici'?s.distanceM:0));if(route.rastroRideM>0)warnings.push('Paseo del Rastro: paso ciclista habitual comunicado localmente, sujeto a señalización y prioridad peatonal.');if(seg.some(s=>s.way===g.alcazarPassage?.approximatePolygonWay))warnings.push('Alcázar: cruce aproximado dentro del polígono público de la plaza peatonal; comprueba el paso y prioridad peatonal.');if(route.cityGatesUsed.some(c=>c.mode==='pie'))warnings.push('Puerta de la muralla en sentido contrario al tráfico: atravesar con bicicleta en mano; respeta el paso peatonal.');route.humanAscenso=rounded(route.pedalAscenso+route.walkingAscenso);
  route.vinaMisticaM=rounded(sum(s=>s.way===g.vinaMistica?.way?s.distanceM:0));route.misticaDarkM=rounded(sum(s=>(g.vinaMistica?.darkEdges?.[s.id]||g.vinaMistica?.avoidAdjacentTracks?.includes(s.way))?s.distanceM:0));route.misticaAvoidanceActive=options._misticaNight===true;if(options._misticaNight&&route.misticaDarkM>0)warnings.push('Tramo aislado de la Mística sin iluminación suficiente según tu experiencia: se evita de noche cuando hay alternativa. Este recorrido conserva '+route.misticaDarkM+' m; revisa antes de salir.');
  route.aldeaCyclewayM=rounded(sum(s=>g.aldeaRecreativa?.cyclewayIds?.includes(s.way)&&s.mode==='bici'?s.distanceM:0));if(route.aldeaCyclewayM>0&&g.aldeaRecreativa?.previewOnly){route.planningOnly=true;route.simulated=true;warnings.push('Vista previa recreativa de Aldea del Rey Niño: acceso directo desde glorieta de El Soto por lado este confirmado localmente; eje exacto y glorieta intermedia sin verificar. No iniciar navegación.');}
  route.humanEffort=rounded(route.pedalAscenso+route.walkingAscenso*1.35+Math.max(0,route.walk_m-route.mechanical_m)*.012+route.unknownElevationM*.015);
  route.riverCorridorM=rounded(sum(s=>RIVER_WAYS.has(s.way)?s.distanceM:0));
  route.riverConditionalRideM=rounded(sum(s=>RIVER_CONDITIONAL.has(s.way)&&s.mode==='bici'?s.distanceM:0));
  route.parkCorridorM=rounded(sum(s=>PARK_CONDITIONAL.has(s.way)?s.distanceM:0));
  route.parkRampM=rounded(sum(s=>s.way===PARK_RAMP_WAY?s.distanceM:0));
  if(route.parkRampM>0){route.parkRamp={...g.parkRampCandidate,status:'condicional'};warnings.push('Rampa de antigua estación: trazo manual aproximado, con bicicleta en mano; enlaces de 5,5 m y 2,6 m a caminos OSM pendientes de verificar. No navegar automáticamente por este tramo.');}
  route.parkConditionalRideM=rounded(sum(s=>PARK_CONDITIONAL.has(s.way)&&s.mode==='bici'?s.distanceM:0));
  route.downhillAvenueM=rounded(sum(s=>s.mode==='bici'&&s.avenidaPreference==='downhill'?s.distanceM:0));
  route.uphillAvenueM=rounded(sum(s=>s.mode==='bici'&&s.avenidaPreference==='uphill'?s.distanceM:0));
  route.flatAvenueM=rounded(sum(s=>s.mode==='bici'&&s.avenidaPreference==='flat'?s.distanceM:0));
  if(preferred.includes('duque-recreo-san-antonio'))route.parkSuggestion={id:'duque-recreo-san-antonio',name:'Jardín del Recreo y San Antonio',status:validConfirmation(options.parkCorridorPermission,options)?'confirmada':'sin confirmar',conditionalFootways:[...PARK_CONDITIONAL],permissionVerified:false,rampPending:true,ramp:g.parkRampCandidate,rampStatus:route.parkRampM?'condicional':'sin usar',source:'OpenStreetMap; rampa exterior dibujada localmente, enlaces aproximados pendientes de verificar'};
  if(preferred.includes('river-adaja-soto'))route.riverSuggestion={id:'adaja-soto',name:'Corredor del Adaja y El Soto',status:validConfirmation(options.riverCorridorPermission,options)?'confirmada':'sin confirmar',conditionalFootways:[...RIVER_CONDITIONAL],permissionVerified:false,source:'OpenStreetMap; corredor local descrito como carril bici, discrepancia pendiente de señalización',underpassWay:1304106556};
  return route;
}
function calculateBase(g,a,b,options){
  if(meters(a,b)<2)return null;
  const rules=ruleIndex(options.manualRules),maxM=clamp(options.maxSnapM??45,1,65);
  const aa=snaps(g,a,rules,maxM,options),bb=snaps(g,b,rules,maxM,options);if(!aa.length||!bb.length)return null;
  for(const o of aa)for(const d of bb){const r=calculate(g,o,d,rules,options);if(r){if(respectsMechanicalSchedule(r,options))return r;const fallback=calculate(g,o,d,rules,{...options,mechanical:{...options.mechanical,crv:{available:false}}});if(fallback&&respectsMechanicalSchedule(fallback,options))return fallback;}}
  return null;
}
function joinRoutes(x,y){
  if(!x)return y;
  if(!y||meters(x.points.at(-1),y.points[0])>.01)return null; // no connector invented at waypoint
  const joined=y.segments.map((s,i)=>i===0&&x.segments.at(-1)?.mode!==s.mode?{...s,sec:s.sec+22}:s);
  return {...y,points:[...x.points,...y.points.slice(1)],segments:[...x.segments,...joined],snap:{origin:x.snap.origin,destination:y.snap.destination,originPoint:x.snap.originPoint,destinationPoint:y.snap.destinationPoint}};
}
function viaRiverCorridor(g,a,b,options,base,reverse=false){
  const nodes=reverse?RIVER_NODES.slice().reverse():RIVER_NODES,pts=nodes.map(id=>g.nodes.find(n=>n[3]===id)).map(n=>n?[n[0]/1e7,n[1]/1e7]:null);
  if(pts.some(p=>!p))return base;
  const all=[a,...pts,b];let joined=null;
  const o={...options,_riverActive:true};
  for(let k=1;k<all.length;k++){
    const r=calculateBase(g,all[k-1],all[k],o);
    if(!r||(joined=joinRoutes(joined,r))==null)return base;
  }
  const candidate=summarize(g,joined.segments,joined.snap,o,['river-adaja-soto']);
  const d=id=>candidate.segments.filter(s=>s.way===id).reduce((n,s)=>n+s.distanceM,0);
  if(d(787922020)<500||d(1304106556)<10||d(361644473)<200||d(50906817)<400||base&&candidate.km>base.km*1.6+.1)return base;
  return candidate;
}
function viaMechanical(g,a,b,options,base,id){
  const c=(g.mechanicalCandidates||[]).find(x=>x.id===id);
  const finish=(r,status,reason)=>{
    if(!r)return null;
    const preference={id,name:c?.name??id,status,reason};
    const suggestions=[...(r.mechanicalSuggestions??[])];
    if(c&&!suggestions.some(x=>x.id===id))suggestions.push({...c,used:false,status:options.mechanical?.[id]?.available===false?'cerrada':mechanicalOpen(id,options)?'confirmada':'sin confirmar'});
    return {...r,preferredMechanical:preference,mechanicalSuggestions:suggestions};
  };
  if(!c||!c.routingAvailable||!mechanicalOpen(id,options))return finish(base,'fallback','Instalación no confirmada, cerrada o confirmación caducada; ruta alternativa convencional.');
  if(base?.mechanicalUsed.includes(id)&&!options.afterMechanicalCorridor)return finish(base,'used','La ruta calculada ya pasa por la instalación elegida.');
  const [entry,exit]=[c.coords[0],c.coords.at(-1)],outerOptions={...options,mechanical:{...options.mechanical,[id]:{available:false}}},insideOptions={...options,perfil:'suave',maxSnapM:1};
  let tailOptions=outerOptions;
  const corridor=id==='antigua'?options.afterMechanicalCorridor:null;
  if(corridor==='duque-alba'||corridor==='san-roque-peatonal'||corridor==='duque-recreo-san-antonio'){
    // The tight hospital uphill filter is for the approach to the lift only.
    // Once the lift is reached, keeping its height is a different objective.
    // These are ordered public graph nodes, not private destination points;
    // the same search preserves turn restrictions across the via nodes.
    const useRamp=corridor==='duque-recreo-san-antonio'&&!!g.parkRampCandidate&&validConfirmation(options.parkRampPermission,options);
    const requiredPublicNodes=corridor==='duque-alba'?[627672150,11899151427,11899151428,627672208,627672211,11899151429,627672215]:corridor==='san-roque-peatonal'?[585633488,1680942341,14399461674,14399461671,14399461675,14399461661,14399461648]:useRamp?[...PARK_REQUIRED.slice(0,5),PARK_RAMP_START,11251680970,...PARK_REQUIRED.slice(5)]:PARK_REQUIRED;
    tailOptions={...outerOptions,hillTolerance:undefined,hillRadiusM:undefined,maxRideGrade:undefined,requiredPublicNodes,_parkActive:corridor==='duque-recreo-san-antonio',_parkRampActive:useRamp};
    // If the natural route already selected this lift but the requested
    // post-lift corridor fails, the fallback must be a conventional route.
    if(base?.mechanicalUsed.includes(id))base=calculateBase(g,a,b,outerOptions);
  }
  const before=meters(a,entry)>=2,after=meters(exit,b)>=2;
  // Explicit Las Vacas approach: only before climbing the Antigua lift.
  // Prevent the reverse uphill footway along Dr Jesus Galan without affecting
  // any other journey/direction. Preserve the ordinary one-way restrictions.
  const southLane=id==='antigua'&&options.beforeMechanicalCorridor==='carril-sur-las-vacas';
  const juventudLane=id==='antigua'&&options.beforeMechanicalCorridor==='carril-sur-juventud-las-vacas';
  const sotoSur=id==='antigua'&&options.beforeMechanicalCorridor==='soto-sur-sonsoles'&&options.previewSouthWest===true&&!['avenida de juan pablo ii','carretera de burgohondo'].some(n=>['walk','blocked'].includes(options._temporaryRoads?.get(normalStreet(n))));
  const vacas=id==='antigua'&&(options.beforeMechanicalCorridor==='las-vacas'||southLane||juventudLane||sotoSur);
  let headOptions=outerOptions;
  if(vacas){
    const avoid=[];
    for(const e of g.edges){const w=g.ways[e[2]],a=g.nodes[e[0]],b=g.nodes[e[1]];if(w[0]===1465740254&&a[2]!=null&&b[2]!=null&&a[2]>b[2])avoid.push({edgeId:edgeId(g.nodes,g.ways,e),direction:'reverse',preference:'avoid'});if(juventudLane&&w[0]===46621908)avoid.push({edgeId:edgeId(g.nodes,g.ways,e),direction:'forward',preference:'avoid'});}
    headOptions={...outerOptions,hillSeverity:Math.min(outerOptions.hillSeverity??5,5),maxRideGrade:Number.isFinite(outerOptions.maxRideGrade)?Math.max(.10,outerOptions.maxRideGrade):undefined,requiredPublicNodes:sotoSur?(options.preferN403Road===true?[649167558,597624356,597624353,619014440,597624376,244749805,10242688260,'sur-sonsoles-1',652725312,595757906,3750366957,627672112,627672120]:[12077113409,10242688271,10242688260,'sur-sonsoles-1',652725312,595757906,3750366957,627672112,627672120]):juventudLane?[13021912277,595770522,595770580,244750023,3750366957,627672112,627672120]:southLane?[13021912299,12593847870,12593847869,13021912284,3750366957,627672112,627672120]:[3750366957,627672112,627672120],manualRules:[...(outerOptions.manualRules??[]),...avoid]};
  }
  const head=before?calculateBase(g,a,entry,headOptions):null,mid=calculateBase(g,entry,exit,insideOptions),tail=after?calculateBase(g,exit,b,tailOptions):null;
  if(before&&!head||after&&!tail||!mid||!mid.segments.every(s=>s.mechanicalId===id))return finish(base,'fallback','No hay conexión cartografiada completa con esta instalación; ruta alternativa.');
  if(southLane&&before&&head.cycleway_m<850)return finish(base,'fallback','El carril bici sur no tiene continuidad suficiente.');
  if(juventudLane&&before&&(head.segments.filter(z=>z.way===46761356&&z.mode==='bici'&&z.direction==='reverse').reduce((a,z)=>a+z.distanceM,0)<220||head.segments.some(z=>z.way===46621908&&z.ascenso>0.5)))return finish(base,'fallback','No hay enlace cartografiado suficiente por Av. Juventud sin subir Santo Tomás.');
  if(sotoSur&&before&&(head.southWestPreviewM<300||(options.preferN403Road===true?head.segments.filter(z=>g.n403Burgohondo?.ways?.includes(z.way)&&z.mode==='bici').reduce((a,z)=>a+z.distanceM,0)<250:head.segments.filter(z=>z.way===1304106553).reduce((a,z)=>a+z.distanceM,0)<180)||head.southManceboM>10))return finish(base,'fallback','No hay continuidad provisional suficiente por el carril sur y Sonsoles.');
  if(vacas&&before&&(!head.segments.some(s=>s.way===49419838)||head.segments.some(s=>s.way===1465740254&&s.direction==='reverse'&&s.ascenso>0)))return finish(base,'fallback','El corredor por Las Vacas no ofrece acceso continuo sin subir por Doctor Jesus Galan. Ruta alternativa convencional.');
  if(after&&(corridor==='duque-alba'||corridor==='san-roque-peatonal')){
    const way=corridor==='duque-alba'?242733161:155737113,m=tail.segments.filter(s=>s.way===way).reduce((n,s)=>n+s.distanceM,0);
    if(m<200)return finish(base,'fallback','El corredor elegido después de la instalación no tiene continuidad suficiente. Ruta alternativa convencional.');
  }
  if(after&&corridor==='duque-recreo-san-antonio'){
    const d=ids=>tail.segments.filter(s=>ids.includes(s.way)).reduce((n,s)=>n+s.distanceM,0);
    if(tailOptions._parkRampActive&&d([PARK_RAMP_WAY])<40)return finish(base,'fallback','La conexión aproximada por la rampa no es utilizable. Ruta alternativa convencional.');
    if(d([242733161])<290||d([155737106,1450875169])<160||d([46760325,46760328])<260)return finish(base,'fallback','El corredor verde no tiene continuidad suficiente. Ruta alternativa convencional.');
  }
  let joined=joinRoutes(head,mid);
  if(after)joined=joined?joinRoutes(joined,tail):null;
  if(!joined||meters(mid.points[0],entry)>.01||meters(mid.points.at(-1),exit)>.01)return finish(base,'fallback','No se unen los extremos cartografiados; ruta alternativa sin salto.');
  const snap={...joined.snap};
  if(!before){snap.origin=rounded(meters(a,entry));snap.originPoint=entry;}
  if(!after){snap.destination=rounded(meters(b,exit));snap.destinationPoint=exit;}
  const candidate=summarize(g,joined.segments,snap,options,['mechanical:'+id,...(vacas?['las-vacas']:[]),...(southLane?['carril-sur']:juventudLane?['carril-sur-juventud']:sotoSur?['soto-n403-sonsoles']:[]),...(corridor?[corridor]:[])]);
  // Explicit personal preference, not an instruction to create an arbitrary
  // loop through a distant facility. A disconnected/large detour stays optional.
  if(!respectsMechanicalSchedule(candidate,options))return finish(base,'fallback','La instalación estaría cerrada al llegar.');
  if(base&&candidate.km>base.km*(options._assistedAuto?2:1.6)+(options._assistedAuto?.35:.1))return finish(base,'fallback','La instalación implicaría un desvío excesivo; ruta alternativa.');
  if(vacas)candidate.warnings.push('Aproximación a Cuesta Antigua por San Cristóbal y Plaza de Las Vacas; no subir a pie por Doctor Jesús Galán. Se respetan los sentidos de circulación.');
  candidate.warnings.push('Paso por infraestructura mecánica elegido expresamente; puede no ser la opción más rápida ni la de menor desnivel total.');
  return finish(candidate,'used','Paso explícito por la instalación, con accesos cartografiados conectados.');
}
// Exact short, publicly mapped connector from the Ajates upper landing to
// the CRV lower entrance. Explicit chain choice overrides the usual avoidance
// of Av. de Madrid ONLY while joining these two facilities and ONLY on the
// corresponding two directed edges whose bike access is already in the graph.
function ajatesCrvConnector(g,from,to,options){
  const normal=calculateBase(g,from,to,{...options,maxSnapM:1});
  const exact=r=>r&&meters(r.points[0],from)<.01&&meters(r.points.at(-1),to)<.01&&r.km<=.075&&r.segments.every(s=>s.way===547524853&&s.direction==='reverse');
  if(!exact(normal))return null;
  const current=ruleIndex(options.manualRules),extra=[];
  for(const s of normal.segments){
    const ix=g.byId.get(s.id),edge=g.edges[ix];
    if(edge&&(edge[4]&2)&&!ruleFor(current,s.id,false))extra.push({edgeId:s.id,direction:'reverse',preference:'prefer'});
  }
  if(!extra.length)return normal;
  const directed=calculateBase(g,from,to,{...options,maxSnapM:1,manualRules:[...(options.manualRules??[]),...extra]});
  return exact(directed)?directed:normal;
}
function viaMechanicalChain(g,a,b,options,ids){
  const candidates=ids.map(id=>(g.mechanicalCandidates||[]).find(c=>c.id===id)),joinedId=ids.join('+');
  // The chosen chain is all-or-nothing. If any facility is unavailable, the
  // baseline route disables *all* selected facilities rather than using half
  // of a chain that is no longer the requested journey.
  const disabled={...options.mechanical};for(const id of ids)disabled[id]={available:false};
  const outside={...options,mechanical:disabled};
  const baseline=calculateBase(g,a,b,outside);
  const name=ids.length===2&&ids[0]==='ajates'&&ids[1]==='crv'?'Ajates + CRV':candidates.map((c,i)=>c?.name??ids[i]).join(' + ');
  const finish=(r,status,reason)=>{
    if(!r)return null;
    const suggestions=[...(r.mechanicalSuggestions??[])];
    for(const c of candidates)if(c){
      const currentStatus=options.mechanical?.[c.id]?.available===false?'cerrada':mechanicalOpen(c.id,options)?'confirmada':'sin confirmar',used=r.mechanicalUsed.includes(c.id),j=suggestions.findIndex(x=>x.id===c.id);
      if(j>=0)suggestions[j]={...suggestions[j],used,status:currentStatus};
      else suggestions.push({...c,used,status:currentStatus});
    }
    return {...r,preferredMechanical:{id:joinedId,ids:ids.slice(),name,status,reason},mechanicalSuggestions:suggestions};
  };
  if(!ids.length||ids.length>3||new Set(ids).size!==ids.length||candidates.some(c=>!c?.routingAvailable))return finish(baseline,'fallback','La cadena de instalaciones no tiene una conexión cartografiada válida.');
  if(candidates.some(c=>!mechanicalOpen(c.id,options)))return finish(baseline,'fallback','Alguna instalación de la cadena no está confirmada, está cerrada o la confirmación ha caducado. Ruta convencional sin ambas.');
  const entry=candidates[0].coords[0],exit=candidates.at(-1).coords.at(-1);
  const hasHead=meters(a,entry)>=2,hasTail=meters(exit,b)>=2;
  let joined=hasHead?calculateBase(g,a,entry,outside):null;
  if(hasHead&&!joined)return finish(baseline,'fallback','No hay acceso cartografiado al primer punto de la cadena.');
  for(let k=0;k<candidates.length;k++){
    const c=candidates[k],from=c.coords[0],to=c.coords.at(-1);
    if(k>0){
      const prior=candidates[k-1],prevExit=prior.coords.at(-1);
      const connector=prior.id==='ajates'&&c.id==='crv'?ajatesCrvConnector(g,prevExit,from,outside):calculateBase(g,prevExit,from,{...outside,maxSnapM:1});
      if(!connector||(joined=joinRoutes(joined,connector))==null)return finish(baseline,'fallback','No hay enlace cartografiado continuo entre las instalaciones. No se inventa el tramo.');
    }
    // Inside each facility, enable only that confirmed installation.
    const inside={...outside,perfil:'suave',maxSnapM:1,mechanical:{...disabled,[c.id]:options.mechanical[c.id]}};
    const leg=calculateBase(g,from,to,inside);
    if(!leg||!leg.segments.every(s=>s.mechanicalId===c.id)||meters(leg.points[0],from)>.01||meters(leg.points.at(-1),to)>.01)return finish(baseline,'fallback','El paso por una instalación de la cadena no está conectado o no es utilizable.');
    joined=joinRoutes(joined,leg);
    if(!joined)return finish(baseline,'fallback','No coinciden los accesos cartografiados. Ruta alternativa sin salto.');
  }
  if(hasTail){joined=joinRoutes(joined,calculateBase(g,exit,b,outside));if(!joined)return finish(baseline,'fallback','No existe salida cartografiada hasta el destino.');}
  const snap={...joined.snap};
  if(!hasHead){snap.origin=rounded(meters(a,entry));snap.originPoint=entry;}
  if(!hasTail){snap.destination=rounded(meters(b,exit));snap.destinationPoint=exit;}
  const r=summarize(g,joined.segments,snap,options,ids.map(id=>'mechanical:'+id));
  if(!respectsMechanicalSchedule(r,options))return finish(baseline,'fallback','La instalación estaría cerrada al llegar.');
  if(baseline&&r.km>baseline.km*(options._assistedAuto?2:1.6)+(options._assistedAuto?.35:.1))return finish(baseline,'fallback','La cadena implicaría un desvío excesivo.');
  r.warnings.push('Paso por la cadena de instalaciones elegido expresamente. Confirmar permiso, funcionamiento y continuidad completa de cada instalación; si una falla, recalcular sin ambas.');
  return finish(r,'used','Cadena de instalaciones elegida, enlaces cartografiados continuos y sin saltos.');
}
// Generic south-to-north green corridor: only public graph anchors, no owner
// addresses and no automatic use of the Cuesta Antigua lift. A candidate is
// evaluated against the ordinary legal path, and never forces a long detour.
export function esCorredorParquesPosible(graph,origin,destination){
  if(!graph)return false;const g=prepararGrafo(graph),a=asPoint(origin),b=asPoint(destination);if(!validPoint(a)||!validPoint(b))return false;
  const publicPoint=id=>{const n=g.nodes.find(n=>n[3]===id);return n?[n[0]/1e7,n[1]/1e7]:null;};
  const recreo=publicPoint(3535345634),entry=publicPoint(1680942367),last=publicPoint(1680942374);if(!recreo||!entry||!last)return false;
  const toward=(b[0]-a[0])*111000+(b[1]-a[1])*84000;
  return a[0]<=40.65715&&b[0]>=40.65720&&toward>=150&&meters(a,recreo)<=4200&&meters(b,last)<=3500&&meters(a,recreo)+meters(recreo,entry)+meters(entry,b)<=meters(a,b)*1.8+350;
}
export function alternativaCorredorParques(graph,origin,destination,options={},baseline=null){
  if(!esCorredorParquesPosible(graph,origin,destination))return null;
  const g=prepararGrafo(graph),a=asPoint(origin),b=asPoint(destination);
  const pts=ids=>ids.map(id=>g.nodes.find(n=>n[3]===id)).map(n=>n?[n[0]/1e7,n[1]/1e7]:null);
  const [duque,recreo,,,,,,parkExit,last]=pts(PARK_REQUIRED);if(!duque||!recreo||!parkExit||!last)return null;
  const viaDuque=meters(a,duque)+meters(duque,recreo)<=meters(a,recreo)+90&&a[0]<duque[0]+.0003;
  let ids=PARK_REQUIRED.slice(viaDuque?0:1);
  // If destination is near/inside San Antonio, omit waypoints past it.
  if(b[0]<parkExit[0]-.00025)ids=ids.slice(0,-2);else if(b[0]<last[0]-.00025)ids=ids.slice(0,-1);
  const useRamp=!!g.parkRampCandidate&&validConfirmation(options.parkRampPermission,options),approach=ids.indexOf(1680942362)+1;
  if(useRamp)ids.splice(approach,0,PARK_RAMP_START,11251680970);
  const inner={...options,requiredPublicNodes:ids,_parkActive:true,_parkRampActive:useRamp,_parkApproachStage:approach,_parkEntryStage:approach+(useRamp?3:1),_parkRampStage:approach+1};
  const normal=baseline??calculateBase(g,a,b,options),raw=calculateBase(g,a,b,inner);if(!raw)return null;
  const candidate=summarize(g,raw.segments,raw.snap,inner,['duque-recreo-san-antonio']);
  if(candidate.parkCorridorM<150||useRamp&&candidate.parkRampM<40)return null;
  const distanceOk=!normal||candidate.km<=normal.km*1.25+.15, timeOk=!normal||candidate.min<=normal.min*1.30+3,climbOk=!normal||candidate.pedalAscenso<=normal.pedalAscenso+12;
  const reasonable=distanceOk&&timeOk&&climbOk,permitted=validConfirmation(options.parkCorridorPermission,options)&&useRamp;
  return {candidate,baseline:normal,preferred:reasonable&&permitted,reasonable,variant:viaDuque?'duque-recreo-san-antonio':'recreo-san-antonio',reason:reasonable?(permitted?'Corredor verde de paso; permisos vigentes.':'Corredor verde de paso; permisos o continuidad de la rampa pendientes.'):'Desvío excesivo o más subida pedaleada; conservar ruta ordinaria.'};
}
// Replace only Santa Cruz -> San Antonio -> ramp -> Cruz Roja, preserving the original head and tail.
export function esAtajoSanAntonioPosible(graph,origin,destination){
 if(!graph)return false;const a=asPoint(origin),b=asPoint(destination);if(!validPoint(a)||!validPoint(b))return false;
 const entry=[40.658995,-4.6868814],exit=[40.6569587,-4.6891413];
 return a[0]>=40.6590&&b[0]<40.6568&&b[1]>-4.692&&meters(a,entry)<1600&&meters(b,exit)<4000&&meters(a,entry)+meters(entry,exit)+meters(exit,b)<=meters(a,b)*1.45+300;
}
export function alternativaSanAntonio(graph,origin,destination,options={},baseline=null){
 if(!esAtajoSanAntonioPosible(graph,origin,destination))return null;
 const g=prepararGrafo(graph),a=asPoint(origin),b=asPoint(destination),o={...options,mechanical:{},stationRailPermission:null,riverCorridorPermission:null,humanEffortPreference:true,preferStationPath:false},normal=calculateBase(g,a,b,o);
 if(!normal||!g.parkRampCandidate||!validConfirmation(options.parkRampPermission,options))return null;
 const pt=id=>{const n=g.nodes.find(n=>n[3]===id);return n?[n[0]/1e7,n[1]/1e7]:null;},start=pt(1623117872),end=pt(1436653029);
 if(!start||!end)return null;
 const first=normal.segments.findIndex(s=>meters(s.from,start)<.02&&s.way===46760327),last=normal.segments.findIndex(s=>meters(s.from,end)<.02&&s.way===130438588);
 if(first<0||last<=first)return null;
 const ids=[6831847312,1744808200,597614846,1680942367,11251680970,PARK_RAMP_START,6831847298];
 const inner={...o,maxSnapM:1,requiredPublicNodes:ids,_parkActive:true,_parkEntryStage:0,_parkApproachStage:0,_parkRampActive:true,_parkRampReverse:true,_parkRampStage:5};
 const raw=calculateBase(g,start,end,inner);if(!raw||raw.parkCorridorM<150||raw.parkRampM<40||meters(raw.points[0],start)>.02||meters(raw.points.at(-1),end)>.02||raw.segments.some(s=>s.way===PARK_RAMP_WAY&&(s.direction!=='reverse'||s.mode!=='pie'))||raw.segments.some(s=>norm(s.name)==='avenida de madrid'))return null;
 const prefix=normal.segments.slice(0,first),suffix=normal.segments.slice(last),segments=[...prefix,...raw.segments,...suffix];
 if(segments.some((s,i)=>i>0&&meters(segments[i-1].to,s.from)>.02))return null;
 const candidate=summarize(g,segments,normal.snap,inner,['san-antonio-sur']);
 const reasonable=candidate.km<=normal.km*1.25+.15&&candidate.min<=normal.min*1.4+3;
 return {candidate,baseline:normal,preferred:reasonable&&validConfirmation(options.parkCorridorPermission,options)&&validConfirmation(options.parkRampPermission,options),reasonable,reason:'Tramo sustituido por San Antonio y rampa hacia Cruz Roja; resto del recorrido conservado.'};
}
// General, public assisted-ascent candidates. No private locations enter the
// predicate or the graph. Altitudes are estimates from the nearest mapped node.
function localHeight(g,p){let closest=Infinity,h=null;for(const n of g.nodes){if(n[2]==null)continue;const ds=meters(p,[n[0]/1e7,n[1]/1e7]);if(ds<closest){closest=ds;h=n[2]/10;}}return closest<=65?h:null;}
export function sugerenciasAscensoAsistido(graph,origin,destination,options={},baseline=null){
  if(!graph)return [];const g=prepararGrafo(graph),a=asPoint(origin),b=asPoint(destination);if(!validPoint(a)||!validPoint(b)||meters(a,b)<20)return [];
  const ha=localHeight(g,a),hb=localHeight(g,b),direct=meters(a,b),out=[];
  if(ha==null||hb==null)return out;
  const byId=id=>g.mechanicalCandidates?.find(c=>c.id===id);
  for(const ids of [['antigua'],['ajates','crv'],['ajates'],['crv']]){
    // North installations are not useful for a journey wholly on the south
    // side of the centre, and the south lift is not useful for a wholly north
    // side journey. Cross-town journeys remain eligible if the geometry fits.
    if(ids[0]!=='antigua'&&a[0]<40.6568&&b[0]<40.6572)continue;
    if(ids[0]==='antigua'&&a[0]>40.6565&&b[0]>40.6546)continue;
    const cs=ids.map(byId);if(cs.some(c=>!c?.routingAvailable))continue;
    const entry=cs[0].coords[0],exit=cs.at(-1).coords.at(-1),lo=localHeight(g,entry),hi=localHeight(g,exit),da=meters(a,entry),db=meters(b,exit),rise=cs.reduce((n,c)=>n+c.ascenso,0);
    // Nearby public low/high landings, destination plausibly on upper side,
    // direction makes sense, and an optimistic length cannot be ridiculous.
    const north=ids[0]!=='antigua',heightMargin=north?25:14,routeClimb=baseline?.humanAscenso??0;
    if(lo==null||hi==null||da>2200||db>2500||ha>lo+heightMargin||hb<hi-(north?25:17)||hb<ha-(routeClimb>=18?28:6)||da+db+meters(entry,exit)>direct*2+350||da>meters(a,exit)+180||db>meters(b,entry)+220)continue;
    if(hb-ha<4&&(baseline?.humanAscenso??0)<rise*.65)continue;
    const confirmed=ids.every(id=>mechanicalOpen(id,options));
    const closed=ids.some(id=>options.mechanical?.[id]?.available===false);
    out.push({id:ids.join('+'),ids,name:ids.length===2?'Ajates + CRV':cs[0].name,ascenso:rounded(rise),confirmed,closed,entry,exit,geoEstimateM:rounded(da+db+meters(entry,exit)),originHeightM:rounded(ha),destinationHeightM:rounded(hb)});
  }
  return out.sort((x,y)=>(x.geoEstimateM-12*x.ascenso)-(y.geoEstimateM-12*y.ascenso));
}
export function alternativasAscensoAsistido(graph,origin,destination,options={},baseline=null){
  if(!graph)return null;const g=prepararGrafo(graph),a=asPoint(origin),b=asPoint(destination);if(!validPoint(a)||!validPoint(b))return null;
  const normal=baseline??calculateBase(g,a,b,{...options,humanEffortPreference:true,mechanical:{}});if(!normal)return null;
  const suggestions=sugerenciasAscensoAsistido(g,a,b,options,normal),results=[];
  const opt={...options,humanEffortPreference:true,_assistedAuto:true};
  for(const s of suggestions){
    if(!s.confirmed)continue;
    // Each hypothesis enables only its own facility/chain, so another access
    // cannot silently sneak into the head/tail and distort the comparison.
    const mechanical=Object.fromEntries(s.ids.map(id=>[id,options.mechanical[id]]));let r;
    if(s.ids.length>1)r=viaMechanicalChain(g,a,b,{...opt,mechanical},s.ids);
    else{
      const id=s.ids[0],vacas=id==='antigua'&&a[0]<40.6529&&a[1]>-4.6963&&a[1]<-4.6898&&meters(a,[40.652, -4.693])<950;
      const o={...opt,mechanical,...(vacas?{beforeMechanicalCorridor:'las-vacas',hillTolerance:.045,hillRadiusM:850,hillSeverity:5,maxRideGrade:.075}:{}),...(id==='antigua'&&options.preferParkCorridor===true&&esCorredorParquesPosible(g,a,b)&&validConfirmation(options.parkCorridorPermission,options)&&validConfirmation(options.parkRampPermission,options)?{afterMechanicalCorridor:'duque-recreo-san-antonio'}:{})};
      // The exact explicit facility API keeps access, direction and closure guards.
      r=viaMechanical(g,a,b,o,normal,id);
    }
    if(!r||!s.ids.every(id=>r.mechanicalUsed.includes(id)))continue;
    const saved=normal.humanAscenso-r.humanAscenso,effortSaved=normal.humanEffort-r.humanEffort;
    const acceptable=saved>=Math.max(3,normal.humanAscenso*.12)&&effortSaved>=3&&r.km<=normal.km*2+.35&&r.min<=normal.min*2+8&&r.unknownElevationM<=normal.unknownElevationM+70;
    // Strongly favor reducing total human ascent; time and length are secondary
    // once the path is feasible and within the generous detour cap.
    const score=r.humanEffort+r.min*.22+r.km*1.5;
    results.push({...s,route:r,humanAscensoSaved:rounded(saved),humanEffortSaved:rounded(effortSaved),acceptable,score:rounded(score),reason:acceptable?'Menos subida humana con infraestructura asistida.':'No ahorra suficiente esfuerzo humano o implica desvío excesivo.'});
  }
  const ranked=results.slice().sort((x,y)=>x.score-y.score),best=ranked.find(x=>x.acceptable);
  return {baseline:normal,suggestions,candidates:ranked,preferred:best??null};
}
export function calcularRuta(graph,origin,destination,options={}){
  if(!graph)return null;
  if(options._misticaNight===undefined)options={...options,_misticaNight:misticaNight(Number.isFinite(options.time)?options.time:Date.now())};
  if(Array.isArray(options.temporaryRoads)){const temp=new Map();for(const r of options.temporaryRoads){const n=normalStreet(r?.street),priority={motor:0,walk:1,blocked:2};if(n&&Object.hasOwn(priority,r.mode)&&(!temp.has(n)||priority[r.mode]>priority[temp.get(n)]))temp.set(n,r.mode);}options={...options,_temporaryRoads:temp};}
  if(options.easyMode===true&&options.perfil==='equilibrio'){
    const ordinaryOptions={...options,easyMode:false},normal=calcularRuta(graph,origin,destination,ordinaryOptions);if(!normal)return null;
    // Do not reinterpret a corridor the rider has explicitly calibrated.
    if(options.preferViaMechanical||options.preferRiverCorridor||normal.preferredCorridors?.some(x=>['san-antonio-sur','river-adaja-soto','station-rail','duque-recreo-san-antonio','las-vacas','carril-sur','carril-sur-juventud','casa-soto-madrid','gansino-naturavila','soto-sur-sonsoles','soto-n403-sonsoles'].includes(x))||esAtajoSanAntonioPosible(graph,origin,destination))return {...normal,easyMode:true,easyReason:'Preferencia de recorrido conservada.'};
    const soft=calcularRuta(graph,origin,destination,{...ordinaryOptions,easyWeight:true,humanEffortPreference:true,preferAssistedAscent:true,preferGreen:true,preferCycleway:true,cyclewayWeight:options.cyclewayWeight??.65});
    const metric=r=>r.humanEffort+Math.max(0,(r.maxUphillGradePct??0)-4)*2.5;
    const ok=soft&&soft.humanAscenso<=normal.humanAscenso+2&&soft.humanEffort<=normal.humanEffort+.5&&(soft.walk_m<=normal.walk_m+180||soft.humanEffort<=normal.humanEffort-2)&&metric(soft)<=metric(normal)-2&&soft.km<=normal.km*1.85+.30&&soft.min<=normal.min*2.0+10&&soft.unknownElevationM<=normal.unknownElevationM+70&&new Set(soft.segments.map(x=>x.id)).size===soft.segments.length;
    const picked=ok?soft:normal;return {...picked,easyMode:true,easyReason:ok?'Menor esfuerzo y pendientes, aunque tarde más.':'No se encontró una alternativa con menor esfuerzo dentro de un rodeo razonable.',easyBaseline: {km:normal.km,min:normal.min,humanAscenso:normal.humanAscenso,humanEffort:normal.humanEffort,maxUphillGradePct:normal.maxUphillGradePct,walk_m:normal.walk_m}};
  }

  const g=prepararGrafo(graph),a=asPoint(origin),b=asPoint(destination);if(!validPoint(a)||!validPoint(b)||meters(a,b)<2)return null;
  if(Number.isFinite(options.hillRadiusM))options={...options,_hillCenter:a};
  if(Array.isArray(options.preferViaMechanical)&&options.preferViaMechanical.length){
    const ids=options.preferViaMechanical.filter(x=>typeof x==='string');
    if(ids.length===options.preferViaMechanical.length)return viaMechanicalChain(g,a,b,options,ids);
  }
  const autoAssist=options.preferAssistedAscent===true&&!options.preferViaMechanical&&!options.preferRiverCorridor;
  if(autoAssist)options={...options,humanEffortPreference:true};
  let base=calculateBase(g,a,b,autoAssist?{...options,mechanical:{}}:options);if(!base&&options.preferMadridDescent===true&&options.requiredPublicNodes?.length)base=calculateBase(g,a,b,{...options,requiredPublicNodes:undefined});
  if(options.preferNorthRiver===true&&options.perfil!=='rapido'&&base?.segments.some(s=>s.mode==='bici'&&NORTH_RIVER_PRIORITY.has(s.way))){const neutral=calculateBase(g,a,b,{...(autoAssist?{...options,mechanical:{}}:options),preferNorthRiver:false});if(neutral&&(base.km>neutral.km*1.65+.30||base.min>neutral.min*1.8+6||base.humanAscenso>neutral.humanAscenso+10||base.walk_m>neutral.walk_m+120||new Set(base.segments.map(s=>s.id)).size!==base.segments.length))base=neutral;}
  // Prefer the actual public Gansino gateway over an informal track shortcut.
  // Use only existing legal edges and reject excessive detours or more climbing.
  if(options.preferNorthRiver===true&&options.perfil!=='rapido'&&base&&g.southCorridor?.naturavila?.coverage){
    const nat=new Set(g.southCorridor.naturavila.ways),nm=r=>r.segments.filter(s=>s.mode==='bici'&&nat.has(s.way)).reduce((v,s)=>v+s.distanceM,0),first=nat.has(base.segments[0]?.way),last=nat.has(base.segments.at(-1)?.way),total=g.southCorridor.naturavila.lengthM;
    if(first!==last&&nm(base)>1000&&nm(base)<total-150){
      const idx=g.nodes.findIndex(n=>n[3]===g.southCorridor.naturavila.fromNode);if(idx>=0){const gateway=point(g,idx),city=first?b:a;
        if(city[1]<-.6715||city[0]>40.649){const o={...(autoAssist?{...options,mechanical:{}}:options),maxSnapM:options.maxSnapM??45},strict={...o,maxSnapM:1};const x=calculateBase(g,a,gateway,first?strict:o),y=calculateBase(g,gateway,b,last?strict:o),joined=x&&y&&joinRoutes(x,y);
          if(joined){const cand=summarize(g,joined.segments,joined.snap,o,['gansino-naturavila']);if(nm(cand)>=nm(base)+150&&cand.km<=base.km*1.25+.3&&cand.min<=base.min*1.5+3&&cand.humanAscenso<=base.humanAscenso+18&&cand.walk_m<=base.walk_m+120&&new Set(cand.segments.map(s=>s.id)).size===cand.segments.length)base=cand;}
        }
      }
    }
  }
  const sr=g.stationRail;
  // The downhill preference must not reward a longer detour via a different
  // avenue when the ordinary legal path already follows the descent and
  // avoids uphill traffic. Preserve short walking connectors and restrictions.
  if(options.avenidaDownhillPreference===true&&base?.downhillAvenueM>200&&!options.preferViaMechanical&&!options.preferRiverCorridor){
    const normal=calculateBase(g,a,b,{...options,avenidaDownhillPreference:false,...(autoAssist?{mechanical:{}}:{})});
    if(normal&&base.km>normal.km*1.15+.05&&normal.uphillAvenueM<=base.uphillAvenueM+10&&normal.downhillAvenueM>=base.downhillAvenueM*.95&&normal.pedalAscenso<=base.pedalAscenso+2)base=normal;
  }
  if(typeof options.preferViaMechanical==='string'&&options.preferViaMechanical){
    if(['carril-sur-las-vacas','carril-sur-juventud-las-vacas'].includes(options.beforeMechanicalCorridor)&&!mechanicalOpen('antigua',options)){
      const closedJuventud=options.beforeMechanicalCorridor==='carril-sur-juventud-las-vacas';const avoid=[];for(const e of g.edges){const w=g.ways[e[2]],aa=g.nodes[e[0]],bb=g.nodes[e[1]];if(w[0]===1465740254&&aa[2]!=null&&bb[2]!=null&&aa[2]>bb[2])avoid.push({edgeId:edgeId(g.nodes,g.ways,e),direction:'reverse',preference:'avoid'});if(closedJuventud&&w[0]===46621908)avoid.push({edgeId:edgeId(g.nodes,g.ways,e),direction:'forward',preference:'avoid'});}
      const lane=calculateBase(g,a,b,{...options,mechanical:{},requiredPublicNodes:closedJuventud?[13021912277,595770522,595770580,244750023,3750366957,627672112]:[13021912299,12593847870,12593847869,13021912284,3750366957,627672112],manualRules:[...(options.manualRules??[]),...avoid]});
      if(lane&&lane.cycleway_m>=(closedJuventud?400:850)&&(!base||lane.km<=base.km*1.75+.25&&lane.humanAscenso<=base.humanAscenso+32&&lane.maxUphillGradePct<base.maxUphillGradePct)&&new Set(lane.segments.map(s=>s.id)).size===lane.segments.length){const prior=base;base={...lane,closedLaneTradeoff:prior?{extraMin:rounded(lane.min-prior.min),extraClimb:rounded(lane.humanAscenso-prior.humanAscenso)}:null,preferredCorridors:[...(lane.preferredCorridors||[]),closedJuventud?'carril-sur-juventud':'carril-sur'],warnings:[...(lane.warnings||[]),'Cuesta Antigua no confirmada: se mantiene el carril bici y se evita el bucle, pero esta alternativa puede exigir más subida propia.']};}
      else if(base)base={...base,closedLaneUnavailable:true,warnings:[...(base.warnings||[]),'Cuesta Antigua cerrada o sin confirmar: el carril sur completo exigiría un rodeo repetido o mayor esfuerzo. Se muestra una alternativa convencional, no un bucle.']};

    }return viaMechanical(g,a,b,options,base,options.preferViaMechanical);
  }
  if(options.preferParkCorridor===true&&!options.preferRiverCorridor&&esCorredorParquesPosible(g,a,b)){
    // Cheap eligibility only when permissions are absent. A full hypothetical
    // corridor search is explicitly requested via alternativaCorredorParques.
    if(!validConfirmation(options.parkCorridorPermission,options)||!validConfirmation(options.parkRampPermission,options)){
      if(base)base={...base,parkGeneral:{variant:'recreo-san-antonio',reason:'Corredor verde posible; simular para comparar y verificar permisos de parques y rampa.',reasonable:null,previewAvailable:true}};
    }else{
      const park=alternativaCorredorParques(g,a,b,autoAssist?{...options,mechanical:{}}:options,base);
      if(park?.preferred){base={...park.candidate,parkGeneral:{variant:park.variant,reason:park.reason,normalKm:park.baseline?.km,normalMin:park.baseline?.min,reasonable:true}};if(!autoAssist)return base;}
      else if(park&&base)base={...base,parkGeneral:{variant:park.variant,reason:park.reason,reasonable:park.reasonable,candidateKm:park.candidate.km,candidateMin:park.candidate.min,candidatePedalAscenso:park.candidate.pedalAscenso}};
    }
  }
  if(options.preferSanAntonioCrossing!==false&&options.perfil==='equilibrio'&&!options.preferViaMechanical&&!options.preferRiverCorridor&&esAtajoSanAntonioPosible(g,a,b)){
    if(!validConfirmation(options.parkCorridorPermission,options)||!validConfirmation(options.parkRampPermission,options)){if(base)base={...base,sanAntonioCrossing:{previewAvailable:true}};}
    else{const x=alternativaSanAntonio(g,a,b,options,base);if(x?.preferred)return {...x.candidate,sanAntonioCrossing:{previewAvailable:false,used:true}};else if(base)base={...base,sanAntonioCrossing:{previewAvailable:true,reasonable:x?.reasonable??false}};}
    if(options.preferSanAntonioCrossing===true&&base)return base;
  }
  if(autoAssist&&base){
    const candidates=sugerenciasAscensoAsistido(g,a,b,options,base);
    if(candidates.length){
      const assistance=candidates.some(c=>c.confirmed)?alternativasAscensoAsistido(g,a,b,options,base):null;
      const result=assistance?.preferred?.route??base;
      const summaries=assistance?.candidates.map(({route,...c})=>({...c,km:route.km,min:route.min,humanAscenso:route.humanAscenso,walkingAscenso:route.walkingAscenso,pedalAscenso:route.pedalAscenso}))??[];
      base={...result,assistedAscent:{suggestions:candidates,candidates:summaries,used:assistance?.preferred?.id??null,baselineHumanAscenso:base.humanAscenso,baselineHumanEffort:base.humanEffort,baselineKm:base.km,baselineMin:base.min,previewAvailable:candidates.some(c=>!c.closed&&!c.confirmed)}};
      if(assistance?.preferred)return base;
    }
  }
  // Public geofences only, no owner addresses. The known outward leisure
  // route is automatic; reverse is explicit via the same connected corridor.
  const fourPosts=[40.659913669,-4.711065719],soto=[40.641532374,-4.708164594];
  const outward=meters(a,fourPosts)<380&&meters(b,soto)<550,riverReverse=meters(b,fourPosts)<380&&meters(a,soto)<550;
  if((options.preferRiverCorridor!==false&&outward)||(options.preferRiverCorridor===true&&riverReverse))return viaRiverCorridor(g,a,b,options,base,riverReverse);
  if(!sr||options.preferStationPath===false)return base;
  const ei=g.nodes.findIndex(n=>n[3]===sr.entryNode),ti=g.nodes.findIndex(n=>n[3]===sr.targetNode);
  if(ei<0||ti<0)return base;
  const entry=point(g,ei),target=point(g,ti),railLength=sr.preferredLengthM??309;
  // Only for the approach from the neighborhood side towards the bridge,
  // including pass-through trips whose original connected path crosses the
  // same zebra in that direction. Never drag a same-side trip via the bridge.
  const toBridge=meters(b,target)<=85,throughBridge=!toBridge&&base?.segments.some(s=>s.way===RAIL_CROSS&&s.direction==='reverse'&&s.mode==='pie');
  // The return keeps its independent directed descent preference.
  if((!toBridge&&!throughBridge)||meters(a,target)<180||meters(a,entry)>1800||meters(a,entry)>meters(a,target)+160)return base;
  const complete=r=>r&&r.stationRailM>=railLength*.85&&r.segments.some(s=>s.way===RAIL_CROSS&&s.mode==='pie')&&!r.segments.some(s=>s.name==='Glorieta de Villeneuve sur Lot'&&s.mode==='bici');
  if(complete(base))return summarize(g,base.segments,base.snap,options,['station-rail']);
  const tail=calculateBase(g,entry,throughBridge?target:b,options);
  if(!complete(tail))return base;
  const head=meters(a,entry)<2?null:calculateBase(g,a,entry,options);
  if(meters(a,entry)>=2&&!head)return base;
  let joined=joinRoutes(head,tail);if(!joined)return base;
  if(throughBridge){
    const onward=calculateBase(g,target,b,options);
    if(!onward||onward.segments.some(s=>s.way===RAIL_CROSS||s.way===RAIL_WAY))return base;
    joined=joinRoutes(joined,onward);if(!joined)return base;
  }
  const seg=joined.segments,snap=joined.snap;
  const candidate=summarize(g,seg,snap,options,['station-rail']);
  // Preserve the strong personal preference when the actual mapped route is
  // reasonably comparable; never force a large detour for an unrelated trip.
  if(base&&candidate.km>(throughBridge?Math.min(base.km*1.25,base.km+.35):Math.max(base.km*1.6,base.km+.35)))return base;
  return candidate;
}
export function alternativasRutas(graph,origin,destination,options={}){
  const results=[];
  for(const perfil of ['equilibrio','suave','rapido']){
    // Evaluate the expensive general assisted-ascent comparison only once,
    // in the recommended equilibrium profile. Explicit facility requests
    // retain their full behavior across the three profiles.
    const plainAlternative=options.preferAssistedAscent===true&&!options.preferViaMechanical&&perfil!=='equilibrio';
    const cycleAlternative=['carril-sur-las-vacas','carril-sur-juventud-las-vacas','soto-sur-sonsoles'].includes(options.beforeMechanicalCorridor)&&perfil!=='equilibrio';
    const perProfile=cycleAlternative?{...options,perfil,previewSouthWest:false,preferViaMechanical:undefined,beforeMechanicalCorridor:undefined,afterMechanicalCorridor:undefined,preferAssistedAscent:false,mechanical:{},preferCycleway:perfil==='suave',humanEffortPreference:perfil==='suave'}:plainAlternative?{...options,perfil,preferAssistedAscent:false,mechanical:{},humanEffortPreference:perfil==='suave'}:{...options,perfil};
    const r=calcularRuta(graph,origin,destination,perProfile);if(!r)continue;
    const signature=r.segments.map(s=>s.id+'#'+s.direction+'#'+s.mode).join('|');
    const existing=results.find(x=>x._signature===signature);
    if(existing){existing.perfiles.push(perfil);continue;}
    results.push({...r,perfiles:[perfil],_signature:signature});
  }
  return results.map(({_signature,...r})=>r);
}
