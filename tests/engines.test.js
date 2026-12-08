import test from 'node:test';
import assert from 'node:assert/strict';
import {config as c} from '../config.js';
import {circular,relative,orientationCandidate,validOrientation,smooth} from '../orientation-engine.js';
import {initialShakeState,verticalProjection,shakeCandidate} from '../shake-engine.js';
const o=(alpha=0,beta=0,gamma=0,t=0)=>({alpha,beta,gamma,t});
const motion=(z,t,inc=false)=>({t,acceleration:inc?null:{x:0,y:0,z},includingGravity:inc?{x:0,y:0,z}:null});
test('alpha cruza 359/0 por el camino corto; nunca resta null',()=>{
 assert.equal(circular(-359),1);assert.equal(circular(359),-1);
 assert.equal(relative(o(0),o(359)).alpha,1);
 assert.equal(relative(o(359),o(0)).alpha,-1);
 assert.equal(relative({...o(),alpha:null},o()),null);
 assert.equal(validOrientation({...o(),gamma:91}),false);
 assert.equal(validOrientation({...o(),screen:90}),false);
 assert.equal(validOrientation({...o(),screen:180}),false);
});
test('neutral, límites, histéresis y conflicto no mezclan ejes',()=>{
 const a=(alpha=0,beta=0,gamma=0)=>({alpha,beta,gamma});
 assert.equal(orientationCandidate(a(),c).action,'stop');
 assert.equal(orientationCandidate(a(0,10),c).action,'stop');
 assert.equal(orientationCandidate(a(0,-11),c).action,'forward');
 assert.equal(orientationCandidate(a(0,8),c,'backward').action,'backward');
 assert.equal(orientationCandidate(a(16),c).action,'cabinRight');
 assert.equal(orientationCandidate(a(0,-12,12),c).conflict,true);
 assert.equal(orientationCandidate(a(NaN),c).invalid,true);
 assert.ok(Math.abs(smooth(a(179),a(-179),.5).alpha)===180);
});
test('proyección al eje vertical del mundo con teléfono inclinado',()=>{
 assert.ok(Math.abs(verticalProjection({x:0,y:8,z:0},o(37,90,0))-8)<1e-9);
 assert.ok(Math.abs(verticalProjection({x:-8,y:0,z:0},o(10,0,90))-8)<1e-9);
 assert.equal(verticalProjection({x:null,y:1,z:2},o()),null);
});
test('sacudida: primera fase + frenado, no repite por el frenado ni durante bloqueo',()=>{
 let state=initialShakeState();
 let r=shakeCandidate(motion(7,0),o(),state,c);assert.equal(r.action,null);state=r.state;
 r=shakeCandidate(motion(-7,150),o(0,0,0,150),state,c);assert.equal(r.action,'up');state=r.state;
 r=shakeCandidate(motion(-8,200),o(0,0,0,200),state,c);assert.equal(r.action,null);assert.equal(r.suspended,true);
 r=shakeCandidate(motion(-7,1100),o(0,0,0,1100),r.state,c);state=r.state;
 r=shakeCandidate(motion(7,1250),o(0,0,0,1250),state,c);assert.equal(r.action,'down');
});
test('rechaza frenado temprano, ventana vencida, null y tiempos atrasados',()=>{
 let r=shakeCandidate(motion(7,100),o(0,0,0,100),initialShakeState(),c);
 r=shakeCandidate(motion(-7,120),o(0,0,0,120),r.state,c);assert.equal(r.action,null);
 r=shakeCandidate(motion(7,1000),o(),initialShakeState(),c);assert.equal(r.valid,false);
 r=shakeCandidate({...motion(1,10),acceleration:null},o(),initialShakeState(),c);assert.equal(r.valid,false);
 let a=shakeCandidate(motion(7,0),o(),initialShakeState(),c);
 a=shakeCandidate(motion(-7,350),o(0,0,0,350),a.state,c);assert.equal(a.action,null);
 a=shakeCandidate(motion(-7,300),o(0,0,0,300),a.state,c);assert.equal(a.valid,false);
});
test('gravedad solo se resta tras validar reposo, magnitud y varianza',()=>{
 let state=initialShakeState(),r;
 for(let t=0;t<=1000;t+=40){r=shakeCandidate(motion(9.81,t,true),o(0,0,0,t),state,c);state=r.state;}
 assert.ok(r.valid);assert.ok(Math.abs(r.value)<1e-6);
 let unsafe=initialShakeState();
 for(let t=0;t<=1000;t+=40){r=shakeCandidate(motion(6,t,true),o(0,0,0,t),unsafe,c);unsafe=r.state;}
 assert.equal(r.valid,false);assert.equal(unsafe.baseline,null);
});
