# UniLife AI — The Road to Finals

Watch three autonomous students share a campus for 14 days. Random samples legal
activities, Rule-based follows priorities and Rational uses the strategy you
choose. The students travel, recover, submit coursework and take three exams.

![Semester setup](docs/screenshots/setup.png)

## Launch and demonstrate

Use Node.js 24 and npm. From the project directory run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173. For a
repeatable classroom demo leave the seed at 42, choose **Balanced MDP** and
press **Start Simulation**. At 5× the semester takes about 80 seconds on
the test machine. At 1× each 15-minute tick takes 300 ms. Pause to inspect
choices, or use Restart to change settings. How it works pauses the simulation
while open. A seed is an unsigned 32-bit integer.

- Click a student or their name. Scroll Student to see physical condition,
  estimated fatigue for Rational, subject mastery, deadlines and exam scores.
  Decision shows the latest calculation. AI log keeps 20 compact Rational
  decisions and the two leading scores for each.
- Automatic events use a dedicated seeded schedule. Disable them to run with
  manual events only. Choose a type and target in Campus events, set the day
  if applicable and press Trigger event. You can add one 100-point surprise
  assignment, advance an eligible exam, extend a deadline or close one path
  for 24 simulated hours. Expand Event history for changes or rejected requests.
- For a visible A* detour, start seed 42 with Balanced MDP and pause near
  day 1 at 07:15. Choose Blocked Campus Path and Library walk. If a student's
  current route crosses that tile the notice reports the replacement length.
  Replay manual requests at the same simulation times for reproducibility.
- At the end compare the three students and export JSON. The academic index
  averages the assignment and exam means equally. Physical wellbeing averages
  health, energy, 100 minus stress and 100 minus hunger. Activity hours sum
  to 329 per student. Exhaustion is measured after ticks for the final report
  only. A single run cannot establish which policy generalizes best.

[Campus](docs/screenshots/campus.png) · [Decision inspection](docs/screenshots/decision.png)
· [Path event](docs/screenshots/reroute.png) · [Final results](docs/screenshots/results.png)

## Strategies and AI concepts

All students use **A\*** to find short paths and avoid closed tiles. Rational
estimates Fresh, Tired and Exhausted probabilities from focus observations
with a **Hidden Markov Model**. Sleep debt is separately observable.

| Strategy | How it chooses |
|---|---|
| Original Rational | Scores current needs, productivity and urgency per activity. |
| ML-assisted Rational | A frozen **Decision Tree** estimates deadline risk under the legacy baseline. A bounded bonus can change the choice. |
| Completion Heuristic | Uses the same bonus protections with a 90% progress rule. Both interventions use a cap of 4 and a 48-hour window. |
| Original MDP | A **Markov Decision Process** represents needs, academic work and uncertain transitions. **Value Iteration** compares rewards and discounted future values over three actions. |
| Balanced MDP | Also penalizes sustained physical strain and considers mastery gaps across subjects. Recommended for a responsive planning demonstration. |
| Expectimax + MDP | A MAX node compares actions. CHANCE nodes weigh possible productivity and fatigue outcomes. Two MDP steps estimate continuation after the first action. |

The optional Model A switch for Balanced and Expectimax is off by default.
It helps prioritize eligible assignments without treating legacy risk as
action success probability. The model may be miscalibrated after campus
changes. Prediction skips surprise assignments and workloads above three.

## Architecture and evidence

Phaser renders the campus and interpolates movement in `src/main.js`.
`SimulationEngine` owns time, scheduling, student updates and events.
`selectPolicy.js` assembles the selected strategy. The browser and Node
share SHA-256 domain-separated streams via @noble/hashes. The UI imports
the small Model A files as raw text. Both loaders verify hashes, feature
order and tree structure in `verifyModelA.js`. The UI never needs Node file
access. `Performance.js` aggregates outcomes separately from decisions.
Pixelify Sans is bundled under the [SIL Open Font License](src/ui/OFL.txt).

In the legacy 500-seed confirmation the completion heuristic exceeded the ML
intervention by five percentage points on timely submission. The original
planner improved academics but strained wellbeing. Balanced planning reduced
physical strain, yet frequent naps displaced full sleep. In the 20-seed
recovery pilot, both advanced planners resumed full sleep and exhaustion
fell about ten percentage points. Mean exam scores fell about four points.
These are separate experiments under different conditions. Sleep debt is a
game mechanic without medical validation. Planning is short-horizon and
Expectimax costs more computation. See [Phase 2](PHASE2.md),
[Phase 3](PHASE3.md) and [Phase 4](PHASE4.md) for reproduction and caveats.

## Development

Use Node.js 24 (tested with 24.22.3). Run `npm ci` followed by `npm run dev`
to play, `npm test` for the standalone scripts and regression tests, and
`npm run build` for the production bundle. Some legacy scripts only print
diagnostics. The regression test for seed 1 hashes each tick of the original
scene at dab63ad, including student state, clock, paths and pending actions.
Investigate serialization changes as well as behavior if this check fails.

## Headless simulation

Run one full semester with an unsigned 32-bit seed (default 1).

```sh
npm run --silent simulate -- 42 > /tmp/unilife-42.json
```

