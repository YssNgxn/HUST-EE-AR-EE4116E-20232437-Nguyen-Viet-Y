from flask import Blueprint, jsonify, request
from .feeder import calculate_feeder
from .coordination import calculate_coordination

coordination_api = Blueprint('coordination_api', __name__)


@coordination_api.post('/api/protection/coordination')
def post_coordination():
    try:
        p=request.get_json(silent=True)
        if not isinstance(p,dict):
            raise ValueError('Expected a JSON object.')
        feeder=calculate_feeder(p['source_config'],p['feeder_config'],p['fault'])
        return jsonify(calculate_coordination(feeder,p['relay_config'],p['recloser_config']))
    except (ValueError,TypeError,KeyError,ArithmeticError,AttributeError) as exc:
        return jsonify({'error':str(exc)}),400
