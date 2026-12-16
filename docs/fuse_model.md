# Fuse time-current characteristic model

## Reference
S&C Positrol distribution fuse links:
- K speed: [Minimum melting TCC 165-6](https://www.sandc.com/globalassets/sac-electric/documents/public---documents/sales-manual-library---external-view/tcc-number-165-6.pdf), [Total clearing TCC 165-6-2](https://www.sandc.com/globalassets/sac-electric/documents/public---documents/sales-manual-library---external-view/tcc-number-165-6-2.pdf).
- T speed: [Minimum melting TCC 170-6](https://www.sandc.com/globalassets/sac-electric/documents/public---documents/sales-manual-library---external-view/tcc-number-170-6.pdf), [Total clearing TCC 170-6-2](https://www.sandc.com/globalassets/sac-electric/documents/public---documents/sales-manual-library---external-view/tcc-number-170-6-2.pdf).
- [Preloading adjustment factors, Information Bulletin 352-195](https://www.sandc.com/globalassets/sac-electric/documents/public---documents/sales-manual-library---external-view/information-bulletin-352-195.pdf).

## Dataset and assumptions
The JSON stores coarse, rounded graphical estimates read from the published PDF charts at selected times from 0.03 s to 100 s, not the manufacturer's original Excel coordinates. They are representative educational approximations, not validated settings. Supported ratings are 15, 25 and 40 A for both K and T speeds. Other ratings have no modeled curve; do not substitute a neighboring curve. The source curves assume 25 °C and no initial load. This milestone does not apply preload correction, cooling, accumulated thermal damage or equipment-specific interrupting limits.

Minimum melting (MM) is the earliest represented melting time. Total clearing (TC) includes melting and arc interruption; TC is used for prospective interruption. Fuse saving compares upstream fast clearing time against the MM time. Fuse clearing coordination compares the fuse TC time against upstream protective operation time. Both comparisons are preliminary and must be evaluated at the same network fault condition.

For a known characteristic, interpolate linearly in log-current/log-time coordinates. Above the last tabulated point, the model extrapolates the final two points with illustrative floors of 5 ms for MM and 20 ms for TC. These are explicitly artificial short-time estimates, not published physical limits. Such results must not be treated as verified coordination or displayed as a confirmed PASS. An unavailable time (unsupported rating or below tabulated range) is represented by null; this does not prove the fuse can never melt. No fault current means no modeled fault operation.

## Integration
The backend/fuse.py module loads data/fuse_tcc.json, evaluates the individual fuse characteristics and obtains the fault current through each FCO from the applied feeder model. The same functions will be used by the coordination analysis and dynamic fault simulator.

This application is for academic demonstration only and is not suitable for real power system protection settings.
