# Phase 4 · Campus environment

The default environment is legacy with events off. It has no debt field and
uses the original academic configuration. For headless runs use

```js
const run = createIntervention(40001, {
    environment: 'campus', events: 'manual', policy: 'rational_balanced'
});
run.engine.triggerEvent({type:'surprise',subjectId:'cn',deadlineDay:6});
run.engine.triggerEvent({type:'extension',id:'surprise',deadlineDay:8});
run.engine.triggerEvent({type:'exam',id:'ai',examDay:10});
run.engine.triggerEvent({type:'block',x:4,y:7,duration:96});
run.step();
const view = run.engine.snapshot();
```

For a browser, construct SimulationEngine with the chosen environment,
movement factory and streams. Call selectPolicy once before ticking with a
verified modelA for ML or optional risk. The Node file loader and SHA-based
seed stream factory still require browser adapters. Snapshot returns detached
data including the calendar, last decisions, scores or planner details,
current wellbeing, assignment counts, exams and estimated belief. It excludes
actual fatigue and unreleased events. The browser scene is unchanged.

## Recovery

Debt in simulated awake hours starts at zero. Clip to [0,24] after adding
0.25 each awake tick including travel, subtracting 0.25 per Nap tick or
subtracting 0.75 per Sleep tick. A full Sleep removes up to 18 hours.
These are game parameters without medical validation. At debt >= 18,
academic gains are multiplied by 0.8. On nonsleeping fatigue updates mix
90% of the usual matrix with 10% transition to Exhausted. Environment and
HMM use the same matrix. The policy observes debt separately from belief.

Define C(D) = 5 max(0,D-12). Planners add C(start) minus C(end) once per
action including travel. They propagate debt into both expected gains and
explicit productivity paths. Existing simplifications of travel fatigue and
partial HMM intervals still apply. The Rational scorer uses activity-only
debt change before duration normalization. The rule agent includes debt >=18
as a physical recovery trigger. Random retains its legal-action sampler.
There is no mandatory bedtime.

## Campus events

Off disables all events. Manual accepts requests only. Auto also draws one
private schedule from environment.events before any decisions. Day 2 brings
one additional 100-point assignment due day 6, followed four hours later by
an extension to day 8. Day 4 moves AI to day 10. Day 5 closes one connecting
path for 96 quarter-hours. Subject, release hours and path use seeded draws.
Event time is an absolute quarter-hour starting at day 1 midnight. The
semester starts at tick 28. Events take effect at the clock boundary before
the next decision. Ongoing activities continue. Closures immediately replace
affected pending routes, check access and revise planner route cache keys.
Occupants already crossing can exit. Only one closure at a time and one
surprise per semester are supported. Rejected events are logged. Submitted
work keeps its original result. Active academic notices run to their dates.

Frozen Model A estimates legacy baseline risk. Changed deadlines, activity
patterns and debt introduce distribution shift. Skip new assignments and
abstain entirely above three pending tasks. The heuristic shares that input
filter. All assignments remain ordinary decision candidates.

## Reproduction

Run npm test and npm run build. Run node scripts/phase4.js redirected to an
external JSONL file. Each seed 40001–40020 gets three policies in legacy,
campus/off and campus/auto. The script checks starts, controls and external
schedules within each condition. Actual exhaustion is measured after ticks
only. Runtime includes the entire three-student simulation and recording.

In the 20-seed pilot, full Sleep rose from 3.0 to 63.83 hours for Balanced
and 1.5 to 64.35 for Expectimax with recovery alone. Neither had a zero-Sleep
run after the change. Exhaustion fell about ten percentage points but exams
fell 3.95 and 3.88 points respectively. With auto events both submitted 80/80
on time, while exams averaged 51.58 and 51.50. Automatic closures did not
interrupt an already active path in this sample. A deterministic manual test
exercises a 6 to 26 tile A* detour. No superiority claim follows from this pilot.
