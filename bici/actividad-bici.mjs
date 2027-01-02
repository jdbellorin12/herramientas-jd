// Experimental, local-only sensor fusion for Bici. Evidence scores are heuristic,
// NOT calibrated probabilities, fitness measurements, actual cadence/RPM, or
// mechanical diagnoses. No GPS coordinates, audio recording, raw sensor export,
// persistent audio, network access, or recognition/transcription of voices.
const MODES=new Set(['manillar','bolsillo','mano','desconocido']);
const LABELS=new Set(['pedaleo','andar','parada','desconocido']);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const num=(x,lo=-Infinity,hi=Infinity)=>Number.isFinite(x)&&x>=lo&&x<=hi;
const seconds=()=>globalThis.performance?.now?.()??Date.now();
const median=v=>{if(!v.length)return null;const a=v.slice().sort((x,y)=>x-y),i=(a.length-1)/2;return (a[Math.floor(i)]+a[Math.ceil(i)])/2;};
const avg=v=>v.reduce((s,x)=>s+x,0)/Math.max(1,v.length);
const magnitude=v=>Math.hypot(...v);
const vec=x=>x&&[x.x,x.y,x.z].every(v=>num(v,-100,100))?[x.x,x.y,x.z]:null;
const rot=x=>x&&[x.alpha,x.beta,x.gamma].every(v=>num(v,-2000,2000))?Math.hypot(x.alpha,x.beta,x.gamma):null;
const fixed=(x,n=2)=>Number.isFinite(x)?+x.toFixed(n):null;
const empty=reason=>({activity:'desconocido',confidence:0,confidenceLabel:'sin evidencia',reason,motion:null,acoustic:null,experimental:true});
const DEFAULT_MOUNT='desconocido';
const mountOK=m=>MODES.has(m)?m:DEFAULT_MOUNT;
const MICRO_OFF=()=>({enabled:false,quality:'desactivado',cue:'ninguno',confidence:0,reason:'Micrófono desactivado; no se escucha ni graba.'});
const AUDIO_QUALITY=new Set(['ok','silencio','viento_posible','voz_o_ruido_medio','saturado','insuficiente']);
const MAX_MOTION=1100,MAX_AUDIO=300;

// Resample irregular DeviceMotion events to a 20 Hz grid. Drop stale,
// insufficient, interrupted or low-rate windows rather than infer an activity.
// Remove mean per axis; autocorrelation is orientation-independent as a sum of
// per-axis dot products, but actual motion profile still depends on mounting.
function extractMotion(samples,now){
 const w=samples.filter(p=>p.t<=now+1&&p.t>=now-6500);
 if(w.length<28||now-w.at(-1).t>700||w.at(-1).t-w[0].t<3500)return null;
 const span=w.at(-1).t-w[0].t,rate=(w.length-1)*1000/span;
 if(rate<9||w.some((p,i)=>i>0&&p.t-w[i-1].t>600))return null;
 const step=50,N=Math.min(120,1+Math.floor(span/step)),end=w.at(-1).t,start=end-(N-1)*step;
 let j=0;const series=[];
 for(let i=0;i<N;i++){const t=start+i*step;while(j+1<w.length&&w[j+1].t<t)j++;const a=w[j],b=w[Math.min(j+1,w.length-1)],f=b.t>a.t?clamp((t-a.t)/(b.t-a.t),0,1):0;series.push(a.v.map((x,k)=>x+f*(b.v[k]-x)));}
 const centre=[0,1,2].map(k=>avg(series.map(v=>v[k]))),x=series.map(v=>v.map((q,k)=>q-centre[k]));
 let power=0,diff=0;for(let i=0;i<x.length;i++){power+=x[i].reduce((s,z)=>s+z*z,0);if(i)diff+=x[i].reduce((s,z,k)=>s+(z-x[i-1][k])**2,0);}
 const rms=Math.sqrt(power/N),roughness=rms>0.015?Math.sqrt(diff/Math.max(1,N-1))/rms:0;
 const corr=[];const lagMin=6,lagMax=Math.min(34,Math.floor(N/2)); // 0.59–3.33 Hz
 for(let lag=lagMin;lag<=lagMax;lag++){let sum=0,p=0,q=0;for(let i=lag;i<N;i++)for(let k=0;k<3;k++){const a=x[i][k],b=x[i-lag][k];sum+=a*b;p+=a*a;q+=b*b;}corr.push({lag,c:p&&q?sum/Math.sqrt(p*q):0});}
 const peaks=corr.filter((z,i)=>z.c>=.24&&(i===0||z.c>=corr[i-1].c)&&(i===corr.length-1||z.c>=corr[i+1].c));
 const top=peaks.reduce((m,p)=>Math.max(m,p.c),0);
 // Prefer the first peak close to the strongest, limiting repeated-period aliases.
 const peak=peaks.find(p=>p.c>=Math.max(.32,top*.86));
 return {rms,roughness,periodicity:peak?clamp(peak.c,0,1):0,hz:peak&&rms>.04?20/peak.lag:null,rotation:median(w.map(p=>p.rotation).filter(Number.isFinite)),spanSec:span/1000,sampleRate:rate,gravityFallback:w.filter(p=>p.fallback).length>w.length/2};
}
function extractGPS(rows,now){
 const w=rows.filter(x=>x.t<=now+1&&x.t>=now-6500&&x.valid);
 // A recent invalid GPS fix supersedes stale good data instead of borrowing it.
 if(!rows.length||!rows.at(-1).valid||now-rows.at(-1).t>4000||!w.length)return null;
 return {speed:median(w.map(x=>x.speed)),accuracy:median(w.map(x=>x.accuracy)),speedAccuracy:median(w.map(x=>x.speedAccuracy).filter(Number.isFinite)),count:w.length};
}

