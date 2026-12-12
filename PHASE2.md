# Phase 2 · Experimental student MDP

Run `npm test` and `npm run build`. From the repository root run
`node scripts/mdp.js > ../mdp-pairs.json` for 32 matched seeds (20001–20032).
The summary arrays give Rational, rational_mdp and the difference. Submission
counts are per semester. Timings include all agents, initialization and logging.
Use `createIntervention(seed,{policy:'rational_mdp'})` for one run. The engine
keeps the rational identity for stream ownership and HMM updates.

## Finite decision model

At each real decision, fix the earliest unfinished assignment, weakest unfinished
topic for the earliest available exam, their dates, current health productivity
and campus routes. State within that context is semester quarter-hour, location,
integer energy, stress, hunger, assignment progress, topic mastery (0–100)
and a three-component belief in tenths (66 possibilities). Only actual completion
maps to 100. Include remaining decision count k in the finite-horizon state.
There are at most 1 + 21 + 441 = 463 nonterminal entries per solve, using
seven activities and at most three observations. Terminal values are implicit.

Use the seven existing actions, excluding completed work and expired study.
A* travel takes ceil(edges/6) ticks. Apply idle costs and prorated activity
effects, truncating at semester end. Propagate belief through the activity
matrix every four active ticks. Sum expected tick productivity using the
configured multipliers, health and library bonus. For each possible final
observation j use p(j) = sum_i b_i E_ij and posterior b_i E_ij / p(j),
rounded by largest remainder. With no update the transition is deterministic.
Progress uses the expectation before observing evidence. This omits covariance
between progress and observations, intermediate evidence, fatigue during travel,
partial fatigue intervals, night drain and deterioration counters. The reduced
model is Markov given context, but identical abstractions can have different
real futures. Targets and health are refreshed after each executed action.

## Bellman objective

V_0 = V_end = 0. For k = 1,2,3 use
V_k(s) = max_a sum_o p_o [R_o + 0.98^ticks V_(k-1)(s'_o)].
The solver computes these layers on demand with memoization. Each edge lowers
k, so three layers solve the finite system exactly by induction. Increasing
the horizon defines a different problem. No infinite-horizon tolerance applies.
Rewards are lumped at decision time. Weights are design assumptions.

* Comfort change uses 0.08 times (energy − stress − hunger), minus 0.9 per
  point below 35 energy or above 65 stress or hunger. Charge 0.12 per tick.
* Assignment progress earns 0.8 per point, 1.2 within 48 hours and 0.45 overdue.
  Completion earns 12 on time or 4 late. Crossing midnight without timely
  completion costs 12 once. Submission at midnight is late.
* Pre-exam topic gain earns 1 per point or 1.35 within 48 hours.

For future Expectimax, rebuild context from observable leaf information and
use the solver's value only for continuation after the last explicit transition.
Discount by elapsed time once. Never add the same activity gain twice.

## Pilot interpretation

Across 6,357 plans the mean number of evaluated nonterminal entries was 228.65
and the maximum was 338. All 96 assignments were timely versus 47 originally.
Mean exam rose from 49.11 to 59.17, driven by AI (53.28 to 93.66).
Networks fell from 46.88 to 45.06 and Visualization from 47.19 to 38.78.
Mean wellbeing fell from 86.26 to 70.94. The planner favors early targets
and tolerates sustained moderate stress. Keep it experimental.
