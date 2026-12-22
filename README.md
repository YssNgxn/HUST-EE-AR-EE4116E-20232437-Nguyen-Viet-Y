# Automatic Recloser and Protection Coordination Simulator

## Project information

- University: Hanoi University of Science and Technology (HUST)
- School: School of Electrical and Electronics Engineering
- Course: Automation and Control in Power Systems (EE4116E)
- Lecturer: Dr. Nguyen Xuan Tung
- Student: Nguyen Viet Y
- Student ID: 20232437
- Semester: 2026.1

## Overview

An educational Flask web application for configuring a 110/24 kV substation and a radial 24 kV distribution feeder, calculating prospective fault currents, setting overcurrent protection, evaluating time-current coordination and visualizing automatic reclosing. The reference equipment is Schneider Electric U-Series 27 kV, ADVC controller, FlexVUE operator interface and WSOS5 configuration software. The web interface is an independent educational implementation.

## Features

| Tab | Function |
|---|---|
| 1 | Theoretical Background |
| 2 | 110 kV System and 110/24 kV Substation |
| 3 | 24 kV Distribution Feeder and Loads; 3P, 2P and 1P-G faults |
| 4 | Feeder Protection Relay Settings |
| 5 | Automatic Recloser Settings, initiation logic, JSON import/export and Upload Settings |
| 6 | Log-log TCC, fault-current reference markers, coordination margins and CSV export |
| 7 | Dynamic single-line diagram, device status, reclosing timers, event log and CSV export |

## Installation (Windows PowerShell)

Clone the private repository using an authorized GitHub account, then open the project folder in VS Code.

```powershell
git clone https://github.com/YssNgxn/HUST-EE-AR-EE4116E-20232437-Nguyen-Viet-Y.git
cd HUST-EE-AR-EE4116E-20232437-Nguyen-Viet-Y
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Open http://127.0.0.1:5000 in a web browser. Press Ctrl+C in the terminal to stop the server. These commands use the virtual environment executable directly, so PowerShell script activation is not required.

Reference development environment: Windows, VS Code, Python 3.15.2, Flask 3.1.3.

## Usage

1. Apply the source and transformer inputs in Tab 2, then the feeder and load inputs in Tab 3.
2. Apply feeder relay settings in Tab 4 and recloser settings in Tab 5.
3. Inspect the protection curves and margins in Tab 6; select a fault condition and calculate coordination.
4. In Tab 5, click Calculate & Apply and Upload Settings. The validated snapshot is stored for Tab 7 and exported as a JSON file. After changing any applied configuration, upload again to update the simulator.
5. In Tab 7 select a scenario, start playback and inspect the single-line diagram, relay/recloser states and event log. Export the CSV if needed.
6. To restore an exported configuration, use Import JSON in Tab 5, then Upload Settings before running the simulation.

### Demonstration scenarios (default settings)

| Scenario | Position | Fault | Rf (ohm) | Nature | Expected model result |
|---|---|---|---:|---|---|
| Transient main feeder | F3 | 3P | 0 | Transient | Successful reclose |
| Permanent main feeder | F3 | 3P | 0 | Permanent | AR lockout after four trips |
| Selective branch fuse | FT2 | 3P | 60 | Permanent | FCO-2 isolates the branch |
| Upstream feeder | F0 | 3P | 0 | Permanent | Feeder breaker opens |
| SEF blocking | F4 | 1P-G | 1000 | Permanent | AR initiation blocked |

## Testing

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

The available backend regression suite passed 16 tests in the development workspace. Browser verification and the recorded demonstration are separate steps. Results depend on the selected settings and model assumptions.

## Repository organization

```text
backend/        Network, protection, coordination and simulation calculations
data/           Default network/protection inputs and fuse characteristic data
docs/           Model notes and technical report
settings/       Exported configuration
static/         CSS, JavaScript and images
templates/      HTML and tab components
tests/          Backend regression tests
app.py          Flask application entry point
requirements.txt
README.md
PROMPT_LOG.md
.gitignore
```

## Development milestones

1. Project initialization and theoretical background.
2. Power system modeling and short-circuit calculations.
3. Protection settings, fuse modeling and coordination.
4. Dynamic simulation, regression testing and submission documentation.

## Reference material

- Schneider Electric: U-Series automatic circuit recloser and ADVC controller technical documentation; WSOS5 configuration software.
- S&C Electric Company: Positrol K/T fuse time-current curves 165-6, 165-6-2, 170-6 and 170-6-2 (see docs/fuse_model.md).
- Model assumptions and calculation conventions: docs/coordination_model.md and docs/simulation_model.md.

## Limitations

The radial sequence-network and event-driven RMS models are simplified educational tools. Fuse curves are approximate graphical estimates, with limited supported ratings and no validated multi-shot thermal/cooling model. No field setting, equipment rating or protection coordination is certified. This application must not be used for operation or protection of real electrical networks.