// Pure acoustic frame summarization. FFT and waveform input are ephemeral
// (typically reused AnalyserNode buffers). Return only aggregate frame features.
export function acousticFrame(wave,db,sampleRate){
 if(!wave||!db||wave.length<16||db.length<16||!num(sampleRate,8000,192000))return null;
 let power=0,peak=0,clipped=0;
 for(const v of wave){if(!num(v,-1.2,1.2))return null;power+=v*v;peak=Math.max(peak,Math.abs(v));if(Math.abs(v)>.985)clipped++;}
 const rms=Math.sqrt(power/wave.length),binHz=sampleRate/(2*db.length),sum=[0,0,0],n=[0,0,0];
 let total=0,weighted=0;
 for(let i=1;i<db.length;i++){const hz=i*binHz;if(hz<40||hz>10000)continue;const v=db[i];if(v===-Infinity)continue;if(!num(v,-300,30))continue;const p=10**(clamp(v,-120,0)/10),k=hz<180?0:hz<3000?1:2;sum[k]+=p;n[k]++;total+=p;weighted+=hz*p;}
 return {rms,peak,crest:rms>1e-8?peak/rms:0,clipped:clipped/wave.length,low:total?sum[0]/total:0,mid:total?sum[1]/total:0,high:total?sum[2]/total:0,centreHz:total?weighted/total:0};
}
function frameOK(f){return !!f&&num(f.rms,0,1.2)&&num(f.peak,0,1.2)&&num(f.crest,0,100)&&num(f.clipped,0,1)&&num(f.low,0,1)&&num(f.mid,0,1)&&num(f.high,0,1)&&num(f.centreHz,0,20000)&&f.low+f.mid+f.high<=1.05;}
function acousticFeatures(rows,now,enabled){
 if(!enabled)return MICRO_OFF();
 const w=rows.filter(r=>r.t<=now+1&&r.t>=now-6500);
 const ret=(quality,cue,confidence,reason,extra={})=>({enabled:true,quality,cue,confidence,reason,...extra});
 if(w.length<20||now-w.at(-1).t>500||w.at(-1).t-w[0].t<2500)return ret('insuficiente','ninguno',0,'Necesito unos segundos de señal acústica local.');
 if(w.filter(x=>x.clipped>.015).length>w.length*.1)return ret('saturado','ninguno',0,'Señal saturada, sin indicio fiable.');
 const rms=median(w.map(x=>x.rms)),low=median(w.map(x=>x.low)),mid=median(w.map(x=>x.mid)),high=median(w.map(x=>x.high));
 if(rms<.002)return ret('silencio','ninguno',0,'Sin señal sonora suficiente.');
 // Triage broad nuisance spectra, NOT voice identification or transcription.
 if(low>.62)return ret('viento_posible','ninguno',0,'Predominan graves compatibles con viento/ruido. Se ignora.');
 if(mid>.76&&high<.19)return ret('voz_o_ruido_medio','ninguno',0,'Predominan frecuencias medias; puede ser voz o tráfico. Se ignora.');
 const baseline=Math.max(.0015,median(w.map(x=>x.rms))),peaks=[];
 for(let i=1;i<w.length-1;i++){const x=w[i],prev=w[i-1],next=w[i+1];
  if(x.low>.50||x.mid>.78||x.high<.21||x.crest<2||x.rms<baseline*1.6||x.rms<prev.rms*1.2||x.rms<next.rms||peaks.length&&x.t-peaks.at(-1)<140)continue;
  peaks.push(x.t);
 }
 const intervals=peaks.slice(1).map((t,i)=>(t-peaks[i])/1000).filter(x=>x>=.28&&x<=2.4);
 const period=median(intervals),dev=period?median(intervals.map(x=>Math.abs(x-period)))/period:Infinity;
 if(peaks.length>=4&&intervals.length>=3&&intervals.length>=peaks.length-2&&dev<.18&&period){
  return ret('ok','ritmo_repetitivo',.55,'Picos acústicos repetitivos; compatibles con un ritmo mecánico, no identificados.',{rhythmHz:fixed(1/period),peaks:peaks.length});
 }
 if(peaks.length>=3)return ret('ok','ruido_irregular',.32,'Picos sonoros irregulares; posible ruido mecánico u otro ruido. Origen sin confirmar.',{peaks:peaks.length});
 if(peaks.length>=1&&now-peaks.at(-1)<1800)return ret('ok','clic_aislado',.35,'Pico breve compatible con un clic o cambio, sin identificar marcha ni origen.',{peaks:peaks.length});
 const variation=median(w.map(x=>Math.abs(x.rms-rms)))/Math.max(.001,rms);
 if(high>.30&&low<.30&&mid<.70&&variation<.42)return ret('ok','sonido_continuo',.25,'Sonido continuo compatible con rodadura, tráfico u otra fuente. No confirmado.');
 return ret('ok','ninguno',0,'Sin patrón acústico suficientemente claro.');
}

