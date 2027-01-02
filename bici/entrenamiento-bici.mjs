// Voluntary cycle training. All input is local, aggregated and optional.
// No raw GPS, health inference, network requests, persistence or navigation edits.
const DAY=86400000, HOUR=3600000, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const round=(n,d=1)=>Number.isFinite(n)?Number(n.toFixed(d)):null;
const day=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const q=(xs,f=.65)=>{let a=xs.filter(Number.isFinite).sort((a,b)=>a-b);if(!a.length)return null;let p=(a.length-1)*f,i=Math.floor(p);return a[i]+(a[Math.min(i+1,a.length-1)]-a[i])*(p-i);};
const READY=new Set(['bien','fatiga','dolor','mareo','desconocido']);
const effortValue=x=>['suave','moderado','duro'].includes(norm(x))?norm(x):null;
const readinessValue=x=>READY.has(norm(x))?norm(x):'desconocido';
// Only optional reliable aggregate of a completed, actually observed climb.
// A planned route's maxGrade is NOT accepted as measured performance.
function observedClimb(c){
 if(!c||c.reliable!==true||c.completedByBicycle!==true||!['gps-observed','matched-observed'].includes(c.source)||!finite(c.coverage,.9,1)||!finite(c.sustainedGradePct,0,25)||!finite(c.lengthM,30,10000))return null;
 return {sustainedGradePct:round(c.sustainedGradePct),lengthM:round(c.lengthM,0)};
}
function completed(r,now){
 if(!r||typeof r.id!=='string'||!r.id||!finite(r.t,1,now+60000)||!finite(r.m,30,1e7)||!finite(r.active,10,172800))return null;
 const measured=finite(r.elev,0,Math.min(5000,r.m*.35))&&r.elevationReliable!==false?r.elev:null;
 return {id:r.id,t:r.t,m:r.m,activeMin:r.active/60,elev:measured,effort:effortValue(r.effort),readiness:readinessValue(r.readiness),climb:observedClimb(r.climb)};
}
function cleanRides(rides,now){const seen=new Set(),out=[];for(let r of Array.isArray(rides)?rides:[]){const c=completed(r,now);if(!c||seen.has(c.id))continue;seen.add(c.id);out.push(c);}return out.sort((a,b)=>b.t-a.t);}
// Returns a plan, never schedules a ride. A target is a comfortable upper
// guide for an optional outing, not a required quota or clinical prescription.
export function trainingPlan(rides,nowOrOptions=Date.now()){
 const o=typeof nowOrOptions==='number'?{now:nowOrOptions}:nowOrOptions??{},now=finite(o.now,1,9e15)?o.now:Date.now(),readiness=readinessValue(o.readiness),all=cleanRides(rides,now),recent=all.filter(r=>r.t>=now-28*DAY),usable=recent.filter(r=>r.activeMin>=3&&r.m>=200),rated=usable.filter(r=>r.effort),comfortable=rated.filter(r=>['suave','moderado'].includes(r.effort)&&!['fatiga','dolor','mareo'].includes(r.readiness)),distinct=new Set(comfortable.map(r=>day(r.t))).size,measured=comfortable.filter(r=>r.elev!==null),climbs=comfortable.filter(r=>r.climb),climbDays=new Set(climbs.map(r=>day(r.t))).size,measuredDays=new Set(measured.map(r=>day(r.t))).size;
 const prior=comfortable.length?comfortable:usable,baseMinutes=q(prior.map(r=>r.activeMin)),baseAscent=q((comfortable.length?measured:prior).map(r=>r.elev)),baseGrade=climbDays>=3?q(climbs.map(r=>r.climb.sustainedGradePct)):null,baseLength=climbDays>=3?q(climbs.map(r=>r.climb.lengthM)):null;
 const baseline={activeMin:round(baseMinutes),ascensoM:round(baseAscent),sustainedGradePct:round(baseGrade),climbLengthM:round(baseLength,0),ratedRides:rated.length,comfortableRides:comfortable.length,comfortableDays:distinct,measuredElevationRides:measured.length,measuredElevationDays:measuredDays,observedClimbRides:climbs.length,observedClimbDays:climbDays};
 const nearHard=recent.some(r=>r.effort==='duro'&&now-r.t<72*HOUR),nearUnwell=recent.some(r=>['fatiga','dolor','mareo'].includes(r.readiness)&&now-r.t<72*HOUR),last=all[0],gapDays=last?Math.max(0,Math.floor((now-last.t)/DAY)):null;
 const week=all.filter(r=>r.t>=now-7*DAY),weekSummary={trips:week.length,activeMin:round(week.reduce((s,r)=>s+r.activeMin,0)),ascensoM:week.length&&week.every(r=>r.elev!==null)?round(week.reduce((s,r)=>s+r.elev,0)):null,measuredElevationRides:week.filter(r=>r.elev!==null).length,optional:true};
 const target={activeMin:round(baseMinutes??15),ascensoM:round(baseAscent??10),sustainedGradePct:round(baseGrade??3),climbLengthM:round(baseLength??80,0),dimension:null,estimated:true};
 let status='base',level=1,headline='Empezar sin presión',advice='Si te apetece practicar, elige una salida corta y una cuesta suave. Puedes repetirla o volver por llano.',canProgress=false;
 if(readiness==='dolor'||readiness==='mareo'){
  return {v:1,level:0,status:'pausa',headline:'Hoy no toca entrenar',advice:'No continúes entrenando con dolor o mareo. Si estás en marcha, detente en un lugar seguro. Si es intenso o persiste, busca ayuda sanitaria.',target:null,baseline,week:weekSummary,canProgress:false,goal:'Madrigal de las Altas Torres',localOnly:true,suggestedMode:'descanso',readiness};
 }
 if(readiness==='fatiga'||nearHard||nearUnwell){
  status='recuperar';level=0;headline='Recuperar también cuenta';advice='No aumentes la carga. Descansa o sal por llano solo si te encuentras bien y te apetece.';
  target.activeMin=round(Math.min(target.activeMin,12));target.ascensoM=round(Math.min(target.ascensoM,5));target.sustainedGradePct=2;target.climbLengthM=50;
 }else if(gapDays!==null&&gapDays>=14){
  status='retomar';headline='Retomar con calma';advice='Ha pasado un tiempo. Prueba algo más corto y suave que lo habitual, sin compensar días perdidos.';
  target.activeMin=round(Math.min(15,target.activeMin*.8));target.ascensoM=round(Math.min(10,target.ascensoM*.8));target.sustainedGradePct=Math.min(3,target.sustainedGradePct);target.climbLengthM=Math.min(80,target.climbLengthM);
 }else if(distinct>=3&&comfortable.length>=3&&!recent.slice(0,3).some(r=>r.effort==='duro')){
  // A single conservative step, never increase ascent, steepness and time
  // together. Do not advance steepness without a reliable observed baseline.
  status='progresar';level=baseGrade!==null?3:2;canProgress=true;headline='Un pequeño paso más';
  if(baseGrade!==null&&baseGrade>=1&&baseGrade<12){target.sustainedGradePct=round(baseGrade+Math.min(.5,baseGrade*.08));target.dimension='pendiente';advice='Prueba un tramo ligeramente más inclinado, de duración y desnivel parecidos a lo que ya haces con comodidad.';}
  else if(baseAscent!==null&&measuredDays>=3&&baseAscent>=3){target.ascensoM=round(baseAscent+Math.min(5,baseAscent*.08));target.dimension='ascenso';advice='Si hoy te encuentras bien, prueba un poco más de subida total, sin aumentar la pendiente ni la duración.';}
  else if(baseMinutes!==null&&baseMinutes>=5){target.activeMin=round(baseMinutes+Math.min(3,baseMinutes*.08));target.dimension='duracion';advice='Si te apetece, alarga un poco una salida que ya te resulta cómoda. No busques cuestas más duras todavía.';}
  else{canProgress=false;status='repetir';level=1;headline='Afianza lo conocido';advice='Repite una salida cómoda; todavía no hay una base suficientemente fiable para aumentar la dificultad.';}
 }else if(usable.length){status='repetir';headline='Ganar confianza, no velocidad';advice='Repite recorridos cómodos y, si quieres, marca cómo te sentiste al terminar. No aumentaremos dificultad por falta de datos.';}
 const gradeKnown=baseGrade!==null,ascentKnown=baseAscent!==null;return {v:1,level,status,headline,advice,target,baseline,week:weekSummary,canProgress,goal:'Madrigal de las Altas Torres',goalNote:'Objetivo aspiracional: aproximarse poco a poco, sin intentar la cuesta completa hasta que los anteriores escalones resulten cómodos. No hay fecha límite.',localOnly:true,suggestedMode:status==='recuperar'?'descanso-o-suave':'entrenamiento-voluntario',readiness,gradeKnown,ascentKnown,progressNote:'El desnivel registrado por GPS es orientativo y no distingue pedalear de caminar. El esfuerzo percibido es voluntario.'};
}
// Optional adapter; no storage writes and never returns raw trip entries.
export function localTrainingPlan({storage=globalThis.localStorage,now=Date.now(),readiness}={}){let rides=[];try{const v=JSON.parse(storage?.getItem('bici:app:v1')??'null');if(Array.isArray(v?.rides))rides=v.rides}catch{}return trainingPlan(rides,{now,readiness});}
// Forecast for a real, calculated route. Measure only continuous bike segments.
// No route is fabricated; unknown elevations remain unknown.
export function routeTrainingMetrics(route){
 if(!route||!Array.isArray(route.segments)||!route.segments.length||!finite(route.min,.1,2880)||!finite(route.km,.001,1000))return null;
 let rideM=0,knownM=0,ascent=0,walkM=0,uncertain=false,longest=0,run=0,windows=[],chain=[];
 const flush=()=>{if(chain.length){let x=0,y=0,pts=[[0,0]];for(let s of chain){x+=s.m;y+=s.dh;pts.push([x,y]);}for(let window of [50,100]){for(let i=0;i<pts.length;i++){let end=pts[i][0]+window;if(end>x+.001)break;let k=i+1;while(k+1<pts.length&&pts[k][0]<end)k++;let [lo,h0]=pts[k-1],[hi,h1]=pts[k],h=h0+(h1-h0)*(end-lo)/Math.max(.001,hi-lo);windows.push((h-pts[i][1])/window*100);}}if(x>=25&&x<50)windows.push(y/x*100);}chain=[];};
 for(let s of route.segments){const m=s.distanceM??s.distance;if(!finite(m,.01,1e6)){uncertain=true;flush();run=0;continue;}if(s.mode!=='bici'||s.mechanicalId){walkM+=m;flush();run=0;continue;}rideM+=m;if(s.accessUnverified||s.elevUnknown)uncertain=true;const dh=finite(s.elevationStartM,-500,9000)&&finite(s.elevationEndM,-500,9000)?s.elevationEndM-s.elevationStartM:finite(s.ascenso,0,5000)&&finite(s.descenso,0,5000)&&!s.elevUnknown?s.ascenso-s.descenso:null;if(dh===null||Math.abs(dh)>m*.35+.5){uncertain=true;flush();run=0;continue;}knownM+=m;ascent+=Math.max(0,dh);chain.push({m,dh});if(dh/m>=.008){run+=m;longest=Math.max(longest,run)}else run=0;}
 flush();const coverage=rideM?knownM/rideM:0;
 return {estimate:true,activeMin:round(route.min),km:round(route.km,2),pedalAscensoM:coverage>=.95?round(ascent):null,sustainedGradePct:coverage>=.95&&windows.length?round(Math.max(0,...windows)):null,climbLengthM:coverage>=.95?round(longest,0):null,rideM:round(rideM,0),walkM:round(walkM,0),elevationCoverage:round(coverage,2),uncertain,simulated:route.simulated===true};
}
export function recommendTrainingRoutes(candidates,plan,options={}){
 if(!plan?.target||['pausa','recuperar'].includes(plan.status)||options.optIn!==true||!Array.isArray(candidates))return [];
 const target=plan.target,out=[];if(!finite(target.ascensoM,0,5000)||!finite(target.sustainedGradePct,0,25)||!finite(target.activeMin,.1,2880)||!finite(target.climbLengthM,0,10000))return [];
 for(const [index,c] of candidates.entries()){const route=c?.route??c;const m=routeTrainingMetrics(route);if(!m||m.simulated||m.uncertain||m.pedalAscensoM===null||m.sustainedGradePct===null||route.navigationReady===false&&options.requireNavigationReady===true||route.snap?.origin>30||route.snap?.destination>30||m.rideM<200||m.walkM>Math.max(100,m.rideM*.20))continue;
  // A route may be shorter/easier than target; no upper limit is a quota.
  if(m.pedalAscensoM>target.ascensoM*1.1+1||m.sustainedGradePct>target.sustainedGradePct+.3||m.activeMin>target.activeMin*1.2+2||(m.climbLengthM>target.climbLengthM*1.2+20&&(target.sustainedGradePct>3||m.sustainedGradePct>3)))continue; // a longer very gentle rise within ascent/time caps is a valid base option
  const score=Math.abs(target.ascensoM-m.pedalAscensoM)*.5+Math.abs(target.sustainedGradePct-m.sustainedGradePct)*2+Math.abs(target.activeMin-m.activeMin)*.25;
  out.push({index,id:typeof c?.id==='string'?c.id:typeof route?.id==='string'?route.id:null,name:typeof c?.name==='string'?c.name:typeof route?.name==='string'?route.name:'Ruta calculada',metrics:m,fit:'dentro-del-objetivo',reason:'Ruta calculada dentro del margen suave. El desnivel y el tiempo son estimaciones, no una prueba de capacidad.',score:round(score,2)});
 }
 return out.sort((a,b)=>a.score-b.score).slice(0,Math.min(3,clamp(options.limit??3,1,3)));
}
// Optional on-device coach. No audio, no speed target, no route alteration.
// The app controls whether to speak these short phrases; navigation always wins.
export class ClimbCoach{
 constructor({enabled=false,cooldownMs=90000,maxMessages=3}={}){this.enabled=enabled===true;this.cooldownMs=Math.max(90000,finite(cooldownMs,0,3600000)?cooldownMs:90000);this.maxMessages=Math.min(3,Math.max(0,Number.isInteger(maxMessages)?maxMessages:3));this.reset();}
 reset(){this.lastAt=-Infinity;this.count=0;this.safetySent=false;this.climb=null;this.lastSample=null;this.since=null;this.startM=null;this.milestones=new Set();this.usedPhrases=new Set();}
 sample(s={}){
  if(!this.enabled||s.active!==true||!finite(s.now,0,9e15))return null;const t=s.now,ready=readinessValue(s.readiness);
  if(ready==='dolor'||ready==='mareo'||ready==='fatiga'){if(this.safetySent)return null;this.safetySent=true;return {kind:'pausa',text:'Busca un lugar seguro, para y descansa. No hace falta seguir hoy.'};}
  if(this.safetySent||this.count>=this.maxMessages)return null;
  const motion=norm(s.motion),unsafe=s.navPriority!==false||s.reliable!==true||s.isWalking!==false||!finite(s.speedMps,.4,9)||!finite(s.gradePct,3,20)||motion.includes('parada')||motion.includes('posible tramo a pie')||motion.includes('vibracion intensa')||motion.includes('sin datos fiables')||s.atCrossing===true||s.atTurn===true;
  if(unsafe){this.since=null;this.startM=null;this.lastSample=null;return null;}
  const id=typeof s.climbId==='string'&&s.climbId?s.climbId:'actual';if(id!==this.climb){this.climb=id;this.since=t;this.startM=finite(s.progressM,0,1e6)?s.progressM:null;this.milestones.clear();}
  if(this.lastSample===null||t-this.lastSample>15000||t<this.lastSample){this.since=t;this.startM=finite(s.progressM,0,1e6)?s.progressM:null;}
  this.lastSample=t;if(this.since===null)this.since=t;
  const length=finite(s.climbLengthM,30,1e6)?s.climbLengthM:null,p=finite(s.progressM,0,1e6)?s.progressM:null,travelled=p!==null&&this.startM!==null?p-this.startM:null;
  if(t-this.since<18000||travelled===null||travelled<15||t-this.lastAt<this.cooldownMs)return null;
  const ratio=length!==null&&p!==null?clamp(p/length,0,1):null;let marker,text;
  if(ratio!==null&&ratio>=.7&&!this.milestones.has('70')){marker='70';text='Ya has avanzado buena parte. Sigue a tu ritmo, si te sientes cómodo.';}
  else if(ratio!==null&&ratio>=.4&&!this.milestones.has('40')){marker='40';text='Buen avance. Respira con calma y elige un desarrollo cómodo.';}
  else if(!this.milestones.has('inicio')){marker='inicio';text=s.gradePct>=9?'Es una cuesta exigente. Baja el desarrollo; bajarte también está bien.':'Tu ritmo está bien. No hace falta ir más rápido.';}
  else return null;
  this.milestones.add(marker);if(this.usedPhrases.has(text))return null;this.usedPhrases.add(text);this.lastAt=t;this.count++;return {kind:'animo',text};
 }
}
