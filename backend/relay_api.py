from flask import Blueprint, jsonify, request
from .relay import load_relay_defaults, calculate_relay
from .feeder import calculate_feeder

relay_api = Blueprint('relay_api', __name__)


@relay_api.get('/api/protection/relay')
def get_relay():
    return jsonify(calculate_relay(load_relay_defaults()))


@relay_api.post('/api/protection/relay')
def post_relay():
    try:
        p = request.get_json(silent=True)
        if not isinstance(p, dict):
            raise ValueError('Expected a JSON object.')
        feeder = calculate_feeder(p['source_config'], p['feeder_config'], p['fault']) if p.get('source_config') is not None else None
        return jsonify(calculate_relay(p['relay_config'], feeder))
    except (ValueError, TypeError, KeyError, ArithmeticError, AttributeError) as exc:
        return jsonify({'error': str(exc)}), 400
