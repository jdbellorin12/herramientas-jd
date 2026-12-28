/* JuLIÁn en Ocio: el chat común (julian-chat.js, el mismo archivo que en Hogar, Voyager y Musicamos) con la carta y el diario.
   Contesta el PC de Jesús, con una llave que se pega una vez en cada aparato: aquí no va ni la llave ni la dirección.
   Propone; nada se apunta hasta que se toca «Hacerlo», y va por record(), como lo que se marca a mano. */
const Julian=(()=>{
  const remota=JulianChat.remoto('ocio'),TT={c:'rato',m:'hora',l:'tarde'},EE={1:'poca',2:'normal',3:'con ganas'},MAX=37000;
  const al=(o,v)=>Object.keys(o).find(k=>o[k]===v);
  /* En el chat, el id de una actividad es su nombre: se lee mejor y ocupa la mitad */
  const busca=n=>{const s=slug(String(n||'').trim());return s&&(byId(n)||all().find(i=>slug(i.n)===s))||null};
  const libroDe=t=>{const s=slug(String(t||'').trim());return s&&shelf.find(b=>slug(b[0])===s)||null};
  const palabras=t=>slug(String(t||'')).split('-').filter(w=>w.length>3);

  function contexto(texto){
    const w=palabras(texto),cita=i=>w.some(x=>slug(i.n+' '+i.d).includes(x)),alaVista=trio.map(i=>i.id);
    const linea=(i,largo)=>[i.n,i.du,TT[i.t],EE[i.e],i.f?'fuera':'casa',i.r&&'retomar',i.nw&&'nueva',i.bk&&'elegir libro'+({r:' de relatos',n:': novela',e:': ensayo'}[i.bk]||''),
      rate[i.id]===1&&'le gusta',rate[i.id]===-1&&'descartado',seen[i.id]&&'visto',done[i.id]&&'hecho '+dia(done[i.id]).toLowerCase()].filter(Boolean).join(' · ')+(i.d&&largo?' — '+(i.d.length>largo?i.d.slice(0,largo)+'…':i.d):'');
    const carta=n=>Object.fromEntries(cats.map(([k,l])=>[k+' ('+l+')',all().filter(i=>i.c===k).map(i=>linea(i,cita(i)||alaVista.includes(i.id)?300:n))]).filter(x=>x[1].length));
    const base={en_pantalla:voy?'Se ha puesto con: '+voy.n+' ('+Math.round((Date.now()-voy.ts)/6e4)+' min)':trio.map(i=>i.n),filtros_puestos:filtros(),
      diario:diario().slice(0,25).map(x=>`${dia(x.ts)} · ${x.tipo} · ${x.n}${x.nota?' · '+x.nota:''}`),
      libros_sin_leer:shelf.filter(b=>!leido[b[0]]).map(b=>`${b[0]}${b[1]?' — '+b[1]:''} · ${{r:'relatos',n:'novela',e:'ensayo',c:'cómic'}[b[2]]}`),
      formato_carta:'id (su nombre) · duración · tiempo · energía · sitio · marcas — descripción'};
    /* Si no cabe todo, se acortan las descripciones, nunca la lista */
    for(const n of [300,120,80,40,0]){const c={...base,carta:carta(n)};if(!n||JSON.stringify(c).length<MAX)return c}
  }
  const frase=(t,n)=>String(t||'').replace(/·/g,'-').replace(/\s+/g,' ').trim().slice(0,n);
  function nueva(a){
    const n=frase(a.nombre,80),c=cats.find(x=>x[0]===a.seccion||x[1]===a.seccion),t=al(TT,a.tiempo||'hora'),e=al(EE,a.energia||'normal');
    return n&&c&&t&&e&&!busca(n)?{n,c:c[0],l:c[1],t,e,w:a.donde==='fuera'?'fuera':'casa',d:frase(a.desc,160).replace(/[;=]/g,',')}:null;
  }
  const VAL={gusta:'like',no:'dislike',nada:'sin_valorar'};
  function describir(a){
    if(a.tipo==='leido'){const b=libroDe(a.titulo);return b?{titulo:'Libro leído',detalle:b[0]}:null}
    if(a.tipo==='anadir'){
      if(a.estado)return {titulo:'Añadir a tu carta',detalle:a.nombre};      // ya hecho: su nombre ya está en la carta
      const x=nueva(a);return x?{titulo:'Añadir a tu carta',detalle:[x.n,x.l,DUR[x.t],EN[x.e],x.w==='fuera'?'fuera de casa':'en casa'].join(', ')+(x.d?'\n'+x.d:'')}:null}
    const i=busca(a.id);if(!i)return null;
    if(a.tipo==='ver')return {directo:true,titulo:corto(i.n),detalle:[i.du,EN[i.e]].filter(Boolean).join(', ')+(i.f?', fuera de casa':'')};
    if(a.tipo==='hecho')return {titulo:'Al diario',detalle:i.n+(a.nota?'\n«'+frase(a.nota,200)+'»':'')};
    if(a.tipo==='visto')return {titulo:SEEN[i.c]||'Ya lo conozco',detalle:i.n};
    if(a.tipo==='valorar'&&VAL[a.valor])return {titulo:{gusta:'Me gusta',no:'No me la propongas',nada:'Quitar mi valoración'}[a.valor],detalle:i.n};
    return null;
  }
  function aplicar(a){
    if(!describir(a))throw new Error('Eso ha cambiado desde que lo propuse. Pídemelo otra vez.');
    if(a.tipo==='leido'){const t=libroDe(a.titulo)[0];if(!leido[t])record('leido',t,t,'','julian');return 'Marcado como leído'}
    if(a.tipo==='anadir'){const x=nueva({...a,estado:''});if(!x)throw new Error('Eso ya está en tu carta.');
      record('anadir',x.n,'mio-'+Date.now(),`seccion=${x.c}; tiempo=${x.t}; energia=${x.e}; donde=${x.w}`+(x.d?`; desc=${x.d}`:''),'julian');return 'En tu carta, en '+x.l}
    const i=busca(a.id);
    if(a.tipo==='ver'){ver(i.id);return ''}
    if(a.tipo==='hecho'){record('hecho',i.n,i.id,frase(a.nota,200),'julian');if(voy&&voy.id===i.id){voy=null;save('ocio-voy',null)}reparte('marca');return 'En tu diario'}
    if(a.tipo==='visto')record('visto',i.n,i.id,'','julian');else record(VAL[a.valor],i.n,i.id,'','julian');
    if(trio.some(x=>x.id===i.id)&&(rate[i.id]===-1||(i.nw&&seen[i.id])))reparte('marca');
    return 'Apuntado';
  }
  let charla=null;
  function abre(){
    const caja=$('julian').firstElementChild;
    if(!remota.lista()){
      if(charla){charla.cerrar();charla=null}
      if(caja.querySelector('.jl-codigo'))return;
      JulianChat.conectar(caja,remota,abre);
      caja.querySelector('.jl-alta p').textContent='Solo esta vez: abre Musicamos en este aparato, toca «Más» y «Conectar Hogar, Voyager u Ocio», elige Ocio y copia el código.';
      return;
    }
    if(charla)return;
    charla=JulianChat.montar(caja,{app:'ocio',torp:false,pista:'¿Qué te apetece?',
      saludo:'¿Tienes un rato? Dime cuánto y cómo estás de energía, y te digo qué hacer. También puedes contarme lo que ya has hecho.',
      ejemplos:['Tengo una hora y poca energía','Sorpréndeme con algo que haga tiempo que no hago','He terminado un libro'],
      enviar:remota.enviar,contexto,describir,aplicar});
  }
  return {abre};
})();