function cleanCalibration(x,mount){
 if(x?.v!==1||x.mount!==mount||typeof x.labels!=='object')return null;
 const labels={};for(const k of ['pedaleo','andar','parada']){const q=x.labels[k];if(q&&num(q.n,5,200)&&num(q.rms,0,40)&&num(q.roughness,0,5)&&num(q.periodicity,0,1)&&(q.hz===null||num(q.hz,.4,4))&&num(q.speed,0,20))labels[k]={n:q.n,rms:q.rms,roughness:q.roughness,periodicity:q.periodicity,hz:q.hz,speed:q.speed};}
 return {v:1,mount,labels};
}
function distanceCalibration(m,g,c){
 if(!c||!m||!g)return Infinity;
 const dR=Math.abs(Math.log((m.rms+.12)/(c.rms+.12))),dP=Math.abs(m.periodicity-c.periodicity),dH=m.hz!=null&&c.hz!=null?Math.abs(m.hz-c.hz)/.6:0,dV=Math.abs(g.speed-c.speed)/2,dQ=Math.abs(m.roughness-c.roughness)/.6;
 return dR*.7+dP*.55+dH*.4+dV*.35+dQ*.22;
}
function infer(m,g,a,mount,calibration){
 const result=(activity,score,reason)=>({activity,confidence:clamp(score,0,.92),reason});
 if(!m||!g)return result('desconocido',0,!m?'Acelerómetro insuficiente o interrumpido.':'GPS sin velocidad fiable.');
 const v=g.speed,p=m.periodicity,h=m.hz??0,r=m.rms,rough=m.roughness;
 if(v<.40&&r<.48&&p<.65)return result('parada',.84,'GPS prácticamente inmóvil y poca aceleración.');
 if(v<.55)return result('desconocido',.15,'Movimiento en el sitio o velocidad demasiado baja; podría ser bici parada, mano o ejercicio.');
 if(v>12.5)return result('desconocido',.18,'Velocidad alta: no demuestra pedaleo (podría ser descenso, coche u otro transporte).');
 const walkBand=h>=1.48&&h<=2.85,cycleBand=h>=.56&&h<=1.62,good=p>=.48&&rough<1.10;
 const walkingLikely=v>=.65&&v<=2.20&&walkBand&&good&&r>=(mount==='manillar'?.22:mount==='bolsillo'?.55:.45);
 const cyclingLikely=v>=2.45&&v<=11.8&&cycleBand&&p>=.55&&r>=.10&&rough<1.0;
 const scores={andar:Infinity,pedaleo:Infinity};
 for(const k of Object.keys(scores))scores[k]=distanceCalibration(m,g,calibration?.labels?.[k]);
 const closest=scores.andar<scores.pedaleo?'andar':'pedaleo',runner=closest==='andar'?'pedaleo':'andar';
 const tuned=calibration?.labels?.[closest]&&scores[closest]<1.05&&scores[runner]-scores[closest]>.42;
 if(walkingLikely){
  // Handlebar motion while pushing differs from pocket/hand; weak calibration is
  // intentionally weaker, but a public GPS walking speed alone is never enough.
  if(tuned&&closest==='pedaleo'&&p>=.60)return result('desconocido',.35,'Paso y pedaleo se parecen; hace falta más señal.');
  return result('andar',.68+(p-.48)*.35+(tuned&&closest==='andar'?.08:0)-(mount==='desconocido'?.04:0),'Ritmo y velocidad compatibles con caminar.');
 }
 if(cyclingLikely){
  if(tuned&&closest==='andar')return result('desconocido',.34,'Ritmo contradictorio con tu calibración.');
  let s=.68+(p-.55)*.35+(tuned&&closest==='pedaleo'?.08:0)-(mount==='mano'?.04:0)-(mount==='desconocido'?.04:0);
  // Sound only corroborates EXISTING motion + GPS evidence. No microphone-only
  // detection; periodic surrounding sounds (music, voices, road) can mimic clicks.
  if(a?.quality==='ok'&&a.cue==='ritmo_repetitivo'&&num(a.rhythmHz,.4,4)&&[.5,1,2].some(k=>Math.abs(a.rhythmHz*k-h)<.21))s+=.035;
  return result('pedaleo',s,'Aceleración periódica y velocidad compatibles con pedalear; no confirma giro real del pedal.');
 }
 // Low-speed hill pedalling may overlap walking. Only calibrated, clearly
 // distinguishable patterns earn tentative evidence; otherwise stay unknown.
 if(tuned&&closest==='pedaleo'&&v>=.75&&v<=2.45&&cycleBand&&p>=.58&&r>=.12&&rough<.85){
  return result('pedaleo',.69+(p-.58)*.25,'Patrón lento parecido a tu pedaleo calibrado.');
 }
 if(tuned&&closest==='andar'&&v<=2.5&&walkBand&&p>=.52&&r>.22)return result('andar',.69+(p-.52)*.25,'Patrón parecido a tu caminata calibrada.');
 return result('desconocido',.18,'En movimiento sin evidencia separable de paso/pedaleo; podría ir rodando sin pedalear.');
}

