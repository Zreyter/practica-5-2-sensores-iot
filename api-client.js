import { PracticeControl } from './practice-control.js';

export class ApiClient extends EventTarget {
  constructor(base,vehicle,token,timeout=6000,report=()=>{},receipt={}) {
    super();
    const url=new URL(base);
    if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash) throw Error('La API requiere origen HTTPS sin credenciales.');
    if(!Number.isSafeInteger(vehicle)||vehicle<=0)throw Error('Vehículo inválido.');
    Object.assign(this,{base:url.origin,vehicle,token,timeout,report});this.catalog=new Map();
    this.control = new PracticeControl(this, receipt, vehicle, code => this.catalog.get(code));
    this.control.enabled = true;
  }
  async request(path,method='GET',body) {
    const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),this.timeout);
    const headers={Authorization:'Bearer '+this.token};
    if(body!==undefined)headers['Content-Type']='application/json';
    if(new URL(this.base).hostname.endsWith('.ngrok-free.dev'))headers['ngrok-skip-browser-warning']='1';
    let response;
    try {
      response=await fetch(this.base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,cache:'no-store'});
      const data=await response.json().catch(()=>{throw Error('Respuesta JSON inválida (HTTP '+response.status+').');});
      if(!response.ok)throw Error('HTTP '+response.status+': '+(typeof data.detail==='string'?data.detail:'Petición rechazada'));
      this.report({method,path,status:response.status,data});return data;
    } catch(e) {
      throw new Error(controller.signal.aborted?'Timeout: la orden podría haber llegado al servidor.':e.message);
    } finally {clearTimeout(timer);}
  }
  async load() {
    const v=this.vehicle;
    const schema=await this.request('/openapi.json');
    for(const [path,method] of [[`/admin/vehiculos/{id_vehiculo}`,'get'],[`/admin/vehiculos/{id_vehiculo}/comandos`,'get'],[`/vehiculos/{id_vehiculo}/movimientos`,'post']])
      if(!schema.paths?.[path]?.[method])throw Error('Contrato ausente: '+method.toUpperCase()+' '+path);
    const [vehicle,rows]=await Promise.all([this.request(`/admin/vehiculos/${v}`),this.request(`/admin/vehiculos/${v}/comandos`)]);
    if(!Array.isArray(rows))throw Error('Catálogo inválido.');
    this.catalog.clear();
    for(const row of rows) {
      if(row.activo!==1)continue;
      const code=Number(row.codigo);
      if(!Number.isSafeInteger(code)||code<0||!Number.isSafeInteger(row.id_comando)||row.id_comando<=0 || row.id_vehiculo!==v)
        throw Error('Comando inválido o ajeno al vehículo.');
      if(this.catalog.has(code))throw Error('Código ambiguo: '+code);
      this.catalog.set(code,row);
    }
    return {vehicle,commands:[...this.catalog.values()]};
  }
  post(path, body) {
    return this.request(path, 'POST', body);
  }

  observe(event) {
    this.dispatchEvent(new CustomEvent('vehicle', { detail: event }));
  }

  async sendCode(code) {
    return this.control.move(code);
  }
}
