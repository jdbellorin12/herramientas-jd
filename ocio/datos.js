/* Los datos de Jesús viven en un repositorio PRIVADO. Esta página es pública: aquí no va ningún dato ni ninguna llave. */
const Datos=(()=>{
  const REPO='jdbellorin12/ocio-datos',API=`https://api.github.com/repos/${REPO}/contents/`,K='ocio.llave',AJ='ocio-ajustes';
  let llave='';try{llave=localStorage.getItem(K)||''}catch(e){}
  /* El iPhone puede vaciar localStorage: la llave se guarda también en la caché de la app */
  const lista=(async()=>{
    if(!('caches' in window))return;
    try{const c=await caches.open(AJ);
      if(llave)await c.put('./llave',new Response(llave));
      else{const r=await c.match('./llave');if(r){llave=await r.text();localStorage.setItem(K,llave)}}
    }catch(e){}
  })();
  const guardaLlave=k=>{llave=k;try{localStorage.setItem(K,k)}catch(e){}if('caches' in window)caches.open(AJ).then(c=>c.put('./llave',new Response(k))).catch(()=>{})};
  const b64=s=>{const b=new TextEncoder().encode(s);let t='';for(let i=0;i<b.length;i+=8192)t+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(t)};
  const de64=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));
  const pide=async(ruta,op={},k=llave)=>{
    if(!k)throw {code:'sin_llave'};
    let r;
    try{r=await fetch(API+ruta+(op.method?'':'?t='+Date.now()),{cache:'no-store',...op,headers:{Authorization:'Bearer '+k,Accept:op.accept||'application/vnd.github+json'}})}
    catch(e){throw {code:'red'}}
    if(r.ok)return r;
    throw {code:{401:'llave',403:'llave',404:'no_esta',409:'choque',422:'choque'}[r.status]||'github',estado:r.status};
  };
  const lee=async ruta=>{const j=await(await pide(ruta)).json();return {texto:de64(j.content),sha:j.sha}};
  const foto=async f=>(await pide('img/'+encodeURIComponent(f),{accept:'application/vnd.github.raw'})).blob();
  /* GitHub rechaza dos guardados a la vez, aunque sean de archivos distintos: van en fila */
  let cola=Promise.resolve();
  const enFila=f=>{const p=cola.then(f);cola=p.catch(()=>{});return p};
  const sube=async(ruta,texto,sha,mensaje)=>{
    const body=JSON.stringify({message:mensaje,content:b64(texto),...(sha?{sha}:{})});
    return (await(await pide(ruta,{method:'PUT',body,keepalive:body.length<6e4})).json()).content.sha;
  };
  /* Pasa por el contenido más reciente en cada intento: si otro aparato ha guardado algo, no se pisa */
  const cambia=(ruta,f,mensaje)=>enFila(async()=>{
    for(let n=0;;n++){
      const a=await lee(ruta),t=f(a.texto);if(t===a.texto)return;
      try{await sube(ruta,t,a.sha,mensaje);return}
      catch(e){if(e.code!=='choque'||n>=4)throw e;await new Promise(s=>setTimeout(s,300*2**n))}
    }
  });
  const shas={};
  const pon=(ruta,texto,mensaje)=>enFila(async()=>{
    for(let n=0;;n++){
      try{shas[ruta]=await sube(ruta,texto,shas[ruta],mensaje);return}
      catch(e){if(e.code!=='choque'||n>=4)throw e;
        shas[ruta]=await lee(ruta).then(a=>a.sha,x=>{if(x.code==='no_esta')return undefined;throw x});await new Promise(s=>setTimeout(s,300*2**n))}
    }
  });
  const limpio=(s,n)=>String(s||'').replace(/\s+/g,' ').replace(/·/g,'-').trim().slice(0,n);
  const FH=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'medium'});
  /* Con segundos: si se corta la respuesta y se reintenta, la misma línea no entra dos veces */
  const linea=ev=>`- ${FH.format(ev.ts)} · ${ev.tipo} · ${limpio(ev.actividad,120)} · ${limpio(ev.id,120)} · ${limpio(ev.nota,300)}`.trimEnd();
  const apunta=evs=>cambia('registro.md',t=>{
    const hay=new Set(t.split('\n').map(l=>l.trimEnd())),n=evs.map(linea).filter(l=>!hay.has(l));
    return n.length?t.replace(/\n*$/,'\n')+n.join('\n')+'\n':t;
  },'Registro');
  return {get llave(){return llave},lista,guardaLlave,prueba:k=>pide('carta.md',{},k),lee,foto,pon,apunta};
})();

/* Carátulas reales: img/indice.json = {"nombre en carta.md":{"f":"archivo.jpg","tipo":"caratula" o "foto","pos":"50% 30%"}}.
   Con «url» en vez de «f», la imagen se pide a esa web (solo las de img-src en index.html) y no se guarda.
   Se bajan al verlas y se quedan en el aparato. Donde no hay, se ve el dibujo de escenas.js. */
const Fotos=(()=>{
  const K='ocio-fotos',listas={},pidiendo={};let ind={};
  try{ind=JSON.parse(localStorage.getItem(K))||{}}catch(e){}
  const de=n=>{const x=Object.hasOwn(ind,n)?ind[n]:null;if(!x)return {};const src=listas[x.f||x.url];return {src,falta:!src,pos:src&&x.pos,tipo:x.tipo}};
  const trae=f=>pidiendo[f]=pidiendo[f]||(async()=>{
    const c='caches' in window?await caches.open(K).catch(()=>null):null,u='./foto/'+encodeURIComponent(f);
    let b=await(await c?.match(u))?.blob();
    if(!b){b=await Datos.foto(f);await c?.put(u,new Response(b)).catch(()=>{})}
    return listas[f]=URL.createObjectURL(b);
  })().catch(e=>{delete pidiendo[f];throw e});
  /* Si falla, el dibujo sigue puesto */
  const deFuera=u=>pidiendo[u]=pidiendo[u]||new Promise((bien,mal)=>{const m=new Image();m.onload=()=>bien(listas[u]=u);m.onerror=()=>{delete pidiendo[u];mal()};m.src=u});
  const pone=async el=>{const x=ind[el.dataset.foto];if(!x)return;
    try{const src=await(x.f?trae(x.f):deFuera(x.url));el.src=src;if(x.pos)el.style.objectPosition=x.pos;el.removeAttribute('data-foto')}catch(e){}};
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);pone(e.target)}}),{rootMargin:'300px'});
  new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType!==1)return;
    if(n.matches('img[data-foto]'))io.observe(n);n.querySelectorAll('img[data-foto]').forEach(x=>io.observe(x))}))).observe(document.body,{childList:true,subtree:true});
  const indice=()=>Datos.lee('img/indice.json').then(r=>{if(r.texto===JSON.stringify(ind))return;const antes=JSON.stringify(ind);ind=JSON.parse(r.texto);
    if(JSON.stringify(ind)===antes)return;try{localStorage.setItem(K,JSON.stringify(ind))}catch(e){}pinta();if(abierta)ver(abierta)}).catch(()=>{});
  return {de,indice};
})();
