(() => {
  const init=()=>{
    const $=id=>document.getElementById(id),form=$('coord-form');
    if(!form)return;
    const endpoint='/api/protection/coordination';
    let result=null,rev=0,timer=null,locationSource=null,visible=new Set(),known=new Set();
    const status=(msg,kind='')=>{$('coord-status').textContent=msg;$('coord-status').dataset.kind=kind;};
    const fmt=(v,n=3)=>v==null?'—':Number(v).toFixed(n);
    const statuses=['MODEL PASS','MODEL FAIL','EST. PASS','EST. FAIL','UNVERIFIED','NOT EVALUABLE','N/A'];
    const table=(id,rows)=>{$(id).replaceChildren(...rows.map(row=>{const tr=document.createElement('tr');row.forEach(v=>{const td=document.createElement('td');td.textContent=v;if(statuses.includes(v))td.dataset.status=v;tr.append(td);});return tr;}));};
    const ready=()=>Boolean(window.feederState&&window.relayState&&window.recloserState);
    const syncLocations=(force=false)=>{
      const f=window.feederState;
      if(!f)return;
      if(locationSource===f&&!force)return;
      locationSource=f;
      $('coord-location').replaceChildren(...f.fault_locations.map(l=>{const o=document.createElement('option');o.value=l.id;o.textContent=l.id+' — '+l.label;return o;}));
      $('coord-location').value=f.fault_config.location_id;$('coord-kind').value=f.fault_config.fault_type;$('coord-rf').value=f.fault_config.resistance_ohm;
    };
    const selected=()=>({location_id:$('coord-location').value,fault_type:$('coord-kind').value,resistance_ohm:$('coord-rf').valueAsNumber});
    const qualityLabel=v=>({
      no_fault_current:'No fault current',below_minimum_melting_current:'Below melting threshold',below_curve_range:'Below curve range',
      unsupported_rating:'Unsupported rating',graph_interpolation:'Graphical estimate',short_time_estimate:'Short-time estimate',
      model_adjustment:'Adjusted estimate',outside_curve_range:'Outside curve range'
    }[v]||v);
    const showLegend=()=>{
      const legend=$('coord-legend');legend.replaceChildren();
      for(const s of result.plot.series){
        if(!known.has(s.id)){known.add(s.id);visible.add(s.id);}
        const label=document.createElement('label'),cb=document.createElement('input'),swatch=document.createElement('span');
        cb.type='checkbox';cb.checked=visible.has(s.id);cb.addEventListener('change',()=>{if(cb.checked)visible.add(s.id);else visible.delete(s.id);draw();});
        swatch.className='coord-swatch';swatch.style.color=s.color;if(s.dash)swatch.style.borderTopStyle='dashed';
        label.append(cb,swatch,document.createTextNode(s.label));legend.append(label);
      }
    };
    const svgNS='http://www.w3.org/2000/svg';
    const node=(tag,attrs={},txt)=>{const el=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(txt!=null)el.textContent=txt;return el;};
    const draw=()=>{
      if(!result)return;
      const p=result.plot,basis=$('coord-basis').value,focus=$('coord-range').value==='focus';
      let low=p.current_min_a,high=p.current_max_a;
      if(focus&&p.fault_marker_a>0){low=Math.max(low,10**Math.floor(Math.log10(p.fault_marker_a)-.5));high=Math.min(high,10**Math.ceil(Math.log10(p.fault_marker_a)+.5));if(high<=low){low=p.current_min_a;high=p.current_max_a;}}
      const minTime=.001,maxTime=1000;
      const W=940,H=490,L=78,R=20,T=22,B=60,plotW=W-L-R,plotH=H-T-B;
      const log=Math.log10,x=i=>L+(log(i)-log(low))/(log(high)-log(low))*plotW,y=t=>T+(log(maxTime)-log(t))/(log(maxTime)-log(minTime))*plotH;
      const svg=node('svg',{viewBox:`0 0 ${W} ${H}`,role:'img','aria-label':'Logarithmic time-current protection coordination chart'});
      const clip=node('clipPath',{id:'coord-clip'});clip.append(node('rect',{x:L,y:T,width:plotW,height:plotH}));const defs=node('defs');defs.append(clip);svg.append(defs);
      svg.append(node('rect',{x:L,y:T,width:plotW,height:plotH,fill:'#f8fafc',stroke:'#cbd5e1'}));
      for(let pow=Math.floor(log(low));pow<=Math.ceil(log(high));pow++){
        for(let m=1;m<=9;m++){
          const v=m*10**pow;if(v<low||v>high)continue;
          svg.append(node('line',{x1:x(v),x2:x(v),y1:T,y2:H-B,stroke:m===1?'#cbd5e1':'#e7ecf2','stroke-width':m===1?1:.6}));
          if(m===1)svg.append(node('text',{x:x(v),y:H-B+18,'text-anchor':'middle','font-size':11,fill:'#475569'},v>=1000?(v/1000)+'k':String(v)));
        }
      }
      for(let pow=-3;pow<=3;pow++){
        for(let m=1;m<=9;m++){
          const v=m*10**pow;if(v>maxTime)continue;
          svg.append(node('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:m===1?'#cbd5e1':'#e7ecf2','stroke-width':m===1?1:.6}));
          if(m===1)svg.append(node('text',{x:L-9,y:y(v)+4,'text-anchor':'end','font-size':11,fill:'#475569'},String(v)));
        }
      }
      svg.append(node('text',{x:L+plotW/2,y:H-13,'text-anchor':'middle','font-size':13,fill:'#334155'},p.mode==='earth'?'Fault current (A) — phase = residual for 1P-G':'Primary phase current (A)'));
      svg.append(node('text',{x:19,y:T+plotH/2,transform:`rotate(-90 19 ${T+plotH/2})`,'text-anchor':'middle','font-size':13,fill:'#334155'},'Time (s)'));
      const curves=node('g',{'clip-path':'url(#coord-clip)'});
      for(const s of p.series){
        if(!visible.has(s.id))continue;
        let d='',started=false;
        for(const q of s.points){
          const t=s.type==='fuse'?q.time_s:q[basis];
          if(!Number.isFinite(t)||t<=0||!Number.isFinite(q.current_a)||q.current_a<=0){started=false;continue;}
          const px=x(q.current_a),py=y(t);
          if(!Number.isFinite(px)||!Number.isFinite(py)){started=false;continue;}
          d+=(started?'L':'M')+px.toFixed(2)+' '+py.toFixed(2)+' ';started=true;
        }
        if(d){
          const path=node('path',{d,fill:'none',stroke:s.color,'stroke-width':s.type==='relay'?2.6:1.9,'stroke-dasharray':s.dash||'none','stroke-linejoin':'round'});
          path.append(node('title',{},s.label));curves.append(path);
        }
      }
      const refs=p.reference_markers||[],showRefs=$('coord-show-references').checked;
      const refInfo=$('coord-reference');
      refInfo.replaceChildren();
      if(showRefs){
        refInfo.append(document.createTextNode('Bolted-fault current: '));
        refs.forEach((r,i)=>{
          const label=document.createElement('strong');
          label.style.color=r.color;
          label.textContent=r.label+' ('+r.id+'): '+fmt(r.current_a,1)+' A';
          if(i)refInfo.append(document.createTextNode(' | '));
          refInfo.append(label);
          if(r.current_a<=0||r.current_a<low||r.current_a>high)return;
          const px=x(r.current_a);
          const line=node('line',{x1:px,x2:px,y1:T,y2:H-B,stroke:r.color,'stroke-dasharray':'7 4','stroke-width':1.5,opacity:.85});
          line.append(node('title',{},r.label+' — '+fmt(r.current_a,1)+' A (bolted)'));
          curves.append(line);
          const tx=Math.min(Math.max(px,L+15),W-R-15),ty=T+42+i*17;
          curves.append(node('rect',{x:tx-13,y:ty-11,width:26,height:15,rx:3,fill:'#fff',stroke:r.color,'stroke-width':.7}));
          curves.append(node('text',{x:tx,y:ty,'text-anchor':'middle','font-size':10,'font-weight':600,fill:r.color},r.label));
        });
      }
      if(p.fault_marker_a>0&&p.fault_marker_a>=low&&p.fault_marker_a<=high){
        const px=x(p.fault_marker_a);curves.append(node('line',{x1:px,x2:px,y1:T,y2:H-B,stroke:'#111827','stroke-dasharray':'3 5','stroke-width':1.4}));
        const tx=Math.min(Math.max(px,L+52),W-R-52);svg.append(node('rect',{x:tx-49,y:T+4,width:98,height:20,rx:3,fill:'#111827'}));
        svg.append(node('text',{x:tx,y:T+18,'text-anchor':'middle','font-size':11,fill:'#fff'},fmt(p.fault_marker_a,1)+' A'));
        const sel=result.selected;
        for(const [id,response,col] of [['cb',sel.relay,'#b91c1c'],['fast',sel.recloser.Fast,'#2563eb'],['slow',sel.recloser.Slow,'#7c3aed']]){
          const time=response?.[basis];
          if(visible.has(id)&&time>0&&time>=minTime&&time<=maxTime)curves.append(node('circle',{cx:px,cy:y(time),r:4,fill:col,stroke:'#fff','stroke-width':1.2}));
        }
      }
      svg.append(curves);
      $('coord-chart').replaceChildren(svg);
      $('coord-plot-info').textContent=(p.mode==='earth'?'1P-G: phase and residual elements compete because the radial model has equal phase and residual fault magnitudes.':'3P / 2P: phase protection elements only.')+' Colored dashed lines mark zero-resistance reference faults when enabled; the black dotted line marks the selected fault. Dots indicate on-path relay/AR responses.';
      const warning=[];
      if(showRefs&&refs.some(r=>r.current_a<low||r.current_a>high))warning.push('Some reference currents are outside the displayed range. Choose Full range.');
      if(p.unsupported.length)warning.push('No supported curve for '+p.unsupported.join(', ')+'.');
      if(p.fault_marker_a>high||p.fault_marker_a<low)warning.push('Selected current is outside the displayed axis range.');
      if(result.selected.fuse&&[result.selected.fuse.minimum_melting.status,result.selected.fuse.total_clearing.status].includes('short_time_estimate'))warning.push('Selected fuse timing is outside the plotted data: table estimates are unverified.');
      $('coord-warning').textContent=warning.join(' ');$('coord-warning').hidden=!warning.length;
    };
    const showCases=()=>{
      if(!result)return;
      const kind=$('coord-filter').value;
      table('coord-cases',result.cases.filter(c=>kind==='all'||c.fault_type===kind).flatMap(c=>c.checks.map(r=>[c.id,c.fault_type,fmt(c.phase_a,2),r.check,fmt(r.margin_s),fmt(r.target_s),r.status])));
    };
    const show=r=>{
      result=r;window.coordinationState=r;
      const f=r.selected;
      $('coord-results').hidden=false;
      $('coord-fault-label').textContent=`${f.location.id} — ${f.location.label} | ${f.fault_type} | Rf = ${f.resistance_ohm} Ω | Path: ${f.location.devices.join(' → ')}`;
      $('coord-phase').textContent=fmt(f.phase_a,2)+' A';$('coord-earth').textContent=fmt(f.residual_a,2)+' A';$('coord-target').textContent=fmt(r.cti_target_s)+' s';
      const rows=[];
      const add=(label,res)=>rows.push(res?[label,res.trip_function||'No pickup',fmt(res.operate_s),fmt(res.clearing_s),res.trip?'Ideal relay model':'No enabled pickup']:[label,'—','—','—','Not on fault path']);
      add('CB-F01',f.relay);add('AR Fast',f.recloser.Fast);add('AR Slow',f.recloser.Slow);
      if(f.fuse){const mm=f.fuse.minimum_melting,tc=f.fuse.total_clearing;rows.push([f.fuse.id+' '+f.fuse.rating_a+f.fuse.fuse_type,'Fuse link',fmt(mm.time_s),fmt(tc.time_s),'MM: '+qualityLabel(mm.status)+' / TC: '+qualityLabel(tc.status)]);}
      table('coord-devices',rows);
      $('coord-active').textContent='Configured AR trip profiles: '+r.active_profiles.join(' → ')+'. Both Fast and Slow are compared independently; unused or blocked profiles do not predict an actual trip sequence.';
      table('coord-checks',f.checks.map(c=>[c.check,fmt(c.later_s),fmt(c.earlier_s),fmt(c.margin_s),c.target_s===0?'> 0':fmt(c.target_s),c.status]));
      [...$('coord-checks').children].forEach((tr,i)=>tr.title=f.checks[i].note);
      table('coord-fuses',r.fuses.map(v=>[v.id,v.transformer,v.bus,v.rating_a+v.type,fmt(v.load_a,2),v.supported?'Graphical estimate':'Unsupported rating']));
      showLegend();draw();showCases();window.dispatchEvent(new CustomEvent('coordination:updated',{detail:r}));
      status('Coordination calculated from applied settings.','success');
    };
    const calculate=async()=>{
      if(!ready()){status('Apply valid configurations in Tabs 2–5 first.');$('coord-run').disabled=true;return;}
      syncLocations();$('coord-run').disabled=false;$('coord-cti').value=window.relayState.config.coordination_interval_s;
      if(!form.checkValidity())return;
      const token=++rev,f=window.feederState,p={source_config:f.source_config,feeder_config:f.config,fault:selected(),relay_config:window.relayState.config,recloser_config:window.recloserState.config};
      status('Calculating coordination...');
      try{
        const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
        if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('Coordination API returned HTTP '+res.status+'. Check app.py registration.');
        const r=await res.json();if(!res.ok)throw new Error(r.error||'Calculation failed.');
        if(token===rev)show(r);
      }catch(e){if(token===rev){status(e.message,'error');$('coord-results').hidden=true;window.coordinationState=null;}}
    };
    const queue=()=>{clearTimeout(timer);timer=setTimeout(calculate,90);};
    form.addEventListener('submit',e=>{e.preventDefault();calculate();});
    form.addEventListener('input',()=>{++rev;status('Fault selection changed. Calculate Coordination to update.');});
    $('coord-sync').addEventListener('click',()=>{syncLocations(true);calculate();});
    $('coord-show-references').addEventListener('change',draw);
    $('coord-basis').addEventListener('change',draw);$('coord-range').addEventListener('change',draw);
    $('coord-toggle-all').addEventListener('click',()=>{if(result){visible=new Set(result.plot.series.map(s=>s.id));showLegend();draw();}});
    $('coord-filter').addEventListener('change',showCases);
    $('coord-export').addEventListener('click',()=>{
      if(!result)return;
      const rows=[['Location','Fault','Phase current (A)','Comparison','Margin (s)','Target (s)','Result'],
        ...result.cases.flatMap(c=>c.checks.map(r=>[c.id,c.fault_type,c.phase_a,r.check,r.margin_s,r.target_s,r.status]))];
      const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
      const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='coordination_20232437.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });
    window.addEventListener('feeder:updated',()=>{syncLocations(true);queue();});
    window.addEventListener('relay:updated',queue);window.addEventListener('recloser:updated',queue);
    if(ready())queue();
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
