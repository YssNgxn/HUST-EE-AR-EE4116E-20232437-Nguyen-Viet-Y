from flask import Blueprint,jsonify,request
from .simulation import prepare_simulation,run_simulation

simulation_api=Blueprint('simulation_api',__name__)

@simulation_api.post('/api/simulation/prepare')
def prepare():
    try:
        p=request.get_json(silent=True)
        if not isinstance(p,dict): raise ValueError('Expected JSON object.')
        return jsonify(prepare_simulation(p['settings']))
    except (ValueError,TypeError,KeyError,ArithmeticError,AttributeError) as e:
        return jsonify({'error':str(e)}),400

@simulation_api.post('/api/simulation/run')
def run():
    try:
        p=request.get_json(silent=True)
        if not isinstance(p,dict): raise ValueError('Expected JSON object.')
        return jsonify(run_simulation(p['settings'],p['scenario'],p.get('commands')))
    except (ValueError,TypeError,KeyError,ArithmeticError,AttributeError) as e:
        return jsonify({'error':str(e)}),400
