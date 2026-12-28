/* ===== APP ===== */
const $=id=>document.getElementById(id);
const DAY=864e5;
const KNOWN={'Videojuegos':'juegos','Series y pelis':'pantalla','Libros y cómics':'leer','Tocar por placer':'tocar','Escuchar música':'escuchar','Escribir':'escribir','Fuera de casa':'fuera','Cocina':'cocina','Cuerpo':'cuerpo'};
const SEEN={juegos:'Ya lo he jugado',pantalla:'Ya lo he visto',leer:'Ya lo he leído',escuchar:'Ya lo he escuchado'};
const EN={1:'poca energía',2:'energía normal',3:'con ganas'};
const DUR={c:'20 min',m:'1 h',l:'Tarde'};
const TK={rato:'c',hora:'m',tarde:'l'},EK={poca:1,normal:2,'con ganas':3};
const EMPIEZA={juegos:'Enciende la consola y deja el móvil en otra habitación.',pantalla:'Manta, luces bajas y el móvil lejos del sofá.',lista:'Manta, luces bajas y el móvil lejos del sofá.',leer:'Coge el libro y siéntate lejos del cargador.',tocar:'Saca el instrumento de la funda. Lo demás viene solo.',escuchar:'Auriculares, sofá y el móvil boca abajo.',escribir:'Abre el cuaderno y escribe la fecha.',fuera:'Zapatos, abrigo y a la calle.',cocina:'Mira qué hay en la nevera y pon un disco.',cuerpo:'Haz solo la primera serie. Luego ya verás.',gente:'Escribe o llama antes de pensártelo.','claude-code':'Abre el ordenador y elige una sola cosa.',descansar:'Ponte cómodo. Descansar también cuenta.'};
const slug=s=>s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g,'-');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
/* ---------- Lectura de carta.md, estanteria.md y registro.md ---------- */
const parseCarta=txt=>{
  const cats=[],items=[];let cur=null;
  for(const raw of txt.split('\n')){
    const l=raw.trim();
    if(l.startsWith('## ')){const label=l.slice(3).trim(),mia=label.startsWith('Mi lista');
      const key=KNOWN[label]||(mia?'lista':slug(label));cur=key;if(!cats.some(c=>c[0]===key))cats.push([key,mia?'Mi lista':label]);continue}
    if(!cur||!l.startsWith('- '))continue;
    let body=l.slice(2),d='';const k=body.indexOf(' — ');if(k>=0){d=body.slice(k+3).replace(/\s*\(añadida [\d-]+\)/,'').trim();body=body.slice(0,k)}
    const p=body.split(' · ').map(s=>s.trim());if(!p[0])continue;
    const marks=p.slice(5).join(' ');
    const bk=/\[libro: relatos\]/.test(marks)?'r':/\[libro: novela\]/.test(marks)?'n':/\[libro: ensayo\]/.test(marks)?'e':/\[libro\]/.test(marks)?'any':null;
    items.push({c:cur,n:p[0],du:p[1]||'',t:TK[p[2]]||'m',e:EK[p[3]]||2,f:p[4]==='fuera'?1:0,r:/\[retomar\]/.test(marks)?1:0,nw:/\[probar\]/.test(marks)?1:0,bk,d,id:cur+'-'+slug(p[0])});
  }
  return {cats,items};
};
const parseShelf=txt=>{
  const out=[];
  for(const raw of txt.split('\n')){
    const m=raw.trim().match(/^- \[( |x|X)\] (.+)$/);if(!m)continue;
    let body=m[2],kind='n';const k=body.lastIndexOf(' · ');if(k>=0){const t=body.slice(k+3).trim().split(/[ (]/)[0];kind=t==='relatos'?'r':t==='cómic'?'c':t==='ensayo'?'e':'n';body=body.slice(0,k)}
    const j=body.indexOf(' — ');out.push([(j>=0?body.slice(0,j):body).trim(),j>=0?body.slice(j+3).trim():'',kind,m[1]!==' ']);
  }
  return out;
};
const parseReg=txt=>txt.split('\n').map(l=>l.trim()).filter(l=>/^- \d{4}-\d\d-\d\d/.test(l)).map(l=>{
  const p=l.slice(2).split(' · ');
  return {ts:Date.parse(p[0].replace(' ','T'))||Date.now(),tipo:(p[1]||'').trim(),actividad:(p[2]||'').trim(),id:(p[3]||'').replace(/\s*·$/,'').trim(),nota:(p[4]||'').trim()}});

/* ---------- Estado ---------- */
let cats=[],baseItems=[],shelf=[],serverEv=[],outbox=load('ocio-outbox',[]),lastSync=null;
let done={},rate={},seen={},leido={},mine=[];
const derive=()=>{
  done={};rate={};seen={};leido={};const m=new Map();
  for(const b of shelf)if(b[3])leido[b[0]]=1;
  for(const ev of serverEv.concat(outbox)){
    const id=ev.id||ev.actividad;
    switch(ev.tipo){
      case 'hecho':done[id]=Math.max(done[id]||0,ev.ts||Date.now());break;
      case 'visto':seen[id]=ev.ts||Date.now();break;
      case 'no_visto':delete seen[id];break;
      case 'like':rate[id]=1;break;
      case 'dislike':rate[id]=-1;break;
      case 'sin_valorar':delete rate[id];break;
      case 'leido':leido[ev.actividad]=1;break;
      case 'no_leido':delete leido[ev.actividad];break;
      case 'anadir':{const o=Object.fromEntries((ev.nota||'').split(';').map(s=>s.split('=').map(x=>x.trim())).filter(x=>x.length===2));
        const t=o.tiempo||'m';m.set(id,{id,mine:1,c:o.seccion||'lista',n:ev.actividad,t,du:DUR[t]||'',e:+o.energia||2,f:o.donde==='fuera'?1:0,d:o.desc||''});break}
      case 'quitar':m.delete(id);break;
    }
  }
  mine=[...m.values()];
};
const all=()=>baseItems.concat(mine),byId=id=>all().find(i=>i.id===id);
const catN=k=>(cats.find(c=>c[0]===k)||[])[1]||'';
const applyData=(carta,estanteria,registro)=>{
  const c=parseCarta(carta);if(c.items.length){cats=c.cats;baseItems=c.items}
  const s=parseShelf(estanteria);if(s.length)shelf=s;
  serverEv=parseReg(registro);
  if(!cats.some(x=>x[0]==='lista'))cats.push(['lista','Mi lista']);
  derive();
};

/* ---------- Tus datos, en el repositorio privado (datos.js) ---------- */
let busy=false,nube={s:'wait',m:'Conectando con tus datos…',b:null};
const pend=()=>outbox.length?` ${outbox.length===1?'Hay 1 cambio esperando':'Hay '+outbox.length+' cambios esperando'}.`:'';
const setSync=(s,m,b)=>{nube={s,m,b:b||null};pintaNube()};
const explain=err=>({
  sin_llave:['off','Falta tu llave para leer la carta.','Poner mi llave'],
  llave:['off','GitHub no acepta la llave. Puede que haya caducado.','Cambiar la llave'],
  no_esta:['off','La llave no llega a tus datos: tiene que dar permiso al repositorio ocio-datos.','Cambiar la llave'],
  red:['off','No hay conexión. Lo que marques se guarda aquí y se sube solo cuando vuelva.','Reintentar']
}[err&&err.code]||['off','GitHub no responde bien ahora. Lo que marques se guarda aquí.','Reintentar']);
const flush=async()=>{
  while(outbox.length){
    const lote=outbox.slice();await Datos.apunta(lote);
    outbox.splice(0,lote.length);save('ocio-outbox',outbox);serverEv.push(...lote);
  }
};
const sync=async()=>{
  if(busy)return;busy=true;
  try{
    setSync('wait','Leyendo tus datos…');
    if(!Datos.llave)throw {code:'sin_llave'};
    await flush();
    const [carta,estanteria,registro]=await Promise.all(['carta.md','estanteria.md','registro.md'].map(f=>Datos.lee(f).then(r=>r.texto)));
    const primera=!load('ocio-cache',null);
    save('ocio-cache',{carta,estanteria,registro,at:Date.now()});
    applyData(carta,estanteria,registro);lastSync=Date.now();
    Fotos.indice();
    setSync('ok','Tus datos están al día.');Uso.ev('icloud',{ok:true});
    /* La propuesta que ya está mirando no cambia bajo sus ojos, salvo en la primera carga */
    if(!trio.length||primera||trio.some(x=>!byId(x.id)))reparte('datos');
    pinta();abreIdea(true);
  }catch(err){const [s,m,b]=explain(err);setSync(s,m,b);derive();pinta();Uso.ev('icloud',{ok:false,codigo:(err&&err.code)||'error'})}
  finally{busy=false;if(outbox.length&&nube.s==='ok')sync()}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!lastSync||Date.now()-lastSync>60000)){sync();if(voy)pintaAhora()}});
