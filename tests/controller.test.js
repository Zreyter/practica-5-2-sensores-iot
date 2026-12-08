import test from 'node:test';import assert from 'node:assert/strict';
import {CommandController} from '../command-controller.js';import {config} from '../config.js';
const flush=()=>new Promise(r=>setImmediate(r));
function rig(send){let t=0;const calls=[];const ctrl=new CommandController({send:send||(async(a)=>{calls.push(a);})},{...config,pulseMs:15},()=>{},()=>t);return {ctrl,calls,at:v=>t=v};}
function start(r){r.ctrl.iniciar();r.ctrl.hold(true);r.ctrl.actualizar({action:'stop'},0);}
async function tilt(r,action,t){r.at(t);r.ctrl.actualizar({action},t);r.at(t+300);r.ctrl.actualizar({action},t+300);await flush();}
test('inicia desarmado y exige habilitación y neutral; envío por transición',async()=>{
 const r=rig();assert.equal(r.ctrl.state,'DESARMADO');r.ctrl.actualizar({action:'forward'},0);assert.deepEqual(r.calls,[]);
 r.ctrl.iniciar();r.ctrl.hold(true);await tilt(r,'forward',0);assert.deepEqual(r.calls,[]);
 r.ctrl.actualizar({action:'stop'},300);await tilt(r,'forward',400);
 assert.deepEqual(r.calls,['forward']);await tilt(r,'forward',800);assert.deepEqual(r.calls,['forward']);
 await r.ctrl.detener();assert.deepEqual(r.calls,['forward','stop']);assert.equal(r.ctrl.state,'DESARMADO');
});
test('dirección cambia pasando por STOP; conflicto obliga neutral',async()=>{
 const r=rig();start(r);await tilt(r,'forward',0);await tilt(r,'backward',400);
 assert.deepEqual(r.calls,['forward','stop','backward']);
 r.ctrl.actualizar({action:'stop',conflict:true},700);await flush();await tilt(r,'left',800);
 assert.equal(r.calls.at(-1),'stop');assert.equal(r.ctrl.neutralRequired,true);
});
test('STOP invalida respuesta tardía y órdenes pendientes; rearme explícito',async()=>{
 let done;const calls=[];const r=rig(async a=>{calls.push(a);if(a==='forward')await new Promise(resolve=>done=resolve);});
 start(r);await tilt(r,'forward',0);const stopping=r.ctrl.detener('Oculto');
 r.ctrl.actualizar({action:'backward'},300);assert.equal(r.ctrl.state,'DESARMADO');
 assert.throws(()=>r.ctrl.iniciar());done();await stopping;
 assert.deepEqual(calls,['forward','stop']);assert.equal(r.ctrl.state,'DESARMADO');
});
test('HTTP falla: ERROR + intenta STOP; no hay reenvío',async()=>{
 const calls=[];const r=rig(async a=>{calls.push(a);if(a!=='stop')throw Error('HTTP 503');});
 start(r);await tilt(r,'forward',0);await r.ctrl.queue;await flush();
 assert.equal(r.ctrl.state,'ERROR');assert.deepEqual(calls,['forward','stop']);assert.equal(r.ctrl.held,false);
});
test('datos obsoletos desarman y solicitan STOP',async()=>{
 const r=rig();start(r);r.at(1000);r.ctrl.actualizar({action:'forward'},0);await r.ctrl.queue;
 assert.equal(r.ctrl.state,'ERROR');assert.deepEqual(r.calls,['stop']);
});
test('sacudida autorizada tras primera fase: un pulso y STOP, exige neutral',async()=>{
 const r=rig();start(r);r.ctrl.actualizar({action:'stop',suspended:true},0);
 r.ctrl.pulse('up',true);await flush();assert.deepEqual(r.calls,['up']);
 r.ctrl.actualizar({action:'forward'},0);assert.deepEqual(r.calls,['up']);
 await new Promise(resolve=>setTimeout(resolve,30));await r.ctrl.queue;
 assert.deepEqual(r.calls,['up','stop']);assert.equal(r.ctrl.neutralRequired,true);
});
