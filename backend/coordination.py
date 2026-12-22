"""Static, educational time-current coordination using canonical Tabs 2–5 settings."""
import math
from .protection import operating_time, evaluate_elements
from .relay import validate_relay
from .recloser import validate_recloser
from .fuse import evaluate_fuse, fuse_curves, load_fuse_data

GROUPS = ('Fast', 'Slow')


def margin_row(name, later, earlier, target, *, strict=False, quality=None, note=''):
    """Later protection operation minus earlier device clearing (or melting)."""
    if later is None or earlier is None:
        return {'check': name, 'later_s': later, 'earlier_s': earlier,
                'margin_s': None, 'target_s': target, 'status': 'NOT EVALUABLE',
                'note': note or 'Required device does not operate or timing is unavailable.'}
    margin = later - earlier
    ok = margin > target if strict else margin >= target
    if quality is not None:
        status = ('EST. PASS' if ok else 'EST. FAIL') if quality == 'graph_interpolation' else 'UNVERIFIED'
        if quality != 'graph_interpolation':
            note += ' Outside reference data or adjusted model; numerical margin is illustrative only.'
    else:
        status = 'MODEL PASS' if ok else 'MODEL FAIL'
    return {'check':name,'later_s':later,'earlier_s':earlier,'margin_s':margin,
            'target_s':target,'status':status,'note':note}


def fault_coordination(location, kind, phase_a, residual_a, relay, ar, loads, rf=0.0):
    path = location['devices']
    cb = evaluate_elements(relay['elements'], phase_a, residual_a, relay['breaker_opening_ms'])
    profiles = {g: evaluate_elements(ar['groups'][g], phase_a, residual_a, ar['opening_ms'])
                for g in GROUPS} if 'AR' in path else {}
    fuse = None
    fid = location['fuse_id']
    if fid:
        f = loads[int(fid.split('-')[-1])-1]
        fuse = {'id':fid, **evaluate_fuse(f['fuse_type'],f['fuse_rating_a'],phase_a)}
    cti = relay['coordination_interval_s']
    checks = []
    if profiles:
        for g,r in profiles.items():
            checks.append(margin_row('CB / AR '+g,cb['operate_s'],r['clearing_s'],cti,
                                     note='Upstream relay operate − AR interrupt. Profile comparison, not a sequence.'))
    if fuse:
        tc,mm = fuse['total_clearing'],fuse['minimum_melting']
        checks.append(margin_row('CB / '+fid,cb['operate_s'],tc['time_s'],cti,
                                 quality=tc['status'],note='Upstream relay operate − fuse TC.'))
        if profiles:
            checks.append(margin_row('AR Fast / '+fid+' (fuse saving)',mm['time_s'],profiles['Fast']['clearing_s'],0.0,
                                     strict=True,quality=mm['status'],note='Fuse MM − AR Fast clearing; single cold-fuse shot.'))
            checks.append(margin_row('AR Slow / '+fid+' (fuse clearing)',profiles['Slow']['operate_s'],tc['time_s'],0.0,
                                     strict=True,quality=tc['status'],note='AR Slow operate − fuse TC; single cold-fuse shot.'))
    if not checks:
        checks.append({'check':'CB protection only','later_s':cb['operate_s'],'earlier_s':None,
                       'margin_s':None,'target_s':None,'status':'N/A' if cb['trip'] else 'NOT EVALUABLE',
                       'note':'No downstream protection device on fault path. '+('CB picks up.' if cb['trip'] else 'CB has no enabled pickup.')})
    return {'location':location,'fault_type':kind,'resistance_ohm':rf,
            'phase_a':phase_a,'residual_a':residual_a,'relay':cb,'recloser':profiles,'fuse':fuse,'checks':checks}


def sample_envelope(elements, opening_ms, low, high, earth=False):
    active={k:v for k,v in elements.items() if v['enabled'] and (earth or k.endswith('P'))}
    xs={10**(math.log10(low)+i*(math.log10(high)-math.log10(low))/380) for i in range(381)}
    for e in active.values():
        p=e['pickup_a']
        for x in (p*(1-1e-7),p,p*(1+1e-7)):
            if low<=x<=high:
                xs.add(x)
    out=[]
    for current in sorted(xs):
        candidates=[(name,operating_time(e,current)) for name,e in active.items()]
        valid=[(name,t) for name,t in candidates if t is not None]
        winner=min(valid,key=lambda q:q[1],default=None)
        out.append({'current_a':current,'operate_s':None if winner is None else winner[1],
                    'clearing_s':None if winner is None else winner[1]+opening_ms/1000})
    return out


