"""JSON endpoints for Tab 2."""
from flask import Blueprint, jsonify, request
from .power_system import load_defaults, calculate_source

source_api = Blueprint("source_api", __name__)


@source_api.get("/api/network/source")
def get_source():
    return jsonify(calculate_source(load_defaults()))


@source_api.post("/api/network/source")
def post_source():
    try:
        return jsonify(calculate_source(request.get_json(silent=True)))
    except (ValueError, TypeError, ArithmeticError) as exc:
        return jsonify({"error": str(exc)}), 400