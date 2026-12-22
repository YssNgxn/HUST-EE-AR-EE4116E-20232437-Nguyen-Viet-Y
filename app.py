from flask import Flask, render_template

from backend.source_api import source_api
from backend.feeder_api import feeder_api
from backend.relay_api import relay_api
from backend.recloser_api import recloser_api
from backend.coordination_api import coordination_api
from backend.simulation_api import simulation_api

app = Flask(__name__)

app.register_blueprint(source_api)
app.register_blueprint(feeder_api)
app.register_blueprint(relay_api)
app.register_blueprint(recloser_api)
app.register_blueprint(coordination_api)
app.register_blueprint(simulation_api)


@app.route("/")
def index():
    return render_template("index.html")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)