addEventListener('online',()=>{if(nube.s==='off')sync()});
const record=(tipo,actividad,id,nota,zona)=>{
  outbox.push({tipo,actividad,id:id||'',nota:nota||'',ts:Date.now()});save('ocio-outbox',outbox);
  Uso.ev('marca',{tipo,id:id||actividad,zona:zona||vista});derive();
  if(Datos.llave&&!busy){busy=true;setSync('wait','Guardando…');
    flush().then(()=>setSync('ok','Tus datos están al día.')).catch(e=>setSync(...explain(e))).finally(()=>{busy=false})}
};
/* La llave se escribe una vez en cada aparato y no sale de él, salvo para hablar con GitHub */
const NUEVA='https://github.com/settings/personal-access-tokens/new?name=App+de+ocio&description=Leer+y+guardar+mi+carta+de+ocio&expires_in=366&contents=write';
const pideLlave=()=>abre(`<div class="db"><h2>Tu llave</h2><ol><li><a href="${NUEVA}" target="_blank" rel="noopener">Abre esta página de GitHub</a>.</li><li>En «Repository access» elige «Only select repositories» y marca solo <b>ocio-datos</b>.</li><li>Pulsa «Generate token», copia la llave y pégala aquí.</li></ol><form id="fLl"><label class="a">Llave<input id="ll" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="github_pat_…"></label><p class="err a" id="llE" role="alert" hidden></p><button class="big a">Guardar</button></form><button class="sec" data-cierra>Ahora no</button></div>`);
const guardaLlave=async()=>{
  const b=document.querySelector('#fLl button'),e=$('llE'),k=$('ll').value.trim();b.disabled=true;b.textContent='Comprobando…';e.hidden=true;
  try{await Datos.prueba(k);Datos.guardaLlave(k);cierra();conectaUso();await sync()}
  catch(x){e.textContent=explain(x)[1];e.hidden=false;b.disabled=false;b.textContent='Guardar'}
};
const conectaUso=()=>Uso.conecta((id,v)=>Datos.pon('uso/'+id+'.json',JSON.stringify(v),'Uso'));
const arranca=async()=>{
  if(baseItems.length)reparte('abrir');pinta();abreIdea(false);
  await Datos.lista;
  if(Datos.llave)conectaUso();
  sync();
};

