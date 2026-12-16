"""Source, transformer and grounding equivalents for the radial network."""
import json
import math
from pathlib import Path
from .transformer import transformer_impedance


def load_defaults():
    path = Path(__file__).resolve().parents[1] / "data" / "network_defaults.json"
    return json.loads(path.read_text(encoding="utf-8"))


def number(value, name, allow_zero=False):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"{name} must be a number.")
    if not math.isfinite(value) or value < 0 or (value == 0 and not allow_zero):
        raise ValueError(f"Invalid {name}: must be finite and {'non-negative' if allow_zero else 'positive'}.")
    return float(value)


def impedance_dict(z, base):
    return {"r_ohm": z.real, "x_ohm": z.imag, "magnitude_ohm": abs(z),
            "r_pu": z.real/base, "x_pu": z.imag/base, "magnitude_pu": abs(z)/base}


def calculate_source(config):
    """Return canonical input and results. All currents are primary RMS amperes."""
    if not isinstance(config, dict):
        raise ValueError("Expected a JSON object.")
    try:
        s, t, g = (config[k] for k in ("source", "transformer", "grounding"))
        if not all(isinstance(v, dict) for v in (s,t,g)):
            raise ValueError("Source, transformer and grounding must be objects.")
        uh = number(s["voltage_kv"], "Source voltage")
        ul = number(t["secondary_kv"], "Secondary voltage")
        if uh != 110 or ul != 24 or t["primary_kv"] != uh or t["vector_group"] != "YNd11":
            raise ValueError("This model requires 110/24 kV and YNd11.")
        if g["method"] != "zigzag_ngr":
            raise ValueError("Only zig-zag with neutral resistance is implemented.")
        m = number(s["xr_ratio"], "Source X/R ratio")
        base = number(config["base_mva"], "Base power")
        prefault = number(config["prefault_pu"], "Prefault voltage")
        if config["frequency_hz"] != 50:
            raise ValueError("This model uses 50 Hz.")
        mode = s["mode"]
        if mode == "power":
            sk = number(s["short_circuit_mva"], "Short-circuit power")
            mag = uh**2/sk
            r = mag/math.hypot(1,m)
            xs = r*m
        elif mode == "reactance":
            xs = number(s["reactance_ohm"], "Source reactance")
            r = xs/m
            sk = uh**2/math.hypot(r,xs)
        else:
            raise ValueError("Unknown source input mode.")
        rated = number(t["rated_mva"], "Transformer rated power")
        uk = number(t["uk_percent"], "Transformer short-circuit voltage")
        loss = number(t["loss_kw"], "Transformer load loss", True)
        rn = number(g["neutral_resistance_ohm"], "Neutral grounding resistance", True)
        r0 = number(g["r0_ohm"], "Grounding transformer R0", True)
        x0 = number(g["x0_ohm"], "Grounding transformer X0", True)
    except KeyError as exc:
        raise ValueError(f"Missing field: {exc.args[0]}") from exc

    zh, zl = uh**2/base, ul**2/base
    zs = complex(r,xs)
    zs_lv = zs*(ul/uh)**2
    zt = transformer_impedance(rated,ul,uk,loss)
    z1 = zs_lv+zt
    z2 = z1
    z0 = complex(r0+3*rn,x0)
    e = prefault*ul*1000/math.sqrt(3)
    i3 = e/abs(z1)
    i2 = math.sqrt(3)*e/abs(z1+z2)
    ig = 3*e/abs(z1+z2+z0)
    canonical = {"source":{"mode":mode,"voltage_kv":uh,"short_circuit_mva":sk,"reactance_ohm":xs,"xr_ratio":m},
                 "transformer":{"primary_kv":uh,"secondary_kv":ul,"rated_mva":rated,"uk_percent":uk,"loss_kw":loss,"vector_group":"YNd11"},
                 "grounding":{"method":"zigzag_ngr","neutral_resistance_ohm":rn,"r0_ohm":r0,"x0_ohm":x0},
                 "base_mva":base,"prefault_pu":prefault,"frequency_hz":50}
    result = {"config":canonical,
            "source_110kv":impedance_dict(zs,zh),"source_24kv":impedance_dict(zs_lv,zl),
            "transformer_24kv":impedance_dict(zt,zl),"positive_sequence":impedance_dict(z1,zl),
            "negative_sequence":impedance_dict(z2,zl),"zero_sequence":impedance_dict(z0,zl),
            "base":{"impedance_110kv_ohm":zh,"impedance_24kv_ohm":zl,
                    "current_110kv_a":base*1000/(math.sqrt(3)*uh),"current_24kv_a":base*1000/(math.sqrt(3)*ul)},
            "source_fault_current_a":prefault*sk*1000/(math.sqrt(3)*uh),
            "transformer_rated_current_hv_a":rated*1000/(math.sqrt(3)*uh),
            "transformer_rated_current_lv_a":rated*1000/(math.sqrt(3)*ul),
            "bus_faults_a":{"3P":i3,"2P":i2,"1P-G":ig},
            "bus_fault_level_mva":math.sqrt(3)*ul*i3/1000}
    # JSON must not contain NaN or Infinity, including extreme numeric inputs.
    json.dumps(result,allow_nan=False)
    return result
