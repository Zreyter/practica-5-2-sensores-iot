export const $=id=>document.getElementById(id);
export class UI {
  constructor(){this.logs=[];}
  log(message){
    this.logs.unshift(new Date().toLocaleTimeString('es-MX')+' · '+message);
    this.logs.length=Math.min(this.logs.length,100);
    $('console').textContent=this.logs.join('\n');
  }
  status(id,text){$(id).textContent=text;}
  state(s){
    $('state').textContent=s.state;$('state').dataset.state=s.state;
    $('requested').textContent=s.target;
    $('hold').setAttribute('aria-pressed',String(s.held));
    if(s.message){$('message').textContent=s.message;this.log(s.message);}
  }
  readings(o,m,angles){
    const fmt=v=>typeof v==='number'&&Number.isFinite(v)?v.toFixed(1):'—';
    for(const k of ['alpha','beta','gamma'])$(k).textContent=fmt(o?.[k]);
    const a=m?.acceleration;
    for(const k of ['x','y','z'])$('a'+k).textContent=fmt(a?.[k]);
    $('gravity').textContent='Incluida gravedad (m/s²): '+['x','y','z'].map(k=>fmt(m?.includingGravity?.[k])).join(' / ');
    $('rate').textContent='Velocidad angular α / β / γ (°/s): '+['alpha','beta','gamma'].map(k=>fmt(m?.rotationRate?.[k])).join(' / ');
    if(angles){
      $('phone').style.transform=`rotateX(${Math.max(-40,Math.min(40,angles.beta))}deg) rotateY(${Math.max(-40,Math.min(40,angles.gamma))}deg) rotateZ(${-angles.alpha}deg)`;
      $('needle').style.transform=`rotate(${angles.alpha}deg)`;
      $('relative').textContent=`Relativa α ${fmt(angles.alpha)}° · β ${fmt(angles.beta)}° · γ ${fmt(angles.gamma)}°`;
    }
  }
  catalog(rows,mapping,onMap,onTouch){
    $('catalog').replaceChildren();$('mapping').replaceChildren();$('mechanisms').replaceChildren();
    const names={stop:'DETENER',forward:'Avanzar',backward:'Retroceder',left:'Orugas izquierda',right:'Orugas derecha',cabinLeft:'Cabina izquierda',cabinRight:'Cabina derecha',up:'Subir pala',down:'Bajar pala'};
    for(const [action,name] of Object.entries(names)){
      const label=document.createElement('label');label.textContent=name;
      const select=document.createElement('select');select.dataset.map=action;
      const none=document.createElement('option');none.value='';none.textContent='Sin contrato / bloqueado';select.append(none);
      for(const row of rows){const option=document.createElement('option');option.value=row.codigo;option.textContent=`${row.codigo} · ${row.nombre} (ID ${row.id_comando})`;select.append(option);}
      select.value=mapping[action]===null?'':String(mapping[action]);
      select.onchange=()=>onMap(action,select.value===''?null:Number(select.value));
      label.append(select);$('mapping').append(label);
    }
    for(const row of rows){
      const tr=document.createElement('tr');
      for(const value of [row.id_comando,row.codigo,row.nombre]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}
      $('catalog').append(tr);
      if(Number(row.codigo)===mapping.stop)continue;
      const b=document.createElement('button');b.type='button';b.textContent=`${row.nombre} · ${row.codigo}`;
      b.onclick=()=>onTouch(Number(row.codigo));$('mechanisms').append(b);
    }
  }
}
