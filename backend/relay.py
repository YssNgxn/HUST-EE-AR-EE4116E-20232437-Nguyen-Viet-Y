"""Feeder relay settings and evaluation using applied Tab 2 and Tab 3 inputs."""
import json
from pathlib import Path
from .power_system import number
from .protection import validate_element, evaluate_elements

FUNCTIONS = ('50P', '51P', '50N', '51N')


def load_relay_defaults():
    return json.loads((Path(__file__).resolve().parents[1] / 'data' / 'relay_defaults.json').read_text(encoding='utf-8'))


def validate_relay(raw):
    if not isinstance(raw, dict):
        raise ValueError('Expected relay configuration object.')
    return {**{k: number(raw[k], k, k == 'breaker_opening_ms') for k in ('ct_primary_a', 'ct_secondary_a', 'breaker_opening_ms', 'coordination_interval_s')},
            'elements': {name: validate_element(raw['elements'][name], name) for name in FUNCTIONS}}


def calculate_relay(raw, feeder=None):
    c = validate_relay(raw)
    ratio = c['ct_primary_a'] / c['ct_secondary_a']
    result = {'config': c, 'ct_ratio': ratio, 'pickups_secondary_a': {k: v['pickup_a']/ratio for k,v in c['elements'].items()},
              'selected_fault': None, 'fault_evaluation': None, 'assessment': [], 'network_summary': None}
    if feeder is not None:
        f = feeder['selected_fault']
        currents = f['device_currents_a']['CB-F01']
        phase, residual = currents['phase_a'], currents['residual_a']
        result['selected_fault'] = {'id': f['location']['id'], 'label': f['location']['label'], 'fault_type': f['fault_type'], 'resistance_ohm': f['resistance_ohm'], 'phase_a': phase, 'residual_a': residual}
        result['fault_evaluation'] = evaluate_elements(c['elements'], phase, residual, c['breaker_opening_ms'])
        cases = feeder['fault_cases']
        load = feeder['summary']['feeder_load_a']
        max_down = max((r['faults_a']['3P'] for r in cases if r['downstream_of_recloser']), default=0)
        min_phase = min(r['faults_a']['2P'] for r in cases)
        min_earth = min(r['faults_a']['1P-G'] for r in cases)
        result['network_summary'] = {'load_a': load, 'max_downstream_3p_a': max_down, 'min_2p_a': min_phase, 'min_earth_a': min_earth}
        checks = [('51P load margin (1.5 × load)', '51P', c['elements']['51P']['pickup_a'] >= 1.5*load),
                  ('51P bolted phase-fault sensitivity', '51P', c['elements']['51P']['pickup_a'] < min_phase),
                  ('51N bolted earth-fault sensitivity', '51N', c['elements']['51N']['pickup_a'] < min_earth),
                  ('50P downstream high-set restraint', '50P', c['elements']['50P']['pickup_a'] > max_down)]
        result['assessment'] = [{'check': label, 'status': ('PASS' if ok else 'FAIL') if c['elements'][key]['enabled'] else 'N/A'} for label,key,ok in checks]
        result['fault_cases'] = [{ 'id': case['id'], 'fault_type': kind, 'phase_a': current, 'residual_a': current if kind == '1P-G' else 0.0,
                                  **evaluate_elements(c['elements'], current, current if kind == '1P-G' else 0.0, c['breaker_opening_ms'])}
                                 for case in cases for kind,current in case['faults_a'].items()]
    json.dumps(result, allow_nan=False)
    return result
