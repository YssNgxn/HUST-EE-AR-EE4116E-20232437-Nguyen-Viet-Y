# HUST-EE-AR-EE4116E-20232437-Nguyen-Viet-Y

# Automatic Recloser and Protection Coordination Simulator

## 1. Project Information

- University: Hanoi University of Science and Technology (HUST)
- School: School of Electrical and Electronics Engineering
- Course: Automation and Control in Power Systems (EE4116E)
- Lecturer: Dr. Nguyen Xuan Tung
- Student: Nguyen Viet Y
- Student ID: 20232437
- Academic Semester: 2026.1

## 2. Project Overview

This project aims to develop a web-based simulation
application for automatic recloser configuration and
protection coordination in a 24 kV distribution network.

The application integrates power system calculations,
overcurrent protection, automatic reclosing logic,
time-current coordination, and dynamic fault simulation.

The calculation engine is developed in Python, while
the user interface is implemented using HTML, CSS,
and JavaScript.

The project follows a modular and milestone-based
development approach to support implementation,
verification, and future expansion.

## 3. Reference Equipment

- Manufacturer: Schneider Electric
- Auto Recloser: U-Series U27
- Rated Voltage: 27 kV
- Rated Continuous Current: 630 A
- Rated Short-Circuit Breaking Current: 12.5 kA
- Interruption Technology: Vacuum
- Controller: ADVC
- Operator Interface: flexVUE
- Configuration Software: WSOS5

The application is an educational simulator inspired
by commercial recloser equipment and configuration
software.

The selected equipment is used as a technical reference
rather than a complete representation of the commercial
hardware and controller firmware.

Final equipment suitability will be evaluated based
on the calculated network conditions.

## 4. Application Features

| Tab | Description | Status |
| --- | --- | --- |
| 1 | Theoretical Background | Completed |
| 2 | 110 kV System and 110/24 kV Substation | Completed |
| 3 | 24 kV Distribution Feeder and Loads | Completed |
| 4 | Feeder Protection Relay Settings | Planned |
| 5 | Automatic Recloser Settings | Planned |
| 6 | Time-Current Protection Coordination | Planned |
| 7 | Single-Line Diagram and Fault Simulation | Planned |

### 4.1. Theoretical Background

The theoretical background module consists of
eight technical topics:

1. Introduction to Automatic Reclosing.
2. Recloser Hardware and Operating Principle.
3. Schneider U-Series and ADVC Controller.
4. Automatic Reclosing Sequence.
5. AR Initiation and Blocking Logic.
6. Three-Level Protection Coordination.
7. Time-Current Characteristics and Selectivity.
8. Factors Affecting Protection Coordination.

The module includes technical explanations,
mathematical expressions, equipment specifications,
single-line diagrams, operating sequences,
protection logic flowcharts, and illustrative
time-current characteristics.

### 4.2. Planned Calculation and Simulation Features

- Power source and transformer modeling.
- Distribution feeder impedance calculation.
- Three-phase short-circuit calculation.
- Phase-to-phase short-circuit calculation.
- Single-phase-to-earth fault calculation.
- Phase and earth overcurrent protection settings.
- IEC inverse-time protection characteristics.
- Automatic reclosing sequence configuration.
- AR initiation and blocking logic.
- Fuse-saving and fuse-blowing coordination.
- Time-current characteristic visualization.
- Protection coordination assessment.
- Dynamic single-line diagram.
- Fault simulation and event logging.
- JSON-based settings management.

## 5. Technology Stack

| Technology | Purpose |
| --- | --- |
| Python | Backend and electrical calculations |
| Flask | Web application framework |
| HTML5 | Application structure |
| CSS3 | Interface styling and responsive layout |
| JavaScript | User interaction and dynamic behavior |
| SVG | Technical diagrams and visualization |
| JSON | Protection settings and configuration data |
| Git | Version control |
| GitHub | Source code repository and development tracking |

## 6. Project Structure

```text
project/
├── backend/
│   ├── __init__.py
│   ├── power_system.py
│   ├── transformer.py
│   ├── source_api.py
│   ├── feeder.py
│   ├── short_circuit.py
│   └── feeder_api.py
├── data/
│   ├── network_defaults.json
│   └── feeder_defaults.json
├── docs/
├── settings/
├── static/
│   ├── css/
│   │   ├── style.css
│   │   ├── theory.css
│   │   ├── source.css
│   │   └── feeder.css
│   ├── images/
│   │   └── theory/
│   │       ├── vacuum-interrupter.svg
│   │       └── recloser-block-diagram.svg
│   └── js/
│       ├── app.js
│       ├── theory.js
│       ├── source.js
│       └── feeder.js
├── templates/
│   ├── index.html
│   └── tabs/
│       ├── theory.html
│       ├── source.html
│       └── feeder.html
├── tests/
│   └── test_power_system.py
├── app.py
├── requirements.txt
├── .gitignore
├── PROMPT_LOG.md
└── README.md
```

### Directory and File Descriptions

