(() => {
  const init = async () => {
    const $ = id => document.getElementById(id);
    const form = $('ar-form');
    if (!form) return;
    const endpoint = '/api/protection/recloser';
    const storageKey = 'ar-protection-recloser-v1', snapshotKey = 'ar-simulation-settings-v1';
    const names = ['50P','51P','50N','51N','SEF'], groups = ['Fast','Slow'];
    const fmt = (v,n=3) => v == null ? '—' : Number(v).toFixed(n);
    const n = id => $(id).valueAsNumber;
    let defaults, applied, revision = 0, dirty = false, pending = false;
    const status = (msg,kind='') => {$('ar-status').textContent=msg;$('ar-status').dataset.kind=kind;};
    const transferStatus = (msg,kind='')=>{$('ar-transfer-status').textContent=msg;$('ar-transfer-status').dataset.kind=kind;};
    const table = (id,rows) => {$(id).replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');row.forEach(v=>{const td=document.createElement('td');td.textContent=v;if(['PASS','FAIL','N/A'].includes(v))td.dataset.status=v;tr.append(td);});return tr;}));};
    const idFor = (g,k,field) => 'ar-'+g.toLowerCase()+'-'+k+'-'+field;
    groups.forEach(g=>{
      $('ar-'+g.toLowerCase()).innerHTML=names.map(k=>{
        const id=field=>idFor(g,k,field);
        const curves=k.startsWith('50')||k==='SEF'?['DT']:['DT','SI','VI','EI'];
        return `<tr><td>${k}</td><td><input type="checkbox" id="${id('enabled')}" aria-label="${g} ${k} enabled"></td><td><input type="number" id="${id('pickup')}" min="0.001" step="any" required aria-label="${g} ${k} pickup"></td><td><select id="${id('curve')}" aria-label="${g} ${k} curve">${curves.map(c=>`<option>${c}</option>`).join('')}</select></td><td><input type="number" id="${id('tms')}" min="0.001" step="any" required aria-label="${g} ${k} TMS"></td><td><input type="number" id="${id('delay')}" min="0" step="any" required aria-label="${g} ${k} delay"></td></tr>`;
      }).join('');
    });
    $('ar-shots').innerHTML=[1,2,3,4].map(i=>`<tr><td>Trip ${i}</td><td><select id="ar-profile-${i}" aria-label="Trip ${i} profile"><option>Fast</option><option>Slow</option></select></td><td>${i===4?'—':`<input type="number" id="ar-dead-${i}" min="0.001" step="any" required aria-label="Dead time after trip ${i}">`}</td></tr>`).join('');
    $('ar-matrix').innerHTML=names.map(k=>`<tr><td>${k}</td><td><input type="checkbox" id="ar-init-${k}" aria-label="Allow ${k} to initiate reclosing"></td></tr>`).join('');
    const syncCurve=(g,k)=>{const dt=$(idFor(g,k,'curve')).value==='DT';$(idFor(g,k,'tms')).disabled=dt;$(idFor(g,k,'delay')).disabled=!dt;};
    const syncSequence=()=>{const max=Number($('ar-max').value);for(let i=1;i<=4;i++){$('ar-profile-'+i).disabled=i>max;if(i<4)$('ar-dead-'+i).disabled=i>=max;}};
    const fill=c=>{
      $('ar-opening').value=c.opening_ms;$('ar-max').value=c.max_trips;$('ar-reset-time').value=c.reset_time_s;$('ar-enabled').checked=c.ar_enabled;
      c.shot_profiles.forEach((v,i)=>$('ar-profile-'+(i+1)).value=v);
      c.dead_times_s.forEach((v,i)=>$('ar-dead-'+(i+1)).value=v);syncSequence();
      groups.forEach(g=>names.forEach(k=>{const e=c.groups[g][k],id=f=>idFor(g,k,f);$(id('enabled')).checked=e.enabled;$(id('pickup')).value=e.pickup_a;$(id('curve')).value=e.curve;$(id('tms')).value=e.tms;$(id('delay')).value=e.delay_s;syncCurve(g,k);}));
      names.forEach(k=>$('ar-init-'+k).checked=c.ar_initiation[k]);
      $('ar-hcl').checked=c.hcl_enabled;$('ar-hcl-pickup').value=c.hcl_pickup_a;$('ar-hcl-shot').value=c.hcl_shot;
      $('ar-hlt').checked=c.hot_line_tag;$('ar-work').checked=c.work_tag;$('ar-close').checked=c.close_permitted;
    };
    const collect=()=>({
      opening_ms:n('ar-opening'),max_trips:Number($('ar-max').value),reset_time_s:n('ar-reset-time'),ar_enabled:$('ar-enabled').checked,
      shot_profiles:[1,2,3,4].map(i=>$('ar-profile-'+i).value),dead_times_s:[1,2,3].map(i=>n('ar-dead-'+i)),
      groups:Object.fromEntries(groups.map(g=>[g,Object.fromEntries(names.map(k=>[k,{
        enabled:$(idFor(g,k,'enabled')).checked,pickup_a:n(idFor(g,k,'pickup')),curve:$(idFor(g,k,'curve')).value,tms:n(idFor(g,k,'tms')),delay_s:n(idFor(g,k,'delay'))
      }]))])),
      ar_initiation:Object.fromEntries(names.map(k=>[k,$('ar-init-'+k).checked])),
      hcl_enabled:$('ar-hcl').checked,hcl_pickup_a:n('ar-hcl-pickup'),hcl_shot:Number($('ar-hcl-shot').value),
      hot_line_tag:$('ar-hlt').checked,work_tag:$('ar-work').checked,close_permitted:$('ar-close').checked
    });
    const drawSequence=c=>{
      const el=$('ar-sequence-view');el.replaceChildren();
      for(let i=0;i<c.max_trips;i++){
        const box=document.createElement('div');box.className='ar-shot';box.dataset.profile=c.shot_profiles[i];
        const title=document.createElement('strong');title.textContent='Trip '+(i+1);box.append(title,document.createTextNode(c.shot_profiles[i]));el.append(box);
        if(i<c.max_trips-1){const gap=document.createElement('span');gap.className='ar-gap';gap.textContent='→ '+c.dead_times_s[i]+' s →';el.append(gap);}
      }
      const lock=document.createElement('span');lock.className='ar-gap';lock.textContent='→ Lockout if fault persists';el.append(lock);
      $('ar-applied-summary').textContent=`AR ${c.ar_enabled?'enabled':'disabled'} | Up to ${c.max_trips-1} configured recloses | Reset ${c.reset_time_s} s | HCL ${c.hcl_enabled?'enabled':'disabled'}`;
    };
    const show=r=>{
      applied=r.config;window.recloserState=r;
      try{localStorage.setItem(storageKey,JSON.stringify(applied));}catch(_){}
      drawSequence(applied);
      const f=r.selected_fault,s=r.network_summary;
      $('ar-assessment-panel').hidden=!f;$('ar-fault-panel').hidden=!f;
      if(f){
        $('ar-load').textContent=fmt(s.load_a,2)+' A';$('ar-maxfault').textContent=fmt(s.max_3p_a,2)+' A';$('ar-min-earth').textContent=fmt(s.min_earth_a,2)+' A';
        table('ar-assessment',r.assessment.map(a=>[a.check,a.status]));
        $('ar-fault-label').textContent=`${f.id} – ${f.label} | ${f.fault_type} | Rf = ${f.resistance_ohm} Ω`;
        $('ar-phase').textContent=fmt(f.phase_a,2)+' A';$('ar-residual').textContent=fmt(f.residual_a,2)+' A';$('ar-location').textContent=f.downstream?'Downstream':'Upstream';
        table('ar-response',groups.flatMap(g=>r.profile_responses[g].elements.map(e=>[g,e.function,fmt(e.multiple,2),e.status,fmt(e.operate_s),fmt(e.clearing_s)])));
        table('ar-preview',r.sequence_preview.map(p=>[p.shot,p.profile,p.trip_function||'No trip',fmt(p.clearing_s),fmt(p.dead_time_s),p.decision]));
      }
      $('ar-results').hidden=false;window.dispatchEvent(new CustomEvent('recloser:updated',{detail:r}));
      status((f?'Recloser settings applied.':'Settings applied. Apply Tab 3 for fault response.')+(dirty?' Unsaved recloser edits remain.':''),'success');
      if(window.uploadedSettings)transferStatus('Uploaded snapshot is separate from live edits. Upload again to refresh it.');
    };
    const post=async(url,p)=>{
      const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
      if(!res.headers.get('content-type')?.includes('application/json'))throw new Error(`API returned HTTP ${res.status}. Check app.py registration.`);
      const r=await res.json();if(!res.ok)throw new Error(r.error||'Invalid configuration.');return r;
    };
    const calculate=async(c)=>{
      const token=++revision,f=window.feederState;pending=true;status('Calculating...');
      try{const r=await post(endpoint,{recloser_config:c,...(f?{source_config:f.source_config,feeder_config:f.config,fault:f.fault_config}:{})});if(token===revision)show(r);}
      catch(err){if(token===revision)status(err.message+' Last applied settings are unchanged.','error');}
      finally{if(token===revision)pending=false;}
    };
    const snapshot=async()=>{
      const f=window.feederState,relay=window.relayState;
      if(!f||!relay||!applied||pending)throw new Error('Apply valid settings in Tabs 2–5 before transferring.');
      if(dirty)throw new Error('Apply the edited recloser settings first.');
      return post('/api/protection/settings',{schema:'hust-ar-settings-v1',student_id:'20232437',source_config:f.source_config,feeder_config:f.config,fault:f.fault_config,relay_config:relay.config,recloser_config:applied});
    };
    const storeSnapshot=s=>{localStorage.setItem(snapshotKey,JSON.stringify(s));window.uploadedSettings=s;window.dispatchEvent(new CustomEvent('settings:uploaded',{detail:s}));};
    const download=s=>{const url=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='settings_20232437.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
    const transfer=async(upload)=>{try{const s=await snapshot();if(upload)storeSnapshot(s);download(s);transferStatus(upload?'Settings uploaded to the simulator snapshot and exported.':'Applied settings exported.','success');}catch(e){transferStatus(e.message,'error');}};
    $('ar-upload').addEventListener('click',()=>transfer(true));
    $('ar-export').addEventListener('click',()=>transfer(false));
    $('ar-import').addEventListener('click',()=>$('ar-file').click());
    $('ar-file').addEventListener('change',async()=>{
      const file=$('ar-file').files[0];$('ar-file').value='';if(!file)return;
      try{
        if(file.size>1000000)throw new Error('Settings file is too large.');
        const s=await post('/api/protection/settings',JSON.parse(await file.text()));
        if(!window.confirm('Restore all applied settings in Tabs 2–5? Unsaved changes will be discarded.'))return;
        const updates={'ar-network-source-v1':s.source_config,'ar-network-feeder-v1':{config:s.feeder_config,fault:s.fault},'ar-protection-relay-v1':s.relay_config,[storageKey]:s.recloser_config};
        for(const [key,value] of Object.entries(updates))localStorage.setItem(key,JSON.stringify(value));
        storeSnapshot(s);window.location.reload();
      }catch(e){transferStatus(e.message,'error');}
    });
    form.addEventListener('input',()=>{dirty=true;status('Unsaved changes. Calculate & Apply to update.');});
    groups.forEach(g=>names.forEach(k=>$(idFor(g,k,'curve')).addEventListener('change',()=>syncCurve(g,k))));
    $('ar-max').addEventListener('change',syncSequence);
    form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity()){dirty=false;calculate(collect());}});
    $('ar-reset').addEventListener('click',()=>{if(defaults){dirty=false;fill(defaults);calculate(defaults);}});
    window.addEventListener('feeder:updated',()=>{if(applied)calculate(applied);});
    window.addEventListener('relay:updated',()=>{if(window.uploadedSettings)transferStatus('Relay updated. Upload again to refresh the simulation snapshot.');});
    try{
      try{window.uploadedSettings=JSON.parse(localStorage.getItem(snapshotKey));}catch(_){}
      const res=await fetch(endpoint);if(!res.ok)throw new Error(`Recloser API returned HTTP ${res.status}. Check app.py registration.`);
      defaults=(await res.json()).config;let saved;try{saved=JSON.parse(localStorage.getItem(storageKey));}catch(_){}
      applied=saved||defaults;try{fill(applied);}catch(_){applied=defaults;fill(defaults);}await calculate(applied);
    }catch(e){status(e.message,'error');}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
