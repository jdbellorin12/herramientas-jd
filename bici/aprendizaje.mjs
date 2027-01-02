// Prototype: local learning from verified, directed map matches. No network,
// no GPS acquisition, no storage of coordinates, no automatic changes to access.
// The future app supplies completed ride summaries, not a live GPS trace.
const DAY=86400000, HALFLIFE=60, MAX_EDGES=2000, MAX_SAMPLES=20;
export const STORAGE_KEY='bici:aprendizaje:v1';
export const newMemory=()=>({version:1,edges:{},speed:{},seen:[]});
const finite=Number.isFinite, clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9:_>.-]{1,120}$/.test(x);
const day=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'});
export function context(t){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',weekday:'short',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));
  const h=Number(p.hour);
  return (['Sat','Sun'].includes(p.weekday)?'weekend':'weekday')+':'+(h<7?'night':h<10?'rush-am':h<14?'morning':h<17?'midday':h<20?'rush-pm':'evening');
}
const edgeKey=(id,dir)=>safeId(id)&&['ab','ba'].includes(dir)?id+'#'+dir:null;
const slopeBand=s=>!finite(s)?null:s<-.06?'down-steep':s<-.025?'down':s<=.025?'flat':s<=.05?'up-moderate':s<=.08?'up-steep':'up-very-steep';
const surfaceBand=s=>['asphalt','paved','concrete','paving_stones'].includes(s)?'paved':['gravel','dirt','earth','ground','unpaved'].includes(s)?'unpaved':null;
const recent=(a,t)=>a.filter(x=>t-x.t>=0&&t-x.t<=180*DAY).slice(-MAX_SAMPLES);
const w=(x,t)=>Math.pow(.5,(t-x.t)/(HALFLIFE*DAY));
function add(target,key,x,t){
  const a=recent(target[key]||[],t);
  // One observation per directional edge/context per ride; keep more than one
  // day only if there are truly independent choices.
  if(a.some(y=>y.ride===x.ride))return;
  target[key]=[...a,x].slice(-MAX_SAMPLES);
}
export function observeRide(mem,ride,now=Date.now()){
  if(mem?.version!==1||!ride?.completed||!safeId(ride.id)||!finite(ride.t)||ride.t>now||now-ride.t>7*DAY||!Array.isArray(ride.observations))return {accepted:0,reason:'invalid-or-incomplete'};
  if(mem.seen.some(x=>x.id===ride.id))return {accepted:0,reason:'duplicate'};
  const t=ride.t,d=day(t),ctx=context(t);let accepted=0;
  const sample=(type,value)=>({type,value,t,d,ctx,ride:ride.id});
  for(const o of ride.observations.slice(0,2000)){
    const key=edgeKey(o.edgeId,o.direction);if(!key)continue;
    // Future matcher must check a unique connected candidate and direction.
    // Low speed or one GPS fix is not proof of walking, nor a preference.
    if(!o.matched||!finite(o.confidence)||o.confidence<.85||!finite(o.accuracy)||o.accuracy>25||o.accuracy<0||o.temporaryClosure||o.uncertainAccess)continue;
    if(o.access!=='allowed'&&o.mode!=='walk')continue;
    if(o.mode==='walk' && o.walkAccess!=='allowed')continue;
    if(o.mode==='ride'){
      const s=slopeBand(o.grade),sf=surfaceBand(o.surface);
      if(s&&sf&&o.distanceM>=60&&o.movingSec>=12&&o.movingSec<=900){
        const kmh=o.distanceM/o.movingSec*3.6;
        if(finite(kmh)&&kmh>=4&&kmh<=45){
          // Estimates travel time, not target speed. Limit influence of extreme
          // descent speed and keep poor-signal/stopped observations out.
          add(mem.speed,s+'#'+sf,sample('speed',clamp(kmh,4,26)),t);
        }
      }
    }
    let e=mem.edges[key];if(!e)e=mem.edges[key]={evidence:[],foot:[]};
    // Do not assume a street was chosen simply because navigation sent rider there.
    // Prefer/avoid only explicit feedback or meaningful repeated independent choices
    // when the alternative was actually available and comparable.
    const explicit=o.feedback==='prefer'||o.feedback==='avoid';
    const independent=o.deliberateChoice===true&&o.comparableAlternative===true&&o.sameDestination===true&&!o.routineFollowing;
    if(explicit||independent&&['choose','avoid'].includes(o.choice)){
      const v=explicit?(o.feedback==='prefer'?2:-2):(o.choice==='choose'?1:-1);
      const a=recent(e.evidence,t);if(!a.some(x=>x.ride===ride.id))e.evidence=[...a,sample(explicit?'feedback':'choice',v)].slice(-MAX_SAMPLES);
      accepted++;
    }
    // A confirmed dismount can become a suggestion, never a new right of access.
    if(o.mode==='walk'&&o.confirmedDismount===true&&o.walkAccess==='allowed'){
      const a=recent(e.foot,t);if(!a.some(x=>x.ride===ride.id))e.foot=[...a,sample('dismount',1)].slice(-MAX_SAMPLES);
      accepted++;
    }
    if(!e.evidence.length&&!e.foot.length)delete mem.edges[key];
  }
  mem.seen=[...mem.seen.filter(x=>now-x.t<=180*DAY),{id:ride.id,t}].slice(-250);
  for(const [key,e] of Object.entries(mem.edges)){
    e.evidence=recent(e.evidence,now);e.foot=recent(e.foot,now);if(!e.evidence.length&&!e.foot.length)delete mem.edges[key];
  }
  for(const [key,a] of Object.entries(mem.speed)){mem.speed[key]=recent(a,now);if(!mem.speed[key].length)delete mem.speed[key];}
  const keys=Object.keys(mem.edges).sort((a,b)=>Math.max(...mem.edges[b].evidence.concat(mem.edges[b].foot).map(x=>x.t))-Math.max(...mem.edges[a].evidence.concat(mem.edges[a].foot).map(x=>x.t)));
  for(const k of keys.slice(MAX_EDGES))delete mem.edges[k];
  return {accepted};
}
function confidence(a,t,ctx){
  const subset=recent(a,t);
  const days=new Set(subset.map(x=>x.d)).size;
  const effective=subset.reduce((s,x)=>s+w(x,t)*(x.ctx===ctx?1:.55),0);
  const total=subset.reduce((s,x)=>s+w(x,t)*(x.ctx===ctx?1:.55)*x.value,0);
  return {days,effective,mean:effective?total/effective:0};
}
export function preference(mem,{edgeId,direction,access,manual,time=Date.now(),mode='ride',walkAccess}){
  const neutral={factor:1,source:'neutral',dismountSuggestion:false};
  // The graph and actual signage always decide legal access before learning.
  if(mode==='ride'&&access!=='allowed'||mode==='walk'&&walkAccess!=='allowed')return {...neutral,allowed:false,source:'access'};
  // Manual route preferences take priority over inferred taste, not access.
  if(manual==='avoid')return {...neutral,allowed:true,factor:5,source:'manual'};
  if(manual==='prefer')return {...neutral,allowed:true,factor:.55,source:'manual'};
  if(manual==='walk')return {...neutral,allowed:mode==='walk',source:'manual',dismountSuggestion:true};
  const e=mem.edges[edgeKey(edgeId,direction)];if(!e)return {...neutral,allowed:true};
  const ctx=context(time),c=confidence(e.evidence,time,ctx),foot=confidence(e.foot,time,ctx);
  const good=c.days>=3&&c.effective>=2.1&&Math.abs(c.mean)>=.65;
  const f=good?clamp(1-c.mean*.18,.7,1.6):1;
  return {allowed:true,factor:f,source:good?'learned':'insufficient',days:c.days,dismountSuggestion:foot.days>=3&&foot.effective>=2.1};
}
function weightedMedian(a,t){
  const sorted=recent(a,t).sort((a,b)=>a.value-b.value);
  const total=sorted.reduce((s,x)=>s+w(x,t),0);let n=0;
  for(const x of sorted){n+=w(x,t);if(n>=total/2)return x.value;}
  return null;
}
export function speedEstimate(mem,{grade,surface,baseKmh,time=Date.now()}){
  const key=slopeBand(grade)+'#'+surfaceBand(surface),a=recent(mem.speed[key]||[],time);
  if(!finite(baseKmh)||baseKmh<=0)return null;
  if(new Set(a.map(x=>x.d)).size<3)return {kmh:baseKmh,source:'initial-model'};
  const k=weightedMedian(a,time);
  if(!finite(k))return {kmh:baseKmh,source:'initial-model'};
  // Blend conservatively until more data; no encouragement to ride faster.
  const weight=Math.min(.75,a.length/12);
  return {kmh:clamp(baseKmh*(1-weight)+k*weight,4,26),source:'personal-estimate'};
}
export function loadMemory(storage=globalThis.localStorage){
  try{const x=JSON.parse(storage.getItem(STORAGE_KEY)||'null');if(x?.version===1&&x.edges&&x.speed&&Array.isArray(x.seen))return x;}catch{}
  return newMemory();
}
export function saveMemory(mem,storage=globalThis.localStorage){
  try{storage.setItem(STORAGE_KEY,JSON.stringify(mem));return true;}catch{return false;}
}
export function forgetMemory(storage=globalThis.localStorage){
  // Use only upon explicit user action in app.
  try{storage.removeItem(STORAGE_KEY);return true;}catch{return false;}
}
