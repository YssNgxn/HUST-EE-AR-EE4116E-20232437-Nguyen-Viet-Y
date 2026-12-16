"""Reusable RMS overcurrent model; times in seconds, primary currents in A."""
import math
from .power_system import number

IEC_CURVES = {'SI': (0.14, 0.02), 'VI': (13.5, 1.0), 'EI': (80.0, 2.0)}


def validate_element(raw, name):
    if not isinstance(raw, dict) or type(raw.get('enabled')) is not bool:
        raise ValueError(f'{name}: enabled must be boolean.')
    curve = raw['curve']
    if curve not in (*IEC_CURVES, 'DT') or (name.startswith('50') and curve != 'DT'):
        raise ValueError(f'{name}: invalid curve (50 elements use DT).')
    return {'enabled': raw['enabled'], 'pickup_a': number(raw['pickup_a'], f'{name} pickup'),
            'curve': curve, 'tms': number(raw['tms'], f'{name} TMS'),
            'delay_s': number(raw['delay_s'], f'{name} delay', True)}


def operating_time(element, current_a):
    """None denotes disabled or no pickup; ideal relay, no CT saturation."""
    if not element['enabled'] or current_a < element['pickup_a']:
        return None
    if element['curve'] == 'DT':
        return element['delay_s']
    if current_a <= element['pickup_a']:
        return None
    k, alpha = IEC_CURVES[element['curve']]
    denominator = math.expm1(alpha * (math.log(current_a) - math.log(element['pickup_a'])))
    if denominator <= 0:
        return None
    t = element['tms'] * k / denominator
    return t if math.isfinite(t) else None


def evaluate_elements(elements, phase_a, residual_a, opening_ms):
    results = []
    for name, elem in elements.items():
        current = phase_a if name.endswith('P') else residual_a
        t = operating_time(elem, current)
        results.append({'function': name, 'current_a': current, 'pickup_a': elem['pickup_a'],
                        'multiple': current / elem['pickup_a'], 'status': 'Disabled' if not elem['enabled'] else ('No pickup' if t is None else 'Pickup'),
                        'operate_s': t, 'clearing_s': None if t is None else t + opening_ms / 1000})
    candidates = [r for r in results if r['operate_s'] is not None]
    winner = min(candidates, key=lambda r: r['operate_s'], default=None)
    return {'elements': results, 'trip': winner is not None,
            'trip_function': None if winner is None else winner['function'],
            'operate_s': None if winner is None else winner['operate_s'],
            'clearing_s': None if winner is None else winner['clearing_s']}
