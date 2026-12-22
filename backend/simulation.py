"""Event-driven RMS educational simulator. No live equipment control."""
import math
from copy import deepcopy
from .feeder import calculate_feeder
from .recloser import validate_settings, reclose_decision
from .protection import evaluate_elements
from .fuse import evaluate_feeder_fuses
from .power_system import number

LIMIT = 180.0
EXTINCTION_S = 0.2
EPS = 1e-9
ACTIONS = ('cb_open','cb_close','ar_open','ar_close','hlt_on','hlt_off')
DEVICES = ('CB-F01','AR')


def prepare_simulation(raw):
    settings = validate_settings(raw)
    f = calculate_feeder(settings['source_config'],settings['feeder_config'],settings['fault'])
    return {'settings':settings,'locations':f['fault_locations'],'topology':f['config'],
            'loads':f['load_results'],'source':f['source_config'],'summary':f['summary']}


def validate_commands(commands):
    if not isinstance(commands,list) or len(commands)>40:
        raise ValueError('Expected at most 40 operator commands.')
    out=[]
    for cmd in commands:
        t=number(cmd['time_s'],'Command time',True)
        if t>LIMIT or cmd['action'] not in ACTIONS or cmd.get('origin','LOCAL') not in ('LOCAL','SCADA'):
            raise ValueError('Invalid operator command.')
        out.append({'time_s':t,'action':cmd['action'],'origin':cmd.get('origin','LOCAL')})
    return sorted(out,key=lambda c:c['time_s'])