export class ActivityDetector {
 constructor({mount=DEFAULT_MOUNT,calibration=null,clock=seconds}={}){
  this.clock=clock;this.mount=mountOK(mount);this.calibration=cleanCalibration(calibration,this.mount);this.motion=[];this.gps=[];this.audio=[];this.audioEnabled=false;this.gravity=null;this.lastMotion=null;this.current=empty('Sin muestras.');this.lastAssess=null;this.sameCount=0;this.candidate=null;this.calibrating=null;this.total={pedaleo:0,andar:0,parada:0,desconocido:0,observed:0};this.observations=0;
 }
 setMount(m,calibration=null){this.mount=mountOK(m);this.calibration=cleanCalibration(calibration,this.mount);this.resetEvidence();}
 resetEvidence(){this.motion=[];this.gps=[];this.audio=[];this.gravity=null;this.lastMotion=null;this.lastAssess=null;this.candidate=null;this.sameCount=0;this.calibrating=null;this.current=empty('Señales reiniciadas; espera unos segundos.');}
 sampleMotion(event,ts=this.clock()){
  if(!num(ts,0)||this.lastMotion!=null&&ts<=this.lastMotion)return false;
  const prev=this.lastMotion;this.lastMotion=ts;
  let v=vec(event?.acceleration),fallback=false;
  // Accept a raw linear vector as a convenience for callers of old sensores.mjs.
  if(!v&&event&&event.acceleration===undefined&&event.accelerationIncludingGravity===undefined)v=vec(event);
  if(!v){const g=vec(event?.accelerationIncludingGravity);if(!g)return false;fallback=true;
   if(!this.gravity||prev==null||ts-prev>800){this.gravity=g;return false;}
   const alpha=1-Math.exp(-Math.max(0,ts-prev)/650);this.gravity=this.gravity.map((x,i)=>x+alpha*(g[i]-x));v=g.map((x,i)=>x-this.gravity[i]);
  }
  if(magnitude(v)>70)return false;
  this.motion.push({t:ts,v,rotation:rot(event?.rotationRate),fallback});
  while(this.motion.length&&this.motion[0].t<ts-7500)this.motion.shift();if(this.motion.length>MAX_MOTION)this.motion.splice(0,this.motion.length-MAX_MOTION);
  return true;
 }
 sampleGPS({speed,accuracy,speedAccuracy=null}={},ts=this.clock()){
  if(!num(ts,0)||this.gps.length&&ts<=this.gps.at(-1).t)return false;
  const valid=num(speed,0,25)&&num(accuracy,0,25)&&(speedAccuracy==null||num(speedAccuracy,0,2.0));
  this.gps.push({t:ts,valid,...(valid?{speed,accuracy,speedAccuracy}:{})});while(this.gps.length&&this.gps[0].t<ts-7000)this.gps.shift();
  return valid;
 }
 setAudioEnabled(v){this.audioEnabled=v===true;this.audio=[];}
 sampleAudioFeatures(features,ts=this.clock()){
  if(!this.audioEnabled||!frameOK(features)||!num(ts,0)||this.audio.length&&ts<=this.audio.at(-1).t)return false;
  // Whitelist the scalar features; no arbitrary object or waveform can enter the state.
  const {rms,peak,crest,clipped,low,mid,high,centreHz}=features;this.audio.push({t:ts,rms,peak,crest,clipped,low,mid,high,centreHz});
  while(this.audio.length&&this.audio[0].t<ts-7000)this.audio.shift();if(this.audio.length>MAX_AUDIO)this.audio.splice(0,this.audio.length-MAX_AUDIO);
  return true;
 }
 assess(now=this.clock()){
  if(!num(now,0))return empty('Tiempo inválido.');
  const m=extractMotion(this.motion,now),g=extractGPS(this.gps,now),a=acousticFeatures(this.audio,now,this.audioEnabled);
  const x=infer(m,g,a,this.mount,this.calibration);
  const enough=!!m&&!!g;
  // New label must persist across two actual assessments at least 0.7s apart.
  const dt=this.lastAssess==null?0:(now-this.lastAssess)/1000,next=x.activity,realStep=dt>=.7&&dt<=3.5;
  if(!enough||dt>3.5||dt<0){this.candidate=null;this.sameCount=0;}
  if(next==='desconocido'){this.candidate=null;this.sameCount=0;}
  else if(this.candidate!==next){this.candidate=next;this.sameCount=1;}
  else if(realStep)this.sameCount++;
  const activity=enough&&x.confidence>=.64&&this.sameCount>=2?next:'desconocido';
  let confidence=activity==='desconocido'?Math.min(x.confidence,.35):x.confidence;
  let reason=activity==='desconocido'&&next!=='desconocido'?'Confirmando patrón; espera más muestras.':x.reason;
  // Only present acoustic hints as cycling-related when cycling context exists;
  // otherwise we can still report signal quality, not mechanical interpretation.
  let sound=a;
  if(a.enabled&&a.cue!=='ninguno'&&(!g||g.speed<.55||g.speed>12.5||activity==='andar'))sound={...a,cue:'ninguno',confidence:0,reason:'Sonido presente, pero sin contexto ciclista suficiente; no se interpreta.'};
  const motion=m?{rms:fixed(m.rms),periodicity:fixed(m.periodicity),rhythmHz:fixed(m.hz),roughness:fixed(m.roughness),sampleRate:fixed(m.sampleRate,1),gravityFallback:m.gravityFallback}:null;
  this.current={activity,confidence:fixed(confidence),confidenceLabel:activity==='desconocido'?'sin evidencia suficiente':confidence>=.84?'alta (heurística)':'media (heurística)',reason,motion,gps:g?{speed:fixed(g.speed,1),accuracy:fixed(g.accuracy,1)}:null,acoustic:sound,experimental:true,mount:this.mount};
  if(realStep&&enough){this.total.observed+=dt;this.total[activity]+=dt;this.observations++;}
  // Keep the cadence of real assessments; repeated calls in the same frame
  // cannot inflate confidence/calibration/duration.
  if(this.lastAssess===null||dt>=.7||dt<0)this.lastAssess=now;
  const c=this.calibrating;
  if(c&&enough&&(c.last==null||now-c.last>=900)&&now-c.start<=30000){
   const okay=c.label==='parada'?g.speed<=.45&&m.rms<.65:c.label==='andar'?g.speed>=.45&&g.speed<=3:c.label==='pedaleo'?g.speed>=.55&&g.speed<=12:false;
   if(okay){c.samples.push({rms:m.rms,roughness:m.roughness,periodicity:m.periodicity,hz:m.hz,speed:g.speed});c.last=now;}
  }
  return this.current;
 }
 beginCalibration(label,ts=this.clock()){if(!['pedaleo','andar','parada'].includes(label)||!num(ts,0))return false;this.calibrating={label,start:ts,last:null,samples:[]};return true;}
 finishCalibration(ts=this.clock()){
  const c=this.calibrating;this.calibrating=null;
  if(!c||!num(ts,0)||ts-c.start<9000||ts-c.start>40000||c.samples.length<5)return {ok:false,reason:'Faltan muestras fiables. Repite con el teléfono en el mismo sitio y la actividad indicada.'};
  const summary={n:c.samples.length};for(const k of ['rms','roughness','periodicity','hz','speed'])summary[k]=fixed(median(c.samples.map(x=>x[k]).filter(Number.isFinite)),3);
  const profile=cleanCalibration({v:1,mount:this.mount,labels:{...(this.calibration?.labels||{}),[c.label]:summary}},this.mount);
  if(!profile?.labels?.[c.label])return {ok:false,reason:'Calibración insuficiente.'};
  this.calibration=profile;return {ok:true,profile:structuredClone(profile),label:c.label,experimental:true};
 }
 summary(){return {mount:this.mount,experimental:true,observedSec:Math.round(this.total.observed),pedalSec:Math.round(this.total.pedaleo),walkSec:Math.round(this.total.andar),stopSec:Math.round(this.total.parada),unknownSec:Math.round(this.total.desconocido),observations:this.observations,micRecorded:false};}
}

