"""Feeder topology, loads, fault locations and shared calculation results."""
import json
import math
from pathlib import Path
from .power_system import calculate_source, number, impedance_dict
from .short_circuit import calculate_fault


def load_feeder_defaults():
    return json.loads((Path(__file__).resolve().parents[1] / 'data' / 'feeder_defaults.json').read_text(encoding='utf-8'))


def calculate_feeder(source_config, config, fault=None):
    source = calculate_source(source_config)
    if not isinstance(config, dict):
        raise ValueError('Feeder configuration must be an object.')
    raw_segments, raw_loads = config['segments'], config['loads']
    if not isinstance(raw_segments,list) or len(raw_segments)!=4 or not isinstance(raw_loads,list) or len(raw_loads)!=3:
        raise ValueError('Expected four line sections and three distribution transformers.')
    ar_bus = config['recloser_after_bus']
    if ar_bus not in ('B1','B2','B3'):
        raise ValueError('Select a valid recloser location.')
    ar_index = int(ar_bus[1:])
    base = source['base']['impedance_24kv_ohm']
    voltage = source['config']['transformer']['secondary_kv']
    prefault = source['config']['prefault_pu']
    def z(key):
        return complex(source[key]['r_ohm'],source[key]['x_ohm'])
    impedances = [(z('positive_sequence'),z('negative_sequence'),z('zero_sequence'))]
    line_totals = [(0j,0j,0j)]
    distances = [0.0]
    segments, segment_results = [], []
    for i, s in enumerate(raw_segments,1):
        conductor = s['conductor']
        if conductor not in ('ACSR-95','ACSR-70','Custom'):
            raise ValueError('Unknown conductor type.')
        length = number(s['length_km'],f'L{i} length')
        values = {k:number(s[k],f'L{i} {k}',True) for k in ('r1','x1','r2','x2','r0','x0')}
        item = {'id':f'L{i}','length_km':length,'conductor':conductor,**values}
        dz = tuple(length*complex(values[f'r{k}'],values[f'x{k}']) for k in (1,2,0))
        line_totals.append(tuple(a+b for a,b in zip(line_totals[-1],dz)))
        impedances.append(tuple(a+b for a,b in zip(impedances[-1],dz)))
        distances.append(distances[-1]+length)
        segments.append(item)
        segment_results.append({'id':item['id'],'from_bus':f'B{i-1}','to_bus':f'B{i}',
                                **{f'z{k}':impedance_dict(v,base) for k,v in zip((1,2,0),dz)}})
    loads, load_results = [], []
    for i, t in enumerate(raw_loads,1):
        bus = t['bus']
        if bus not in ('B1','B2','B3','B4') or t['fuse_type'] not in ('K','T'):
            raise ValueError(f'Invalid T{i} bus or fuse type.')
        rated = number(t['rated_kva'],f'T{i} rated power')
        loading = number(t['loading_percent'],f'T{i} loading',True)
        pf = number(t['power_factor'],f'T{i} power factor')
        if loading>100 or pf>1:
            raise ValueError('Loading must be 0–100% and power factor must be >0 and <=1.')
        fuse_rating = number(t['fuse_rating_a'],f'FCO-{i} current rating')
        item = {'id':f'T{i}','bus':bus,'rated_kva':rated,'loading_percent':loading,'power_factor':pf,'fuse_type':t['fuse_type'],'fuse_rating_a':fuse_rating}
        loads.append(item)
        s = rated*loading/100
        load_results.append({**item,'operating_kva':s,'active_kw':s*pf,'reactive_kvar':s*math.sqrt(1-pf*pf),'rated_current_a':rated/(math.sqrt(3)*voltage),'load_current_a':s/(math.sqrt(3)*voltage),'downstream_of_recloser':int(bus[1:])>=ar_index})
    def current(items):
        p = sum(t['active_kw'] for t in items)
        q = sum(t['reactive_kvar'] for t in items)
        return math.hypot(p,q)/(math.sqrt(3)*voltage)
    ar_loads = [t for t in load_results if t['downstream_of_recloser']]
    locations = []
    def location(id,label,index,downstream,fuse=None):
        locations.append({'id':id,'label':label,'bus':f'B{index}','distance_km':distances[index],'downstream_of_recloser':downstream,'fuse_id':fuse,'devices':['CB-F01']+(['AR'] if downstream else [])+([fuse] if fuse else [])})
    location('F0','Feeder head (after CB)',0,False)
    location('F1','B1 main line',1,1>=ar_index)
    location('F2',f'{ar_bus} immediately before AR',ar_index,False)
    location('F3',f'{ar_bus} immediately after AR',ar_index,True)
    if ar_index!=2:
        location('FB2','B2 main line',2,2>=ar_index)
    location('F4','B3 main line',3,3>=ar_index)
    location('F5','B4 main line',4,True)
    for i,t in enumerate(load_results,1):
        location(f'FT{i}',f'After FCO-{i}, before T{i}',int(t['bus'][1:]),t['downstream_of_recloser'],f'FCO-{i}')
    def at(loc,kind,rf):
        zs=impedances[int(loc['bus'][1:])]
        result=calculate_fault(*zs,voltage,prefault,kind,rf)
        return {**result,'location':loc,'impedances':{f'z{k}':impedance_dict(v,base) for k,v in zip((1,2,0),zs)},
                'device_currents_a':{d:{'phase_a':result['fault_current_a'] if d in loc['devices'] else 0.0,'residual_a':result['residual_current_a'] if d in loc['devices'] else 0.0} for d in ('CB-F01','AR','FCO-1','FCO-2','FCO-3')}}
    fault = fault or {'location_id':'F3','fault_type':'3P','resistance_ohm':0}
    selected = next((l for l in locations if l['id']==fault['location_id']),None)
    if selected is None:
        raise ValueError('Select a valid fault location.')
    selected_result = at(selected,fault['fault_type'],fault['resistance_ohm'])
    bus_results = []
    for i,(zs,ls,d) in enumerate(zip(impedances,line_totals,distances)):
        bus_results.append({'bus':f'B{i}','distance_km':d,'line_impedances':{f'z{k}':impedance_dict(v,base) for k,v in zip((1,2,0),ls)},'impedances':{f'z{k}':impedance_dict(v,base) for k,v in zip((1,2,0),zs)},'faults_a':{kind:calculate_fault(*zs,voltage,prefault,kind,0)['fault_current_a'] for kind in ('3P','2P','1P-G')}})
    fault_cases = [{**l,'faults_a':{kind:at(l,kind,0)['fault_current_a'] for kind in ('3P','2P','1P-G')}} for l in locations]
    result = {'source_config':source['config'],'config':{'recloser_after_bus':ar_bus,'segments':segments,'loads':loads},'segment_results':segment_results,'bus_results':bus_results,'load_results':load_results,'fault_locations':locations,'fault_cases':fault_cases,'selected_fault':selected_result,'fault_config':{'location_id':selected['id'],'fault_type':fault['fault_type'],'resistance_ohm':selected_result['resistance_ohm']},'summary':{'total_length_km':distances[-1],'installed_kva':sum(t['rated_kva'] for t in loads),'operating_kva':sum(t['operating_kva'] for t in load_results),'active_kw':sum(t['active_kw'] for t in load_results),'reactive_kvar':sum(t['reactive_kvar'] for t in load_results),'feeder_load_a':current(load_results),'recloser_load_a':current(ar_loads)}}
    json.dumps(result,allow_nan=False)
    return result
