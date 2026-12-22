# Dynamic fault simulation (Tab 7)

The simulation consumes the versioned JSON snapshot exported and uploaded in Tab 5; live edits in other tabs only affect Tab 7 after another Upload Settings. The simulation is an event-driven radial RMS model, not a real-time power-system transient solver. Playback speed changes display time only.

## Event model
- Recompute the selected prospective fault from the uploaded source and feeder configurations. Only the devices on its radial path experience that fault current.
- Calculate relay and recloser operating times using the applied IEC/DT settings and the first enabled element. A trip output is followed by the applicable opening delay. Once issued, the trip remains pending even if another device clears the fault.
- Relay pickup timers reset when fault current is interrupted; no inverse-time relay memory is represented.
- Apply the recloser shot profile and initiation matrix, high-current lockout, hot line tag, work tag, and closing permissive. Dead time starts at contact opening. Reclaim runs after closing when there is no energized fault through the recloser. Each AR protective opening increments the shot counter.
- An illustrative transient fault extinguishes after 0.2 s continuously without energized fault current. A permanent fault remains present until isolated; manual closing can re-energize it.
- Fuse melting and total clearing use accumulated equivalent energized time at the single prospective fault current with no cooling. A melted link is considered open if another device interrupts current. Graphical and extrapolated fuse data are approximate; unsupported fuse timings are not predicted. This is not a validated thermal or arc model.
- Local/SCADA manual operations are instantaneous modeled commands; an AR manual trip cancels reclosing. The modeled HLT/work-tag/closing permissive block AR manual closing. The upstream breaker has no automatic reclosing in this model.
- At equal times, trip-output events are processed before interruption events. A 180 s observation horizon and command limit prevent unbounded runs.

## Default demonstration scenarios
| Scenario | Location | Fault | Resistance | Nature |
|---|---|---|---:|---|
| Transient main feeder | F3 | 3P | 0 ohm | Transient |
| Permanent main feeder | F3 | 3P | 0 ohm | Permanent |
| Selective branch fuse | FT2 | 3P | 60 ohm | Permanent |
| Upstream feeder | F0 | 3P | 0 ohm | Permanent |
| SEF inhibition example | F4 | 1P-G | 1000 ohm | Permanent |

These illustrative scenarios depend on the default settings and topology. Increasing fault current can cause loss of fuse-saving coordination. No predicted timing or setting is certified for actual electrical operation.
