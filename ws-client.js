export class WsClient {
  constructor(onEvent,onState) {Object.assign(this,{onEvent,onState});this.generation=0;}
  open(base,vehicle,token) {
    this.close();const generation=++this.generation;
    const url=new URL('/ws/vehiculos/'+vehicle,base);url.protocol='wss:';
    // Contrato existente de navegador; Base64URL no cifra el token.
    const encoded=btoa(token).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
    const ws=this.socket=new WebSocket(url,['iot-monitor','token.'+encoded]);
    this.onState('Conectando');let ready=false;
    const timer=setTimeout(()=>{if(!ready)ws.close();},6000);
    ws.onmessage=({data})=>{
      if(generation!==this.generation)return;
      try {
        const event=JSON.parse(data);
        if(!event || typeof event!=='object' || Array.isArray(event))throw Error();
        if(event.id_vehiculo!==undefined && event.id_vehiculo!==vehicle)return;
        if(!ready){ready=true;clearTimeout(timer);this.onState('Conectado');}
        this.onEvent(event);
      }catch{this.onState('Evento inválido');ws.close();}
    };
    ws.onerror=()=>{if(generation===this.generation)this.onState('Error');};
    ws.onclose=()=>{clearTimeout(timer);if(generation===this.generation)this.onState('Desconectado');};
  }
  close(){this.generation++;this.socket?.close();this.socket=null;}
}
