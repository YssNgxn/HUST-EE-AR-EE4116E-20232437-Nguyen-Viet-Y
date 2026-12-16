"""Cold fuse TCC approximation for coursework. Primary amperes, seconds.
No real-world coordination or device selection is certified by this model.
"""
import json
import math
from functools import lru_cache
from pathlib import Path
from .power_system import number


@lru_cache(maxsize=1)
def load_fuse_data():
    data = json.loads((Path(__file__).resolve().parents[1] / 'data' / 'fuse_tcc.json').read_text(encoding='utf-8'))
    for ratings in data['curves'].values():
        for curves in ratings.values():
            for points in curves.values():
                if len(points) < 2 or any(i <= 0 or t <= 0 for i,t in points):
                    raise ValueError('Invalid fuse characteristic data.')
                if any(i2 <= i1 or t2 >= t1 for (i1,t1),(i2,t2) in zip(points,points[1:])):
                    raise ValueError('Fuse points must have ascending current and descending time.')
    return data


def supported_ratings(fuse_type):
    return sorted(map(float, load_fuse_data()['curves'].get(fuse_type, {})))


def fuse_curves(fuse_type, rating_a):
    rating = number(rating_a, 'Fuse rating')
    ratings = load_fuse_data()['curves'].get(fuse_type, {})
    return ratings.get(str(int(rating))) if rating.is_integer() else None


def log_interpolate(current_a, point1, point2):
    i1,t1 = point1
    i2,t2 = point2
    fraction = math.log(current_a/i1)/math.log(i2/i1)
    return math.exp(math.log(t1) + fraction*math.log(t2/t1))


def curve_response(points, current_a, floor_s, rating_a):
    """Return model time and quality, not a guarantee of fuse performance."""
    if current_a == 0:
        return {'time_s': None, 'status': 'no_fault_current'}
    if current_a < 2*rating_a:
        return {'time_s': None, 'status': 'below_minimum_melting_current'}
    if current_a < points[0][0]:
        return {'time_s': None, 'status': 'below_curve_range'}
    if current_a > points[-1][0]:
        try:
            t = log_interpolate(current_a, points[-2], points[-1])
        except (ValueError, OverflowError):
            t = 0.0
        return {'time_s': max(floor_s,t), 'status': 'short_time_estimate'}
    for p1,p2 in zip(points,points[1:]):
        if p1[0] <= current_a <= p2[0]:
            return {'time_s': log_interpolate(current_a,p1,p2), 'status': 'graph_interpolation'}
    return {'time_s': None, 'status': 'outside_curve_range'}


def evaluate_fuse(fuse_type, rating_a, phase_current_a):
    """Cold, sustained phase fault through one branch fuse.
    An unavailable timing is returned as None, never zero or infinity.
    Short-time extrapolation is marked separately from graphical interpolation.
    """
    rating = number(rating_a, 'Fuse rating')
    current = number(phase_current_a, 'Fuse phase current', True)
    data = load_fuse_data()
    curves = fuse_curves(fuse_type,rating)
    result = {'fuse_type':fuse_type, 'rating_a':rating, 'phase_current_a':current,
              'supported':curves is not None, 'quality':data['data_quality']}
    if curves is None:
        result.update(minimum_melting={'time_s':None,'status':'unsupported_rating'},
                      total_clearing={'time_s':None,'status':'unsupported_rating'})
        return result
    model = data['short_time_model']
    mm = curve_response(curves['minimum_melting'],current,model['min_melting_floor_s'],rating)
    tc = curve_response(curves['total_clearing'],current,model['clearing_floor_s'],rating)
    if mm['time_s'] is not None and tc['time_s'] is not None and tc['time_s'] < mm['time_s']:
        tc = {'time_s':mm['time_s'],'status':'model_adjustment'}
    result.update(minimum_melting=mm, total_clearing=tc)
    return result


def evaluate_feeder_fuses(feeder):
    """Use the actual per-device phase current from Tab 3, not residual current."""
    selected = feeder['selected_fault']
    results = []
    for index,load in enumerate(feeder['load_results'],1):
        device = f'FCO-{index}'
        current = selected['device_currents_a'][device]['phase_a']
        r = evaluate_fuse(load['fuse_type'],load['fuse_rating_a'],current)
        results.append({'id':device,'transformer':load['id'],'bus':load['bus'],
                        'downstream_of_recloser':load['downstream_of_recloser'],
                        'load_current_a':load['load_current_a'],
                        'on_fault_path':device==selected['location']['fuse_id'],
                        **r})
    return results
