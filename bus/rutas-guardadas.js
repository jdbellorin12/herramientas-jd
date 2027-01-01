// Saved itineraries: only user-selected route inputs, never a cached bus journey.
// Intentionally independent from destinations and all Voyager/remote sync.
export const KEY='tb:rutasGuardadas:v1';
const MAX=100, modes=['ahora','salir','llegar'], margins=[0,5,10,15];
const text=(x,max=80)=>String(x??'').trim().slice(0,max);
const cleanDate=f=>/^\d{4}-\d\d-\d\d$/.test(String(f||''))&&Number.isFinite(Date.parse(f+'T12:00Z'))&&new Date(f+'T12:00Z').toISOString().slice(0,10)===f?f:null;
const cleanHour=h=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(h||''))?h:null;
const minutes=h=>+h.slice(0,2)*60 + +h.slice(3,5);
const today=()=>{const d=new Date();return {f:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),m:d.getHours()*60+d.getMinutes()+d.getSeconds()/60};};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
function point(p,origin=false){
 if(!p||typeof p!=='object')return null;
 if(origin&&(p.dynamic===true||p.t==='yo'))return {t:'yo',n:'Mi ubicación al abrir',dynamic:true};
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.abs(p.x)>20000||Math.abs(p.y)>20000)return null;
 const n=text(p.n)||'Punto en el mapa', t=p.t==='parada'?'parada':'sitio';
 const ids=t==='parada'&&Array.isArray(p.ids)?[...new Set(p.ids.map(x=>text(x,30)).filter(Boolean))].slice(0,10):[];
 return {t,n,x:p.x,y:p.y,...(ids.length?{ids}:{}),...(p.v?{v:text(p.v,100)}:{}),...(p.cor?{cor:text(p.cor,100)}:{}),...(p.k?{k:text(p.k,60)}:{}),...(p.ap?{ap:true}:{})};
}
function settings(x,h=today()){
 const modo=modes.includes(x.modo)?x.modo:'ahora', fecha=modo==='ahora'?null:cleanDate(x.fecha)||h.f, hora=modo==='ahora'?null:cleanHour(x.hora);
 if(modo!=='ahora'&&!hora)return null;
 return {modo,fecha,hora,colchon:margins.includes(Number(x.colchon))?Number(x.colchon):10,suave:!!x.suave,exig:Number.isFinite(x.exig)&&x.exig>=0&&x.exig<=10?x.exig:1};
}
export function borrador(S,h=today()){
 const desde=point(S.desde,true),hasta=point(S.hasta),p=settings(S,h);
 if(!desde||!hasta||!p)return null;
 return {nombre:hasta.n,desde,hasta,...p};
}
function clean(x){
 const nombre=text(x?.nombre,60),id=text(x?.id,120),plan=x&&borrador(x,{f:cleanDate(x.fecha)||today().f,m:0});
 if(!nombre||!plan||!id)return null;
 return {id,nombre,...plan,nombre,t:Number.isFinite(x.t)?x.t:0};
}
export function createStore(storage=globalThis.localStorage){
 const read=()=>{try{const v=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(v)?v.map(clean).filter(Boolean).slice(0,MAX):[];}catch{return [];}};
 const write=L=>{try{storage.setItem(KEY,JSON.stringify(L));return true;}catch{return false;}};
 const save=(x,id=null,h=today())=>{
   const plan=borrador(x,h),nombre=text(x?.nombre,60);if(!plan||!nombre)return null;
   const L=read(),old=id?L.find(r=>r.id===id):null;if(id&&!old)return null;
   if(!old&&L.length>=MAX)return null;
   const next={id:old?.id||(globalThis.crypto?.randomUUID?.()||'rg-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10)),...plan,nombre,t:Date.now()};
   return write([next,...L.filter(r=>r.id!==next.id)])?next:null;
 };
 return {list:read,get:id=>read().find(x=>x.id===id)||null,save,remove:id=>{const L=read();return L.some(x=>x.id===id)&&write(L.filter(x=>x.id!==id));}};
}
export function paraAbrir(plan,h=today()){
 const p=plan&&clean(plan);if(!p)return null;
 const stale=p.modo!=='ahora'&&(p.fecha<h.f||p.fecha===h.f&&minutes(p.hora)<=h.m);
 // Never roll a stale deadline to tomorrow or reuse an earlier itinerary.
 return {...p,modo:stale?'ahora':p.modo,fecha:stale?null:p.fecha,hora:stale?null:p.hora,caducado:stale};
}
const modeLabel=(r,h=today())=>{
 if(r.modo==='ahora')return 'Salir al abrir';
 const q=paraAbrir(r,h), verb=r.modo==='llegar'?'Llegar antes de ':'Salir a las ';
 return q?.caducado?'Hora pasada · recalcular ahora':verb+r.hora+(r.fecha===h.f?' · hoy':' · '+r.fecha.split('-').reverse().slice(0,2).join('/'));
};
const pathLabel=r=>r.desde.n+' → '+r.hasta.n;
export function tarjeta(r,h=today(),manage=false){
 return '<div class="rg-row"><button type="button" class="fi rg-open" data-rg-use="'+esc(r.id)+'"><span class="ic" aria-hidden="true">↗</span><span><b>'+esc(r.nombre)+'</b><span class="s">'+esc(pathLabel(r))+'</span><span class="s">'+esc(modeLabel(r,h))+'</span></span><span>›</span></button>'+(manage?'<button class="bt k rg-edit" type="button" data-rg-edit="'+esc(r.id)+'" aria-label="Editar '+esc(r.nombre)+'">Editar</button>':'')+'</div>';
}
export function rapidas(L,h=today(),limit=3){
 if(!L.length)return '';
 return '<div class="hd"><h2>Rutas guardadas</h2><button class="atr" type="button" data-rg="list">Editar</button></div>'+L.slice(0,limit).map(r=>tarjeta(r,h)).join('')+(L.length>limit?'<button class="bt k" type="button" data-rg="list">Ver las '+L.length+' rutas</button>':'')+'<p class="s">Se vuelve a calcular al abrir.</p>';
}
export function accesoRapido(L,h=today()){
 if(!L.length)return '';
 const r=L[0];
 return '<div class="hd rg-fast" style="gap:8px;align-items:center;margin:0 0 8px"><button type="button" class="bt k" style="flex:1;min-width:0;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0" data-rg-use="'+esc(r.id)+'" title="'+esc(modeLabel(r,h))+'">↗ '+esc(r.nombre)+'</button><button type="button" class="atr" style="white-space:nowrap" data-rg="list">Rutas ('+L.length+')</button></div>';
}
export function lista(L,h=today(),confirmId=null){
 return '<button class="atr" type="button" data-rg="back">‹ Volver</button><h1>Rutas guardadas</h1><p class="s">Solo en este dispositivo. El horario se recalcula al abrir.</p>'+(L.length?L.map(r=>tarjeta(r,h,true)+'<button class="atr" type="button" data-rg-remove="'+esc(r.id)+'"'+(confirmId===r.id?' aria-label="Confirmar quitar '+esc(r.nombre)+'"':'')+'>'+ (confirmId===r.id?'¿Seguro? Quitar ruta':'Quitar')+'</button>').join(''):'<p class="s">Todavía no tienes rutas guardadas. Calcula un viaje y toca Guardar ruta.</p>');
}
export function editor(d,h=today(),isEdit=false){
 const mode=d.modo||'ahora', fecha=d.fecha||h.f||today().f, hora=d.hora||'10:00';
 return '<button class="atr" type="button" data-rg="'+(isEdit?'list':'back')+'">‹ Cancelar</button><h1>'+(isEdit?'Editar ruta':'Guardar ruta')+'</h1><p class="s">'+esc(pathLabel(d))+'</p>'+
 '<label class="s" for="rg-name" style="display:block;margin-top:12px">Nombre de la ruta</label><input id="rg-name" class="campo" type="text" maxlength="60" value="'+esc(d.nombre)+'" autocomplete="off">'+
 '<label class="s" for="rg-mode" style="display:block;margin-top:12px">Cuándo usarla</label><select class="campo" id="rg-mode">'+modes.map(m=>'<option value="'+m+'"'+(mode===m?' selected':'')+'>'+({ahora:'Salir al abrir',salir:'Salir a una hora',llegar:'Llegar antes de'})[m]+'</option>').join('')+'</select>'+
 '<div id="rg-time"'+(mode==='ahora'?' hidden':'')+'><label class="s" for="rg-date">Día</label><input class="campo" id="rg-date" type="date" value="'+esc(fecha)+'"><label class="s" for="rg-hour">Hora</label><input id="rg-hour" class="campo" type="time" value="'+esc(hora)+'"><label class="s" for="rg-margin">Margen (si llegas a una cita)</label><select id="rg-margin" class="campo">'+margins.map(m=>'<option value="'+m+'"'+(d.colchon===m?' selected':'')+'>'+m+' min</option>').join('')+'</select></div>'+
 '<label class="s" style="display:block;margin:10px 0"><input type="checkbox" id="rg-slope"'+(d.suave?' checked':'')+'> Menos cuestas</label>'+
 '<p class="s">Guardamos el trayecto y tus preferencias, no un autobús concreto. Se recalcula cada vez.</p><button class="bt" data-rg="save" type="button">'+(isEdit?'Guardar cambios':'Guardar ruta')+'</button>'+
 (isEdit?'<button class="bt k" type="button" style="margin-top:8px" data-rg="edit-trip">Cambiar origen o destino</button>':'');
}
