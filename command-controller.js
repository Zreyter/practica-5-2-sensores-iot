import { finite, smooth } from './orientation-engine.js';
export class CommandController {
  constructor(adapter, cfg, notify=()=>{}, clock=()=>performance.now()) {
    Object.assign(this,{adapter,cfg,notify,clock});
    this.state='DESARMADO'; this.mode='local'; this.epoch=0; this.queue=Promise.resolve();
    this.active='stop'; this.target='stop'; this.held=false; this.neutralRequired=true;
  }
  emit(message='') { this.notify({state:this.state,action:this.active,target:this.target,held:this.held,message}); }
  iniciar(mode='local') {
    if(!['local','remote'].includes(mode)) throw Error('Modo inválido.');
    if(this.stopping || this.held || this.active!=='stop' || this.state==='ENVIANDO') throw Error('Detén antes de rearmar.');
    this.epoch++; this.mode=mode; this.state=mode==='local'?'LOCAL':'ARMADO';
    this.neutralRequired=true; this.candidate=null; this.filtered=null; this.emit('Mantén habilitación y pasa por neutral.');
  }
  hold(value) {
    if(!value) return this.detener('Habilitación liberada.');
    if(!['LOCAL','ARMADO'].includes(this.state)) return;
    this.held=true; this.neutralRequired=true; this.emit();
  }
  filter(angles) { return this.filtered=smooth(this.filtered,angles,this.cfg.filter); }
  actualizar(candidate,t) {
    if(!this.held || ['ERROR','DESARMADO'].includes(this.state)) return;
    if(!finite(t) || this.clock()-t>this.cfg.staleMs || t>this.clock()+5 || candidate.invalid)
      return this.detener('Datos inválidos u obsoletos.',true);
    if(this.pulseRunning) return;
    const action=candidate.action;
    if(candidate.conflict) {this.neutralRequired=true; this.transition('stop'); return;}
    if(candidate.suspended) {this.neutralRequired=true; this.transition('stop'); return;}
    if(action==='stop') {
      this.candidate=null; this.neutralRequired=false; this.transition('stop'); return;
    }
    if(this.neutralRequired) return;
    if(this.candidate!==action) {this.candidate=action;this.candidateAt=t;return;}
    if(t-this.candidateAt>=this.cfg.stableMs) this.transition(action);
  }
  transition(action) {
    if(this.target===action) return this.queue;
    this.target=action;
    const ticket=this.epoch, mode=this.mode;
    this.queue=this.queue.catch(()=>{}).then(async()=>{
      if(ticket!==this.epoch || (action!=='stop' && (!this.held || this.target!==action))) return;
      this.state='ENVIANDO';this.emit();
      if(this.active!=='stop' && action!=='stop') await this.adapter.send('stop',mode);
      if(ticket!==this.epoch) return;
      await this.adapter.send(action,mode);
      if(ticket!==this.epoch) return; // Nunca rearmar mediante una respuesta tardía.
      this.active=action; this.state=mode==='local'?'LOCAL':'ARMADO';this.emit();
    }).catch(error=>{ if(ticket===this.epoch) this.detener(error.message,true); });
    return this.queue;
  }
  pulse(action, authorizedShake=false) {
    if(!this.held || (this.neutralRequired && !authorizedShake) || !['LOCAL','ARMADO'].includes(this.state)) return;
    this.neutralRequired=true;this.pulseRunning=true;
    const ticket=this.epoch;
    this.transition(action);
    this.queue.then(()=>{
      if(ticket!==this.epoch || this.active!==action) return;
      clearTimeout(this.pulseTimer);
      this.pulseTimer=setTimeout(()=>{
        if(ticket===this.epoch){this.pulseRunning=false;this.transition('stop');}
      },this.cfg.pulseMs);
    });
  }
  detener(reason='DETENER',error=false) {
    clearTimeout(this.pulseTimer);this.pulseRunning=false;this.epoch++;this.held=false;this.neutralRequired=true;
    this.candidate=null;this.target='stop';this.filtered=null;
    this.state=error?'ERROR':'DESARMADO';this.stopping=true;this.emit(reason);
    const ticket=this.epoch, mode=this.mode;
    // No abortar una escritura para fingir cancelación. STOP queda después de la escritura en curso.
    this.queue=this.queue.catch(()=>{}).then(async()=>{
      try {await this.adapter.send('stop',mode);}
      catch(e) {if(ticket===this.epoch){this.stopping=false;this.state='ERROR';this.emit('STOP sin confirmar: '+e.message);}return;}
      if(ticket===this.epoch){this.stopping=false;this.active='stop';this.emit(reason);}
    });
    return this.queue;
  }
}
