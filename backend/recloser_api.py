from flask import Blueprint, jsonify, request
from .recloser import load_recloser_defaults, calculate_recloser, validate_settings
from .feeder import calculate_feeder

recloser_api = Blueprint('recloser_api', __name__)


@recloser_api.get('/api/protection/recloser')
def get_recloser():
    return jsonify(calculate_recloser(load_recloser_defaults()))


@recloser_api.post('/api/protection/recloser')
def post_recloser():
    try:
        p = request.get_json(silent=True)
        if not isinstance(p, dict):
            raise ValueError('Expected a JSON object.')
        feeder = calculate_feeder(p['source_config'], p['feeder_config'], p['fault']) if p.get('source_config') is not None else None
        return jsonify(calculate_recloser(p['recloser_config'], feeder))
    except (ValueError, TypeError, KeyError, ArithmeticError, AttributeError) as exc:
        return jsonify({'error': str(exc)}), 400


@recloser_api.post('/api/protection/settings')
def post_settings():
    try:
        return jsonify(validate_settings(request.get_json(silent=True)))
    except (ValueError, TypeError, KeyError, ArithmeticError, AttributeError) as exc:
        return jsonify({'error': str(exc)}), 400