export class LocalMicrophone {
 constructor({onFrame=()=>{},onStatus=()=>{},clock=seconds}={}){this.onFrame=onFrame;this.onStatus=onStatus;this.clock=clock;this.stream=null;this.context=null;this.source=null;this.analyser=null;this.wave=null;this.spectrum=null;this.timer=null;this.generation=0;this.pending=false;this.enabled=false;}
 status(s){try{this.onStatus({microphone:s,experimental:true});}catch{}}
 async start({consent=false,active=false}={}){
  // Consent intentionally tied to current ride and explicit user interaction.
  // Never auto-resume, request permission in background or store raw audio.
  if(!consent||!active||globalThis.document?.visibilityState==='hidden'||globalThis.navigator?.userActivation?.isActive===false)return false;
  if(this.enabled)return true;if(this.pending)return false;
  const media=globalThis.navigator?.mediaDevices,AC=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(globalThis.isSecureContext===false||!media?.getUserMedia||!AC){this.status('no-disponible');return false;}
  const token=++this.generation;this.pending=true;this.status('solicitando');
  let stream=null,ctx=null;
  try{
   // Construct/resume AudioContext within the same gesture before permission
   // promise; WebKit may otherwise keep it suspended. No speaker connection.
   ctx=new AC();this.context=ctx;const resume=ctx.resume?.();if(resume?.catch)resume.catch(()=>{});
   stream=await media.getUserMedia({video:false,audio:{echoCancellation:{ideal:false},noiseSuppression:{ideal:false},autoGainControl:{ideal:false}}});
   if(token!==this.generation||globalThis.document?.visibilityState==='hidden'){stream.getTracks().forEach(t=>t.stop());ctx.close?.().catch?.(()=>{});return false;}
   this.stream=stream;this.source=ctx.createMediaStreamSource(stream);this.analyser=ctx.createAnalyser();this.analyser.fftSize=2048;this.analyser.smoothingTimeConstant=.22;this.source.connect(this.analyser);
   this.wave=new Float32Array(this.analyser.fftSize);this.spectrum=new Float32Array(this.analyser.frequencyBinCount);this.enabled=true;this.pending=false;
   for(const track of stream.getAudioTracks())track.addEventListener?.('ended',()=>{if(token===this.generation)this.stop('interrumpido');},{once:true});
   let noSignalSince=null;const tick=()=>{if(!this.enabled||token!==this.generation)return;if(globalThis.document?.visibilityState==='hidden'){this.stop('pausado');return;}if(ctx.state!=='running'||!stream.getAudioTracks().some(t=>t.readyState==='live'&&!t.muted)){noSignalSince??=this.clock();if(this.clock()-noSignalSince>5000)this.stop('interrumpido');return;}noSignalSince=null;try{this.analyser.getFloatTimeDomainData(this.wave);this.analyser.getFloatFrequencyData(this.spectrum);const f=acousticFrame(this.wave,this.spectrum,ctx.sampleRate);if(f)this.onFrame(f,this.clock());}catch{}};
   this.timer=setInterval(tick,55);this.status('activo-local');return true;
  }catch(e){if(token===this.generation){this.stop(e?.name==='NotAllowedError'?'permiso-denegado':'no-disponible');}else{stream?.getTracks?.().forEach(t=>t.stop());try{await ctx?.close?.();}catch{}}return false;}
 }
 stop(reason='desactivado'){
  this.generation++;this.pending=false;this.enabled=false;if(this.timer!=null){clearInterval(this.timer);this.timer=null;}
  const s=this.stream,c=this.context;try{this.source?.disconnect();}catch{}this.source=null;this.analyser=null;
  if(this.wave)this.wave.fill(0);if(this.spectrum)this.spectrum.fill(0);this.wave=null;this.spectrum=null;this.stream=null;this.context=null;
  try{s?.getTracks().forEach(t=>t.stop());}catch{}try{c?.close?.().catch?.(()=>{});}catch{}this.status(reason);
 }
}

