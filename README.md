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

## 3. Reference Equipment

- Manufacturer: Schneider Electric
- Auto Recloser: U-Series 27 kV
- Controller: ADVC
- Operator Interface: FlexVUE
- Configuration Software: WSOS5

The application is an educational simulator inspired
by commercial recloser equipment and configuration
software.

## 4. Planned Application Features

| Tab | Description |
| --- | --- |
| 1 | Theoretical Background |
| 2 | 110 kV System and 110/24 kV Substation |
| 3 | 24 kV Distribution Feeder and Loads |
| 4 | Feeder Protection Relay Settings |
| 5 | Automatic Recloser Settings |
| 6 | Time-Current Protection Coordination |
| 7 | Single-Line Diagram and Fault Simulation |

## 5. Technology Stack

- Python
- Flask
- HTML5
- CSS3
- JavaScript
- SVG
- JSON
- Git and GitHub

## 6. Project Structure

```text
project/
├── backend/
├── data/
├── docs/
├── settings/
├── static/
│   ├── css/
│   ├── images/
│   └── js/
├── templates/
├── tests/
├── app.py
├── requirements.txt
├── .gitignore
└── README.md
```

## 7. Development Progress

- [ ] Milestone 1: Project initialization and theoretical background
- [ ] Milestone 2: Power system modeling and short-circuit calculation
- [ ] Milestone 3: Protection settings and coordination
- [ ] Milestone 4: Fault simulation, testing, and final documentation

Current status: Milestone 1 in progress.

The project environment and initial directory
structure have been established.

## 8. Development Environment

- Python 3.15.2
- Flask 3.1.3
- Visual Studio Code
- Windows

Installation and application execution instructions
will be updated as development progresses.

## 9. References

1. Nguyen Xuan Tung, Automation and Control in
   Power Systems, HUST, 2026.

2. Schneider Electric, U-Series Automatic Circuit
   Recloser Technical Documentation.

3. Schneider Electric, ADVC Controller
   Technical Documentation.

4. Schneider Electric, WSOS5 Configuration Software.

## 10. Disclaimer

This application is developed for academic and
educational purposes only. It is not intended
for direct control or protection of real power systems.