def make_curves(feeder, relay, ar, phase_a, residual_a, fault_type):
    # For a single-phase-to-ground fault in this radial sequence model,
    # |I_phase| = |3I0|. Both types of element can compete on the same abscissa.
    earth = fault_type == '1P-G'
    reference_markers=[]
    for location_id,label,color in [('F3','AR','#0369a1'),('FT1','T1','#0f766e'),
                                    ('FT2','T2','#b45309'),('FT3','T3','#6d28d9')]:
        location=next((loc for loc in feeder['fault_cases'] if loc['id']==location_id),None)
        if location is not None:
            reference_markers.append({'id':location_id,'label':label,
                                      'current_a':location['faults_a'][fault_type],'color':color})
    currents=[phase_a,residual_a,10000]+[r['current_a'] for r in reference_markers]
    for p in (relay['elements'],ar['groups']['Fast'],ar['groups']['Slow']):
        currents.extend(e['pickup_a'] for e in p.values() if e['enabled'])
    max_current=max(currents)
    high=min(1000000,10**math.ceil(math.log10(max_current)))
    low=1.0
    series=[]
    for key,label,color,elem,ms in [
        ('cb','CB-F01 relay','#b91c1c',relay['elements'],relay['breaker_opening_ms']),
        ('fast','AR Fast','#2563eb',ar['groups']['Fast'],ar['opening_ms']),
        ('slow','AR Slow','#7c3aed',ar['groups']['Slow'],ar['opening_ms'])]:
        series.append({'id':key,'label':label,'color':color,'type':'relay','points':sample_envelope(elem,ms,low,high,earth)})
    colors=['#0f766e','#c26b11','#475569']
    unsupported=[]
    for i,load in enumerate(feeder['load_results']):
        fid=f'FCO-{i+1}'
        cap=f"{fid} {load['fuse_rating_a']:g}{load['fuse_type']}"
        c=fuse_curves(load['fuse_type'],load['fuse_rating_a'])
        if c is None:
            unsupported.append(cap)
            continue
        for suffix,kind in [('MM','minimum_melting'),('TC','total_clearing')]:
            series.append({'id':fid+'-'+suffix,'label':cap+' '+suffix,'color':colors[i],'type':'fuse',
                           'dash':'6 4' if suffix=='MM' else '', 'points':[{'current_a':a,'time_s':t} for a,t in c[kind]]})
    return {'series':series,'current_min_a':low,'current_max_a':high,
            'fault_marker_a':phase_a,'reference_markers':reference_markers,'mode':'earth' if earth else 'phase','unsupported':unsupported}


def calculate_coordination(feeder, relay_config, recloser_config):
    relay, ar=validate_relay(relay_config),validate_recloser(recloser_config)
    f=feeder['selected_fault']
    selected=fault_coordination(f['location'], f['fault_type'],f['fault_current_a'],f['residual_current_a'],
                                relay,ar,feeder['load_results'],f['resistance_ohm'])
    cases=[]
    for loc in feeder['fault_cases']:
        for kind,current in loc['faults_a'].items():
            result=fault_coordination(loc,kind,current,current if kind=='1P-G' else 0.0,relay,ar,feeder['load_results'])
            cases.append({'id':loc['id'],'label':loc['label'],'fault_type':kind,'phase_a':current,
                          'checks':result['checks']})
    plot=make_curves(feeder,relay,ar,selected['phase_a'],selected['residual_a'],selected['fault_type'])
    fuses=[{'id':f'FCO-{i+1}','transformer':r['id'],'bus':r['bus'],'rating_a':r['fuse_rating_a'],
            'type':r['fuse_type'],'load_a':r['load_current_a'],'supported':fuse_curves(r['fuse_type'],r['fuse_rating_a']) is not None}
           for i,r in enumerate(feeder['load_results'])]
    return {'selected':selected,'cases':cases,'plot':plot,'fuses':fuses,'cti_target_s':relay['coordination_interval_s'],
            'active_profiles':ar['shot_profiles'][:ar['max_trips']],
            'fuse_data_quality':load_fuse_data()['data_quality']}
