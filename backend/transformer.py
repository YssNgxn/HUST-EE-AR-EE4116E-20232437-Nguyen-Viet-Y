"""Transformer equivalent impedance, referred to its 24 kV side."""
import math


def transformer_impedance(rated_mva, secondary_kv, uk_percent, loss_kw):
    z = uk_percent / 100 * secondary_kv**2 / rated_mva
    r = (loss_kw / 1000) * secondary_kv**2 / rated_mva**2
    if r > z:
        raise ValueError("Transformer resistance exceeds impedance magnitude. Check uk and load loss.")
    return complex(r, math.sqrt(max(0, z*z-r*r)))
