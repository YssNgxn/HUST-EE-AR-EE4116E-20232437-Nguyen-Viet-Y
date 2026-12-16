(() => {
  const init = async () => {
    const $ = id => document.getElementById(id);
    const form = $('relay-form');
    if (!form) return;
    const endpoint = '/api/protection/relay', storageKey = 'ar-protection-relay-v1';
    const names = ['50P','51P','50N','51N'];
    const fmt = (v,n=3) => v == null ? '—' : Number(v).toFixed(n);
    let defaults, applied, revision = 0, dirty = false;
    const status = (msg,kind='') => { $('rl-status').textContent=msg; $('rl-status').dataset.kind=kind; };
    const table = (id,rows) => { $(id).replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');row.forEach(v=>{const td=document.createElement('td');td.textContent=v;if(['PASS','FAIL','N/A'].includes(v))td.dataset.status=v;tr.append(td);});return tr;})); };
    $('rl-elements').innerHTML=names.map(k=>`<tr><td>${k}</td><td><input type="checkbox" id="rl-${k}-enabled" aria-label="Enable ${k}"></td><td><input type="number" id="rl-${k}-pickup" min="0.001" step="any" required aria-label="${k} pickup"></td><td><select id="rl-${k}-curve" aria-label="${k} curve">${(k.startsWith('50')?['DT']:['SI','VI','EI','DT']).map(v=>`<option>${v}</option>`).join('')}</select></td><td><input type="number" id="rl-${k}-tms" min="0.001" step="any" required aria-label="${k} TMS"></td><td><input type="number" id="rl-${k}-delay" min="0" step="any" required aria-label="${k} delay"></td></tr>`).join('');
    const n=id=>$(id).valueAsNumber;
    const sync=k=>{const dt=$(`rl-${k}-curve`).value==='DT';$(`rl-${k}-tms`).disabled=dt;$(`rl-${k}-delay`).disabled=!dt;};
    const fill=c=>{ $('rl-ct-primary').value=c.ct_primary_a;$('rl-ct-secondary').value=c.ct_secondary_a;$('rl-opening').value=c.breaker_opening_ms;$('rl-cti').value=c.coordination_interval_s;names.forEach(k=>{const e=c.elements[k];$(`rl-${k}-enabled`).checked=e.enabled;$(`rl-${k}-pickup`).value=e.pickup_a;$(`rl-${k}-curve`).value=e.curve;$(`rl-${k}-tms`).value=e.tms;$(`rl-${k}-delay`).value=e.delay_s;sync(k);}); };
    const collect=()=>({ct_primary_a:n('rl-ct-primary'),ct_secondary_a:n('rl-ct-secondary'),breaker_opening_ms:n('rl-opening'),coordination_interval_s:n('rl-cti'),elements:Object.fromEntries(names.map(k=>[k,{enabled:$(`rl-${k}-enabled`).checked,pickup_a:n(`rl-${k}-pickup`),curve:$(`rl-${k}-curve`).value,tms:$(`rl-${k}-tms`).disabled?(applied?.elements[k].tms||1):n(`rl-${k}-tms`),delay_s:$(`rl-${k}-delay`).disabled?(applied?.elements[k].delay_s??0.05):n(`rl-${k}-delay`)}]))});
    const show=r=>{
      applied=r.config;window.relayState=r;
      try{localStorage.setItem(storageKey,JSON.stringify(applied));}catch(_){}
      table('rl-applied',names.map(k=>[k,fmt(applied.elements[k].pickup_a),fmt(r.pickups_secondary_a[k]),applied.elements[k].curve,applied.elements[k].enabled?'Yes':'No']));
      const f=r.selected_fault, e=r.fault_evaluation, s=r.network_summary;
      ['rl-network','rl-fault-panel','rl-cases-panel'].forEach(id=>$(id).hidden=!f);
      if(f){$('rl-load').textContent=fmt(s.load_a,2)+' A';$('rl-min-phase').textContent=fmt(s.min_2p_a,2)+' A';$('rl-min-earth').textContent=fmt(s.min_earth_a,2)+' A';$('rl-max-down').textContent=`Maximum downstream bolted 3P: ${fmt(s.max_downstream_3p_a,2)} A`;table('rl-assessment',r.assessment.map(a=>[a.check,a.status]));
        $('rl-fault-label').textContent=`${f.id} – ${f.label} | ${f.fault_type} | Rf = ${f.resistance_ohm} Ω`;
        $('rl-phase').textContent=fmt(f.phase_a,2)+' A';$('rl-residual').textContent=fmt(f.residual_a,2)+' A';$('rl-trip').textContent=e.trip_function||'No trip';
        table('rl-response',e.elements.map(a=>[a.function,fmt(a.multiple,2),a.status,fmt(a.operate_s),fmt(a.clearing_s)]));
        $('rl-clearing').textContent=e.trip?`Earliest relay operation: ${fmt(e.operate_s)} s | CB clearing: ${fmt(e.clearing_s)} s`:'No enabled element operates for the selected fault.';
        table('rl-cases',r.fault_cases.map(a=>[a.id,a.fault_type,fmt(a.phase_a,2),fmt(a.residual_a,2),a.trip_function||'No trip',fmt(a.clearing_s)]));}
      $('rl-results').hidden=false;window.dispatchEvent(new CustomEvent('relay:updated',{detail:r}));
      status((f?'Relay settings applied.':'Relay settings applied. Apply Tab 3 to evaluate fault response.')+(dirty?' Unsaved relay edits remain.':''),'success');
    };
    const calculate=async c=>{const token=++revision;const f=window.feederState;status('Calculating...');try{const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({relay_config:c,...(f?{source_config:f.source_config,feeder_config:f.config,fault:f.fault_config}:{})})});if(!res.headers.get('content-type')?.includes('application/json'))throw new Error(`Relay API returned HTTP ${res.status}. Check app.py registration.`);const r=await res.json();if(!res.ok)throw new Error(r.error||`HTTP ${res.status}`);if(token===revision)show(r);}catch(err){if(token===revision)status(err.message+' Last applied settings are unchanged.','error');}};
    form.addEventListener('input',()=>{dirty=true;status('Unsaved changes. Calculate & Apply to update.');});
    names.forEach(k=>$(`rl-${k}-curve`).addEventListener('change',()=>sync(k)));
    form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity()){dirty=false;calculate(collect());}});
    $('rl-reset').addEventListener('click',()=>{if(defaults){dirty=false;fill(defaults);calculate(defaults);}});
    window.addEventListener('feeder:updated',()=>{if(applied)calculate(applied);});
    try{const res=await fetch(endpoint);if(!res.ok)throw new Error(`Relay API returned HTTP ${res.status}. Check app.py registration.`);defaults=(await res.json()).config;let saved;try{saved=JSON.parse(localStorage.getItem(storageKey));}catch(_){};applied=saved||defaults;try{fill(applied);}catch(_){applied=defaults;fill(defaults);}await calculate(applied);}catch(e){status(e.message,'error');}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
