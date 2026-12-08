import test from 'node:test';import assert from 'node:assert/strict';
import {SensorManager} from '../sensor-manager.js';import {WsClient} from '../ws-client.js';
test('permisos se solicitan juntos; denegación no registra listeners',async()=>{
 const calls=[];const previous={window:globalThis.window,screen:globalThis.screen,isSecureContext:globalThis.isSecureContext};
 globalThis.isSecureContext=true;globalThis.screen={orientation:new EventTarget()};
 globalThis.window=new EventTarget();window.DeviceOrientationEvent=class{static requestPermission(){calls.push('orientation');return Promise.resolve('denied');}};
 window.DeviceMotionEvent=class{static requestPermission(){calls.push('motion');return Promise.resolve('granted');}};
 try{const m=new SensorManager(()=>{},()=>{},()=>{});const pending=m.iniciar();assert.deepEqual(calls,['orientation','motion']);await assert.rejects(pending,/denegado/);assert.equal(m.running,false);}
 finally{Object.assign(globalThis,previous);}
});
test('retira listeners al desactivar, muestra null sin falsificar ceros y t monotónico',async()=>{
 const previous={window:globalThis.window,screen:globalThis.screen,isSecureContext:globalThis.isSecureContext};
 globalThis.isSecureContext=true;globalThis.screen={orientation:new EventTarget()};globalThis.window=new EventTarget();
 window.DeviceOrientationEvent=class{};window.DeviceMotionEvent=class{};
 try{const os=[],ms=[];const m=new SensorManager(s=>os.push(s),s=>ms.push(s),()=>{});await m.iniciar();
 const e=Object.assign(new Event('deviceorientation'),{alpha:0,beta:0,gamma:null});window.dispatchEvent(e);
 window.dispatchEvent(Object.assign(new Event('devicemotion'),{acceleration:null,accelerationIncludingGravity:null}));m.received();
 assert.equal(os[0].gamma,null);assert.equal(ms[0].acceleration,null);assert.ok(ms[0].t>=os[0].t);
 m.detener();window.dispatchEvent(e);assert.equal(os.length,1);
 }finally{Object.assign(globalThis,previous);}
});
test('observador WSS no da listo hasta primer JSON; error y cierre informan desarme',()=>{
 const old=globalThis.WebSocket;const events=[],states=[];
 globalThis.WebSocket=class {constructor(url,protocols){this.url=url;this.protocols=protocols;}close(){this.onclose?.();}};
 try{const w=new WsClient(e=>events.push(e),s=>states.push(s));w.open('https://example.org',1,'SAMPLE_TOKEN');
 assert.equal(states.at(-1),'Conectando');assert.equal(w.socket.protocols[0],'iot-monitor');assert.match(String(w.socket.url),/^wss:/);
 w.socket.onmessage({data:'{"tipo":"estado","id_vehiculo":1}'});assert.equal(states.at(-1),'Conectado');
 w.socket.onmessage({data:'{"tipo":"estado","id_vehiculo":2}'});assert.equal(events.length,1);
 w.socket.onmessage({data:'no es JSON'});assert.ok(states.includes('Evento inválido'));assert.equal(states.at(-1),'Desconectado');w.close();
 }finally{globalThis.WebSocket=old;}
});
