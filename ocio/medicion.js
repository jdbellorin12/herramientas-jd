/* ===== MEDICIÓN DE USO (un documento por visita; dónde se guarda lo decide Uso.conecta) ===== */
const Uso=(()=>{
  const VERSION='ocio-1',K='ocio-uso',CORTE=30*60e3,MAX=400;
  const lee=()=>{try{return JSON.parse(localStorage.getItem(K))||{}}catch(e){return {}}};
  const pon=o=>{try{localStorage.setItem(K,JSON.stringify(o))}catch(e){}};
  let v,id,t0,visto=null,oculto=0,db=null,timer=0,cola=Promise.resolve();
  const p2=n=>String(n).padStart(2,'0');
  const nueva=()=>{
    const d=new Date(),w=innerWidth;t0=Date.now();
    id=t0.toString(36)+Math.random().toString(36).slice(2,7);
    visto=document.hidden?null:t0;
    v={inicio:d.toISOString(),dia:`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`,hora:d.getHours(),
      disp:w<700?'movil':matchMedia('(pointer:coarse)').matches?'tablet':'ordenador',version:VERSION,seg:0,ev:[]};
  };
  const tiempo=()=>{if(visto){const n=Date.now();v.seg=Math.round((v.seg+(n-visto)/1000)*10)/10;visto=n}};
  const guarda=()=>{const o=lee();o[id]=v;pon(o)};
  const sube=()=>{clearTimeout(timer);timer=0;if(!db)return;
    cola=cola.then(async()=>{const o=lee();
      for(const k of Object.keys(o)){const txt=JSON.stringify(o[k]);
        await db(k,JSON.parse(txt));
        const a=lee();if(JSON.stringify(a[k])===txt){delete a[k];pon(a)}}
    }).catch(()=>{})};
  const ev=(t,datos)=>{try{tiempo();if(v.ev.length>=MAX)return;
    v.ev.push({s:Math.round((Date.now()-t0)/1000),t,...datos});guarda();if(!timer)timer=setTimeout(sube,60000)}catch(e){}};
  const zona=el=>el.closest('#pick')?'sugerencia':el.closest('#shelf')?'estanteria':'carta';
  nueva();guarda();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){tiempo();visto=null;oculto=Date.now();guarda();sube()}
    else if(oculto&&Date.now()-oculto>CORTE){nueva();guarda();sube()}
    else visto=Date.now()});
  addEventListener('pagehide',()=>{tiempo();visto=null;guarda()});
  /* conecta(guardar): guardar(id,visita) devuelve una promesa que falla si no se guardó; repetir un id sustituye la visita.
     Hasta entonces, y si falla, las visitas esperan en el aparato. */
  const conecta=guardar=>{db=guardar;sube()};
  /* Secciones que de verdad se miran: al menos 2 s seguidos en pantalla, una vez por visita */
  const espera=new Map();
  const io=new IntersectionObserver(es=>es.forEach(e=>{const k=e.target.id;
    if(!e.isIntersecting){clearTimeout(espera.get(k));espera.delete(k);return}
    if(espera.has(k))return;
    espera.set(k,setTimeout(()=>{if(!document.hidden&&!v.ev.some(x=>x.t==='seccion'&&x.id===k))ev('seccion',{id:k})},2000))}),
    {rootMargin:'-35% 0px -35% 0px'});
  const mira=()=>{io.disconnect();document.querySelectorAll('section[id]').forEach(x=>io.observe(x))};
  return {ev,zona,mira,conecta};
})();
/* ===== FIN MEDICIÓN DE USO ===== */
