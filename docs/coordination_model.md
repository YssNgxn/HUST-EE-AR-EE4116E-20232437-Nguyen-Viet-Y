# Time-current protection coordination (Tab 6)

The analysis uses the applied canonical source, feeder, relay and recloser configurations. The fault selection inside Tab 6 does not change the Tab 3 fault or a previously uploaded settings snapshot. All timing values are in seconds and currents are primary RMS amperes.

## Calculation conventions

- The 3P and 2P curves represent the earliest enabled phase overcurrent element. For a modeled 1P-G fault, the phase and residual magnitudes are equal, and both phase and earth elements compete. The selected relay/AR plotting basis may be operating time or total clearing time (including opening delay).
- CB/AR and CB/fuse grading uses the upstream relay operating time minus the downstream device's total clearing time, compared with the user-configured CTI (default 0.30 s).
- Cold-fuse single-shot saving compares fuse MM against AR Fast clearing time; the desired margin is strictly positive. Fuse clearing compares AR Slow operating time against fuse TC with a strictly positive margin. These are simplified illustrative comparisons, not multi-shot coordination criteria.
- Only devices in the radial fault path are compared. A no-pickup or missing fuse datum yields NOT EVALUABLE instead of treating the absent time as zero or infinity.
- Model-only relay grading is designated MODEL PASS / MODEL FAIL. Within the approximate fuse curve range, EST. PASS / EST. FAIL denotes a graphical estimate, not verification. Any extrapolated or adjusted fuse timing is UNVERIFIED regardless of numeric margin. Unsupported fuse ratings are not silently substituted.
- The plot shows sampled inverse/definite-time relay envelopes and the available fuse graph anchors in logarithmic coordinates. Short-time extrapolated fuse values can be displayed in tables, with a warning, but are not plotted as published curves.
- Bolted-fault summaries use a separate static fault at every defined network location and each fault type. They are not chronological sequences. Dynamic operation, reset, closing permissives, fault clearing and thermal effects are separate modeling tasks. Fuse-link preload/cooling, transformer inrush and full tolerances are not considered; a transformer internal fault is not modeled as a transient tap fault.

## References
S&C Positrol time-current characteristic curves and data assumptions are documented in fuse_model.md. For technical background on repeated-shot fuse coordination, see S&C Technical Paper 200-T76, The Use of Cooling-Factor Curves for Coordinating Fuses and Reclosers: https://www.sandc.com/globalassets/sac-electric/documents/public---documents/sales-manual-library---external-view/technical-paper-200-t76.pdf.

Educational application only. Do not use these computations as field protection settings.
