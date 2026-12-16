(() => {
  const init = async () => {
    const $ = id => document.getElementById(id);
    const form = $('feeder-form');
    if (!form) return;
    const endpoint = '/api/network/feeder';
    const keys = ['r1','x1','r2','x2','r0','x0'];
    const presets = {'ACSR-95':[.32,.35,.32,.35,.65,1.15], 'ACSR-70':[.45,.36,.45,.36,.78,1.2]};
    let defaults, applied, selected, dirty = false, revision = 0;
    const fmt = (x,n=2) => Number(x).toFixed(n);
    const status = (m,k='') => { $('fd-status').textContent=m; $('fd-status').dataset.kind=k; };
    const table = (id,rows) => { $(id).replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');row.forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td);});return tr;})); };
    const num = (id,min=0,max=null) => `<input id="${id}" type="number" min="${min}" ${max===null?'':`max="${max}"`} step="any" required aria-label="${id}">`;
    const sel = (id,opts) => `<select id="${id}" aria-label="${id}">${opts.map(v=>`<option>${v}</option>`).join('')}</select>`;
    $('fd-segments').innerHTML = Array.from({length:4},(_,i)=>`<tr><td>L${i+1}</td><td>${num(`fd-l${i}`,0.000001)}</td><td>${sel(`fd-c${i}`,['ACSR-95','ACSR-70','Custom'])}</td>${keys.map(k=>`<td>${num(`fd-${k}-${i}`)}</td>`).join('')}</tr>`).join('');
    $('fd-loads').innerHTML = Array.from({length:3},(_,i)=>`<tr><td>T${i+1}</td><td>${sel(`fd-b${i}`,['B1','B2','B3','B4'])}</td><td>${num(`fd-kva${i}`,0.000001)}</td><td>${num(`fd-loading${i}`,0,100)}</td><td>${num(`fd-pf${i}`,0.000001,1)}</td><td>${sel(`fd-fuse${i}`,['K','T'])}</td><td>${num(`fd-rating${i}`,0.000001)}</td></tr>`).join('');
    const n = id => $(id).valueAsNumber;
    const collect = () => ({recloser_after_bus:$('fd-ar').value,segments:Array.from({length:4},(_,i)=>({id:`L${i+1}`,length_km:n(`fd-l${i}`),conductor:$(`fd-c${i}`).value,...Object.fromEntries(keys.map(k=>[k,n(`fd-${k}-${i}`)]))})),loads:Array.from({length:3},(_,i)=>({id:`T${i+1}`,bus:$(`fd-b${i}`).value,rated_kva:n(`fd-kva${i}`),loading_percent:n(`fd-loading${i}`),power_factor:n(`fd-pf${i}`),fuse_type:$(`fd-fuse${i}`).value,fuse_rating_a:n(`fd-rating${i}`)}))});
    const locations = () => {
      const b=$('fd-ar').value, old=$('fd-location').value;
      const opts=[['F0','Feeder head'],['F1','B1 main line'],['F2',`${b} before AR`],['F3',`${b} after AR`],...(b==='B2'?[]:[['FB2','B2 main line']]),['F4','B3 main line'],['F5','B4 main line'],...Array.from({length:3},(_,i)=>[`FT${i+1}`,`After FCO-${i+1} (${ $(`fd-b${i}`).value })`])];
      $('fd-location').replaceChildren(...opts.map(([v,t])=>new Option(`${v} – ${t}`,v)));
      $('fd-location').value=opts.some(([v])=>v===old)?old:'F3';
    };
    const fill=(c,f)=>{ $('fd-ar').value=c.recloser_after_bus; c.segments.forEach((s,i)=>{ $(`fd-l${i}`).value=s.length_km;$(`fd-c${i}`).value=s.conductor;keys.forEach(k=>$(`fd-${k}-${i}`).value=s[k]); });c.loads.forEach((t,i)=>{for(const [k,v] of Object.entries({b:t.bus,kva:t.rated_kva,loading:t.loading_percent,pf:t.power_factor,fuse:t.fuse_type,rating:t.fuse_rating_a})) $(`fd-${k}${i}`).value=v;});locations();$('fd-location').value=f.location_id;$('fd-type').value=f.fault_type;$('fd-rf').value=f.resistance_ohm; };
    const readFault=()=>({location_id:$('fd-location').value,fault_type:$('fd-type').value,resistance_ohm:n('fd-rf')});
    const diagram=c=>{const pos=i=>100+i*155;const ar=pos(Number(c.recloser_after_bus[1]))-24;const rows=c.loads.map((t,i)=>{const x=pos(Number(t.bus[1]));const y=150+i*49;return `<path d="M${x} 72 V${y} H${x+14}"/><rect x="${x+14}" y="${y-10}" width="20" height="20"/><path d="M${x+14} ${y+10} l20 -20 M${x+34} ${y} h9"/><text x="${x+47}" y="${y+4}" stroke="none" fill="currentColor" font-size="12">T${i+1}: ${t.rated_kva} kVA / ${t.fuse_rating_a}${t.fuse_type}</text>`;}).join('');$('fd-diagram').innerHTML=`<svg viewBox="0 0 950 290" xmlns="http://www.w3.org/2000/svg"><g stroke="currentColor" stroke-width="1.7" fill="none"><path d="M30 72 H${pos(4)}"/><rect x="38" y="59" width="36" height="26" fill="white"/><rect x="${ar-18}" y="57" width="36" height="30" rx="3" fill="#dbeafe" stroke="#2563eb"/>${rows}</g><g fill="currentColor" font-size="12" text-anchor="middle"><text x="56" y="76">CB</text><text x="${ar}" y="76">AR</text>${Array.from({length:5},(_,i)=>`<circle cx="${pos(i)}" cy="72" r="4"/><text x="${pos(i)}" y="99">B${i}</text>`).join('')}${c.segments.map((s,i)=>`<text x="${(pos(i)+pos(i+1))/2}" y="45">L${i+1}: ${s.length_km} km</text>`).join('')}</g></svg>`;};
    const chart=rows=>{const max=Math.max(...rows.flatMap(b=>Object.values(b.faults_a))), distance=rows[rows.length-1].distance_km;const x=d=>60+650*d/distance,y=i=>205-170*i/max;const lines=[['3P','#2563eb'],['2P','#d97706'],['1P-G','#0d9488']];$('fd-chart').innerHTML=`<svg viewBox="0 0 760 280" xmlns="http://www.w3.org/2000/svg"><g font-size="11" fill="currentColor">${Array.from({length:5},(_,i)=>{let v=max*i/4;return `<path d="M60 ${y(v)} H710" stroke="#dce3eb"/><text x="52" y="${y(v)+4}" text-anchor="end">${fmt(v,0)}</text>`;}).join('')}${rows.map(b=>`<text x="${x(b.distance_km)}" y="222" text-anchor="middle">${b.bus}</text><text x="${x(b.distance_km)}" y="238" text-anchor="middle">${fmt(b.distance_km,1)}</text>`).join('')}<path d="M60 35 V205 H710" stroke="currentColor" fill="none"/>${lines.map(([k,c],i)=>`<polyline points="${rows.map(b=>`${x(b.distance_km)},${y(b.faults_a[k])}`).join(' ')}" stroke="${c}" stroke-width="2.5" fill="none"/>${rows.map(b=>`<circle cx="${x(b.distance_km)}" cy="${y(b.faults_a[k])}" r="3" fill="${c}"/>`).join('')}<text x="${200+i*160}" y="20" fill="${c}">${k}</text>`).join('')}<text x="385" y="263" text-anchor="middle">Distance (km)</text><text transform="translate(15 120) rotate(-90)" text-anchor="middle">Fault current (A)</text></g></svg>`;};
    const zstr=z=>`${fmt(z.r_ohm,4)} + j${fmt(z.x_ohm,4)}`;
    const show=r=>{const f=r.selected_fault,s=r.summary;applied=r.config;selected=r.fault_config;
      $('fd-fault-label').textContent=`${f.location.id} – ${f.location.label} | ${f.fault_type} | Rf = ${f.resistance_ohm} Ω`;
      $('fd-fault-current').textContent=fmt(f.fault_current_a/1000,3)+' kA';$('fd-residual').textContent=fmt(f.residual_current_a/1000,3)+' kA';$('fd-distance').textContent=fmt(f.location.distance_km)+' km';
      table('fd-phase-results',[...Object.entries(f.phase_currents_a),...Object.entries(f.sequence_currents_a)].map(([k,v])=>[k,fmt(v)]));
      table('fd-device-results',Object.entries(f.device_currents_a).map(([k,v])=>[k,fmt(v.phase_a),fmt(v.residual_a)]));
      $('fd-cb-load').textContent=fmt(s.feeder_load_a)+' A';$('fd-ar-load').textContent=fmt(s.recloser_load_a)+' A';$('fd-length').textContent=fmt(s.total_length_km)+' km';$('fd-load-summary').textContent=`Operating load: ${fmt(s.operating_kva)} kVA | ${fmt(s.active_kw)} kW | ${fmt(s.reactive_kvar)} kvar`;
      table('fd-load-results',r.load_results.map(t=>[t.id,t.bus,fmt(t.operating_kva),fmt(t.rated_current_a),fmt(t.load_current_a),`${t.fuse_rating_a}${t.fuse_type}`]));
      table('fd-impedance-results',r.bus_results.map(b=>[b.bus,fmt(b.distance_km),...['z1','z2','z0'].map(k=>zstr(b.impedances[k]))]));
      table('fd-fault-results',r.fault_cases.map(b=>[`${b.id} – ${b.label}`,fmt(b.distance_km),...['3P','2P','1P-G'].map(k=>fmt(b.faults_a[k])),b.devices.join(' → ')]));
      diagram(r.config);chart(r.bus_results);$('fd-results').hidden=false;window.feederState=r;
      try{localStorage.setItem('ar-network-feeder-v1',JSON.stringify({config:applied,fault:selected}));}catch(_){}
      window.dispatchEvent(new CustomEvent('feeder:updated',{detail:r}));status(dirty?'Applied network updated; unsaved feeder edits remain.':'Calculation completed. Feeder parameters applied.','success');
    };
    const calculate=async(c,f)=>{const source=window.networkState;if(!source){status('Apply a valid configuration in Tab 2 first.','error');return;}const token=++revision;status('Calculating...');try{const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source_config:source.config,feeder_config:c,fault:f})});if(!res.headers.get('content-type')?.includes('application/json'))throw new Error(`Feeder API returned HTTP ${res.status}. Check app.py registration.`);const r=await res.json();if(!res.ok)throw new Error(r.error||`HTTP ${res.status}`);if(token===revision)show(r);}catch(e){if(token===revision){status(e.message,'error');$('fd-results').hidden=true;window.feederState=null;}}};
    form.addEventListener('input',e=>{dirty=true;status('Unsaved changes. Calculate & Apply to update.');});
    $('fd-ar').addEventListener('change',locations);
    for(let i=0;i<3;i++)$(`fd-b${i}`).addEventListener('change',locations);
    for(let i=0;i<4;i++)$(`fd-c${i}`).addEventListener('change',()=>{const p=presets[$(`fd-c${i}`).value];if(p)keys.forEach((k,j)=>$(`fd-${k}-${i}`).value=p[j]);});
    form.addEventListener('submit',e=>{e.preventDefault();if(form.reportValidity()){dirty=false;calculate(collect(),readFault());}});
    $('fd-reset').addEventListener('click',()=>{if(defaults){dirty=false;fill(defaults.config,defaults.fault_config);calculate(defaults.config,defaults.fault_config);}});
    window.addEventListener('network:updated',()=>{if(applied&&selected)calculate(applied,selected);});
    try{const res=await fetch(endpoint);if(!res.ok)throw new Error(`Feeder API returned HTTP ${res.status}`);defaults=await res.json();let saved;try{saved=JSON.parse(localStorage.getItem('ar-network-feeder-v1'));}catch(_){};applied=saved?.config||defaults.config;selected=saved?.fault||defaults.fault_config;try{fill(applied,selected);}catch(_){applied=defaults.config;selected=defaults.fault_config;fill(applied,selected);}if(window.networkState)calculate(applied,selected);else status('Waiting for Tab 2 source parameters. Apply Tab 2 first if needed.');}catch(e){status(e.message,'error');}
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
