# Phase 3 · Balanced planning and Expectimax

Use createIntervention from src/simulation/runIntervention.js with policy
rational, rational_ml, rational_heuristic, rational_mdp, rational_balanced or
rational_expectimax. All use the same Rational student and isolated streams.
Run npm test and npm run build. From the repository root run
`node scripts/phase3.js > ../phase3-runs.jsonl` for 30 matched seeds 30001–30030.
The file has one record per seed and policy, plus the first Expectimax tree.
Timing includes recording decisions and varies with system load.

## Balanced abstraction

Keep the Phase 2 time cost, change in comfort, critical penalties, academic
rewards, travel model and three-action horizon (see PHASE2.md). Subtract
0.13 times elapsed hours times the sum of positive parts of 65 minus energy,
stress minus 22 and hunger minus 25. Use the mean of each start and end
attribute to approximate sustained exposure. These are hand-set design
weights. Saturation alone earns no gain. All recovery options remain legal.

Rank unfinished subjects by 100 minus average mastery plus 18 divided by
(1 + calendar days to exam). Select the weakest topic in the top subject.
Recompute after each activity. The topic stays fixed within each solve to
avoid enumerating every subject combination. This can still favor later
subjects as earlier exams expire.

## Search

Balanced MDP uses expected progress at every layer. Expectimax uses one
explicit MAX over legal activities and a CHANCE node per activity, then
two layers of balanced MDP continuation from each distinct successor.
Q = sum over outcomes of p times (reward + 0.98^ticks times V2(successor)).
Terminal continuation is zero. The first maximum in action order wins ties.

For academic activities enumerate possible productivity paths starting from
the discretized HMM belief. Multiply initial probability by transition
probabilities every four active ticks and the final observation likelihood.
Accumulate tick gains along each path, including partial work before an exam
or midnight. Group identical rounded progress, mastery, reward and observation.
At most 3 initial possibilities × 3² transition paths × 3 observations
give 81 raw paths per full work action. With no update there is no evidence.
The next HMM belief conditions on the observation alone, matching the
estimator's information channel. Nonacademic actions use the original
observation kernel. No actual hidden state or random draws enter planning.
Travel fatigue, intermediate evidence and other Phase 2 omissions remain.

## Optional risk

For advanced policies supply options.useRisk = true, directory =
'models/phase1b3' and manifest = 'models/phase1b3/manifest.json'.
If any eligible assignment within 96 hours has frozen Model A baseline risk
at least 0.60, focus on the highest such risk instead of earliest unfinished
work. This can defer overdue work. Risk never enters rewards or probabilities.
The pilot leaves this switch off. The separate ML and heuristic comparators
use maxBonus 4, threshold 0.60 and 48 hours. The heuristic substitutes the
Phase 1B.4D progress >= 90 indicator for the predictor.

## Pilot interpretation

All three planners submitted 90/90 assignments on time. Mean exams were
59.91 (Phase 2), 61.38 (balanced) and 60.53 (Expectimax). Physical wellbeing
rose from 71.09 to 86.48 and 86.85. However, full Sleep averaged just 2.8
and 1.2 hours per semester for the advanced policies. Actual exhaustion was
33.98% and 33.89% versus 29.60% for Rational. Evaluation alone reads this
hidden outcome after ticks. Paired 95% t intervals for increases had upper
bounds of 6.30 and 6.13 percentage points, above the 5-point margin.
Keep both experimental. Review sleep realism before browser adoption.
