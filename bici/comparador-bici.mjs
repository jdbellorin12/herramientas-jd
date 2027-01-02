// Actual Bici estimates for Voyager and Ávilabus; same-origin shared module.
// Worker gets points only locally; no network route request or private logging.
let worker=null,counter=0;const waiting=new Map(),cache=new Map();
const valid=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&p.lat>=40.642&&p.lat<=40.681&&p.lon>=-4.717&&p.lon<=-4.663;
const key=(a,b)=>[a.lat,a.lon,b.lat,b.lon].map(n=>n.toFixed(5)).join(',');
const clean=x=>({lat:x.lat,lon:x.lon});
function done(id,value){const j=waiting.get(id);if(!j)return;waiting.delete(id);clearTimeout(j.timer);j.resolve(value);}
function stop(){if(worker)worker.terminate();worker=null;for(const id of [...waiting.keys()])done(id,null);}
function init(){if(worker)return worker;if(typeof Worker!=='function')return null;try{const w=new Worker(new URL('./comparador-bici-worker.mjs',import.meta.url),{type:'module'});worker=w;w.onmessage=e=>done(e.data.id,e.data.r||null);w.onerror=stop;return w;}catch{return null;}}
function read(k,d){try{return JSON.parse(localStorage.getItem(k)||'null')??d;}catch{return d;}}
export function estimateBike(a,b,{timeout=20000,rules=null,memory=null}={}){
 if(!valid(a)||!valid(b))return Promise.resolve(null);
 const local=read('bici:app:v1',{}),now=Date.now(),mechanical=Object.fromEntries(Object.entries(local.mechanical||{}).filter(([id,v])=>v&&Number.isFinite(v.confirmedAt)&&v.confirmedAt<=now&&now-v.confirmedAt<7200000));rules=rules||local.manual||[];memory=memory||read('bici:aprendizaje:v1',null);const pr=local.stationRailPermission,stationRailPermission=pr?.permission&&pr?.available&&Number.isFinite(pr.confirmedAt)&&now>=pr.confirmedAt&&now-pr.confirmedAt<7200000?pr:null;const rp=local.riverCorridorPermission,riverCorridorPermission=rp?.permission&&rp?.available&&!rp.simulated&&Number.isFinite(rp.confirmedAt)&&now>=rp.confirmedAt&&now-rp.confirmedAt<7200000?rp:null;const pp=local.parkCorridorPermission,parkCorridorPermission=pp?.permission&&pp?.available&&!pp.simulated&&Number.isFinite(pp.confirmedAt)&&now>=pp.confirmedAt&&now-pp.confirmedAt<7200000?pp:null;const ra=local.parkRampPermission,parkRampPermission=ra?.permission&&ra?.available&&!ra.simulated&&Number.isFinite(ra.confirmedAt)&&now>=ra.confirmedAt&&now-ra.confirmedAt<7200000?ra:null;const home=valid(local.home)?clean(local.home):null,bridgeMinutes=Number.isFinite(local.bridgeMinutes)?local.bridgeMinutes:4;const k=key(a,b)+'|'+JSON.stringify(rules)+'|'+(memory?.seen?.length||0)+'|'+JSON.stringify(mechanical)+'|'+JSON.stringify(stationRailPermission)+'|'+JSON.stringify(riverCorridorPermission)+'|'+JSON.stringify(parkCorridorPermission)+'|'+JSON.stringify(parkRampPermission)+'|'+JSON.stringify(home)+'|'+bridgeMinutes,old=cache.get(k);if(old&&Date.now()-old.t<120000)return old.promise;
 const w=init();if(!w)return Promise.resolve(null);const id=++counter;
 // Route preferences are read from the same-origin Bici app's local state only.
 // If not present, the shared built-in Bici preferences still apply.
 const promise=new Promise(resolve=>{
  const timer=setTimeout(()=>{done(id,null);if(!waiting.size)stop();},timeout);
  waiting.set(id,{resolve,timer});try{w.postMessage({id,a:clean(a),b:clean(b),rules:rules||[],memory:memory||null,mechanical,stationRailPermission,riverCorridorPermission,parkCorridorPermission,parkRampPermission,home,bridgeMinutes});}catch{done(id,null);}
 });cache.set(k,{t:Date.now(),promise});while(cache.size>12)cache.delete(cache.keys().next().value);return promise;
}