def run_simulation(raw, scenario, commands=None):
    settings=validate_settings(raw)
    if scenario.get('nature') not in ('transient','permanent'):
        raise ValueError('Select transient or permanent fault.')
    f=calculate_feeder(settings['source_config'],settings['feeder_config'],scenario)
    fault=f['selected_fault']; loc=fault['location']; path=loc['devices']; fid=loc['fuse_id']
    phase=fault['fault_current_a']; residual=fault['residual_current_a']
    relay=settings['relay_config']; ar=deepcopy(settings['recloser_config'])
    cb_response=evaluate_elements(relay['elements'],phase,residual,relay['breaker_opening_ms'])
    ar_responses={g:evaluate_elements(ar['groups'][g],phase,residual,ar['opening_ms']) for g in ('Fast','Slow')}
    fuse=next((x for x in evaluate_feeder_fuses(f) if x['on_fault_path']),None)
    mm=fuse['minimum_melting']['time_s'] if fuse else None
    tc=fuse['total_clearing']['time_s'] if fuse else None
    cmds=validate_commands(commands if commands is not None else [])
    t=0.0; closed={d:True for d in (*DEVICES,'FCO-1','FCO-2','FCO-3')}
    fault_active=True; energized=False; since=None; shot=0; lockout=False
    dead_until=None; reclaim_until=None; extinct_until=None
    fuse_stress=0.0; melted=False; pending={}; issued={}
    trip_lamps={d:None for d in DEVICES}; trip_phases={d:[] for d in DEVICES}
    events=[]; warnings=[]
    if fuse:
        quals=[fuse['minimum_melting']['status'],fuse['total_clearing']['status']]
        if any(q!='graph_interpolation' for q in quals):
            warnings.append('Fuse timing is outside the approximate reference range or unavailable: '+', '.join(quals)+'.')
        warnings.append('Fuse equivalent exposure accumulates without cooling; MM and TC are approximate.')
    def profile():
        return ar['shot_profiles'][min(shot,ar['max_trips']-1)]
    def response(d):
        return cb_response if d=='CB-F01' else ar_responses[profile()]
    def active_phases():
        return [k for k,v in fault['phase_currents_a'].items() if v>1e-6]+(['N'] if residual>1e-6 else [])
    def live():
        return fault_active and all(closed[d] for d in path)
    def pickup(d):
        return live() and d in path and response(d)['trip'] and d not in pending
    def state():
        on=live()
        return {'closed':closed.copy(),'fault_active':fault_active,'fault_energized':on,'shot':shot,
                'ar_lockout':lockout,'ar_enabled':ar['ar_enabled'],'hot_line_tag':ar['hot_line_tag'],
                'work_tag':ar['work_tag'],'close_permitted':ar['close_permitted'],
                'dead_until_s':dead_until,'reclaim_until_s':reclaim_until,'profile':profile(),
                'cb_pickup':pickup('CB-F01'),'ar_pickup':pickup('AR'),
                'cb_trip':trip_lamps['CB-F01'],'ar_trip':trip_lamps['AR'],
                'cb_phases':active_phases() if pickup('CB-F01') else trip_phases['CB-F01'][:],
                'ar_phases':active_phases() if pickup('AR') else trip_phases['AR'][:],
                'cb_fault_a':phase if on else 0.0,'ar_fault_a':phase if on and 'AR' in path else 0.0,
                'fuse_melted':melted,'fuse_exposure_s':fuse_stress}
    def log(device,kind,message):
        events.append({'time_s':round(t,9),'time_ms':round(t*1000,3),'device':device,'type':kind,'message':message,'state':state()})
    def refresh():
        nonlocal energized,since,extinct_until,reclaim_until,melted
        now=live()
        if now!=energized:
            energized=now
            if now:
                since=t; extinct_until=None; reclaim_until=None; issued.clear()
                log('Network','FAULT','Fault current energized: %.2f A' % phase)
                for d in DEVICES:
                    if d in path and d not in pending and response(d)['trip']:
                        log(d,'PICKUP',response(d)['trip_function']+(' ('+profile()+')' if d=='AR' else '')+' pickup')
            else:
                since=None; issued.clear()
                if fault_active and scenario['nature']=='transient':
                    extinct_until=t+EXTINCTION_S
                if fid and melted and closed[fid]:
                    closed[fid]=False
                    log(fid,'OPEN','Melted link opened when current was interrupted (educational approximation)')
                log('Network','ISOLATED','Fault current interrupted')
        # Reclaim only starts with a closed AR and no energized fault through it.
        if shot and closed['AR'] and not lockout and not (live() and 'AR' in path) and reclaim_until is None:
            reclaim_until=t+ar['reset_time_s']
            log('AR','RECLAIM','Reclaim timer started (%.3f s)' % ar['reset_time_s'])
        elif live() and 'AR' in path:
            reclaim_until=None
    def lock(reason):
        nonlocal lockout,dead_until,reclaim_until
        lockout=True; dead_until=None; reclaim_until=None
        log('AR','LOCKOUT',reason)
    def command(cmd):
        nonlocal shot,lockout,dead_until,reclaim_until
        a=cmd['action']; origin=cmd['origin']
        if a.startswith('hlt'):
            ar['hot_line_tag']=a=='hlt_on'
            log('AR','CONTROL',origin+' Hot Line Tag '+('ON' if ar['hot_line_tag'] else 'OFF'))
            if ar['hot_line_tag'] and dead_until is not None:
                lock('Hot line tag blocked pending reclose')
            return
        d='CB-F01' if a.startswith('cb') else 'AR'
        if a.endswith('open'):
            pending.pop(d,None); closed[d]=False
            trip_lamps[d]=origin+' OPEN';trip_phases[d]=[]
            if d=='AR': dead_until=None; reclaim_until=None; lockout=True
            log(d,'CONTROL',origin+' OPEN — automatic sequence cancelled' if d=='AR' else origin+' OPEN')
        else:
            if d=='AR' and (ar['hot_line_tag'] or ar['work_tag'] or not ar['close_permitted']):
                log(d,'BLOCKED',origin+' CLOSE denied by tag / closing permissive')
                return
            if closed[d] or d in pending:
                log(d,'CONTROL',origin+' CLOSE ignored — device closed or trip pending')
                return
            closed[d]=True;trip_lamps[d]=None;trip_phases[d]=[]
            if d=='AR':
                shot=0;lockout=False;dead_until=None;reclaim_until=None
            log(d,'CONTROL',origin+' CLOSE — manual reset' if d=='AR' else origin+' CLOSE')
        refresh()
    log('Network','START','Fault applied: '+loc['id']+' '+fault['fault_type']+', '+scenario['nature'])
    refresh()
    ci=0; horizon=False
    for _ in range(1000):
        candidates=[]
        # Priority: trip output precedes simultaneous interruption; then fuse MM/TC, contacts, control, timers.
        if live() and since is not None:
            for d in DEVICES:
                if d in path and d not in pending and d not in issued and response(d)['trip']:
                    candidates.append((max(t,since+response(d)['operate_s']),0,'trip',d))
            if fid and closed[fid]:
                if mm is not None and not melted:
                    candidates.append((t+max(0,mm-fuse_stress),1,'melt',fid))
                if tc is not None:
                    candidates.append((t+max(0,tc-fuse_stress),2,'fuse_open',fid))
        for d,info in pending.items():
            candidates.append((info['due'],3,'open',d))
        if ci<len(cmds): candidates.append((max(t,cmds[ci]['time_s']),4,'command',None))
        if extinct_until is not None: candidates.append((extinct_until,5,'extinct',None))
        if dead_until is not None: candidates.append((dead_until,6,'reclose',None))
        if reclaim_until is not None: candidates.append((reclaim_until,7,'reset',None))
        if not candidates: break
        nt,priority,event,d=min(candidates,key=lambda item:(item[0],item[1],item[3] or ''))
        if nt>LIMIT:
            nt=LIMIT;horizon=True
        if live() and fid and closed[fid]:
            fuse_stress+=max(0,nt-t)
        t=nt
        if horizon: break
        if event=='trip':
            r=response(d)
            issued[d]=True
            pending[d]={'due':t+(relay['breaker_opening_ms'] if d=='CB-F01' else ar['opening_ms'])/1000,
                        'response':r,'group':profile()}
            trip_lamps[d]=r['trip_function'];trip_phases[d]=active_phases()
            log(d,'TRIP',r['trip_function']+' trip output; contacts opening')
        elif event=='melt':
            melted=True;log(d,'MELT','Minimum melting threshold reached (approx.)')
        elif event=='fuse_open':
            melted=True;closed[d]=False;log(d,'OPEN','Fuse total clearing threshold reached (approx.)');refresh()
        elif event=='open':
            info=pending.pop(d);closed[d]=False
            if d=='AR':
                shot+=1;reclaim_until=None
                log(d,'OPEN','Shot %d/%d (%s) — contacts open'%(shot,ar['max_trips'],info['group']))
                allowed,reason=reclose_decision(ar,shot,info['response'],phase)
                if allowed:
                    dead_until=t+ar['dead_times_s'][shot-1]
                    log(d,'DEAD TIME','Automatic closing scheduled after %.3f s'%ar['dead_times_s'][shot-1])
                else: lock(reason)
            else:
                log(d,'OPEN',info['response']['trip_function']+' — feeder breaker open')
            refresh()
        elif event=='command':
            command(cmds[ci]);ci+=1
        elif event=='extinct':
            extinct_until=None
            if not live() and fault_active:
                fault_active=False;log('Network','CLEARED','Transient fault extinguished after %.3f s without current'%EXTINCTION_S)
                refresh()
        elif event=='reclose':
            dead_until=None
            if not closed['CB-F01']: lock('Upstream source unavailable')
            elif ar['hot_line_tag'] or ar['work_tag'] or not ar['close_permitted'] or not ar['ar_enabled']:
                lock('Automatic closing blocked by tag / permissive / AR disabled')
            else:
                closed['AR']=True;lockout=False;trip_lamps['AR']=None;trip_phases['AR']=[]
                log('AR','CLOSE','Automatic reclose after shot %d'%shot);refresh()
        elif event=='reset':
            reclaim_until=None;shot=0;trip_lamps['AR']=None;trip_phases['AR']=[]
            log('AR','RESET','Reclaim completed — shot counter reset');refresh()
    else:
        horizon=True
    if horizon:
        outcome='TIME_LIMIT'
    elif live():
        outcome='FAULT_ENERGIZED'
    elif not fault_active and all(closed[d] for d in path):
        outcome='SUCCESSFUL_RECLOSE' if any(e['device']=='AR' and e['type']=='CLOSE' for e in events) else 'FAULT_CLEARED'
    elif not closed['CB-F01']:
        outcome='FEEDER_BREAKER_OPEN'
    elif not closed['AR']:
        outcome='AR_LOCKOUT' if lockout else 'AR_OPEN'
    elif fid and not closed[fid]:
        outcome='SELECTIVE_FUSE_OPEN'
    else:
        outcome='FAULT_ISOLATED'
    log('Network','END',outcome.replace('_',' ').title())
    return {'duration_s':round(t,9),'outcome':outcome,'events':events,'final':state(),
            'fault':{'location':loc,'fault_type':fault['fault_type'],'nature':scenario['nature'],
                     'resistance_ohm':fault['resistance_ohm'],'phase_a':phase,'residual_a':residual,
                     'phase_currents_a':fault['phase_currents_a']},
            'fuse':fuse,'warnings':warnings}
