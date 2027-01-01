// Contextual notices: data supplied by the existing notices feed only.
// A mapped overlap means possible impact, never a confirmed line closure.
export const EVENT_ROADS={
 'carrera-pavo-2026-12-31':['Luis Valero','San Pedro Bautista','La Sierpe','David Herrero','Padre Victoriano','Paseo del Cementerio','Paseo de la Encarnación','Calle Castilla'],
 'tardeo-2026-12-31':['Plaza de Italia','San Segundo','Mercado Chico','Plaza de Abastos'],
 'cabalgata-2027-01-05':['Banderas de Castilla','Paseo de la Estación','Santa Ana','Arévalo','Dos de Mayo','Avenida de Portugal','San Segundo']
};
const CLOCK_START={'cabalgata-2027-01-05':19*60};
const string=x=>String(x??''), norm=x=>string(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const roadKey=x=>norm(x).replace(/^(calle|c|avenida|av|avda|paseo|pso|plaza|pza|pl|glorieta|ronda|camino)\s+/,'').replace(/\b(de|del|la|las|los|el)\b/g,' ').replace(/\s+/g,' ').trim();
const min=s=>{const m=/^(\d{1,2}):(\d\d)$/.exec(string(s));return m&&+m[1]<=24&&+m[2]<60?+m[1]*60 + +m[2]:null};
const day=(f,n)=>{const d=new Date(f+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const dateOK=f=>/^\d{4}-\d\d-\d\d$/.test(string(f))&&Number.isFinite(Date.parse(f+'T12:00:00Z'));
function times(a){const [s,e]=string(a.horas).split(/\s*[-–]\s*/);return [min(s)??CLOCK_START[a.id]??null,min(e)]}
export function activeDuring(a,f,lo,hi=lo){
 if(!dateOK(f)||!Number.isFinite(lo)||!Number.isFinite(hi))return false;
 if(hi<lo)[lo,hi]=[hi,lo];
 const [start,end]=times(a);
 // Include previous day's overnight notice if its ending hour follows midnight.
 for(let k=Math.floor(lo/1440)-1;k<=Math.floor(hi/1440);k++){
  const d=day(f,k);if(a.desde&&d<a.desde||a.hasta&&d>a.hasta)continue;
  const x=k*1440+(start??0),y=k*1440+(end??1440)+(start!=null&&end!=null&&end<start?1440:0);
  if(lo<=y&&hi>=x)return true;
 }
 return false;
}
const finite=x=>Number.isFinite(x);
const pt=p=>Array.isArray(p)&&finite(p[0])&&finite(p[1]);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
function pointSeg(p,a,b){const v=sub(b,a),d=dot(v,v),t=d?Math.max(0,Math.min(1,dot(sub(p,a),v)/d)):0;return dist(p,[a[0]+t*v[0],a[1]+t*v[1]])}
function overlaps(a,b,c,d,pad=14){return Math.max(a[0],b[0])+pad>=Math.min(c[0],d[0])&&Math.min(a[0],b[0])-pad<=Math.max(c[0],d[0])&&Math.max(a[1],b[1])+pad>=Math.min(c[1],d[1])&&Math.min(a[1],b[1])-pad<=Math.max(c[1],d[1])}
function matchSeg(a,b,c,d){
 if(!overlaps(a,b,c,d))return false;
 let v=sub(b,a),w=sub(d,c),den=cross(v,w),k=sub(c,a);
 if(Math.abs(den)>1e-8){const t=cross(k,w)/den,u=cross(k,v)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}
 const l=dist(a,b),m=dist(c,d);if(l<1||m<1)return false;
 // Near-parallel matched road centerline (OSM and bus geometry may differ a few metres).
 return Math.abs(dot(v,w))/(l*m)>.88&&Math.min(pointSeg(a,c,d),pointSeg(b,c,d),pointSeg(c,a,b),pointSeg(d,a,b))<=10;
}
const cache=new WeakMap();
function roads(M){
 if(!M||!Array.isArray(M.w)||!M.n||!M.nm)return new Map();
 if(cache.has(M))return cache.get(M);
 const out=new Map();for(const w of M.w){const key=roadKey(M.nm[w[2]]),name=M.nm[w[2]];if(!key||w[0]===0)continue;
  let v=out.get(key);if(!v)out.set(key,v={name,segments:[]});
  for(let i=4;i<w.length;i++){const a=w[i-1],b=w[i],p=[M.n[2*a]/10,M.n[2*a+1]/10],q=[M.n[2*b]/10,M.n[2*b+1]/10];if(pt(p)&&pt(q)&&dist(p,q)>0.1)v.segments.push([p,q]);}
 }
 cache.set(M,out);return out;
}
const keys=a=>[...(Array.isArray(a.calles)?a.calles:[]),...(EVENT_ROADS[a.id]||[])].filter(x=>typeof x==='string').map(roadKey).filter(Boolean);
const flatPts=g=>Array.isArray(g)?Array.from({length:Math.floor(g.length/2)},(_,i)=>[g[2*i]/10,g[2*i+1]/10]):[];
function hitsRoad(P,v){for(let i=1;i<P.length;i++){if(!pt(P[i-1])||!pt(P[i]))continue;for(const [a,b] of v.segments)if(matchSeg(P[i-1],P[i],a,b))return true;}return false;}
function stopTime(N,q,s,j){try{const base=N.dia(q.f).v[s.i][s.k][j];if(finite(base))return base+(N.ret?.(q.f,s.i,s.k,j)||0)}catch{}return finite(s.h0)&&finite(s.h1)?s.h0+(s.h1-s.h0)*(j-s.ja)/Math.max(1,s.jb-s.ja):null}
const lineEq=(a,b)=>string(a)===string(b);
function add(map,a,level,reason,line=null,impide=false){let r=map.get(a.id||a.titulo);if(!r)map.set(a.id||a.titulo,r={aviso:a,nivel:level,motivos:[],lineasConfirmadas:[],lineasEnRuta:[],impideRuta:false});if(impide)r.impideRuta=true;if(level==='confirmado')r.nivel=level;if(!r.motivos.includes(reason))r.motivos.push(reason);if(line!=null&&!r.lineasEnRuta.includes(string(line)))r.lineasEnRuta.push(string(line));if(level==='confirmado'&&line!=null&&!r.lineasConfirmadas.includes(string(line)))r.lineasConfirmadas.push(string(line));}
export function alertasRuta(N,M,feed,q,{walks=[],from=-Infinity}={}){
 if(!q||!dateOK(q.f))return [];
 const notices=(Array.isArray(feed)?feed:feed?.avisos||[]).filter(a=>a&&a.tipo!=='info');
 const R=roads(M),out=new Map(),dep=finite(q.dep)?q.dep:0,arr=finite(q.arr)?q.arr:dep;
 for(const a of notices){
   // Broad strike without specified local operator: possible, not a local service cancellation.
   if(a.tipo==='huelga'&&q.tramos?.length&&!a.lineas?.length&&!a.suspendidas?.length&&activeDuring(a,q.f,Math.max(dep,from),arr)&&arr>=from)add(out,a,'posible','Convocatoria general: sin confirmación de afección al urbano de Ávila.');
   const rk=keys(a);
   for(const s of q.tramos||[]){
     const r=N?.rutas?.[s.i];if(!r||!Array.isArray(r.st)||!finite(s.h0)||!finite(s.h1)||s.h1<from)continue;
     const l=s.l??r.l,inTime=activeDuring(a,q.f,Math.max(s.h0,from),s.h1);
     if(inTime&&a.suspendidas?.some(x=>lineEq(x,l)))add(out,a,'confirmado','Suspensión de línea publicada.',l,true);
     if(inTime&&a.lineas?.some(x=>lineEq(x,l)))add(out,a,'confirmado','El aviso identifica esta línea; comprueba el alcance publicado.',l);
     for(let j=s.ja;j<=s.jb;j++){
       const t=stopTime(N,q,s,j);if(t==null)continue;const stopActive=t>=from&&activeDuring(a,q.f,t);
       const id=r.st[j],stop=N.p?.[id];
       if(stopActive&&a.sinServicio?.some(x=>lineEq(x.linea,l)&&(x.sentido==null||x.sentido===''||lineEq(x.sentido,r.s))&&lineEq(x.parada,id))){
         add(out,a,'confirmado',((j===s.ja||j===s.jb)?'Parada de subida/bajada sin servicio: ':'Parada intermedia sin servicio: ')+(stop?.n||id)+'.',l,j===s.ja||j===s.jb);
       }
       if(stopActive&&stop?.n&&rk.includes(roadKey(stop.n)))add(out,a,'posible','Tu itinerario incluye la parada '+stop.n+', junto a un lugar mencionado. Afección sin confirmar.',l);
       if(stopActive&&Array.isArray(a.paradas)&&a.paradas.some(x=>lineEq(x,id)))add(out,a,'posible','Parada mencionada en el aviso: '+(stop?.n||id)+'.',l,j===s.ja||j===s.jb);
       if(j===s.jb)continue;
       const t2=stopTime(N,q,s,j+1);if(t2==null||t2<from||!activeDuring(a,q.f,Math.max(t,from),t2))continue;
       const P=flatPts(r.seg?.[j]);
       for(const key of rk){const v=R.get(key);if(v&&hitsRoad(P,v))add(out,a,'posible','Tu trazado pasa o cruza '+v.name+'. Posible desvío o retraso; línea sin confirmar.',l);}
     }
   }
   for(const w of walks){if(!finite(w.lo)||!finite(w.hi)||w.hi<from||!activeDuring(a,q.f,Math.max(w.lo,from),w.hi))continue;
    for(const n of w.names||[]){const k=roadKey(n);if(rk.includes(k))add(out,a,'posible','Tu tramo a pie pasa por '+n+'. No consta cierre peatonal.');}
    for(const key of rk){const v=R.get(key);if(v&&hitsRoad(w.points||[],v))add(out,a,'posible','Tu tramo a pie pasa o cruza '+v.name+'. No consta cierre peatonal.');}
   }
 }
 return [...out.values()].sort((a,b)=>(b.nivel==='confirmado')-(a.nivel==='confirmado'));
}
export const resumenAviso=a=>a.nivel==='confirmado'?'Aviso publicado para esta ruta':'Posible afección en esta ruta';
const esc=s=>string(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function concise(motivos){
 const bus=[],walk=[],rest=[];
 for(const m of motivos){
  if(m.startsWith('Tu trazado pasa o cruza '))bus.push(m.slice(24).split('. Posible')[0]);
  else if(m.startsWith('Tu tramo a pie pasa o cruza '))walk.push(m.slice(28).split('. No consta')[0]);
  else rest.push(m);
 }
 if(bus.length)rest.unshift('Tu trazado pasa o cruza: '+[...new Set(bus)].join(', ')+'. Posible desvío o retraso; línea sin confirmar.');
 if(walk.length)rest.push('Tu tramo a pie pasa o cruza: '+[...new Set(walk)].join(', ')+'. No consta cierre peatonal.');
 return rest.join(' ');
}
export function htmlAvisos(L,{compact=false}={}){
 if(!L.length)return '';
 if(compact)return '<span class="ch" style="border-color:#b8842e;color:inherit">'+esc((L.some(x=>x.nivel==='confirmado')?'Aviso en ruta':'Posible afección')+' · '+L.length)+'</span>';
 return L.map(x=>'<div class="cons '+(x.nivel==='confirmado'?'m':'n')+'"><b>'+esc(resumenAviso(x))+': '+esc(x.aviso.titulo)+'</b>'+esc(concise(x.motivos))+'<br><small>'+esc(x.aviso.fuente||'Aviso de la app')+'</small>' + (/^https:\/\//.test(x.aviso.url||'')?' · <a href="'+esc(x.aviso.url)+'" target="_blank" rel="noopener">Ver aviso</a>':'')+'</div>').join('');
}