// UI integration: one controller per ride. Explicit gestures for each sensor;
// no automatic microphone enable and no background capture promise on iOS/PWA.
export function createActivityController({mount=DEFAULT_MOUNT,calibration=null,onUpdate=()=>{},onStatus=()=>{},clock=seconds}={}){
 let detector=new ActivityDetector({mount,calibration,clock}),active=false,motionEnabled=false,disposed=false,motionToken=0;
 const report=x=>{try{onStatus(x);}catch{}};
 const mic=new LocalMicrophone({clock,onFrame:(f,t)=>{if(active)detector.sampleAudioFeatures(f,t);},onStatus:s=>{if(s.microphone!=='activo-local'&&s.microphone!=='solicitando')detector.setAudioEnabled(false);report(s);}});
 const handle=e=>{if(active&&motionEnabled)detector.sampleMotion(e,clock());};
 function disableMotion(reason='desactivado'){motionToken++;if(motionEnabled)globalThis.removeEventListener?.('devicemotion',handle);motionEnabled=false;report({motion:reason,experimental:true});}
 function pause(reason='pausado'){if(!active)return;mic.stop(reason);disableMotion(reason);detector.resetEvidence();try{onUpdate(detector.current);}catch{}}
 const visibility=()=>{if(globalThis.document?.visibilityState==='hidden')pause('pausado');},pagehide=()=>pause('pausado');
 const listeners=()=>{globalThis.document?.addEventListener?.('visibilitychange',visibility);globalThis.addEventListener?.('pagehide',pagehide);};
 const unlisten=()=>{globalThis.document?.removeEventListener?.('visibilitychange',visibility);globalThis.removeEventListener?.('pagehide',pagehide);};
 return {
  startSession({mount:mode=detector.mount,calibration:profile=detector.calibration}={}){if(disposed||active)return false;detector=new ActivityDetector({mount:mode,calibration:profile,clock});active=true;listeners();report({activity:'activo',experimental:true});return true;},
  async enableMotion(){
   if(!active||disposed||globalThis.document?.visibilityState==='hidden'||globalThis.navigator?.userActivation?.isActive===false)return false;if(motionEnabled)return true;
   const D=globalThis.DeviceMotionEvent,token=++motionToken;if(globalThis.isSecureContext===false||!D){report({motion:'no-disponible',experimental:true});return false;}
   try{if(typeof D.requestPermission==='function'&&await D.requestPermission()!=='granted'){report({motion:'permiso-denegado',experimental:true});return false;}if(!active||token!==motionToken||globalThis.document?.visibilityState==='hidden')return false;globalThis.addEventListener?.('devicemotion',handle);motionEnabled=true;report({motion:'activo-local',experimental:true});return true;}catch{report({motion:'no-disponible',experimental:true});return false;}
  },
  disableMotion,
  async enableMicrophone({consent=false}={}){if(!active||disposed||!consent)return false;const ok=await mic.start({consent,active});if(!active||!mic.enabled){mic.stop();return false;}detector.setAudioEnabled(ok);return ok;},
  disableMicrophone(){mic.stop();detector.setAudioEnabled(false);},
  gps(sample,ts=clock()){if(!active||globalThis.document?.visibilityState==='hidden')return detector.current;detector.sampleGPS(sample,ts);const x=detector.assess(ts);try{onUpdate(x);}catch{}return x;},
  sampleMotion(e,ts=clock()){return active&&motionEnabled?detector.sampleMotion(e,ts):false;},
  assess(ts=clock()){const r=active?detector.assess(ts):detector.current;try{onUpdate(r);}catch{}return r;},
  setMount(m,p=null){detector.setMount(m,p);},
  beginCalibration(label){return active&&detector.beginCalibration(label,clock());},
  finishCalibration(){return detector.finishCalibration(clock());},
  pause,
  summary(){return detector.summary();},
  stopSession(){const out=detector.summary();active=false;mic.stop();disableMotion();detector.resetEvidence();unlisten();return out;},
  destroy(){if(active){this.stopSession();}else{mic.stop();disableMotion();unlisten();}disposed=true;},
  get active(){return active;},get motionEnabled(){return motionEnabled;},get microphoneEnabled(){return mic.enabled;},get result(){return detector.current;}
 };
}