/* ---------- Elegir ---------- */
const F=Object.assign({t:'all',e:'all',w:'all',r:false,n:false},load('ocio-f',{}));
const ok=i=>rate[i.id]!==-1&&(F.t==='all'||i.t===F.t)&&(F.e==='all'||String(i.e)===F.e)&&(F.w==='all'||(F.w==='fuera')===!!i.f)&&(!F.r||i.r)&&(!F.n||i.nw);
const filtros=()=>[{c:'Un rato',m:'Una hora',l:'La tarde'}[F.t],{1:'Poca energía',2:'Energía normal',3:'Con ganas'}[F.e],{casa:'En casa',fuera:'Fuera'}[F.w],F.r&&'Por retomar',F.n&&'Nuevas'].filter(Boolean);
const pickBook=k=>{const c=shelf.filter(b=>!leido[b[0]]&&b[2]!=='c'&&(k==='any'||b[2]===k));return c.length?c[Math.floor(Math.random()*c.length)]:null};
const peso=i=>{
  const d=done[i.id]?(Date.now()-done[i.id])/DAY:30,h=new Date().getHours(),s=new Date().getDay(),noche=h>=22||h<8;
  let w=(1+Math.min(d,30)/8+(i.r?1.5:0))*(rate[i.id]===1?2:1);
  /* Sentido común: de noche nada de salir, soplar el saxo o entrenar, salvo que lo pida con los filtros */
  if(noche&&F.w!=='fuera'&&i.f)w*=.03;
  if(noche&&i.c==='tocar')w*=.08;
  if(noche&&F.e==='all'&&i.e===3)w*=.15;
  if(noche&&F.t==='all'&&i.t==='l')w*=.3;
  if((s===0||s===6)&&i.c==='claude-code')w*=.3;
  return w;
};
let trio=[],n3=0,fin=false,recientes=load('ocio-recientes',[]);
/* Tres propuestas de secciones distintas; se enseñan de una en una */
const reparte=por=>{
  let base=all().filter(ok).filter(i=>!(i.nw&&seen[i.id]));
  const frescas=base.filter(i=>!recientes.includes(i.id));if(frescas.length>=3)base=frescas;
  trio=[];n3=0;fin=false;
  while(trio.length<3&&base.length){
    const otras=base.filter(i=>!trio.some(x=>x.c===i.c||Portada.de(x).e===Portada.de(i).e)),c=otras.length?otras:base;
    const w=c.map(peso);let x=Math.random()*w.reduce((a,b)=>a+b,0);
    const i=c.find((_,k)=>(x-=w[k])<0)||c[c.length-1];
    trio.push({...i,book:i.bk?pickBook(i.bk):null});base=base.filter(b=>b.id!==i.id);
  }
  recientes=trio.map(i=>i.id).concat(recientes).slice(0,18);save('ocio-recientes',recientes);
  if(trio.length)Uso.ev('sugerencia',{id:trio[0].id,por});else Uso.ev('sin_sugerencia',{por,f:{...F}});
};

