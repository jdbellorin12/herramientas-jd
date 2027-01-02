// Shared statistics: only finished trips already recorded in the individual apps.
// Read minimal fields locally, return aggregates. Never export GPS traces, diary
// contents, route searches, schedule estimates or personal trip identifiers.
export const BUS_COMPLETED_KEY='jd:mobility:bus-completed:v1';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const day=t=>Number.isFinite(t)&&t>0&&t<9e15?fmt.format(t):null;
function read(k,s){try{let v=s?.getItem(k);return v==null?null:JSON.parse(v);}catch{return null;}}
function valid(n,l,h){return Number.isFinite(n)&&n>=l&&n<=h;}
function week(now){const f=day(now),d=new Date(f+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return {start:d.toISOString().slice(0,10),end:f};}
function aggregate(rows,start,end,spec,now){
 if(!Array.isArray(rows))return {available:false,trips:null,km:null,minutes:null,source:spec.source};
 const ids=new Set();let trips=0,km=0,mins=0,hasKM=0,hasMin=0;
 for(const x of rows){const t=spec.t(x),f=day(t),id=spec.id(x);if(!f||f<start||f>end||t>now+60000||!id||ids.has(id)||!spec.valid(x))continue;ids.add(id);trips++;const d=spec.km(x),m=spec.min(x);if(valid(d,0,5000)){km+=d;hasKM++;}if(valid(m,0,2880)){mins+=m;hasMin++;}}
 return {available:true,trips,km:hasKM===trips?+km.toFixed(2):null,minutes:hasMin===trips?Math.round(mins):null,source:spec.source};
}
export function mobilityStats({storage=globalThis.localStorage,now=Date.now()}={}){
 const {start,end}=week(now),bike=read('bici:app:v1',storage)?.rides,car=read('voyager.v1',storage)?.diary,bus=read(BUS_COMPLETED_KEY,storage)?.arrivals;
 const biking=aggregate(bike,start,end,{t:x=>x?.t,id:x=>x?.id,km:x=>x.m/1000,min:x=>x.active/60,valid:x=>valid(x?.m,30,1e7)&&valid(x?.active,10,172800),source:'Salidas Bici terminadas con GPS'},now);
 const driving=aggregate(car,start,end,{t:x=>x?.start,id:x=>x?.id,km:x=>x.km,min:x=>x.mins,valid:x=>valid(x?.km,.01,5000)&&valid(x?.mins,0,2880),source:'Viajes finalizados de Voyager'},now);
 const transit=aggregate(bus,start,end,{t:x=>x?.t,id:x=>x?.id,km:()=>null,min:x=>x.min,valid:x=>x?.confirmed===true&&typeof x.id==='string'&&valid(x.t,1,now+60000),source:'Viajes confirmados al llegar en Ávilabus'},now);
 transit.km=null; // No actual bus distance collected.
 return {week:{start,end},bike:biking,car:driving,bus:transit,localOnly:true,note:'Solo cuenta viajes terminados del dispositivo. Apps instaladas por separado pueden no compartir almacenamiento. Si el bus no se confirma al llegar, no se contabiliza.'};
}
