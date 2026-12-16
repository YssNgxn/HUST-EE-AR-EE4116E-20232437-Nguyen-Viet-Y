"""Educational recloser settings and prospective response (not a field controller)."""
import json
from pathlib import Path
from .power_system import number
from .protection import validate_element, evaluate_elements

FUNCTIONS = ('50P', '51P', '50N', '51N', 'SEF')
RATINGS = {'voltage_kv': 27, 'continuous_a': 630, 'interrupting_ka': 12.5}


def load_recloser_defaults():
    return json.loads((Path(__file__).resolve().parents[1] / 'data' / 'recloser_defaults.json').read_text(encoding='utf-8'))


def boolean(value, label):
    if type(value) is not bool:
        raise ValueError(f'{label} must be boolean.')
    return value


def integer(value, low, high, label):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f'{label} must be an integer from {low} to {high}.')
    return value


def validate_recloser(raw):
    if not isinstance(raw, dict):
        raise ValueError('Expected recloser configuration object.')
    shots = integer(raw['max_trips'], 1, 4, 'Maximum trips')
    profiles = raw['shot_profiles']
    if not isinstance(profiles, list) or len(profiles) != 4 or any(x not in ('Fast','Slow') for x in profiles):
        raise ValueError('Four shot profiles are required.')
    dead = raw['dead_times_s']
    if not isinstance(dead, list) or len(dead) != 3:
        raise ValueError('Three dead times are required.')
    groups = {g: {name: validate_element(raw['groups'][g][name], name) for name in FUNCTIONS} for g in ('Fast','Slow')}
    if any(group['SEF']['curve'] != 'DT' for group in groups.values()):
        raise ValueError('SEF uses definite time in this model.')
    return {
        'opening_ms': number(raw['opening_ms'], 'Opening time', True),
        'ar_enabled': boolean(raw['ar_enabled'], 'Automatic reclosing'),
        'max_trips': shots, 'shot_profiles': profiles[:],
        'dead_times_s': [number(x, 'Dead time') for x in dead],
        'reset_time_s': number(raw['reset_time_s'], 'Reset time'),
        'groups': groups,
        'ar_initiation': {k: boolean(raw['ar_initiation'][k], k+' initiation') for k in FUNCTIONS},
        'hcl_enabled': boolean(raw['hcl_enabled'], 'High-current lockout'),
        'hcl_pickup_a': number(raw['hcl_pickup_a'], 'HCL pickup'),
        'hcl_shot': integer(raw['hcl_shot'], 0, 4, 'HCL shot (0 = any)'),
        'hot_line_tag': boolean(raw['hot_line_tag'], 'Hot line tag'),
        'work_tag': boolean(raw['work_tag'], 'Work tag'),
        'close_permitted': boolean(raw['close_permitted'], 'Closing permissive'),
    }


def reclose_decision(c, shot, response, phase_a):
    """Decision after this protective trip; dynamic execution belongs in Tab 7."""
    if not response['trip']:
        return False, 'No protective trip'
    if c['hot_line_tag']:
        return False, 'Hot line tag'
    if c['work_tag']:
        return False, 'Work tag'
    if not c['close_permitted']:
        return False, 'Close interlock'
    if not c['ar_enabled']:
        return False, 'AR disabled'
    if not c['ar_initiation'][response['trip_function']]:
        return False, 'Initiation blocked'
    if c['hcl_enabled'] and c['hcl_shot'] in (0, shot) and phase_a >= c['hcl_pickup_a']:
        return False, 'High-current lockout'
    if shot >= c['max_trips']:
        return False, 'Maximum trips reached'
    return True, 'Reclose permitted'


def calculate_recloser(raw, feeder=None):
    c = validate_recloser(raw)
    result = {'config': c, 'ratings': RATINGS, 'selected_fault': None, 'profile_responses': {}, 'sequence_preview': [], 'assessment': [], 'network_summary': None}
    if feeder is not None:
        f = feeder['selected_fault']
        phase, residual = (f['device_currents_a']['AR'][k] for k in ('phase_a','residual_a'))
        downstream = f['location']['downstream_of_recloser']
        result['selected_fault'] = {'id': f['location']['id'], 'label': f['location']['label'], 'fault_type': f['fault_type'], 'resistance_ohm': f['resistance_ohm'], 'phase_a': phase, 'residual_a': residual, 'downstream': downstream}
        for group in ('Fast','Slow'):
            result['profile_responses'][group] = evaluate_elements(c['groups'][group], phase, residual, c['opening_ms'])
        for shot in range(1, c['max_trips']+1):
            group = c['shot_profiles'][shot-1]
            response = result['profile_responses'][group]
            allow, reason = reclose_decision(c, shot, response, phase)
            result['sequence_preview'].append({'shot': shot, 'profile': group, 'trip_function': response['trip_function'], 'operate_s': response['operate_s'], 'clearing_s': response['clearing_s'], 'reclose': allow, 'dead_time_s': c['dead_times_s'][shot-1] if allow else None, 'decision': reason})
            if not allow:
                break
        cases = [r for r in feeder['fault_cases'] if r['downstream_of_recloser']]
        max_phase = max(x['faults_a']['3P'] for x in cases)
        min_phase = min(x['faults_a']['2P'] for x in cases)
        min_earth = min(x['faults_a']['1P-G'] for x in cases)
        load = feeder['summary']['recloser_load_a']
        voltage = feeder['source_config']['transformer']['secondary_kv']
        result['network_summary'] = {'load_a': load, 'max_3p_a': max_phase, 'min_2p_a': min_phase, 'min_earth_a': min_earth}
        checks = [('Rated voltage vs nominal network voltage', voltage <= RATINGS['voltage_kv'], True),
                  ('Continuous current vs modeled load', load <= RATINGS['continuous_a'], True),
                  ('Interrupting rating vs max downstream bolted 3P', max_phase <= RATINGS['interrupting_ka']*1000, True)]
        for group, elements in c['groups'].items():
            checks.extend([(group+' 51P pickup ≥ 1.5 × load', elements['51P']['pickup_a'] >= 1.5*load, elements['51P']['enabled']),
                           (group+' 51P pickup < min. bolted 2P', elements['51P']['pickup_a'] < min_phase, elements['51P']['enabled']),
                           (group+' 51N pickup < min. bolted 1P-G', elements['51N']['pickup_a'] < min_earth, elements['51N']['enabled'])])
        result['assessment'] = [{'check': label, 'status': ('PASS' if ok else 'FAIL') if enabled else 'N/A'} for label,ok,enabled in checks]
    json.dumps(result, allow_nan=False)
    return result


def validate_settings(raw):
    """Versioned educational snapshot of the canonical applied Tabs 2–5."""
    from .feeder import calculate_feeder
    from .relay import validate_relay
    if not isinstance(raw, dict) or raw.get('schema') != 'hust-ar-settings-v1' or raw.get('student_id') != '20232437':
        raise ValueError('Invalid or unsupported simulator settings file.')
    f = calculate_feeder(raw['source_config'], raw['feeder_config'], raw['fault'])
    return {'schema':'hust-ar-settings-v1', 'student_id':'20232437', 'source_config':f['source_config'],
            'feeder_config':f['config'], 'fault':f['fault_config'],
            'relay_config':validate_relay(raw['relay_config']), 'recloser_config':validate_recloser(raw['recloser_config'])}
