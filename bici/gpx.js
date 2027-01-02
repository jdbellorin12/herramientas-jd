// Local GPX import for Bici. No network, no remote fetch, no Strava token.
// Route geometry is a suggested route, not evidence that cycling is legal.
(() => {
  const MAX_BYTES=8*1024*1024,MAX_POINTS=30000,KEY='bici:escapadas:gpx:v1';
  const kids=(e,name)=>[...e.children].filter(x=>x.localName===name);
  const child=(e,n)=>kids(e,n)[0];
  const txt=(e,n)=>child(e,n)?.textContent?.trim()||'';
  const safeName=n=>String(n||'Ruta importada').replace(/[\x00-\x1f]/g,'').trim().slice(0,100)||'Ruta importada';
  const rad=x=>x*Math.PI/180;
  function dist(a,b){const x=rad(b.lat-a.lat),y=rad(b.lon-a.lon);const h=Math.sin(x/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(y/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,h)));}
  function point(e){
    const la=e.getAttribute('lat'),lo=e.getAttribute('lon');
    if(la==null||lo==null||la.trim()===''||lo.trim()==='')throw Error('Punto GPX sin coordenadas.');
    const lat=+la,lon=+lo;if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('Coordenadas GPX no válidas.');
    const z=txt(e,'ele'),ele=z!==''&&Number.isFinite(+z)&&+z>=-500&&+z<=9000?+z:null;
    return {lat,lon,ele};
  }
  function safeLink(s){
    if(!s)return null;
    try {const u=new URL(s);if(u.protocol==='https:'&&['strava.com','www.strava.com'].includes(u.hostname)&&!u.username&&!u.password&&/^\/routes\/\d+\/?$/.test(u.pathname))return 'https://www.strava.com'+u.pathname.replace(/\/$/,'');}catch{}
    return null;
  }
  function stats(segs){
    let m=0,up=0,down=0,covered=0,points=0;
    for(const s of segs){points+=s.length;for(let i=1;i<s.length;i++){const a=s[i-1],b=s[i],d=dist(a,b);m+=d;if(a.ele!==null&&b.ele!==null){covered+=d;const h=b.ele-a.ele;up+=Math.max(0,h);down+=Math.max(0,-h);}}}
    return {meters:Math.round(m),gain:covered>=m*.95?Math.round(up):null,loss:covered>=m*.95?Math.round(down):null,points,segments:segs.length,elevationSource:'GPX aportado (sin corregir)'};
  }
  function parse(text,{filename='',sourceUrl=''}={}){
    if(typeof text!=='string'||text.length>MAX_BYTES||/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('GPX no válido o demasiado grande.');
    const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror')||doc.documentElement?.localName!=='gpx')throw Error('No es un archivo GPX válido.');
    const root=doc.documentElement,tracks=kids(root,'trk'),routes=kids(root,'rte');
    const list=[];
    let count=0;
    // Keep segments separate, never connect the end of one to another.
    for(const t of tracks){const segs=[];for(const s of kids(t,'trkseg')){const a=kids(s,'trkpt').map(point);count+=a.length;if(a.length>=2)segs.push(a);}if(segs.length)list.push({name:safeName(txt(t,'name')||filename.replace(/\.gpx$/i,'')),segments:segs});}
    for(const t of routes){const a=kids(t,'rtept').map(point);count+=a.length;if(a.length>=2)list.push({name:safeName(txt(t,'name')||filename.replace(/\.gpx$/i,'')),segments:[a]});}
    if(count>MAX_POINTS)throw Error('GPX demasiado detallado (máximo 30.000 puntos).');
    if(!list.length)throw Error('El GPX no contiene una ruta de al menos dos puntos.');
    const link=safeLink(sourceUrl);if(sourceUrl&&!link)throw Error('El enlace no corresponde a una ruta de Strava.');
    return list.map(x=>({...x,source:link?'Strava · GPX importado por ti':'GPX local',sourceUrl:link,stats:stats(x.segments),verified:false}));
  }
  function read(storage=localStorage){try{const a=JSON.parse(storage.getItem(KEY)||'[]');return Array.isArray(a)?a:[];}catch{return []}}
  function save(paths,storage=localStorage){const old=read(storage);if(old.length+paths.length>40)throw Error('Límite de 40 rutas guardadas.');const next=[...old,...paths.map(p=>({...p,id:crypto.randomUUID?.()||String(Date.now())+Math.random(),saved:Date.now()}))];try{storage.setItem(KEY,JSON.stringify(next));}catch{throw Error('No queda espacio de almacenamiento local.');}return next}
  globalThis.BiciGPX={parse,read,save,safeLink,stats,MAX_BYTES};
})();
