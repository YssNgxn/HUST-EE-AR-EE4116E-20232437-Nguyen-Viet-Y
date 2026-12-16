
# Milestone 3 – Protection Settings and Coordination

## 1. Objectives

Develop protection settings and coordination functions
for the 24 kV distribution network.

## 2. Implemented Features

### Tab 4 – Feeder Protection Relay Settings

- Phase and earth overcurrent protection.
- IEC inverse-time and definite-time characteristics.
- CT ratio and circuit breaker opening time.
- Relay operating time calculation.

### Tab 5 – Automatic Recloser Settings

- Schneider Electric U27 reference equipment.
- Fast and slow protection profiles.
- Automatic reclosing sequences and dead times.
- Protection initiation matrix.
- High-current lockout and closing interlocks.
- JSON settings import and export.

### Tab 6 – Time-Current Protection Coordination

- Type K and Type T fuse characteristics.
- Minimum melting and total clearing curves.
- Interactive logarithmic TCC diagram.
- Coordination time interval calculation.
- Fuse-saving and fuse-clearing assessment.
- Bolted-fault coordination summary.
- CSV result export.

## 3. Calculation Modules

| File | Description |
| --- | --- |
| protection.py | Overcurrent protection characteristics |
| relay.py | Feeder relay calculations |
| recloser.py | Recloser settings and response |
| fuse.py | Fuse characteristic model |
| coordination.py | Protection coordination analysis |

## 4. Model Limitations

- Fuse characteristic data are approximate.
- Protection timing uses simplified models.
- Fuse thermal accumulation and cooling are not modeled.
- Results are intended for educational purposes only.

## 5. References

- Schneider Electric U-Series Recloser documentation.
- Schneider Electric ADVC Controller documentation.
- S&C Positrol Fuse Links TCC 165-6, 165-6-2,
  170-6 and 170-6-2.

## 6. Development Status

Protection calculation modules and their corresponding
interfaces have been implemented.

Dynamic fault simulation and final application testing
will be addressed in Milestone 4.
