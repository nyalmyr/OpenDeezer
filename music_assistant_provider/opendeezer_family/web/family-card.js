/* Shared tablet interface. HA uses its authenticated service API; no MA token is sent to HA browsers. */
class OpenDeezerFamilyCard extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this.view='home';this.selected='';this.busy=false;}
  setConfig(config){this.config=config;}
  set hass(hass){this._hass=hass;if(!this.ready){this.ready=true;this.boot();}this.updateNow();}
  set api(fn){this._api=fn;if(!this.ready){this.ready=true;this.boot();}}
  connectedCallback(){if(this.ready&&!this.timer)this.watch();}
  disconnectedCallback(){clearInterval(this.timer);this.timer=null;}
  getCardSize(){return 10;}
  getGridOptions(){return {columns:24,rows:'auto'};}
  $(s){return this.shadowRoot.querySelector(s);}
  el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
  async call(operation,parameters={}){
    if(Object.hasOwn(parameters,'player')&&!parameters.player)throw Error('Choisis une pièce ou un groupe pour la lecture.');
    if(this._api)return this._api(operation,parameters);
    const r=await this._hass.callWS({type:'call_service',domain:'script',service:'opendeezer_interface',service_data:{operation,parameters},return_response:true});
    const d=r.response;if(!d||d.error||d.success===false)throw Error(d?.error||'Le service musical ne répond pas.');return d;
  }
  button(label,fn,cls=''){const b=this.el('button',label,cls);b.type='button';b.onclick=()=>this.run(fn);return b;}
  async run(fn){if(this.busy)return;this.busy=true;this.setAttribute('aria-busy','true');this.notice('Un instant…');try{await fn();if(this.$('#notice')?.textContent==='Un instant…')this.notice('');}catch(e){this.notice(e.message||'Action impossible.',true);}finally{this.busy=false;this.removeAttribute('aria-busy');}}
  notice(message,error=false){const n=this.$('#notice');if(n){n.textContent=message;n.className=error?'notice error':'notice';}}
  async boot(){
    this.shell();
    this.watch();
    await this.loadInitialStatus();
  }
  async loadInitialStatus(){
    await this.run(async()=>{
      await this.refresh();
      this.initialStatusLoaded=true;
      this.notice('');
    });
  }
  watch(){
    if(this.timer || !this.isConnected)return;
    this.timer=setInterval(()=>{
      if(!this.initialStatusLoaded)this.loadInitialStatus();
      else if(this._hass)this.updateNow();
      else this.refreshRemoteNow();
    },5000);
  }
  async refreshRemoteNow(){if(this.remoteRefreshing)return;this.remoteRefreshing=true;try{this.data=await this.call('status');this.updateNow();}catch(e){this.notice(e.message||'État du lecteur indisponible.',true);}finally{this.remoteRefreshing=false;}}
  shell(){this.shadowRoot.innerHTML=`
    <style>
    :host{display:block;color:var(--primary-text-color,#eee);font:15px/1.45 var(--primary-font-family,system-ui);--accent:#bd9bff;--soft:color-mix(in srgb,var(--card-background-color,#20232c) 90%,#aa8ae8);--line:var(--divider-color,#ffffff18)}
    *{box-sizing:border-box}[hidden]{display:none!important} .wrap{max-width:1180px;margin:auto;padding:24px 22px 40px}header{display:flex;align-items:center;justify-content:space-between;gap:20px}h1{margin:0;font-size:32px;letter-spacing:-1px}h2{font-size:21px;margin:4px 0 18px}h3{margin:0 0 12px;font-size:17px}p{margin:8px 0;color:var(--secondary-text-color,#acacb8)}small,.muted{color:var(--secondary-text-color,#acacb8);font-size:13px}.eyebrow{font-size:11px;text-transform:uppercase;letter-spacing:2px;color:var(--accent);font-weight:700;margin-bottom:5px}
    button,input,select{font:inherit;color:inherit}button{cursor:pointer;border:1px solid var(--line);background:var(--soft);border-radius:12px;min-height:46px;padding:10px 16px;text-align:left;transition:background .15s,transform .15s}button:hover{background:color-mix(in srgb,var(--soft) 80%,#9b79e9)}button:active{transform:scale(.98)}button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--accent);outline-offset:2px}button.primary{background:#7953bd;color:white;border:0}button.danger{color:#ff9d9d}button.small{font-size:13px;min-height:40px;padding:8px 12px}button:disabled{opacity:.5;cursor:wait}
    input,select{background:var(--card-background-color,#20232c);border:1px solid var(--line);border-radius:10px;min-height:46px;padding:10px;width:100%}select{max-width:100%}option{background:var(--card-background-color,#20232c)}input[type=checkbox]{min-height:auto;width:20px;height:20px;accent-color:#9970df}label{display:grid;gap:7px;font-size:13px;font-weight:600}header label{min-width:210px}nav{display:flex;gap:8px;margin:24px 0 12px;border-bottom:1px solid var(--line);padding-bottom:12px;overflow:auto}nav button{white-space:nowrap;border:0;background:transparent}nav button.active{background:var(--soft);color:var(--accent)}
    .notice{min-height:25px;font-size:13px;color:var(--secondary-text-color,#bcbcc7);margin-bottom:15px}.notice.error{color:#ff9d9d}
    .destination-current{margin:0;overflow-wrap:anywhere}
    .destination-current strong{color:var(--primary-text-color,inherit)}
    .destinations{container-type:inline-size;--branch:var(--secondary-text-color,#858593);margin-top:12px}
    .destinations button{min-height:44px;max-width:100%;padding:6px 12px;line-height:1.25;overflow-wrap:anywhere;border-radius:8px}
    .destinations button[aria-pressed=true]{background:#624095;color:white;border-color:#624095}
    .destinations button[aria-pressed=true]::before{content:'✓';margin-inline-end:.35em}
    .destination-root{display:flex;justify-content:center}
    .destination-root button{min-width:9em;text-align:center;font-weight:700}
    .destination-floors{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr)}
    .destination-floor{position:relative;min-width:0;padding:14px 5px 0}
    .destination-floor::before{content:'';position:absolute;inset:0 0 auto;height:1px;background:var(--branch)}
    .destination-floor:first-child::before{left:50%}
    .destination-floor:last-child::before{right:50%}
    .destination-floor::after,.destination-root:not(:empty)::after{content:'';display:block;width:1px;height:14px;background:var(--branch)}
    .destination-floor::after{position:absolute;top:0;left:50%}
    .destination-root{align-items:center;flex-direction:column}
    .floor-label{display:block;width:fit-content;margin:auto;text-align:center;font-weight:650}
    .destination-rooms{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0 0}
    .destination-empty{display:block;text-align:center;margin-top:7px}
    .destination-other{margin-top:12px}
    @container(max-width:560px){
      .destination-root{align-items:flex-start}
      .destination-root:not(:empty)::after{margin-left:13px}
      .destination-floors{display:block}
      .destination-floor{padding:0 0 12px 29px}
      .destination-floor:last-child{padding-bottom:0}
      .destination-floor::before,.destination-floor:first-child::before,.destination-floor:last-child::before{top:0;left:13px;width:1px;height:100%}
      .destination-floor:last-child::before{height:22px}
      .destination-floor::after{top:22px;left:13px;width:16px;height:1px}
      .floor-label{margin:0}
      .destination-rooms{margin:6px 0 0 12px;padding-left:9px;border-left:1px solid var(--line);justify-content:flex-start}
      .destination-empty{text-align:left;margin-left:14px}
    }
    .notice:empty{display:none}
    @media (prefers-reduced-motion:reduce){button{transition:none}button:active{transform:none}}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}.panel{background:var(--card-background-color,#20232c);border:1px solid var(--line);border-radius:20px;padding:20px;margin-bottom:20px}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.between{justify-content:space-between}.preset{border:1px solid var(--line);border-radius:18px;overflow:hidden;background:var(--card-background-color,#20232c)}.preset>.launch{width:100%;border:0;border-radius:0;min-height:155px;padding:22px;background:linear-gradient(135deg,#8f5fde22,transparent);display:flex;flex-direction:column;gap:10px}.preset:nth-child(3n+2)>.launch{background:linear-gradient(135deg,#33c9ab20,transparent)}.preset:nth-child(3n+3)>.launch{background:linear-gradient(135deg,#e8a85520,transparent)}.preset strong{font-size:21px;font-weight:650;display:block}.preset .symbol{font-size:15px;color:var(--accent)}.preset footer{padding:8px 12px;display:flex;justify-content:space-between;border-top:1px solid var(--line)}.preset footer button{border:0;background:transparent}.spaced{margin-top:26px}.empty{padding:30px;border:1px dashed var(--line);border-radius:18px}
    .form-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.full{grid-column:1/-1}.people{display:flex;gap:10px;flex-wrap:wrap}.person{display:flex;align-items:center;gap:10px;border:1px solid var(--line);padding:10px;border-radius:12px}.person label{display:flex;align-items:center}.person select{min-height:36px;width:82px;padding:5px}.actions{margin-top:22px}.track{display:flex;gap:12px;align-items:center;padding:11px 0;border-bottom:1px solid var(--line)}.track span{flex:1}.track small{display:block}.now{display:flex;gap:18px;align-items:center}.now .art{width:68px;height:68px;border-radius:14px;object-fit:cover;background:var(--soft)}.now .meta{flex:1;min-width:100px}.transport{display:flex;gap:6px;flex-wrap:wrap}.transport button{min-width:46px;text-align:center}.vol{max-width:160px}.vol-caption{display:flex;justify-content:space-between;align-items:baseline;gap:12px}.vol-value{font-variant-numeric:tabular-nums;white-space:nowrap}.flowrow{display:flex;gap:10px;flex-wrap:wrap}.badge{color:#8ce3bf;font-size:12px}a{color:var(--accent)}dialog{color:inherit;background:var(--card-background-color,#20232c);border:1px solid var(--line);border-radius:18px;max-width:420px;padding:24px}dialog::backdrop{background:#0009}
    @media(max-width:650px){.wrap{padding:16px 12px 30px}.destination{width:100%}.wrap nav{flex-wrap:wrap}.wrap nav button{min-height:44px}header{align-items:start;flex-direction:column;gap:14px}header label{width:100%}h1{font-size:28px}.form-grid{grid-template-columns:1fr}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.preset strong{font-size:17px}.preset>.launch{padding:15px;min-height:155px}.panel{padding:15px}.now{flex-wrap:wrap}.transport{width:100%}.vol{max-width:100%;flex:1}nav button{padding:8px 11px}.preset footer{padding:4px}.preset footer button{font-size:12px;padding:6px}}
    </style>
    <div class="wrap"><header><h1>Musique</h1>
      <p class="destination-current">Écouter dans · <strong id="destination-name" aria-live="polite">Choisir une destination</strong></p>
    </header><div id="destination-tree" class="destinations" role="group" aria-label="Lieux de lecture"></div>
    <nav aria-label="Rubriques musique"></nav><div id="notice" class="notice" role="status" aria-live="polite"></div><main></main></div>`;
  }
  async refresh(){
    this.data=await this.call('status');
    if(!this.initialStatusLoaded){
      this.selected=this.config?.default_player||this.data.players.find(player=>!player.id.startsWith('syncgroup_'))?.id||'';
    }
    this.renderDestinations();
    this.render();
  }
  floors(){
    const configured=this.config?.floors;
    if(Array.isArray(configured))return configured.filter(f=>f?.name).map(f=>({name:f.name,rooms:Array.isArray(f.rooms)?f.rooms:[]}));
    return Object.values(this._hass?.floors||{}).filter(f=>f.name).map(f=>({name:f.name,rooms:[]}));
  }
  renderDestinations(){
    const root=this.$('#destination-tree');
    const summary=this.$('#destination-name');
    const players=this.data.players.filter(player=>!/^web(?:\s|$)/i.test(player.label));
    const normalize=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const groups=players.filter(player=>player.id.startsWith('syncgroup_'));
    const rooms=players.filter(player=>!player.id.startsWith('syncgroup_')).map(player=>{
      const entity=this._hass?.entities?.[this.config?.players?.[player.id]];
      const areaId=entity?.area_id||this._hass?.devices?.[entity?.device_id]?.area_id;
      const area=this._hass?.areas?.[areaId];
      return {player,room:area?.name,floorName:this._hass?.floors?.[area?.floor_id]?.name};
    });

    const choices=document.createDocumentFragment();
    let currentLabel='';
    const choice=(player,label)=>{
      const button=this.el('button',label);
      button.setAttribute('aria-label',label);
      button.type='button';
      button.dataset.player=player.id;
      button.setAttribute('aria-pressed',String(player.id===this.selected));
      if(player.id===this.selected)currentLabel=label;
      button.onclick=()=>{
        this.selected=player.id;
        this.pendingPlaybackAt=0;
        this.notice('');
        for(const other of root.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===button));
        summary.textContent=label;
        this.updateNow();
      };
      return button;
    };
    const handled=new Set();
    const everywhere=groups.find(group=>normalize(group.label)==='partout');
    if(everywhere){
      handled.add(everywhere.id);
      const origin=this.el('div',undefined,'destination-root');
      origin.append(choice(everywhere,'Partout'));
      choices.append(origin);
    }
    const floors=this.el('div',undefined,'destination-floors');
    choices.append(floors);
    for(const floor of this.floors()){
      const buttons=[];
      const members=rooms.filter(({player,room,floorName})=>floorName
        ?normalize(floorName)===normalize(floor.name)
        :floor.rooms.some(name=>room?normalize(room)===normalize(name):normalize(player.label).includes(normalize(name))));
      const group=groups.find(player=>normalize(player.label)===normalize(floor.name));
      if(!group&&!members.length)continue;
      const branch=this.el('div',undefined,'destination-floor');
      branch.setAttribute('role','group');
      branch.setAttribute('aria-label',floor.name);
      const label=group?choice(group,floor.name):this.el('strong',floor.name);
      label.classList.add('floor-label');
      branch.append(label);
      floors.append(branch);
      if(group)handled.add(group.id);
      const roomNames=new Set([...floor.rooms,...members.map(member=>member.room).filter(Boolean)]);
      for(const name of roomNames){
        const matches=members.filter(({player,room})=>room?normalize(room)===normalize(name):normalize(player.label).includes(normalize(name)));
        for(const {player} of matches){
          if(handled.has(player.id))continue;
          handled.add(player.id);
          const label=matches.length>1?name+' · '+player.label:name;
          buttons.push(choice(player,label));
        }
      }
      if(buttons.length){
        const roomList=this.el('div',undefined,'destination-rooms');
        roomList.append(...buttons);
        branch.append(roomList);
      }else{
        branch.append(this.el('small','Aucune enceinte disponible','destination-empty'));
      }
    }
    const others=players.filter(player=>!handled.has(player.id));
    if(others.length){
      const extra=this.el('div',undefined,'destination-other');
      const row=this.el('div',undefined,'destination-rooms');
      row.append(...others.map(player=>choice(player,player.label)));
      extra.append(this.el('strong','Autres lecteurs'),row);
      choices.append(extra);
    }
    root.replaceChildren(choices);
    if(!currentLabel)this.selected='';
    summary.textContent=currentLabel||'Choisir une destination';
  }
  options(node,items,value=''){node.replaceChildren(...items.map(x=>{const o=this.el('option',x.label||x.name);o.value=x.id;return o;}));if(items.some(x=>x.id===value))node.value=value;}
  render(){const nav=this.$('nav');nav.replaceChildren();for(const [id,name]of[['home','Mes raccourcis'],['create','Créer'],['library','Playlists'],['accounts','Comptes']])nav.append(this.button(name,async()=>{this.view=id;this.editing=null;this.render();this.notice('');},id===this.view?'active':''));this.$('main').replaceChildren();if(this.view==='create')this.creator();else if(this.view==='library')this.library();else if(this.view==='accounts')this.accounts();else this.home();}
  home(){const main=this.$('main'),now=this.el('section',undefined,'panel');now.innerHTML='<div class="now"><img class="art" alt="Pochette" hidden><div class="meta"><div class="eyebrow">En ce moment</div><h3 id="title">Choisir une destination</h3><small id="artist"></small></div><div class="transport"></div><label class="vol"><span class="vol-caption">Volume <span class="vol-value" aria-hidden="true">—</span></span><input type="range" min="0" max="100" step="5" aria-label="Volume"></label></div>';main.append(now);
    for(const [a,t,label]of[['previous','⏮','Morceau précédent'],['play','▶','Reprendre'],['pause','Ⅱ','Pause'],['stop','■','Arrêter'],['next','⏭','Morceau suivant']]){const b=this.button(t,async()=>{await this.call('control',{player:this.selected,action:a});this.notice('');});b.setAttribute('aria-label',label);now.querySelector('.transport').append(b);}
    this.bindVolume(now.querySelector('input'));
    const head=this.el('div',undefined,'row between');head.append(this.el('h2','Lancer un raccourci'),this.button('+ Créer un raccourci',async()=>{this.view='create';this.editing=null;this.render();},'primary'));main.append(head);
    const grid=this.el('div',undefined,'grid');for(const p of this.data.presets||[]){const card=this.el('article',undefined,'preset');const launch=this.button('',async()=>{await this.call('preset_play',{preset:p.id,player:this.selected});this.pendingPlaybackAt=Date.now();this.notice('Démarrage de la lecture…');},'launch');launch.setAttribute('aria-label','Lire '+p.name);launch.append(this.el('span','▶ Lire','symbol'),this.el('strong',p.name),this.el('small',p.kind==='flow'?'Flow personnalisé Deezer':p.kind==='playlist'?'Votre playlist Deezer':`${p.track_count} titres · sélection enregistrée`));const foot=this.el('footer');foot.append(this.button('Modifier',async()=>{this.editing=p;this.view='create';this.render();},'small'),this.button('Retirer',async()=>{if(await this.confirm('Retirer ce raccourci ? La playlist Deezer reste intacte.')){await this.call('preset_delete',{preset_id:p.id});await this.refresh();this.notice('Raccourci retiré.');}},'small'));card.append(launch,foot);grid.append(card);}main.append(grid);if(!grid.childNodes.length)grid.append(this.el('p','Créez votre premier raccourci : un compte, une playlist ou un mélange de goûts.','empty'));
    const flows=this.el('section',undefined,'spaced');flows.append(this.el('h2','Le Flow de chacun'));const row=this.el('div',undefined,'flowrow');for(const m of this.data.members)row.append(this.button('∞  '+m.label,async()=>{await this.call('flow',{member:m.id,player:this.selected});this.pendingPlaybackAt=Date.now();this.notice('Démarrage du Flow…');}));flows.append(row,this.el('p','Les recommandations viennent directement de Deezer. La sélection se renouvelle pendant la lecture.','muted'));main.append(flows);this.updateNow();
  }
  groupVolumeMembers(player){
    const id=this.config?.players?.[player];
    const members=this._hass?.states[id]?.attributes.group_members||[];
    return [...new Set(members)].filter(member=>member!==id&&
      this._hass.states[member]?.attributes.mass_player_type==='player'&&
      !['unavailable','unknown'].includes(this._hass.states[member].state));
  }
  async setDashboardVolume(player,volume){
    if(!this._hass||!player.startsWith('syncgroup_')){
      return this.call('control',{player,action:'volume',volume});
    }
    const members=this.groupVolumeMembers(player);
    if(!members.length)throw Error('Aucune enceinte disponible dans ce groupe.');
    return this._hass.callService('media_player','volume_set',{entity_id:members,volume_level:volume/100});
  }
  showVolume(range, percent, highest=percent){
    const text=percent==null?'—':(highest!==percent?percent+'–'+highest:percent)+' %';
    range.parentElement.querySelector('.vol-value').textContent=text;
    range.setAttribute('aria-valuetext',percent==null?'Volume inconnu':text);
  }
  bindVolume(range){
    range.oninput=()=>{
      range.dataset.editing='1';
      this.showVolume(range,Number(range.value));
    };
    range.onpointercancel=range.onblur=()=>{
      delete range.dataset.editing;
      this.updateNow();
    };
    range.onchange=()=>{
      const player=this.selected, volume=Number(range.value);
      delete range.dataset.editing;
      const request={player,volume,until:Infinity};
      this.volumeRequest=request;
      this.showVolume(range,volume);
      this.volumeQueue=(this.volumeQueue||Promise.resolve()).then(async()=>{
        try{
          await this.setDashboardVolume(player,volume);
          request.until=Date.now()+3500;
        }catch(error){
          if(this.volumeRequest===request)this.volumeRequest=null;
          this.notice(error.message||'Volume impossible à régler.',true);
        }
        this.updateNow();
      });
    };
  }
  updateNow(){if(!this.$('#title'))return;const id=this.config?.players?.[this.selected];const s=this._hass?this._hass.states[id]:this.data?.players?.find(p=>p.id===this.selected);if(!s){this.$('#title').textContent=this.selected?'État du lecteur indisponible':'Choisir une destination';this.$('#artist').textContent='';this.$('.art').hidden=true;const range=this.$('.vol input');range.disabled=true;this.showVolume(range,null);return;}this.$('.vol input').disabled=false;const a=this._hass?s.attributes:{media_title:s.title,media_artist:s.artist,entity_picture:s.image,volume_level:s.volume==null?null:s.volume/100};this.$('#title').textContent=a.media_title||'Aucune musique en cours';this.$('#artist').textContent=[a.media_artist,s.state==='playing'?'En lecture':s.state==='paused'?'En pause':'À l’arrêt'].filter(Boolean).join(' · ');const image=this.$('.art');if(a.entity_picture){image.src=a.entity_picture;image.hidden=false;}else image.hidden=true;const v=this.$('.vol input');if(!v.dataset.editing){
      const group=this._hass&&this.selected.startsWith('syncgroup_');
      const levels=(group?this.groupVolumeMembers(this.selected).map(member=>this._hass.states[member].attributes.volume_level):[a.volume_level])
        .filter(Number.isFinite).map(level=>Math.max(0,Math.min(100,Math.round(level*100))));
      const actual=levels.length?Math.min(...levels):null;
      const highest=levels.length?Math.max(...levels):null;
      const request=this.volumeRequest;
      const waiting=request?.player===this.selected&&(request.volume!==actual||request.volume!==highest)&&Date.now()<request.until;
      const percent=waiting?request.volume:actual;
      if(request?.player===this.selected&&!waiting&&Number.isFinite(request.until))this.volumeRequest=null;
      if(percent!=null)v.value=String(waiting?percent:Math.round((actual+highest)/2));
      this.showVolume(v,percent,waiting?percent:highest);
    }if(this.pendingPlaybackAt){if(s.state==='playing'){this.pendingPlaybackAt=0;this.notice('Lecture en cours.');}else if(Date.now()-this.pendingPlaybackAt>12000){this.pendingPlaybackAt=0;this.notice('La lecture n’a pas démarré. Vérifiez la disponibilité des titres Deezer.',true);}}}
  field(form,label,input,full=false){const l=this.el('label',label,full?'full':'');l.append(input);form.append(l);return input;}
  input(value='',type='text'){const i=this.el('input');i.type=type;i.value=value;return i;}
  select(items,value){const s=this.el('select');this.options(s,items,value);return s;}
  creator(){const main=this.$('main'),panel=this.el('section',undefined,'panel'),p=this.editing;panel.append(this.el('h2',p?'Modifier le raccourci':'Créer un raccourci'),this.el('p','Choisissez une playlist Deezer ou créez une sélection à partir des goûts de la famille. Le bouton apparaît ensuite dans Mes raccourcis.'));const form=this.el('form'),grid=this.el('div',undefined,'form-grid');form.append(grid);const name=this.field(grid,'Nom du bouton',this.input(p?.name||''),true);name.placeholder='Bob cuisine, Alice matin…';name.maxLength=60;name.required=true;
    const kind=this.field(grid,'Ce que le bouton lance',this.select([{id:'mix',label:'Une sélection de nos goûts'},{id:'playlist',label:'Une playlist Deezer'},{id:'flow',label:'Le Flow Deezer'}],p?.kind||'mix'));
    const minutes=this.field(grid,'Durée de la sélection (minutes)',this.input(p?.minutes||60,'number'));minutes.min=5;minutes.max=480;
    const people=this.el('div',undefined,'full');people.append(this.el('h3','Pour qui ?'));const group=this.el('div',undefined,'people');people.append(group);grid.append(people);const participants=[];for(const m of this.data.members){const box=this.el('div',undefined,'person'),lab=this.el('label',m.label),check=this.input('','checkbox');check.checked=p?p.members.includes(m.id):true;lab.prepend(check);const weight=this.select([1,2,3].map(n=>({id:String(n),label:`× ${n}`})),String(p?.weights?.[m.id]||1));weight.setAttribute('aria-label','Poids de '+m.label);box.append(lab,weight);group.append(box);participants.push({id:m.id,check,weight});}
    const mood=this.field(grid,'Ambiance recherchée (facultatif)',this.input(p?.mood||''));mood.placeholder='Chill, matin, repas…';const end=this.field(grid,'Ambiance pour la fin (facultatif)',this.input(p?.end_mood||''));const list=this.field(grid,'Playlist du compte',this.select([]),true);const hint=this.el('p','','full muted');grid.append(hint);
    let request=0;const changed=async()=>{const serial=++request,isMix=kind.value==='mix';for(const e of [minutes,mood,end])e.parentElement.hidden=!isMix;participants.forEach(x=>x.weight.hidden=!isMix);list.parentElement.hidden=kind.value!=='playlist';hint.textContent=isMix?'La sélection est enregistrée sur votre serveur. Les ambiances se basent sur les noms de vos playlists. Aucun changement dans Deezer.':kind.value==='flow'?'Les prochains titres sont demandés à Deezer au lancement. Sélectionnez une seule personne.':'La playlist est relue depuis Deezer à chaque lancement. Sélectionnez une seule personne.';if(kind.value==='playlist'){const chosen=participants.filter(x=>x.check.checked);if(chosen.length!==1){this.options(list,[]);return;}try{const d=await this.call('playlists',{member:chosen[0].id});if(serial===request){if(p?.allow_catalog&&!d.playlists.some(x=>x.id===p.playlist_id))d.playlists.push({id:p.playlist_id,name:p.source_title||p.name});this.options(list,d.playlists,p?.playlist_id);}}catch(e){if(serial===request)this.notice(e.message,true);}}};kind.onchange=changed;participants.forEach(x=>x.check.onchange=changed);changed();
    const actions=this.el('div',undefined,'row actions');const save=this.el('button',p?'Enregistrer les modifications':'Créer le bouton et sa sélection','primary');save.type='submit';actions.append(save,this.button('Annuler',async()=>{this.view='home';this.render();}));form.append(actions);form.onsubmit=e=>{e.preventDefault();this.run(async()=>{const chosen=participants.filter(x=>x.check.checked);const r=await this.call('preset_save',{name:name.value,kind:kind.value,members:chosen.map(x=>x.id),player:this.selected,minutes:Number(minutes.value),mood:mood.value,end_mood:end.value,weights:Object.fromEntries(chosen.map(x=>[x.id,Number(x.weight.value)])),playlist_id:list.value||'',preset_id:p?.id||'',allow_catalog:p?.allow_catalog||false,source_title:p?.source_title||''});this.view='home';this.editing=null;await this.refresh();this.notice(r.warnings?.length?'Raccourci créé. '+r.warnings.join(' '):'Raccourci enregistré, prêt à lancer.');});};panel.append(form);main.append(panel);}
  library(){const main=this.$('main'),panel=this.el('section',undefined,'panel');panel.append(this.el('h2','Les playlists de chacun'));const member=this.select(this.data.members),list=this.el('div');member.setAttribute('aria-label','Compte Deezer');panel.append(member,list);main.append(panel);const load=async()=>{const who=member.value;list.replaceChildren(this.el('p','Chargement…'));try{const d=await this.call('playlists',{member:who});if(member.value!==who)return;list.replaceChildren();for(const x of d.playlists){const row=this.el('div',undefined,'track'),text=this.el('span',x.name);row.append(text,this.button('+ Raccourci',async()=>{this.editing={name:x.name,kind:'playlist',members:[who],playlist_id:x.id};this.view='create';this.render();},'small'));list.append(row);}if(!d.playlists.length)list.append(this.el('p','Aucune playlist dans ce compte.'));}catch(e){this.notice(e.message,true);}};member.onchange=load;load();}
  accounts(){const main=this.$('main'),panel=this.el('section',undefined,'panel');panel.append(this.el('h2','Les comptes de la maison'));for(const a of this.data.accounts){const row=this.el('div',undefined,'track');row.append(this.el('span',a.label),this.el('small',a.available?'Connecté':'À reconnecter',a.available?'badge':''));panel.append(row);}panel.append(this.el('p','Les comptes restent séparés : chacun conserve ses playlists et son Flow.'));main.append(panel);const help=this.el('section',undefined,'panel');help.append(this.el('h3','Ajouter un compte Deezer'),this.el('p','La connexion par identifiant et mot de passe dans une simple popup web n’est pas proposée par Deezer pour ce module. Les comptes déjà connectés restent utilisables ici sans extension.'),this.el('p','L’ajout ou la reconnexion nécessite encore la session ARL dans le formulaire sécurisé Music Assistant. Aucun mot de passe Deezer n’est demandé sur cette page.'));main.append(help);}
  confirm(text){return new Promise(resolve=>{const d=this.el('dialog');d.append(this.el('h3','Confirmer'),this.el('p',text));const row=this.el('div',undefined,'row actions');const done=v=>{d.close();d.remove();resolve(v);};const yes=this.el('button','Retirer','danger'),no=this.el('button','Annuler');yes.onclick=()=>done(true);no.onclick=()=>done(false);row.append(no,yes);d.append(row);d.oncancel=e=>{e.preventDefault();done(false);};this.shadowRoot.append(d);d.showModal();});}
}
if(!customElements.get('opendeezer-family-card'))customElements.define('opendeezer-family-card',OpenDeezerFamilyCard);
window.customCards=window.customCards||[];window.customCards.push({type:'opendeezer-family-card',name:'Musique en famille',description:'Raccourcis, playlists et Flow dans Home Assistant.'});
