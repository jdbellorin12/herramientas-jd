// General-purpose local profile evaluator. No personal coordinates or itineraries in this public module.
const coord=p=>Array.isArray(p)?p:[p?.lat,p?.lon];
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180;
const meters=(a,b)=>{a=coord(a);b=coord(b);if(!valid(a)||!valid(b))return Infinity;return Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*Math.cos((a[0]+b[0])*Math.PI/360));};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
let profile=null;
const keysBool=new Set(['preferMadridDescent','avenidaDownhillPreference','preferNorthRiver','preferCycleway','preferGreen','preferAssistedAscent','preferN403Road','previewSouthWest','humanEffortPreference','_assistedAuto','preferRiverCorridor','preferSanAntonioCrossing','preferParkCorridor','preferParkCorridorConditional']);
const nums={cyclewayWeight:[.1,1],hillTolerance:[0,.2],hillRadiusM:[0,2000],hillSeverity:[0,20],maxRideGrade:[.02,.25]};
const corridors={beforeMechanicalCorridor:['las-vacas','soto-sur-sonsoles','carril-sur-juventud-las-vacas','carril-sur-las-vacas'],afterMechanicalCorridor:['duque-alba','duque-recreo-san-antonio','san-roque-peatonal']};
const mechs=['antigua','ajates','crv'];
const points=['origin','destination'];
function cleanOptions(o){if(!o||typeof o!=='object'||Array.isArray(o))return null;const out={};for(const [k,v] of Object.entries(o)){if(keysBool.has(k)&&typeof v==='boolean')out[k]=v;else if(Object.hasOwn(nums,k)&&Number.isFinite(v)&&v>=nums[k][0]&&v<=nums[k][1])out[k]=v;else if(Object.hasOwn(corridors,k)&&corridors[k].includes(v))out[k]=v;else if(k==='preferViaMechanical'&&(mechs.includes(v)||Array.isArray(v)&&v.length<=3&&v.every(x=>mechs.includes(x))))out[k]=v;else if(['requiredPublicNodes','avoidUphillWays','walkWays'].includes(k)&&Array.isArray(v)&&v.length<=40&&v.every(x=>Number.isSafeInteger(x)&&x>0))out[k]=v;else return null;}return out;}
function criterion(c,anchors,depth=0){if(!c||typeof c!=='object'||Array.isArray(c)||depth>5||Object.keys(c).length!==1&&!(Object.hasOwn(c,'flag')&&Object.keys(c).length===2))return false;
 if(c.all||c.any){const a=c.all||c.any;return Array.isArray(a)&&a.length>0&&a.length<=10&&a.every(x=>criterion(x,anchors,depth+1));}
 if(c.within){const x=c.within;return points.includes(x.point)&&(x.anchor==='home'||Object.hasOwn(anchors,x.anchor))&&Number.isFinite(x.radius)&&x.radius>0&&x.radius<=3000;}
 if(c.name){const x=c.name;return points.includes(x.point)&&typeof x.value==='string'&&x.value.length<=100&&(x.prefix==null||typeof x.prefix==='string'&&x.prefix.length<=100)&&(x.radius==null||Number.isFinite(x.radius)&&x.radius>0&&x.radius<=300);}
 if(c.zone)return points.includes(c.zone);
 if(c.flag)return ['parkConfirmed','rampConfirmed','antiguaClosed'].includes(c.flag)&&typeof c.value==='boolean';
 if(c.latitudeBelow)return points.includes(c.latitudeBelow.point)&&Number.isFinite(c.latitudeBelow.lat)&&Math.abs(c.latitudeBelow.lat)<=90;
 if(c.box){const b=c.box.bounds;return points.includes(c.box.point)&&Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<=b[2]&&b[1]<=b[3]&&Math.abs(b[0])<=90&&Math.abs(b[2])<=90&&Math.abs(b[1])<=180&&Math.abs(b[3])<=180;}
 return false;}
