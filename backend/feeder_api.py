from flask import Blueprint, jsonify, request
from .power_system import load_defaults
from .feeder import load_feeder_defaults, calculate_feeder

feeder_api = Blueprint('feeder_api', __name__)

@feeder_api.get('/api/network/feeder')
def get_feeder():
    return jsonify(calculate_feeder(load_defaults(), load_feeder_defaults()))

@feeder_api.post('/api/network/feeder')
def post_feeder():
    try:
        payload = request.get_json(silent=True)
        if not isinstance(payload,dict):
            raise ValueError('Expected a JSON object.')
        return jsonify(calculate_feeder(payload['source_config'],payload['feeder_config'],payload.get('fault')))
    except (ValueError, TypeError, KeyError, ArithmeticError, AttributeError) as exc:
        return jsonify({'error':str(exc)}),400