/* ---------- Pantallas ---------- */
let vista='ahora',voy=load('ocio-voy',null),busca='';
if(voy&&Date.now()-voy.ts>2*DAY)voy=null;
/* Una carátula se ve entera sobre su propia imagen desenfocada; una foto o un dibujo llenan el hueco */
const img=(i,l,cl)=>{
  const f=Fotos.de(i.n),una=c=>`<img src="${f.src||Portada.de(i).src}" alt=""${c?` class="${c}"`:''}${f.falta?` data-foto="${esc(i.n)}"`:''}${f.pos?` style="object-position:${esc(f.pos)}"`:''}${l?' loading="lazy" decoding="async"':''}>`;
  return f.tipo==='caratula'&&!cl?una('fon')+una('car'):una(cl);
};
const corto=n=>n.replace(/\s*\((CineCyL|eBiblio|de tu estantería|cómic|serie)\)/gi,'');
const cv=(i,sub,em,cl)=>`<button class="cv ${cl||''}" data-ver="${esc(i.id)}"><div class="im">${img(i,1)}${em?`<em>${em}</em>`:''}</div><span><i class="tt">${esc(corto(i.n))}</i>${esc(sub)}</span></button>`;
const minutos=du=>{const h=du.match(/(\d+)(?:[–-]\d+)? h(?: (\d+))?/),m=du.match(/(\d+)(?:[–-]\d+)? min/);return h?h[1]*60+(+h[2]||0):m?+m[1]:0};
const hoy=ts=>{const a=new Date(ts);a.setHours(0,0,0,0);const b=new Date();b.setHours(0,0,0,0);return Math.round((b-a)/DAY)};
const dia=ts=>{const d=hoy(ts);return d<=0?'Hoy':d===1?'Ayer':new Date(ts).toLocaleDateString('es-ES',{day:'numeric',month:'short'})};
const libro=i=>i.book?`<p><b>Hoy toca:</b> ${esc(i.book[0])}${i.book[1]?', de '+esc(i.book[1]):''}</p>`:'';