export function configureUrbanProfile(input){if(input==null){profile=null;return true;}if(input.format!=='bici-private-profile-v1'||!input.anchors||typeof input.anchors!=='object'||Array.isArray(input.anchors)||Object.keys(input.anchors).length>30||!Object.entries(input.anchors).every(([k,v])=>/^[a-zA-Z0-9_]{1,32}$/.test(k)&&k!=='home'&&k!=='constructor'&&k!=='__proto__'&&valid(v))||!Array.isArray(input.rules)||input.rules.length>40)return false;
 const a=input.anchors;if(input.approach&&!criterion(input.approach,a))return false;
 const rules=[];for(const x of input.rules){const options=cleanOptions(x.options);if(!options||!criterion(x.when,a))return false;rules.push({when:x.when,options,parkAfter:x.parkAfter===true});}
 profile=JSON.parse(JSON.stringify({anchors:a,approach:input.approach||null,rules}));return true;}
function matches(c,ctx,depth=0){if(!c||depth>5)return false;if(c.all)return c.all.every(x=>matches(x,ctx,depth+1));if(c.any)return c.any.some(x=>matches(x,ctx,depth+1));if(c.zone)return !!profile?.approach&&matches(profile.approach,{...ctx,origin:ctx[c.zone]},depth+1);if(c.flag)return !!ctx[c.flag]===c.value;
 if(c.within){const x=c.within,anchor=x.anchor==='home'?ctx.home:profile?.anchors?.[x.anchor];return anchor?meters(ctx[x.point],anchor)<=x.radius:x.anchor==='home'&&norm(ctx[x.point]?.name)==='casa';}
 if(c.name){const x=c.name,p=ctx[x.point],name=norm(p?.name),target=norm(x.value);if(name===target||x.prefix&&name.startsWith(norm(x.prefix)))return true;const dynamic=x.radius&&ctx.lookup?.(x.value);return !!dynamic&&meters(p,dynamic)<=x.radius;}
 if(c.latitudeBelow)return coord(ctx[c.latitudeBelow.point])?.[0]<c.latitudeBelow.lat;
 if(c.box){const [la,lo]=coord(ctx[c.box.point]),[s,w,n,e]=c.box.bounds;return la>=s&&la<=n&&lo>=w&&lo<=e;}return false;}
export function isHabitualBridge(g,a,b,home){const n=g?.nodes?.find(x=>x[3]===g.stationRail?.targetNode);if(!n||!home)return false;const bridge=[n[0]/1e7,n[1]/1e7];return meters(a,home)<=70&&meters(b,bridge)<=120;}
export function calibrateBridge(g,a,b,r,home,minutes=null){if(!isHabitualBridge(g,a,b,home)||!Number.isFinite(minutes)||minutes<2||minutes>15||!r||r.stationRailM<280||r.km>1.15||r.km<.45||r.snap?.origin>30||r.snap?.destination>30||!r.segments?.some(s=>s.way===578439401&&s.mode==='bici')||r.segments.some(s=>s.way===1368050125&&s.mode!=='pie'))return r;if(r.min>minutes+1.5)return r;return {...r,calculatedMin:r.min,min:minutes,habitualBridgeEstimate:true,warnings:[...(r.warnings||[]),'Tiempo habitual elegido por el usuario; no incluye candado, caminata a la parada ni espera.']};}
export function isAntiguaApproachZone(a){return !!profile?.approach&&matches(profile.approach,{origin:a,destination:null,home:null});}
export function antiguaPreviewOptions(a){return {hillTolerance:.045,hillRadiusM:850,hillSeverity:5,maxRideGrade:.075,...(isAntiguaApproachZone(a)?{beforeMechanicalCorridor:'las-vacas'}:{})}}
export function urbanPreferenceOptions(a,b,home,parkConfirmed=false,rampConfirmed=false,antiguaClosed=false,lookup=null){const ctx={origin:a,destination:b,home,parkConfirmed,rampConfirmed,antiguaClosed,lookup};for(const x of profile?.rules||[]){if(!matches(x.when,ctx))continue;const o={...x.options};if(x.parkAfter)o.afterMechanicalCorridor=parkConfirmed?'duque-recreo-san-antonio':'duque-alba';if(o.preferParkCorridorConditional){delete o.preferParkCorridorConditional;o.preferParkCorridor=parkConfirmed&&rampConfirmed;}return o;}
 return {avenidaDownhillPreference:true,preferGreen:true,preferAssistedAscent:true,preferParkCorridor:parkConfirmed&&rampConfirmed};}
