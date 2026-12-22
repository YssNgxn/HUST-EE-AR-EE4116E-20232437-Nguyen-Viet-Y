(() => {
  const init=()=>{
    const $=id=>document.getElementById(id);
    if(!$('simulation-module'))return;
    let prepared=null,result=null,runScenario=null,commands=[],clock=0,playing=false,busy=false,token=0,frame=null,lastTick=0,lastIndex=-2,loading=false;
    const key='ar-simulation-settings-v1',NS='http://www.w3.org/2000/svg';
    const presets={transient:['F3','3P',0,'transient'],permanent:['F3','3P',0,'permanent'],fuse:['FT2','3P',60,'permanent'],upstream:['F0','3P',0,'permanent'],sef:['F4','1P-G',1000,'permanent']};
    const outcomeNames={SUCCESSFUL_RECLOSE:'Successful reclose',AR_LOCKOUT:'Recloser locked out',SELECTIVE_FUSE_OPEN:'Selective fuse isolation',FEEDER_BREAKER_OPEN:'Feeder breaker open',FAULT_ENERGIZED:'Fault remains energized',TIME_LIMIT:'Simulation time limit',FAULT_CLEARED:'Fault cleared',FAULT_ISOLATED:'Fault isolated',AR_OPEN:'Recloser open'};
    const fmt=(v,n=2)=>Number(v??0).toFixed(n);
    const setStatus=(message,kind='')=>{$('sim-settings-status').textContent=message;$('sim-settings-status').dataset.kind=kind;};
    const runStatus=message=>$('sim-run-status').textContent=message;
    const post=async(url,payload)=>{
      const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Simulation API returned HTTP '+res.status+'. Check app.py.');
      const r=await res.json();if(!res.ok)throw Error(r.error||'Simulation request failed.');return r;
    };
    const svgNode=(tag,attrs={},txt)=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);if(txt!=null)el.textContent=txt;return el;};
    const baseState=()=>({closed:{'CB-F01':true,AR:true,'FCO-1':true,'FCO-2':true,'FCO-3':true},fault_active:false,fault_energized:false,shot:0,ar_lockout:false,ar_enabled:prepared?.settings.recloser_config.ar_enabled,hot_line_tag:prepared?.settings.recloser_config.hot_line_tag,work_tag:prepared?.settings.recloser_config.work_tag,close_permitted:prepared?.settings.recloser_config.close_permitted,profile:prepared?.settings.recloser_config.shot_profiles[0],cb_phases:[],ar_phases:[]});
    const getState=()=>lastIndex>=0&&result?result.events[lastIndex].state:baseState();
    const stop=()=>{playing=false;if(frame!=null)cancelAnimationFrame(frame);frame=null;};
    const controls=()=>{
      $('sim-start').disabled=!prepared||busy||loading;
      $('sim-pause').disabled=!result||busy||clock>=result.duration_s;
      $('sim-pause').textContent=playing?'Pause':'Resume';
      $('sim-step').disabled=!result||busy||clock>=result.duration_s;
      $('sim-reset').disabled=!prepared||busy;
      $('sim-seek').disabled=!result||busy||result.duration_s<=0;
      $('sim-export').disabled=!result||busy;
      document.querySelectorAll('[data-sim-command]').forEach(el=>el.disabled=!result||busy);
      $('sim-hlt').disabled=!result||busy;
      for(const id of ['sim-preset','sim-location','sim-kind','sim-rf','sim-nature'])$(id).disabled=!prepared||busy||loading;
    };
    const draw=(s)=>{
      const container=$('sim-diagram');
      if(!prepared)return;
      const topo=prepared.topology,locs=prepared.locations,arBus=Number(topo.recloser_after_bus[1]),busX=i=>254+i*168,arX=busX(arBus)-68,y=91;
      const svg=svgNode('svg',{viewBox:'0 0 1050 337',role:'img','aria-label':'Interactive radial feeder schematic'});
      const line=(x1,y1,x2,y2,stroke='#64748b',width=3)=>svg.append(svgNode('line',{x1,y1,x2,y2,stroke,'stroke-width':width,'stroke-linecap':'round'}));
      const txt=(x,y,value,color='#334155',size=12,anchor='middle')=>svg.append(svgNode('text',{x,y,fill:color,'font-size':size,'text-anchor':anchor},value));
      const energized=part=>part?'#15803d':'#94a3b8',cb=s.closed['CB-F01'],ar=s.closed.AR;
      const circuit=(x,y,label,close)=>{
        svg.append(svgNode('rect',{x:x-17,y:y-10,width:34,height:20,rx:3,fill:close?'#dcfce7':'#f1f5f9',stroke:close?'#15803d':'#64748b','stroke-width':1.5}));
        if(close)line(x-11,y,x+11,y,'#15803d',2.2);else{line(x-11,y,x+4,y-7,'#64748b',2);line(x+7,y,x+11,y,'#64748b',2);}
        txt(x,y-19,label,'#17324d',11);
      };
      svg.append(svgNode('circle',{cx:35,cy:y,r:15,fill:'#fff',stroke:'#15803d','stroke-width':2}));
      txt(35,y+4,'~','#15803d',17);txt(35,49,prepared.source.source.voltage_kv+' kV');
      line(50,y,84,y,'#15803d');
      svg.append(svgNode('circle',{cx:96,cy:y,r:14,fill:'#fff',stroke:'#15803d','stroke-width':2}),svgNode('circle',{cx:114,cy:y,r:14,fill:'none',stroke:'#15803d','stroke-width':2}));
      txt(105,49,prepared.source.transformer.primary_kv+'/'+prepared.source.transformer.secondary_kv+' kV');
      txt(105,126,prepared.source.transformer.rated_mva+' MVA', '#64748b',11);
      line(128,y,156,y,'#15803d');circuit(173,y,'CB-F01',cb);line(190,y,busX(0),y,energized(cb));
      for(let i=0;i<4;i++){
        const a=busX(i),b=busX(i+1),on=cb&&(i<arBus||ar);
        if(i+1===arBus){line(a,y,arX-17,y,energized(cb));circuit(arX,y,'AR',ar);line(arX+17,y,b,y,energized(cb&&ar));}
        else line(a,y,b,y,energized(on));
        txt((a+b)/2,48,topo.segments[i].id+' · '+topo.segments[i].length_km+' km','#64748b',11);
      }
      for(let i=0;i<5;i++){let x=busX(i);svg.append(svgNode('circle',{cx:x,cy:y,r:3.5,fill:energized(cb&&(i<arBus||ar))}));txt(x,111,'B'+i,'#475569',10);}
      const branchPoints={};
      topo.loads.forEach((load,i)=>{
        const bus=Number(load.bus[1]),sourceX=busX(bus),same=topo.loads.filter(l=>l.bus===load.bus),j=same.findIndex(l=>l.id===load.id),x=sourceX+(j-(same.length-1)/2)*50;
        const fid='FCO-'+(i+1),feed=cb&&(bus<arBus||ar),fuseOn=feed&&s.closed[fid],cy=175;
        line(sourceX,y,sourceX,130,energized(feed),2);line(sourceX,130,x,130,energized(feed),2);line(x,130,x,cy-13,energized(feed),2);
        svg.append(svgNode('rect',{x:x-7,y:cy-13,width:14,height:26,rx:3,fill:s.closed[fid]?'#fef3c7':'#f1f5f9',stroke:s.closed[fid]?'#a16207':'#94a3b8','stroke-width':1.5}));
        if(!s.closed[fid])line(x-5,cy+7,x+5,cy-7,'#dc2626',2);
        txt(x,cy-19,fid,'#475569',10);line(x,cy+13,x,232,energized(fuseOn),2);
        svg.append(svgNode('circle',{cx:x,cy:244,r:12,fill:'#fff',stroke:energized(fuseOn),'stroke-width':2}),svgNode('circle',{cx:x,cy:260,r:12,fill:'none',stroke:energized(fuseOn),'stroke-width':2}));
        txt(x,289,load.id+' · '+load.rated_kva+' kVA','#334155',11);txt(x,305,load.fuse_rating_a+load.fuse_type+' · '+(fuseOn?'ON':'OFF'),energized(fuseOn),11);
        branchPoints['FT'+(i+1)]=[x,210];
      });
      const selected=$('sim-location').value;
      for(const loc of locs){
        let x,y1=y,dy=-27;
        if(branchPoints[loc.id]){[x,y1]=branchPoints[loc.id];dy=2;}
        else if(loc.id==='F2'){x=arX-27;dy=39;}
        else if(loc.id==='F3'){x=arX+28;dy=39;}
        else{x=busX(Number(loc.bus[1]));dy=-27;}
        const isSelected=loc.id===selected, red=isSelected&&s.fault_energized;
        const group=svgNode('g',{class:'sim-point',tabindex:'0',role:'button','aria-label':'Select '+loc.id+' '+loc.label});
        group.append(svgNode('title',{},loc.id+' — '+loc.label));
        group.append(svgNode('circle',{cx:x,cy:y1,r:11,fill:'transparent'}),svgNode('circle',{cx:x,cy:y1,r:isSelected?7:4.5,fill:red?'#dc2626':isSelected?'#2563eb':'#fff',stroke:red?'#b91c1c':'#2563eb','stroke-width':2}));
        const tx=branchPoints[loc.id]?x+13:x,anchor=branchPoints[loc.id]?'start':'middle';
        group.append(svgNode('text',{x:tx,y:y1+dy,'font-size':11,'font-weight':'600','text-anchor':anchor,fill:red?'#b91c1c':'#1d4ed8'},loc.id));
        const choose=()=>{if(busy)return;$('sim-location').value=loc.id;$('sim-preset').value='';invalidate();};
        group.addEventListener('click',choose);group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});
        svg.append(group);
      }
      container.replaceChildren(svg);
    };
    const leds=(id,entries)=>{
      $(id).replaceChildren(...entries.map(([label,on,color])=>{const e=document.createElement('span');e.className='sim-led'+(on?' on':'')+(color?' '+color:'');const light=document.createElement('i');e.append(light,document.createTextNode(label));return e;}));
    };
    const renderDevices=s=>{
      $('sim-cb-lcd').textContent=s.closed['CB-F01']?'CLOSED':'OPEN';
      $('sim-ar-lcd').textContent=s.ar_lockout?'LOCKOUT':s.closed.AR?'CLOSED':'OPEN';
      $('sim-cb-current').textContent='Fault I: '+fmt(s.cb_fault_a)+' A';$('sim-ar-current').textContent='Fault I: '+fmt(s.ar_fault_a)+' A';
      $('sim-cb-function').textContent=s.cb_trip?'Trip: '+s.cb_trip:s.cb_pickup?'Pickup':'Ready';
      $('sim-ar-function').textContent=s.ar_trip?'Trip: '+s.ar_trip:s.ar_pickup?'Pickup':'Profile: '+(s.profile||'—');
      const phases=['A','B','C','N'];
      leds('sim-cb-leds',[['READY',true],['PICKUP',s.cb_pickup,'amber'],['TRIP',!!s.cb_trip,'red'],['CLOSED',s.closed['CB-F01']],...phases.map(p=>[p,s.cb_phases?.includes(p),'red'])]);
      leds('sim-ar-leds',[['CLOSED',s.closed.AR],['OPEN',!s.closed.AR,'red'],['AR ENABLED',s.ar_enabled],['LOCKOUT',s.ar_lockout,'red'],['HOT LINE TAG',s.hot_line_tag,'amber'],['PICKUP',s.ar_pickup,'amber'],...phases.map(p=>[p,s.ar_phases?.includes(p),'red']),...[1,2,3,4].map(n=>['SHOT '+n,s.shot===n,'amber'])]);
      $('sim-hlt').textContent=s.hot_line_tag?'ON':'OFF';$('sim-hlt').classList.toggle('active',!!s.hot_line_tag);
      $('sim-permissive').textContent='Closing: '+(s.work_tag||s.hot_line_tag||!s.close_permitted?'BLOCKED':'PERMITTED')+(s.work_tag?' · Work tag active':'');
    };
    const render=()=>{
      const events=result?.events||[];
      let i=-1;while(i+1<events.length&&events[i+1].time_s<=clock+1e-8)i++;
      if(i!==lastIndex){lastIndex=i;const s=getState();draw(s);renderDevices(s);
        const rows=events.slice(0,i+1).map(ev=>{const tr=document.createElement('tr');for(const value of [fmt(ev.time_ms,1),ev.device,ev.message]){const td=document.createElement('td');td.textContent=value;tr.append(td);}return tr;});
        $('sim-events').replaceChildren(...rows);const log=$('sim-events').closest('.sim-log');log.scrollTop=log.scrollHeight;
      }
      const s=getState();$('sim-clock').textContent=fmt(clock*1000,1)+' ms';$('sim-seek').value=clock;
      $('sim-ar-timer').textContent=s.dead_until_s!=null?'DEAD TIME: '+fmt(Math.max(0,s.dead_until_s-clock),2)+' s':s.reclaim_until_s!=null?'RECLAIM: '+fmt(Math.max(0,s.reclaim_until_s-clock),2)+' s':'Shot '+s.shot+' / '+(prepared?.settings.recloser_config.max_trips||'—');
      $('sim-outcome').hidden=!(result&&clock>=result.duration_s-1e-8);
      if(result)$('sim-outcome').textContent=outcomeNames[result.outcome]||result.outcome;
    };
    const tick=now=>{
      if(!playing||!result)return;
      if(lastTick)clock=Math.min(result.duration_s,clock+Math.min(.25,(now-lastTick)/1000)*Number($('sim-speed').value));
      lastTick=now;render();
      if(clock>=result.duration_s){stop();runStatus('Simulation completed.');controls();return;}
      frame=requestAnimationFrame(tick);
    };
    const play=()=>{if(!result||clock>=result.duration_s)return;stop();playing=true;lastTick=0;runStatus('Playing simulation...');controls();frame=requestAnimationFrame(tick);};
    const invalidate=()=>{
      stop();++token;busy=false;result=null;commands=[];runScenario=null;clock=0;lastIndex=-2;$('sim-seek').max=1;$('sim-end').textContent='—';$('sim-current').textContent='Prospective fault current: —';$('sim-warnings').textContent='';runStatus(prepared?'Ready. Select a fault and start.':'');render();controls();
    };
    const scenario=()=>({location_id:$('sim-location').value,fault_type:$('sim-kind').value,resistance_ohm:Number($('sim-rf').value),nature:$('sim-nature').value});
    const applyResult=r=>{
      result=r;clock=Math.min(clock,r.duration_s);lastIndex=-2;$('sim-seek').max=Math.max(0,r.duration_s);$('sim-end').textContent=fmt(r.duration_s,3)+' s';
      $('sim-current').textContent='Prospective fault current: '+fmt(r.fault.phase_a)+' A · Residual: '+fmt(r.fault.residual_a)+' A';
      $('sim-warnings').textContent=r.warnings.join(' ');render();
    };
    const load=async raw=>{
      invalidate();prepared=null;loading=true;const id=++token;controls();setStatus('Validating uploaded settings...');
      try{
        const p=await post('/api/simulation/prepare',{settings:raw});
        if(id!==token)return;
        prepared=p;$('sim-location').replaceChildren(...p.locations.map(l=>{const e=document.createElement('option');e.value=l.id;e.textContent=l.id+' — '+l.label;return e;}));
        const f=p.settings.fault;$('sim-location').value=f.location_id;$('sim-kind').value=f.fault_type;$('sim-rf').value=f.resistance_ohm;$('sim-nature').value='transient';$('sim-preset').value='';
        setStatus('Uploaded settings loaded · Student 20232437 · '+p.topology.recloser_after_bus+' · '+p.settings.recloser_config.max_trips+' trips','success');
        loading=false;invalidate();
      }catch(e){if(id===token){loading=false;setStatus(e.message,'error');$('sim-diagram').textContent='Upload a valid settings file in Tab 5.';controls();}}
    };
    $('sim-start').addEventListener('click',async()=>{
      if(!prepared||busy||!$('sim-rf').reportValidity()||!$('sim-location').value)return;
      stop();busy=true;result=null;clock=0;lastIndex=-2;commands=[];runScenario=scenario();const id=++token;controls();runStatus('Calculating event timeline...');
      try{const r=await post('/api/simulation/run',{settings:prepared.settings,scenario:runScenario,commands});if(id===token){busy=false;applyResult(r);if(r.duration_s>0)play();else {runStatus('Simulation completed.');controls();}}}
      catch(e){if(id===token){busy=false;runStatus(e.message);controls();}}
    });
    const operate=async action=>{
      if(!result||busy)return;
      const wasPlaying=playing;stop();busy=true;const id=++token;controls();
      const next=[...commands.filter(c=>c.time_s<=clock+1e-8),{time_s:Math.round(clock*1e9)/1e9,action,origin:$('sim-origin').value}];
      try{
        const r=await post('/api/simulation/run',{settings:prepared.settings,scenario:runScenario,commands:next});
        if(id===token){commands=next;busy=false;applyResult(r);runStatus('Operator command applied.');if(wasPlaying&&clock<r.duration_s)play();else controls();}
      }catch(e){if(id===token){busy=false;runStatus(e.message);controls();}}
    };
    document.querySelectorAll('[data-sim-command]').forEach(el=>el.addEventListener('click',()=>operate(el.dataset.simCommand)));
    $('sim-hlt').addEventListener('click',()=>operate(getState().hot_line_tag?'hlt_off':'hlt_on'));
    $('sim-pause').addEventListener('click',()=>{if(playing){stop();runStatus('Paused.');controls();}else play();});
    $('sim-step').addEventListener('click',()=>{if(!result)return;stop();clock=result.events.find(e=>e.time_s>clock+1e-8)?.time_s??result.duration_s;render();controls();runStatus(clock>=result.duration_s?'Simulation completed.':'Paused at next event.');});
    $('sim-seek').addEventListener('input',()=>{if(result){stop();clock=Number($('sim-seek').value);render();controls();runStatus('Timeline selected.');}});
    $('sim-reset').addEventListener('click',invalidate);
    $('sim-preset').addEventListener('change',()=>{const p=presets[$('sim-preset').value];if(p&&prepared){$('sim-location').value=p[0];$('sim-kind').value=p[1];$('sim-rf').value=p[2];$('sim-nature').value=p[3];}invalidate();});
    for(const id of ['sim-location','sim-kind','sim-rf','sim-nature'])$(id).addEventListener('change',()=>{$('sim-preset').value='';invalidate();});
    $('sim-export').addEventListener('click',()=>{if(!result)return;const rows=[['Time (ms)','Device','Type','Event'],...result.events.map(e=>[e.time_ms,e.device,e.type,e.message])];const csv=rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='event_log_20232437.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});
    window.addEventListener('settings:uploaded',e=>load(e.detail));
    let saved=window.uploadedSettings;try{saved=saved||JSON.parse(localStorage.getItem(key));}catch(_){}
    if(saved)load(saved);else {renderDevices(baseState());controls();}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