const pintaAhora=()=>{
  const el=$('ahora');
  if(!baseItems.length){el.innerHTML=`<div class="tres"><h1>${Datos.llave?'Abriendo tu carta':'Tu carta te espera'}</h1><p>${Datos.llave?'<span class="nb"></span>':'Pon tu llave una vez y la app te propondrá algo cada vez que la abras.'}</p>${Datos.llave?'':'<button class="big" data-llave>Poner mi llave</button>'}</div>`;pintaNube();return}
  if(voy){
    const i=byId(voy.id)||voy,min=(Date.now()-voy.ts)/6e4,m=minutos(i.du||''),vuelve=min>=Math.max(10,m*.6);
    const hasta=new Date(voy.ts+m*6e4).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
    el.innerHTML=`${img(i,0,'bg')}<div class="pz">${img(i)}<h1>${vuelve?'¿Qué tal ha ido?':'Suelta el móvil'}</h1><p><b>${esc(i.n)}.</b> ${vuelve?'':esc(EMPIEZA[i.c]||'')}</p>${voy.libro?`<p><b>El libro:</b> ${esc(voy.libro)}</p>`:''}${!vuelve&&m?`<p class="mt">Hasta las ${hasta}, más o menos</p>`:''}<button class="big" data-hecho="${esc(i.id)}">Ya lo he hecho</button><button class="sec" data-nada>${vuelve?'Al final no':'Mejor otra cosa'}</button></div>`;return}
  if(!trio.length){el.innerHTML=`<div class="tres"><h1>Nada encaja con esos filtros</h1><p>Prueba con otro tiempo u otra energía.</p><button class="big" data-aj>Cambiar filtros</button></div>`;return}
  if(fin){el.innerHTML=`<div class="tres"><h1>Quédate con una</h1><div class="f">${trio.map(i=>`<button class="fx" data-voy="${esc(i.id)}">${img(i)}<span><b class="tt">${esc(corto(i.n))}</b>${esc(i.du)}</span></button>`).join('')}</div><button class="sec" data-tres>Ninguna, dame otras tres</button></div>`;return}
  const i=trio[n3],f=filtros();
  el.innerHTML=`${img(i,0,'bg')}<div class="pz">${img(i)}<div class="top"><button class="pill" data-aj>${f.length?esc(f.join(', ')):'Ajustar'}</button>${nube.s==='off'?`<button class="pill" data-nube>Sin conexión</button>`:''}</div>
  <button class="txt" data-ver="${esc(i.id)}"><h1 class="${corto(i.n).length>34?'lg':''}">${esc(corto(i.n))}</h1><p class="mt">${esc(i.du)}, ${EN[i.e]}${i.f?', fuera de casa':''}</p>${libro(i)}<p class="cl">${esc(i.d)}</p></button>
  <div class="dos"><button class="big" data-voy="${esc(i.id)}">Voy con esto</button><button class="sec" data-otra>Otra</button></div></div>`;
};
const lista=()=>{
  const q=busca.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),va=i=>ok(i)&&(!q||(i.n+' '+i.d).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q));
  const h=cats.map(([k,l])=>{const its=all().filter(i=>i.c===k&&va(i)).sort((a,b)=>(rate[b.id]||0)-(rate[a.id]||0));
    return its.length?`<section id="s-${esc(k)}"><h2>${esc(l)}<small>${its.length}</small></h2><div class="fila">${its.map(i=>cv(i,i.du,rate[i.id]===1?'Te gusta':i.nw&&!seen[i.id]?'Nueva':i.r?'Retomar':'',seen[i.id]?'vi':'')).join('')}</div></section>`:''}).join('');
  $('lst').innerHTML=h||'<p class="pie">No hay nada con esa búsqueda o esos filtros.</p>';Uso.mira();
};
const pintaCarta=()=>{
  const f=filtros(),g=all().filter(i=>rate[i.id]===-1),ab=[...document.querySelectorAll('#carta details[open]')].map(x=>x.id),y=$('carta').scrollTop,xs=[...document.querySelectorAll('#lst .fila')].map(x=>[x.parentNode.id,x.scrollLeft]);
  $('carta').innerHTML=`<div class="w"><h1>Tu carta</h1><div class="q"><input id="q" type="search" placeholder="Buscar" aria-label="Buscar en la carta" value="${esc(busca)}"><button data-aj>${f.length?`Filtros (${f.length})`:'Filtros'}</button></div><div id="lst"></div>
  <details id="dE"><summary>Tu estantería (${shelf.filter(b=>!leido[b[0]]).length} sin leer)</summary><ul>${shelf.map(b=>`<li class="${leido[b[0]]?'rd':''}"><span><b>${esc(b[0])}</b><small>${esc(b[1])}</small></span><button class="chip" data-leido="${esc(b[0])}">${leido[b[0]]?'Leído':'Marcar leído'}</button></li>`).join('')}</ul><button class="chip" data-libro>Elige un libro por mí</button></details>
  <details id="dA"><summary>Añadir algo a la carta</summary><form id="form"><label class="a">Actividad<input id="fN" required maxlength="80" placeholder="Ej. Ver «Dune: Parte dos»"></label><label>Sección<select id="fC">${cats.map(([k,l])=>`<option value="${esc(k)}"${k==='lista'?' selected':''}>${esc(l)}</option>`).join('')}</select></label><label>Tiempo<select id="fT"><option value="c">Un rato</option><option value="m" selected>Una hora</option><option value="l">La tarde</option></select></label><label>Energía<select id="fE"><option value="1">Poca</option><option value="2" selected>Normal</option><option value="3">Con ganas</option></select></label><label>Dónde<select id="fW"><option value="casa">Casa</option><option value="fuera">Fuera</option></select></label><label class="a">Por qué te apetece, si quieres<input id="fD" maxlength="160"></label><button class="big a">Añadir</button></form></details>
  ${g.length?`<details id="dD"><summary>Descartado (${g.length})</summary><ul>${g.map(i=>`<li><b>${esc(i.n)}</b><button class="chip" data-rate="${esc(i.id)}" data-v="-1">Recuperar</button></li>`).join('')}</ul></details>`:''}
  <p class="pie"><span class="nb"></span></p></div>`;
  ab.forEach(id=>{if($(id))$(id).open=true});lista();xs.forEach(([id,x])=>{const s=$(id);if(s)s.querySelector('.fila').scrollLeft=x});$('carta').scrollTop=y;pintaNube();
};
/* Diario: lo hecho, visto y leído, una vez por día y actividad */
const diario=()=>{
  const m=new Map();
  for(const ev of serverEv.concat(outbox)){
    const id=ev.id||ev.actividad;
    if(ev.tipo==='no_visto'||ev.tipo==='no_leido'){for(const [k,x] of m)if(x.id===id&&x.tipo===ev.tipo.slice(3))m.delete(k);continue}
    if(!['hecho','visto','leido'].includes(ev.tipo))continue;
    const it=byId(id)||{id,n:ev.actividad,c:ev.tipo==='leido'?'leer':(cats.map(c=>c[0]).sort((a,b)=>b.length-a.length).find(k=>id.startsWith(k+'-'))||'lista'),d:'',du:''};
    const k=id+new Date(ev.ts).toDateString(),x=m.get(k);
    m.set(k,{...it,id,tipo:ev.tipo,ts:ev.ts,nota:ev.nota||(x&&x.nota)||''});
  }
  return [...m.values()].sort((a,b)=>b.ts-a.ts);
};
const pintaDiario=()=>{
  const e=diario(),sem=e.filter(x=>hoy(x.ts)<7).length,mes={},sec={};
  e.forEach(x=>{const k=new Date(x.ts).toLocaleDateString('es-ES',{month:'long',year:'numeric'});(mes[k]=mes[k]||[]).push(x);sec[x.c]=(sec[x.c]||0)+1});
  const top=Object.entries(sec).sort((a,b)=>b[1]-a[1]).slice(0,6),V={hecho:'',visto:'Conocido, ',leido:'Leído, '};
  $('diario').innerHTML=`<div class="w"><h1>Lo que has hecho</h1>${e.length?`<p class="nu"><b>${e.length}</b>${e.length===1?'cosa guardada':'cosas guardadas'}, ${sem?sem+' en los últimos siete días':'ninguna en los últimos siete días'}</p>`:'<p class="pie">Aquí se queda la portada de cada cosa que hagas.</p>'}
  ${!sem?`<button class="hue" data-ir="ahora">Elige algo y estrena la semana</button>`:''}
  ${Object.entries(mes).map(([k,l],a)=>`<section><h2>${esc(k[0].toUpperCase()+k.slice(1))}<small>${l.length}</small></h2><div class="mos">${l.map((x,b)=>cv(x,(V[x.tipo]||'')+(V[x.tipo]?dia(x.ts).toLowerCase():dia(x.ts))+(x.nota?'. '+x.nota:''),'',!a&&!b?'g':'')).join('')}</div></section>`).join('')}
  ${e.length>4?`<section><h2>En qué se te va el tiempo</h2>${top.map(([k,n])=>`<div class="br"><span>${esc(catN(k)||'Otras')}</span><i style="width:${n/top[0][1]*100}%"></i><b>${n}</b></div>`).join('')}</section>`:''}</div>`;
};
const pintaNube=()=>{document.querySelectorAll('.nb').forEach(x=>{x.innerHTML=esc(nube.m+(nube.s==='ok'?'':pend()))+(nube.b?` <button class="lk" data-${nube.b==='Reintentar'?'sync':'llave'}>${esc(nube.b)}</button>`:'')});
  if(vista==='ahora'&&!voy&&!fin&&trio.length){const t=document.querySelector('#ahora [data-nube]');if((nube.s==='off')!==!!t){if(t)t.remove();else document.querySelector('#ahora .top')?.insertAdjacentHTML('beforeend','<button class="pill" data-nube>Sin conexión</button>')}}};
