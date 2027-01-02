// Shared local comparison estimate, used by all three apps. Private points stay in
// this browser worker; only the static public graph is loaded over the network.
import {cargarGrafo,calcularRuta} from './motor-bici.mjs';
import {isHabitualBridge,calibrateBridge,urbanPreferenceOptions} from './calibracion-bici.mjs';
let graph=null;
self.onmessage=async({data:x})=>{try{
 graph ||= await cargarGrafo(new URL('./grafo-bici.json',import.meta.url).href);
 const opt={perfil:'equilibrio',easyMode:true,preferRastro:true,rastroPermission:true,murallaPedestrianPermission:true,preferPuenteDescent:true,preferNorthRiver:true,...urbanPreferenceOptions(x.a,x.b,x.home,!!x.parkCorridorPermission,!!x.parkRampPermission,x.mechanical?.antigua?.available===false),previewSouthWest:false,manualRules:x.rules||[],memory:x.memory,mechanical:x.mechanical||{},stationRailPermission:x.stationRailPermission||null,riverCorridorPermission:x.riverCorridorPermission||null,parkCorridorPermission:x.parkCorridorPermission||null,parkRampPermission:x.parkRampPermission||null};let r=calcularRuta(graph,x.a,x.b,opt);if(x.home&&isHabitualBridge(graph,x.a,x.b,x.home)){const c=calibrateBridge(graph,x.a,x.b,r,x.home,x.bridgeMinutes);if(c?.habitualBridgeEstimate)r=c;else {const hypothetical=calcularRuta(graph,x.a,x.b,{...opt,stationRailPermission:{permission:true,available:true,confirmedAt:Date.now(),simulated:true}}),h=calibrateBridge(graph,x.a,x.b,hypothetical,x.home,x.bridgeMinutes);if(h?.habitualBridgeEstimate)r=h;}}
 self.postMessage({id:x.id,r:r&&Number.isFinite(r.min)&&r.min>=0?{minutes:Math.ceil(r.min),km:r.km,ascenso:r.ascenso,warnings:r.warnings||[],navigationReady:!!r.navigationReady}:null});
}catch{self.postMessage({id:x.id,r:null});}};