Alternatively import `runHeadless(seed)` from `src/simulation/runHeadless.js`.
The returned object contains the seed, tick count, final per-agent results and
samples. A run uses one local random stream shared by all three agents in
their original update order. Changing one policy can affect subsequent draws
for other agents. The browser uses isolated streams and the campus environment.

Each sample records one incomplete assignment before an agent chooses an
action, through the end of its deadline day. The same assignment can appear
many times. Use only `features` for predictors. Agent, assignment ID and time
are metadata. HMM estimates are null for agents without an HMM. The collector
never reads the hidden fatigue state. A submission at midnight after the
deadline counts as late under the existing scheduler.

After the run, `missedDeadline` is 1 for late or missing submissions and 0
for on-time submissions. Keep all samples from the same seed together in
future dataset splits. Sample counts describe decision opportunities, not
independent assignments. No model is trained.

## Rational assignment-risk experiments

`runHeadless(seed)` retains the shared legacy stream.
Use `runHeadless(seed, { mode: 'isolated' })` in Node for separate deterministic
policy, fatigue transition, observation and planning streams per agent.
The master seed and domain name prefix a SHA-256 counter. Each stream takes
the first 32 bits of each digest. Initial fatigue uses the transition stream.
The campus event system uses the separate external event stream. The same
seed in different modes does not imply the same trajectory.

Generate a small audit batch in a **new** directory with Node 24.

```sh
npm run dataset -- /tmp/unilife-pilot 20 1 42
```

Arguments after the directory are simulation count, first simulation seed
and shuffle seed (defaults 20, 1 and 42). Counts must be positive multiples
of 20. A Fisher-Yates shuffle of consecutive uint32 seeds fixes the exact
70/15/15 split before any simulations run. Ratios refer to seeds, not rows.
Keep the manifest with the data. Changing the range or shuffle seed can
reassign runs. Do not pool batches with overlapping seeds across partitions.

- `manifest.json` records the version, campus scenario, generation settings,
  predictor order and explicit seed lists.
- `train.jsonl`, `validation.jsonl` and `test.jsonl` contain Rational observations
  under the original policy. All three agents still simulate. Each row separates
  metadata, features and the binary missedDeadline target. Decision tick zero
  is Day 1 at 07:00. Episode IDs combine scenario, seed, agent and assignment.
- `report.json` gives class counts and missed fractions at both levels, per-episode
  sample counts, feature ranges, means, empirical quartiles and missing counts.
  Night is summarized as 0 or 1. In overlap results, test_in_train counts test
  rows whose exact ordered predictor vector occurs in training. Shared states
  can occur naturally even with disjoint seeds.

Use only `featureVector(row.features)` from `src/dataset/experiment.js` for
future predictors. The exporter checks pre-deadline timing, incomplete progress,
schema, submission-day labels, episode ownership and duplicate ticks.
Report statistics are descriptive only. Fit preprocessing on training data,
use validation for tuning and reserve test for final evaluation. This command
does not train a model. Bump dataset and scenario versions when changing
the schema or simulation rules.

## Phase 1B.4A shadow predictions

From the checkout, with the frozen Phase 1B.3 run directory and Phase 1B.2
manifest available, run:

```sh
node scripts/shadow.js ../phase1b3/run ../phase1b2/data/manifest.json 42 isolated > /tmp/shadow-42.json
```

Seed defaults to 1 and mode to isolated. Use legacy for the shared stream.
The Node observer records the decision tick, assignment ID, ten copied inputs
and Model A failure probability before the original Rational policy chooses.
It cannot change utilities. The browser and regular simulation runner do not
load this observer. The version is the content hash of the frozen Phase 1B.3
A.json because the original file lacks a semantic model version. The loader
also checks lock.json and the dataset manifest. Missing or changed files fail
the command. Keep prediction logs outside the repository.

For external artifact tests, set UNILIFE_TREE_RUN to the run directory and
UNILIFE_DATA to the Phase 1B.2 data directory containing the manifest and
JSONL files. With neither default directory available and no explicit paths,
npm test marks the four artifact-dependent tests skipped.

## Phase 1B.4B single-run intervention

Use Node from the checkout. The experimental runner always uses isolated streams.
The default policy is the original Rational agent and requires no artifact.

```js
import { runIntervention } from './src/simulation/runIntervention.js';
const baseline = runIntervention(42);
const assisted = runIntervention(42, {
    policy: 'rational_ml',
    directory: '../phase1b3/run',
    manifest: '../phase1b2/data/manifest.json',
    options: { maxBonus: 2, threshold: 0.60, windowHours: 48 }
});
console.log(assisted.decisions.filter(d => d.changed));
```

The wrapper preserves the Rational student's identity and original scores.
At each decision, the bonus for each open assignment before its deadline is
the cap times normalized excess risk times the fraction of the window elapsed
times a wellbeing factor. Excess risk and elapsed fraction are floored at zero.
Critical energy (≤25), hunger (≥65), stress (≥60) or health (≤60) disable
the bonus. Otherwise energy below 45, hunger above 50, stress above 45 or
health below 80 halve it once. Ties retain the baseline ordering.

The decision log is a local comparison at the assisted student's current state.
It records both winners, target-specific scores, reasons and factor inputs.
Use separate matched runs for outcome comparisons. Baseline runs leave this
log empty. Keep exported logs outside Git. The example above uses the earlier
development cap of 2. The browser uses the later selected cap of 4.