const pinta=()=>{
  ['ahora','carta','diario','julian'].forEach(k=>{$(k).hidden=k!==vista});
  document.querySelectorAll('#nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ir===vista));
  if(vista==='carta'){if(document.activeElement?.closest?.('#carta form,#q'))return pintaNube();pintaCarta()}else if(vista==='diario')pintaDiario();else if(vista==='julian')Julian.abre();else pintaAhora();
};
const ir=v=>{if(v!==vista){vista=v;Uso.ev('vista',{id:v})}try{history.replaceState(null,'','#'+v)}catch(e){}pinta()};

/* ---------- Hojas ---------- */
const hoja=$('hoja');let abierta=null,gusta=0;
const abre=h=>{hoja.innerHTML=h;if(!hoja.open)hoja.showModal();hoja.scrollTop=0};
const cierra=()=>{abierta=null;if(hoja.open)hoja.close()};
hoja.addEventListener('close',()=>{abierta=null});
hoja.addEventListener('click',e=>{if(e.target===hoja)cierra()});
const X='<button class="pill x" data-cierra>Cerrar</button>';
const ver=id=>{
  const i=trio.find(x=>x.id===id)||byId(id),d=diario().filter(x=>x.id===id);const j=i||d[0];if(!j)return;abierta=id;
  const url=((j.d||'').match(/\b(?:[a-z0-9-]+\.)+(?:es|com|online|org)(?:\/[^\s)»]*)?/i)||[])[0];
  abre(`<div class="dh">${img(j)}${X}</div><div class="db"><h2>${esc(j.n)}</h2>${i?`<p class="mt">${esc(i.du)}, ${EN[i.e]}${i.f?', fuera de casa':', en casa'}</p>`:''}${j.d?`<p>${esc(j.d)}</p>`:''}${url?`<a class="mt" href="https://${esc(url)}" target="_blank" rel="noopener">Abrir ${esc(url.split('/')[0])}</a>`:''}${i?libro(i):''}
  ${d.length?`<p>${d.map(x=>`<b>${dia(x.ts)}</b>${x.nota?': '+esc(x.nota):''}`).join('<br>')}</p>`:''}
  ${i?`<button class="big" data-voy="${esc(id)}">Voy con esto</button><button class="sec" data-hecho="${esc(id)}">Ya lo he hecho</button>
  <div class="seg"><button data-rate="${esc(id)}" data-v="1" aria-pressed="${rate[id]===1}">Me gusta</button><button data-rate="${esc(id)}" data-v="-1" aria-pressed="${rate[id]===-1}">No me la propongas</button>${i.nw&&SEEN[i.c]?`<button data-seen="${esc(id)}" aria-pressed="${!!seen[id]}">${SEEN[i.c]}</button>`:''}${i.mine?`<button data-del="${esc(id)}">Quitar de la carta</button>`:''}</div>`:''}</div>`);
};
const hecho=id=>{
  const i=byId(id)||(voy&&voy.id===id?voy:null);if(!i)return;abierta=null;gusta=rate[id]===1?1:0;
  abre(`<div class="dh">${img(i)}${X}</div><div class="db"><h2>Al diario</h2><p>${esc(i.n)}</p><label for="nota">Una frase para recordarlo, si quieres<textarea id="nota" rows="2" maxlength="200" placeholder="Ej. Hasta el capítulo 4"></textarea></label><div class="seg"><button data-g aria-pressed="${!!gusta}">Me ha gustado</button></div><button class="big" data-guarda="${esc(id)}">Guardar en el diario</button></div>`);
};
const SEG=[['t','Tiempo',[['all','Cualquiera'],['c','Un rato'],['m','Una hora'],['l','La tarde']]],['e','Energía',[['all','Cualquiera'],['1','Poca'],['2','Normal'],['3','Con ganas']]],['w','Dónde',[['all','Me da igual'],['casa','En casa'],['fuera','Fuera']]]];
const ajustar=()=>abre(`<div class="db"><h2>Ajustar</h2>${SEG.map(([k,l,o])=>`<div><h3>${l}</h3><div class="seg">${o.map(([v,n])=>`<button data-f="${k}" data-v="${v}" aria-pressed="${F[k]===v}">${n}</button>`).join('')}</div></div>`).join('')}<div><h3>Solo</h3><div class="seg"><button data-f="r" aria-pressed="${F.r}">Aficiones por retomar</button><button data-f="n" aria-pressed="${F.n}">Cosas nuevas</button></div></div><button class="big" data-cierra>Listo</button>${filtros().length?'<button class="sec" data-limpia>Quitar filtros</button>':''}</div>`);
const filtra=(k,v)=>{save('ocio-f',F);Uso.ev('filtro',{k,v});reparte('filtro');pinta();ajustar()};

