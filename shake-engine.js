import { finite, validOrientation } from './orientation-engine.js';
const vector = v => v && ['x','y','z'].every(k => finite(v[k]));
// DeviceOrientation: Rz(alpha) Rx(beta) Ry(gamma), fila Z del mundo.
export function verticalProjection(v, o) {
  if (!vector(v) || !validOrientation(o)) return null;
  const b = o.beta*Math.PI/180, g = o.gamma*Math.PI/180;
  return -Math.cos(b)*Math.sin(g)*v.x + Math.sin(b)*v.y + Math.cos(b)*Math.cos(g)*v.z;
}
export function initialShakeState() { return { phase:null, blockedUntil:0, baseline:null, rest:[], lastT:null }; }
// Función pura: el estado se entrega y se devuelve explícitamente.
export function shakeCandidate(sample, orientation, state, cfg) {
  const next = { ...state, rest:[...state.rest] };
  if (!sample || !finite(sample.t) || !validOrientation(orientation) ||
      sample.t < orientation.t || sample.t-orientation.t > cfg.staleMs ||
      (next.lastT !== null && sample.t <= next.lastT))
    return { state:{...next,phase:null}, action:null, valid:false, suspended:false };
  const gap = next.lastT !== null && sample.t-next.lastT > cfg.staleMs;
  if (gap) { next.phase=null; next.baseline=null; next.rest=[]; }
  next.lastT=sample.t;
  let value=verticalProjection(sample.acceleration, orientation), source='lineal';
  if (value === null) {
    source='gravedad estimada';
    const raw=sample.includingGravity, world=verticalProjection(raw,orientation);
    if (world === null) return {state:{...next,phase:null},action:null,valid:false,suspended:false};
    const magnitude=Math.hypot(raw.x,raw.y,raw.z);
    if (magnitude > 8.5 && magnitude < 11 && Math.abs(world) > 8.5 && Math.abs(world)<11) {
      next.rest.push({t:sample.t,v:world});
      next.rest=next.rest.filter(x=>sample.t-x.t<=1200);
      const mean=next.rest.reduce((a,x)=>a+x.v,0)/next.rest.length;
      const variance=next.rest.reduce((a,x)=>a+(x.v-mean)**2,0)/next.rest.length;
      if(next.rest.length>=20 && sample.t-next.rest[0].t>=800 && variance<.06) next.baseline=mean;
    } else next.rest=[];
    if (next.baseline === null) return {state:{...next,phase:null},action:null,valid:false,suspended:false,source:'Validando gravedad en reposo'};
    value=world-next.baseline;
  }
  if (sample.t < next.blockedUntil) return {state:next,action:null,valid:true,suspended:true,value,source};
  let action=null;
  if(next.phase) {
    const elapsed=sample.t-next.phase.t;
    if(elapsed>cfg.shakeMaxMs) { next.phase=null; next.blockedUntil=sample.t+cfg.shakeLockMs; }
    else if(value*next.phase.sign <= -cfg.shakeThreshold) {
      // Un frenado demasiado temprano es un gesto no válido, tampoco es otra orden.
      if(elapsed>=cfg.shakeMinMs) action=next.phase.sign>0?'up':'down';
      next.phase=null; next.blockedUntil=sample.t+cfg.shakeLockMs;
    }
  } else if(Math.abs(value)>=cfg.shakeThreshold) next.phase={t:sample.t,sign:Math.sign(value)};
  return {state:next,action,valid:true,suspended:!!next.phase || sample.t<next.blockedUntil,value,source};
}