| Directory or File | Description |
| --- | --- |
| backend/ | Electrical calculation and simulation modules |
| data/ | Network and equipment datasets |
| docs/ | Project reports and technical documentation |
| settings/ | Protection configuration files |
| static/css/ | Application stylesheets |
| static/images/ | Technical diagrams and graphical resources |
| static/js/ | Frontend JavaScript modules |
| templates/ | Flask HTML templates |
| tests/ | Calculation and simulation verification |
| app.py | Main Flask application |
| requirements.txt | Python dependencies |
| PROMPT_LOG.md | AI-assisted development documentation |
| README.md | Project overview and execution instructions |

Some directories are reserved for implementation
in subsequent milestones.


## 7. Development Progress

- [x] Milestone 1: Project initialization and theoretical background
- [x] Milestone 2: Power system modeling and short-circuit calculation
- [x] Milestone 3: Protection settings and coordination
- [ ] Milestone 4: Fault simulation, testing, and final documentation

Current status: Milestone 3 development completed.

The power system calculation engine, feeder protection
relay settings, automatic recloser settings and
time-current protection coordination have been implemented.

Dynamic fault simulation and final application testing
will be completed in Milestone 4.


### 7.1. Milestone 1 – Completed

- Private GitHub repository established.
- Development environment configured.
- Python virtual environment created.
- Flask application initialized.
- Modular project directory structure established.
- Reference recloser equipment selected.
- Seven-tab web interface implemented.
- Eight theoretical topics completed.
- Technical diagrams and mathematical expressions integrated.
- Interface rendering issues resolved.
- AI-assisted development documented.

### 7.2. Milestone 2 – Completed

- 110 kV power source modeling.
- 110/24 kV power transformer modeling.
- Short-circuit power and system reactance input modes.
- YNd11 transformer configuration.
- Zig-zag grounding transformer and neutral grounding resistor.
- Per-unit and sequence impedance calculations.
- Configurable 24 kV radial distribution feeder.
- Distribution transformer and FCO configuration.
- Configurable recloser location.
- Three-phase, phase-to-phase, and single-phase-to-earth fault calculations.
- Phase current and residual current calculations.
- Fault current distribution visualization.
- JSON-based communication between frontend and Python backend.
- Integration of Tab 2 and Tab 3.

The calculation model is based on symmetrical
components and equivalent Thevenin impedances.

Detailed end-to-end numerical verification remains
pending.

### 7.3. Milestone 3 – Planned

- Feeder protection relay settings.
- Automatic recloser protection settings.
- Automatic reclosing logic matrix.
- Fuse characteristic modeling.
- Time-current curve visualization.
- Protection coordination assessment.
- Settings import and export.

### 7.4. Milestone 4 – Planned

- Event-driven fault simulation.
- Dynamic single-line diagram.
- Protection operation and switching visualization.
- Event logging.
- Fault scenario testing.
- Final technical documentation.
- Application demonstration video.

### Current Status

Milestones 1 and 2 have been implemented.

The application currently includes three functional
modules:

- Tab 1: Theoretical Background.
- Tab 2: 110 kV System and 110/24 kV Substation.
- Tab 3: 24 kV Distribution Feeder and Loads.

The next development stage focuses on feeder relay
settings, automatic recloser configuration, fuse
characteristics, and time-current protection
coordination.

Full integration and numerical validation remain
pending.

### AI-Assisted Development

The AI-assisted development process, reconstructed
prompts, critical evaluations, and implementation
results are documented in [PROMPT_LOG.md](PROMPT_LOG.md).

## 8. Development Environment and Installation

### 8.1. Development Environment

- Python 3.15.2
- Flask 3.1.3
- Visual Studio Code
- Windows
- Git

### 8.2. Clone the Repository

```bash
git clone https://github.com/YssNgxn/HUST-EE-AR-EE4116E-20232437-Nguyen-Viet-Y.git
```

Navigate to the project directory:

```bash
cd HUST-EE-AR-EE4116E-20232437-Nguyen-Viet-Y
```

The repository is private. Authorized GitHub
access is required.

### 8.3. Create a Virtual Environment

```powershell
py -m venv .venv
```

### 8.4. Activate the Virtual Environment

```powershell
.\.venv\Scripts\Activate.ps1
```

If PowerShell prevents script execution, apply
the following temporary execution policy:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
```

Then activate the virtual environment again.

### 8.5. Install Dependencies

```powershell
python -m pip install -r requirements.txt
```

### 8.6. Run the Application

```powershell
python app.py
```

Open the following address in a web browser:

http://127.0.0.1:5000

To stop the development server, press Ctrl+C
in the terminal.

## 9. References

1. Schneider Electric, U-Series Automatic Circuit
   Recloser Technical Documentation.

2. Schneider Electric, PowerLogic ADVC Controller
   Operations Manual.

3. Schneider Electric, WSOS5 Configuration Software
   Documentation.

4. Eaton, Recloser Technical Documentation and
   Fuse-Recloser Coordination References.

Additional topic-specific technical references
are provided within the theoretical background
module of the application.

## 10. Disclaimer

This application is developed for academic and
educational purposes only.

The application is an independent simulator and
is not an official Schneider Electric software product.

Illustrative protection settings, schematic
characteristics, and simplified network models
must not be interpreted as validated settings
for actual electrical installations.

The application is not intended for direct control
or protection of real power systems.