/* ---------- Toques ---------- */
const hacer={
  ir:b=>{cierra();ir(b.dataset.ir)},aj:ajustar,cierra,ver:b=>ver(b.dataset.ver),sync:()=>sync(),llave:()=>pideLlave(),
  libro:()=>{const b=pickBook('any');abre(`<div class="db"><h2>${b?esc(b[0]):'No te quedan libros'}</h2>${b&&b[1]?`<p>${esc(b[1])}</p>`:''}<button class="big" data-cierra>${b?'Voy a por él':'Vale'}</button>${b?'<button class="sec" data-libro>Otro</button>':''}</div>`)},
  nube:()=>abre(`<div class="db"><h2>Sin conexión con tus datos</h2><p class="nb"></p><button class="sec" data-cierra>Cerrar</button></div>`)||pintaNube(),
  otra:()=>{const ant=trio[n3].id;if(n3<trio.length-1){n3++;Uso.ev('sugerencia',{id:trio[n3].id,por:'otra'})}else{fin=true;Uso.ev('trio',{ultima:ant})}pinta()},
  tres:()=>{reparte('otra');pinta()},
  voy:b=>{const i=trio.find(x=>x.id===b.dataset.voy)||byId(b.dataset.voy);voy={id:i.id,n:i.n,c:i.c,du:i.du,ts:Date.now(),libro:i.book?i.book[0]:''};save('ocio-voy',voy);Uso.ev('voy',{id:i.id,zona:vista});cierra();ir('ahora')},
  nada:()=>{Uso.ev('voy_no',{id:voy.id});voy=null;save('ocio-voy',null);reparte('marca');pinta()},
  hecho:b=>hecho(b.dataset.hecho),
  g:b=>{gusta=gusta?0:1;b.setAttribute('aria-pressed',!!gusta)},
  guarda:b=>{const id=b.dataset.guarda,i=byId(id)||voy,t=$('nota').value.replace(/\s*·\s*/g,' - ').replace(/\s+/g,' ').trim();b.disabled=true;
    record('hecho',i.n,id,t);if(!!gusta!==(rate[id]===1))record(gusta?'like':'sin_valorar',i.n,id);
    if(voy&&voy.id===id){voy=null;save('ocio-voy',null)}reparte('marca');cierra();$('diario').scrollTop=0;ir('diario')},
  rate:b=>{const id=b.dataset.rate,v=+b.dataset.v,i=byId(id);record(rate[id]===v?'sin_valorar':v===1?'like':'dislike',i?i.n:id,id);
    if(rate[id]===-1){cierra();if(trio.some(x=>x.id===id))reparte('marca')}else if(abierta)ver(id);pinta()},
  seen:b=>{const id=b.dataset.seen;record(seen[id]?'no_visto':'visto',byId(id).n,id);if(seen[id]&&trio.some(x=>x.id===id))reparte('marca');ver(id);pinta()},
  del:b=>{const id=b.dataset.del;record('quitar',byId(id).n,id);cierra();if(trio.some(x=>x.id===id))reparte('marca');pinta()},
  leido:b=>{const t=b.dataset.leido;record(leido[t]?'no_leido':'leido',t,t);pinta()},
  f:b=>{const k=b.dataset.f;F[k]=k==='r'||k==='n'?!F[k]:b.dataset.v;filtra(k,F[k])},
  limpia:()=>{Object.assign(F,{t:'all',e:'all',w:'all',r:false,n:false});filtra('todos','all')}
};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=Object.keys(b.dataset).find(x=>x!=='v'&&hacer[x]);if(k)hacer[k](b)});
document.addEventListener('input',e=>{if(e.target.id==='q'){busca=e.target.value.trim();lista()}});
document.addEventListener('submit',e=>{
  e.preventDefault();if(e.target.id==='fLl')return guardaLlave();if(e.target.id!=='form')return;const n=$('fN').value.trim().replace(/·/g,'-');if(!n)return;
  const c=$('fC').value,desc=$('fD').value.replace(/[;=·]/g,',').replace(/\s+/g,' ').trim();record('anadir',n,'mio-'+Date.now(),`seccion=${c}; tiempo=${$('fT').value}; energia=${$('fE').value}; donde=${$('fW').value}`+(desc?`; desc=${desc}`:''));
  $('fN').value=$('fD').value='';document.activeElement.blur();pintaCarta();$('s-'+c)?.scrollIntoView();
});
/* …/ocio/#idea=NOMBRE (el de carta.md) abre su ficha: lo usa el widget. Si no está ni tras leer los datos, se queda en Ahora */
const abreIdea=ultima=>{
  if(!location.hash.startsWith('#idea='))return;
  let n='';try{n=decodeURIComponent(location.hash.slice(6))}catch(e){}
  const i=all().find(x=>x.n===n);if(!i&&!ultima)return;
  ir('ahora');if(i){Uso.ev('idea',{id:i.id});ver(i.id)}
};

/* ---------- Arranque ---------- */
const cache=load('ocio-cache',null);
if(cache&&cache.carta)applyData(cache.carta,cache.estanteria||'',cache.registro||'');
const h0=location.hash.slice(1);if(['carta','diario','julian'].includes(h0))vista=h0;
addEventListener('hashchange',()=>{abreIdea(!!lastSync);const h=location.hash.slice(1);if(['ahora','carta','diario','julian'].includes(h)&&h!==vista)ir(h)});
Uso.ev('filtros',{f:{...F}});
arranca();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
