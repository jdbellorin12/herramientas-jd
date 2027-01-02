// Temporary reports and official public bus notices. No coordinates leave device.
const TZ='Europe/Madrid',dateFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}),timeFmt=new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export const normalStreet=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/^calle (de (la |los |las )?|del )?/,'').replace(/^avenida (de (la |los |las )?|del )?/,'').replace(/^paseo (de (la |los |las )?|del )?/,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const validMode=new Set(['motor','walk','blocked']);const localDay=t=>dateFmt.format(new Date(t));const minutes=t=>{const [h,m]=timeFmt.format(new Date(t)).split(':').map(Number);return h*60+m};
export function activeTemporaryRoads(reports=[],storage=null,now=Date.now()){
 const result=[];for(const r of Array.isArray(reports)?reports:[]){if(!validMode.has(r?.mode)||typeof r.street!=='string'||!normalStreet(r.street)||!Number.isFinite(r.at)||!Number.isFinite(r.until)||r.at>now||now>=r.until||r.until-r.at>86400000)continue;result.push({...r,street:normalStreet(r.street),source:'Tu aviso'});}
 try{const x=JSON.parse(storage?.getItem('voyager.sanSegundoCierre')||'null');if(x?.date===localDay(now)&&Number.isFinite(x.at)&&x.at<=now)result.push({street:'san segundo',mode:'motor',at:x.at,until:null,source:'Voyager · cierre al tráfico motorizado'});}catch{}
 return result;
}
export function activeNotice(a,when=Date.now(),end=when){if(!a||typeof a.desde!=='string'||!Number.isFinite(when)||!Number.isFinite(end))return false;const day=localDay(when),last=localDay(end);if(last<a.desde||(a.hasta&&day>a.hasta))return false;const h=String(a.horas||'').match(/^(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$/);if(!h)return true;const lo=+h[1]*60+ +h[2],hi=+h[3]*60+ +h[4];if(lo>=hi||day!==last)return true;return minutes(when)<hi&&minutes(end)>=lo;}
export function routeRoadAlerts(route,feed,reports=[],when=Date.now()){
 const streets=[...new Set((route?.segments||[]).map(s=>normalStreet(s.name)).filter(x=>x.length>=6&&x!=='via sin nombre'&&x!=='sendero parque'))],alerts=[];
 for(const c of reports){if(streets.includes(normalStreet(c.street)))alerts.push({kind:'reported',title:c.street,detail:c.mode==='motor'?'Cierre al tráfico motorizado; respeta señalización para bicicletas.':c.mode==='walk'?'Paso solo a pie con bicicleta en mano, si permanece abierto.':'Cierre comunicado: recalcular sin este tramo.',source:c.source});}
 for(const a of feed?.avisos||[]){if(!activeNotice(a,when,when+(route?.min||0)*60000))continue;const text=normalStreet((a.titulo||'')+' '+(a.texto||''));const hit=streets.filter(n=>(' '+text+' ').includes(' '+n+' '));if(!hit.length)continue;if(!/cort|desvi|trafic|obras|evento|peatonal|procesion|cabalgata|carrera/.test(text))continue;alerts.push({kind:'notice',title:String(a.titulo||'Aviso de Ávilabus'),detail:String(a.texto||''),streets:hit,source:'Ávilabus · aviso publicado',url:typeof a.url==='string'&&a.url.startsWith('https://')?a.url:null});}
 return alerts;
}
