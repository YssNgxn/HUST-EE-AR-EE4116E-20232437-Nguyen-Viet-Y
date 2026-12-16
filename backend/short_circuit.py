"""Symmetrical RMS fault currents in the 24 kV radial network."""
import math
import cmath
from .power_system import number


def calculate_fault(z1, z2, z0, voltage_kv, prefault_pu, fault_type, resistance_ohm=0):
    rf = number(resistance_ohm, 'Fault resistance', True)
    e = voltage_kv * 1000 * prefault_pu / math.sqrt(3)
    a = cmath.exp(2j * math.pi / 3)
    if fault_type == '3P':
        i1, i2, i0 = e / (z1 + rf), 0j, 0j
    elif fault_type == '2P':
        i1 = e / (z1 + z2 + rf)
        i2, i0 = -i1, 0j
    elif fault_type == '1P-G':
        i1 = e / (z1 + z2 + z0 + 3 * rf)
        i2 = i0 = i1
    else:
        raise ValueError('Unknown fault type.')
    ia = i0 + i1 + i2
    ib = i0 + a*a*i1 + a*i2
    ic = i0 + a*i1 + a*a*i2
    if fault_type == '1P-G':
        ia, ib, ic = ib, ic, ia  # C-to-ground fault
    def clean(value):
        return 0.0 if abs(value) < 1e-9 else abs(value)
    phases = {k: clean(v) for k, v in zip(('A','B','C'), (ia,ib,ic))}
    return {'fault_type': fault_type, 'resistance_ohm': rf, 'phase_currents_a': phases,
            'fault_current_a': max(phases.values()), 'residual_current_a': clean(3*i0),
            'sequence_currents_a': {'I1': abs(i1), 'I2': abs(i2), 'I0': abs(i0)}}
