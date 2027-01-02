const states=new WeakMap();
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const copy=v=>({...v});
const point=(s,e)=>{const r=s.container.getBoundingClientRect();return {x:(e.clientX-r.left)*s.fit.width/(r.width||s.fit.width),y:(e.clientY-r.top)*s.fit.height/(r.height||s.fit.height)}};
function shift(s,old,newPoint,ratio=1){
  const {width,height,kx,ky}=s.fit,v=s.view;const div=clamp(v.div/ratio,.18,100);
  const lon=v.cx+(old.x-width/2)*v.div/kx,lat=v.cy-(old.y-height/2)*v.div/ky;
  v.div=div;v.cx=clamp(lon-(newPoint.x-width/2)*div/kx,s.fit.cx-.25,s.fit.cx+.25);v.cy=clamp(lat+(newPoint.y-height/2)*div/ky,s.fit.cy-.25,s.fit.cy+.25);
}
function transform(s){if(!s.root||!s.rendered)return;const {width,height,kx,ky}=s.fit,r=s.rendered,v=s.view,scale=r.div/v.div;
  const dx=width/2+(r.cx-v.cx)*kx/v.div-width*scale/2,dy=height/2-(r.cy-v.cy)*ky/v.div-height*scale/2;
  s.root.style.transform=`translate(${dx}px,${dy}px) scale(${scale})`;
}
function finish(s){clearTimeout(s.wheelTimer);s.wheelTimer=null;s.pointerActive=false;s.moved=false;s.container.classList.remove('map-dragging');s.redraw?.();}
function controls(s){const c=s.container;const add=(id,label,txt,cls,fn)=>{let b=c.querySelector('#'+id);if(!b){b=document.createElement('button');b.id=id;b.className='mapbtn '+cls;b.type='button';b.textContent=txt;b.setAttribute('aria-label',label);c.append(b)}b.onclick=fn;};
  const prefix=c.id==='citymap'?'':c.id+'-';const center=()=>({x:s.fit.width/2,y:s.fit.height/2});
  const zoom=ratio=>{if(s.pointerActive)return;shift(s,center(),center(),ratio);finish(s)};
  add(prefix+'zoomout','Alejar','−','',()=>zoom(1/1.35));add(prefix+'zoomin','Acercar','+','second',()=>zoom(1.35));
  add(prefix+'mapfit','Centrar mapa','◎','mapfit',()=>{if(s.pointerActive)return;s.view=copy(s.fit);finish(s)});
}
function install(s){const c=s.container;
  c.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;if(!s.root||!s.root.contains(e.target))return;e.preventDefault();if(s.wheelTimer)finish(s);const p=point(s,e);s.pointers.set(e.pointerId,p);try{c.setPointerCapture(e.pointerId)}catch{};if(s.pointers.size===1){s.pointerActive=true;s.moved=false;s.down=p;}else s.moved=true;});
  c.addEventListener('pointermove',e=>{if(!s.pointers.has(e.pointerId))return;const before=[...s.pointers.values()],p=point(s,e);s.pointers.set(e.pointerId,p);const after=[...s.pointers.values()];if(after.length>=2){s.moved=true;const d=distance(before[0],before[1]);shift(s,mid(before[0],before[1]),mid(after[0],after[1]),d>3?distance(after[0],after[1])/d:1);}else{if(!s.moved&&distance(s.down,p)<5)return;const old=s.moved?before[0]:s.down;s.moved=true;shift(s,old,p);}
    c.classList.add('map-dragging');transform(s);});
  function end(e,cancel=false){if(!s.pointers.has(e.pointerId))return;const p=point(s,e);s.pointers.delete(e.pointerId);if(c.hasPointerCapture?.(e.pointerId))try{c.releasePointerCapture(e.pointerId)}catch{};if(s.pointers.size)return;const tap=!s.moved&&!cancel&&distance(s.down,p)<8;const view=copy(s.view);finish(s);if(tap)s.tap?.({lat:view.cy-(p.y-s.fit.height/2)*view.div/s.fit.ky,lon:view.cx+(p.x-s.fit.width/2)*view.div/s.fit.kx});}
  c.addEventListener('pointerup',e=>end(e));c.addEventListener('pointercancel',e=>end(e,true));c.addEventListener('lostpointercapture',e=>end(e,true));
  c.addEventListener('wheel',e=>{if(!s.root?.contains(e.target)||s.pointerActive)return;e.preventDefault();const p=point(s,e);shift(s,p,p,Math.exp(-clamp(e.deltaY,-150,150)*.004));transform(s);clearTimeout(s.wheelTimer);s.wheelTimer=setTimeout(()=>finish(s),110);},{passive:false});
  controls(s);
}
export function mapView(container,fit,redraw,tap){let s=states.get(container);if(!s){s={container,fit,view:copy(fit),root:null,rendered:null,pointers:new Map(),pointerActive:false,moved:false};states.set(container,s);install(s)}s.redraw=redraw;s.tap=tap;if(s.pointerActive||s.wheelTimer)return null;if(s.fit.key!==fit.key)s.view=copy(fit);else if(s.fit.width!==fit.width||s.fit.height!==fit.height){s.view={...s.view,div:s.view.div*Math.max(s.fit.width/fit.width,s.fit.height/fit.height)};}s.fit=fit;return s.view}
export function mapRendered(container,root){const s=states.get(container);if(!s)return;s.root=root;s.rendered=copy(s.view);root.dataset.mapLat=s.view.cy;root.dataset.mapLon=s.view.cx;root.dataset.mapMpp=s.view.div;}
