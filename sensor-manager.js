export class SensorManager {
  constructor(onOrientation,onMotion,onFault) {Object.assign(this,{onOrientation,onMotion,onFault});this.running=false;}
  async iniciar() {
    this.detener();
    if(!isSecureContext)throw Error('Los sensores requieren HTTPS o localhost.');
    if(!window.DeviceOrientationEvent || !window.DeviceMotionEvent)throw Error('APIs de sensores no disponibles. Usa simulación local.');
    // Ambas solicitudes se inician desde el mismo gesto, antes del primer await (iOS).
    const permissions=[window.DeviceOrientationEvent,window.DeviceMotionEvent].map(Type=>
      typeof Type.requestPermission==='function'?Type.requestPermission():Promise.resolve('granted'));
    const results=await Promise.all(permissions);
    if(results.some(x=>x!=='granted'))throw Error('Permiso de orientación o movimiento denegado.');
    this.detener();this.running=true;
    this.orientation=e=>this.onOrientation({alpha:e.alpha,beta:e.beta,gamma:e.gamma,t:performance.now(),screen:screen.orientation?.angle??window.orientation??0});
    const xyz=v=>v?{x:v.x,y:v.y,z:v.z}:null;
    this.motion=e=>this.onMotion({t:performance.now(),acceleration:xyz(e.acceleration),includingGravity:xyz(e.accelerationIncludingGravity),rotationRate:e.rotationRate?{...Object.fromEntries(['alpha','beta','gamma'].map(k=>[k,e.rotationRate[k]]))}:null});
    window.addEventListener('deviceorientation',this.orientation);
    window.addEventListener('devicemotion',this.motion);
    this.screenChange=()=>this.onFault('Cambió la pantalla: vuelve a vertical y calibra.');
    screen.orientation?.addEventListener('change',this.screenChange);
    this.timeout=setTimeout(()=>this.onFault('Sin lecturas válidas: revisa permisos y navegador.'),5000);
  }
  received(){clearTimeout(this.timeout);}
  detener(){
    this.running=false;clearTimeout(this.timeout);
    window.removeEventListener('deviceorientation',this.orientation);
    window.removeEventListener('devicemotion',this.motion);
    screen.orientation?.removeEventListener('change',this.screenChange);
  }
}
