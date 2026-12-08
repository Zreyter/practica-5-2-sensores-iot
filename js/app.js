import {config,actions,initialMapping} from '../config.js';
import {finite,validOrientation,relative,circular,orientationCandidate} from '../orientation-engine.js';
import {initialShakeState,shakeCandidate} from '../shake-engine.js';
import {CommandController} from '../command-controller.js';
import {SensorManager} from '../sensor-manager.js';
import {ApiClient} from '../api-client.js';
import {WsClient} from '../ws-client.js';
import {UI,$} from '../ui.js';
const ui=new UI(), cfg={...config}, mapping={...initialMapping};
let api=null, wsReady=false, restReady=false, catalog=[], neutral=null, orientation=null,motion=null;
let shakeAuthorized=false;
let history=[], shakeState=initialShakeState(), simulation=false, simTimer=null, gesture='stop', linkGeneration=0;
const now=()=>performance.now();
const announce=message=>{$('message').textContent=message;ui.log(message);};
function resolve(action){
  if(action.startsWith('code:'))return Number(action.slice(5));
  const code=mapping[action];
  if(code===null || code===undefined)throw Error('Sin correspondencia confirmada: '+(actions[action]||action));
  return code;
}
const adapter={send:async(action,mode)=>{
  if(mode==='local'){
    ui.status('http','LOCAL · sin petición HTTP');ui.log('LOCAL · '+(actions[action]||action));return {local:true};
  }
  if(!api || !restReady)throw Error('REST no disponible: no se puede confirmar STOP remoto.');
  const code=resolve(action);
  try{return await api.sendCode(code);}
  catch(e){ui.status('api-health','Error / verificar');ui.status('http',e.message);throw e;}
}};
const controller=new CommandController(adapter,cfg,s=>ui.state(s));
const fault=message=>{void controller.detener(message,true);};
const sensors=new SensorManager(onOrientation,onMotion,message=>{
  neutral=null;ui.status('neutral','Neutral inválida: vuelve a calibrar');fault(message);
});
const ws=new WsClient(event=>{
  api?.observe(event);
  const text=[event.tipo,event.id_vehiculo!==undefined?'vehículo '+event.id_vehiculo:'',event.codigo!==null&&event.codigo!==undefined?'código '+event.codigo:'',event.id_comando?'ID '+event.id_comando:'',event.marca_temporal||''].filter(Boolean).join(' · ');
  ui.status('last-event',text);ui.log('WSS · '+text);
  if(event.ejecucion_fisica_confirmada===true)ui.log('El evento declara confirmación física; esta práctica solo utiliza registro.');
},state=>{
  wsReady=state==='Conectado';ui.status('ws-health',state);
  if(!wsReady && controller.mode==='remote')fault('Canal WSS '+state+'. Rearme manual requerido.');
});
function onOrientation(sample){
  orientation=sample;
  if(!validOrientation(sample) || (sample.screen!==undefined && sample.screen!==0)){
    neutral=null;history=[];ui.status('sensors-health','Inválidos / fuera de vertical');
    if(controller.held)fault('Orientación inválida o pantalla fuera de vertical.');
    ui.readings(sample,motion,null);return;
  }
  history.push(sample);history=history.filter(s=>sample.t-s.t<=1000);
  if(motion)sensors.received();
  ui.status('sensors-health',simulation?'Simulados':'Lecturas activas');
  const delta=relative(sample,neutral);
  ui.readings(sample,motion,delta);
  if(!delta)return;
  const signed={...delta};for(const k of ['alpha','beta','gamma'])signed[k]*=Number($('sign-'+k).value);
  const filtered=controller.filter(signed);
  const candidate=orientationCandidate(filtered,cfg,gesture);
  gesture=candidate.action;
  ui.status('gesture',candidate.conflict?'Conflicto · DETENER':actions[gesture]||'Neutral · DETENER');
  // Durante sacudida y frenado no se mezclan inclinaciones; pulse protege sus 500 ms.
  if(shakeState.phase || now()<shakeState.blockedUntil)candidate.suspended=true;
  controller.actualizar(candidate,sample.t);
}
function onMotion(sample){
  motion=sample;
  ui.readings(orientation,sample,relative(orientation,neutral));
  const previousPhase=shakeState.phase;
  const result=shakeCandidate(sample,orientation,shakeState,cfg);shakeState=result.state;
  if(!previousPhase && shakeState.phase)shakeAuthorized=controller.held && !controller.neutralRequired;
  ui.status('shake-status',result.valid?`Sacudida vertical: ${result.value?.toFixed(2)??'—'} m/s² · ${result.source}`:`Sacudidas deshabilitadas · ${result.source||'aceleración/orientación no fiable'}`);
  if(!result.valid)return;
  if(result.action){
    let action=result.action;
    if(Number($('sign-shake').value)===-1)action=action==='up'?'down':'up';
    ui.status('gesture',actions[action]);if(shakeAuthorized)controller.pulse(action,true);shakeAuthorized=false;
  }else if(result.suspended && !controller.pulseRunning){
    // Primera fase detiene el desplazamiento antes de completar el gesto.
    controller.actualizar({action:'stop',suspended:true},sample.t);
  }
}
function calibrate(){
  if(controller.held || controller.state==='ENVIANDO')return announce('Detén y suelta antes de calibrar.');
  const t=now(),samples=history.filter(s=>t-s.t<=850);
  if(samples.length<10 || t-samples.at(-1).t>cfg.staleMs || samples.at(-1).t-samples[0].t<500)
    return announce('Mantén el teléfono estable al menos 1 segundo; se necesitan lecturas recientes.');
  const first=samples[0];
  for(const axis of ['alpha','beta','gamma']){
    const values=samples.map(s=>circular(s[axis]-first[axis]));
    if(Math.max(...values)-Math.min(...values)>2)return announce('El teléfono se está moviendo. Repite la calibración en reposo.');
  }
  neutral={...samples.at(-1)};shakeState=initialShakeState();controller.filtered=null;
  ui.status('neutral',`Neutral capturada · α ${neutral.alpha.toFixed(1)}° β ${neutral.beta.toFixed(1)}° γ ${neutral.gamma.toFixed(1)}°`);
  announce('Calibración lista. Arma, mantén habilitación y pasa por neutral.');
}
function canArm(){
  if(!neutral || !validOrientation(orientation) || now()-orientation.t>cfg.staleMs || !motion || now()-motion.t>cfg.staleMs)
    throw Error('Activa sensores, espera lecturas y calibra neutral.');
  if($('mode').value==='remote'){
    if(simulation)throw Error('La simulación solo funciona en modo LOCAL.');
    if(!api || !restReady || !wsReady)throw Error('Conecta catálogo real y WSS antes de armar AWS.');
    if(!$('hardware-off').checked)throw Error('Esta práctica requiere el hardware desconectado.');
    if(!$('mapping-confirmed').checked || !$('signs-confirmed').checked)throw Error('Confirma asignaciones y signos en el teléfono.');
    if(mapping.stop===null || !api.catalog.has(mapping.stop))throw Error('Bloqueo: falta DETENER activo en el catálogo. No se habilita AWS.');
    const assigned=Object.values(mapping).filter(v=>v!==null);
    if(new Set(assigned).size!==assigned.length)throw Error('Asignaciones ambiguas: un código representa más de una acción.');
  }
}
$('arm').onclick=()=>{try{canArm();controller.iniciar($('mode').value);}catch(e){announce(e.message);}};
$('activate').onclick=async()=>{
  try{await controller.detener('Activando sensores.');stopSimulation();neutral=null;history=[];await sensors.iniciar();ui.status('source','Teléfono real');announce('Permisos solicitados. Esperando muestras; usa el teléfono en vertical.');}
  catch(e){ui.status('sensors-health','No disponibles');fault(e.message);}
};
$('deactivate').onclick=()=>{void controller.detener('Sensores desactivados.');sensors.detener();stopSimulation();neutral=null;history=[];ui.status('sensors-health','Inactivos');};
$('calibrate').onclick=calibrate;
$('stop').onclick=()=>{void controller.detener('DETENER solicitado.');};
const hold=$('hold');
hold.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();hold.setPointerCapture(e.pointerId);controller.hold(true);});
for(const name of ['pointerup','pointercancel','lostpointercapture'])hold.addEventListener(name,()=>{if(controller.held)void controller.hold(false);});
hold.oncontextmenu=e=>e.preventDefault();
hold.addEventListener('keydown',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();if(!e.repeat)controller.hold(true);}});
hold.addEventListener('keyup',e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();void controller.hold(false);}});
hold.addEventListener('blur',()=>{if(controller.held)void controller.detener('Habilitación perdió foco.');});
window.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();void controller.detener('DETENER por teclado.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)void controller.detener('Pantalla oculta: desarmado.');});
window.addEventListener('blur',()=>{if(controller.held)void controller.detener('Ventana sin foco.');});
window.addEventListener('offline',()=>{if(controller.mode==='remote')fault('Sin red. STOP remoto sin confirmar.');});
window.addEventListener('pagehide',()=>{sensors.detener();ws.close();void controller.detener('Salida de página: parada remota no garantizada.');});
$('mode').onchange=async()=>{
  await controller.detener('Cambio de modo. Rearme manual.');controller.mode=$('mode').value;
  if(simulation && controller.mode==='remote'){$('mode').value='local';controller.mode='local';announce('La simulación está limitada a LOCAL.');}
};
$('hardware-off').onchange=()=>{if(!$('hardware-off').checked)void controller.detener('Confirmación de hardware retirada.');};
function renderCatalog(){ui.catalog(catalog,mapping,async(action,value)=>{
  await controller.detener('Asignación cambiada; confirma de nuevo.');mapping[action]=value;$('mapping-confirmed').checked=false;
},code=>{
  if(!controller.held)return announce('Mantén habilitación para usar un mecanismo.');
  controller.pulse('code:'+code);
});}
for(const id of ['mapping-confirmed','signs-confirmed','sign-alpha','sign-beta','sign-gamma','sign-shake'])$(id).onchange=()=>{void controller.detener('Configuración cambiada. Rearme manual requerido.');};
for(const [id,key,min,max] of [['dead-tracks','tracksDeadzone',5,40],['dead-cabin','cabinDeadzone',5,60],['shake-threshold','shakeThreshold',3,15]])$(id).onchange=()=>{
  void controller.detener('Sensibilidad cambiada.');const value=Number($(id).value);
  if(!finite(value)||value<min||value>max){$(id).value=cfg[key];return;}cfg[key]=value;
};
$('connect-form').onsubmit=async e=>{
  e.preventDefault();$('connect').disabled=true;const generation=++linkGeneration;
  try{
    await controller.detener('Preparando conexión.');ws.close();wsReady=false;restReady=false;
    const client=new ApiClient($('api-url').value.trim(),Number($('vehicle').value),$('token').value.trim(),cfg.timeoutMs,receipt=>{
      if(generation!==linkGeneration)return;
      ui.status('api-health','HTTP '+receipt.status);
      if(receipt.method==='POST'){
        ui.status('http',`HTTP ${receipt.status} · aceptado por API; sin confirmación física`);
        const data=receipt.data;ui.log(`REST · ${receipt.status} · vehículo ${data.id_vehiculo} · código ${data.codigo} · ID ${data.id_comando} · ${data.marca_temporal}`);
      }
    }, $('control-receipt'));
    const result=await client.load();if(generation!==linkGeneration)return;
    api=client;catalog=result.commands;restReady=true;$('mapping-confirmed').checked=false;
    $('swagger').href=api.base+'/docs';
    ui.status('contract-status',`${result.vehicle.nombre||'Vehículo'} · ${catalog.length} comandos activos. `+(api.catalog.has(mapping.stop)?'Revisa las asignaciones.':'BLOQUEO: falta DETENER activo.'));
    renderCatalog();ws.open(client.base,client.vehicle,client.token);$('token').value='';
    announce('Catálogo consultado. Revisa los códigos y espera el canal WSS.');
  }catch(e){if(generation===linkGeneration){restReady=false;ui.status('api-health','Error');fault(e.message);}}
  finally{if(generation===linkGeneration)$('connect').disabled=false;}
};
$('disconnect').onclick=async()=>{
  ++linkGeneration;$('connect').disabled=false;
  await controller.detener('Sesión desconectada.');ws.close();api=null;restReady=wsReady=false;catalog=[];renderCatalog();
  $('token').value='';ui.status('ws-health','Desconectado');ui.status('api-health','Sin verificar');ui.status('contract-status','Catálogo pendiente de conexión.');
};
function stopSimulation(){clearInterval(simTimer);simTimer=null;simulation=false;$('simulate').checked=false;$('simulation').hidden=true;}
function simOrientation(){return {alpha:Number($('sim-alpha').value),beta:Number($('sim-beta').value),gamma:Number($('sim-gamma').value),screen:0,t:now()};}
let simImpulse=0;
$('simulate').onchange=async()=>{
  const selected=$('simulate').checked;await controller.detener('Cambio de fuente.');sensors.detener();stopSimulation();neutral=null;history=[];motion=null;orientation=null;
  if(!selected)return;
  simulation=true;$('simulate').checked=true;$('simulation').hidden=false;$('mode').value='local';controller.mode='local';
  ui.status('source','SIMULACIÓN LOCAL');
  simTimer=setInterval(()=>{
    const o=simOrientation();onOrientation(o);
    const b=o.beta*Math.PI/180,g=o.gamma*Math.PI/180;
    onMotion({t:now(),acceleration:{x:-Math.cos(b)*Math.sin(g)*simImpulse,y:Math.sin(b)*simImpulse,z:Math.cos(b)*Math.cos(g)*simImpulse},includingGravity:null,rotationRate:null});
  },40);
  announce('Simulación activada: espera 1 segundo, calibra y arma en LOCAL.');
};
async function simulateShake(sign){
  if(!simulation)return;simImpulse=sign*7;
  setTimeout(()=>{simImpulse=-sign*7;},150);setTimeout(()=>{simImpulse=0;},240);
}
$('sim-up').onclick=()=>simulateShake(1);$('sim-down').onclick=()=>simulateShake(-1);
$('sim-neutral').onclick=()=>{for(const k of ['alpha','beta','gamma'])$('sim-'+k).value=neutral?.[k]??0;};
setInterval(()=>{
  if(controller.held && (!orientation || !motion || now()-orientation.t>cfg.staleMs || now()-motion.t>cfg.staleMs))
    fault('Se perdieron las lecturas de sensores.');
},100);
$('clear-log').onclick=()=>{ui.logs=[];$('console').textContent='';};
$('api-url').value=config.api;$('vehicle').value=config.vehicle;$('swagger').href=config.api+'/docs';
$('device-info').textContent='Navegador detectado: '+navigator.userAgent+' · Modelo físico: pendiente de registrar en README.';
renderCatalog();ui.log('Inicio desarmado. RDS sin verificar. No se conecta hardware.');

window.addEventListener('keydown',e=>{
  if(!simulation || document.activeElement!==hold || e.ctrlKey || e.metaKey || e.altKey || e.repeat)return;
  const keys={w:['beta',-25],s:['beta',25],a:['gamma',-25],d:['gamma',25],q:['alpha',335],e:['alpha',25]};
  const key=e.key.toLowerCase();
  if(keys[key]){
    e.preventDefault();for(const axis of ['alpha','beta','gamma'])$('sim-'+axis).value=neutral?.[axis]??0;
    const [axis,delta]=keys[key];$('sim-'+axis).value=axis==='alpha'?((neutral?.alpha??0)+delta)%360:(neutral?.[axis]??0)+delta;
  }else if(key==='n'){e.preventDefault();$('sim-neutral').click();}
  else if(key==='r'||key==='f'){e.preventDefault();void simulateShake(key==='r'?1:-1);}
});
