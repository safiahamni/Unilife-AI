# UniLife AI: The Road to Finals

**[Live Demo — Play UniLife AI](https://safiahamni.github.io/Unilife-AI/)**

**What happens when a student has to choose between finishing coursework, preparing for an exam and getting enough sleep?** UniLife AI follows three autonomous students through the same 14-day semester. Change the Rational student's strategy, introduce a disruption and inspect the decisions that follow.

![Three students navigating campus with a live inspection panel](docs/screenshots/campus.png)

[Setup](docs/screenshots/setup.png) · [Decision inspector](docs/screenshots/decision.png) · [Path closure](docs/screenshots/reroute.png) · [Semester report](docs/screenshots/results.png)

## Try it locally

Use Node.js 24 and npm. From the project directory run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite, usually http://localhost:5173/. Choose **Balanced MDP**, leave seed **42** and automatic events enabled, then select **Start Simulation**.

1. Click a student to inspect health, energy, stress, hunger, sleep debt, topic progress and deadlines. Pause and open **Decision** to see the scores behind the latest choice.
2. In **Campus events**, choose a surprise assignment, earlier exam, deadline extension or blocked path. Select a target and press **Trigger event**. The history records requests, outcomes and reroutes.
3. Switch to **5×** and watch the day/night cycle. At semester end, compare coursework, exams, wellbeing, fatigue and time allocation. **Export JSON** saves the run.

For an A* demonstration, disable automatic events and pause seed 42 near day 1 at 07:15. Block **Library walk**. Affected students find a new route and the path reopens after 24 simulated hours.

## Agents and AI techniques

All three students use **A*** to find short routes through the campus. **Random** samples legal activities. **Rule-based** checks physical needs, approaching deadlines and weak topics in priority order. **Rational** uses one of six selectable strategies and a **Hidden Markov Model (HMM)** to estimate fatigue from observations of focus. The true fatigue state stays hidden from decisions.

| Rational strategy | How it chooses an activity |
|---|---|
| Original Rational | Scores immediate needs, academic urgency and expected productivity. |
| ML-assisted Rational | A frozen machine-learning decision tree estimates deadline risk and can add a bounded assignment bonus. |
| Completion Heuristic | Uses the same safeguards with a simple rule for work at least 90% complete. |
| Original MDP | Models the student as a Markov decision process. Value Iteration compares immediate rewards with discounted future rewards over three activities. |
| Balanced MDP | Adds sustained physical strain and mastery gaps across subjects to the planning problem. |
| Expectimax + MDP | Weighs possible progress and fatigue outcomes for the next action, then estimates two more activities with the balanced MDP. |

The optional **Model A** switch for Balanced MDP and Expectimax uses baseline risk to prioritize assignments. It is off by default.

## Results

### Phase 4 · 20 matched seeds

Adding sleep debt increased mean full Sleep time from **3.00 to 63.83 hours** per semester for Balanced MDP and **1.50 to 64.35 hours** for Expectimax. Exhaustion fell about ten percentage points, while mean exam scores fell 3.95 and 3.88 points respectively. With automatic events enabled, both planners submitted **80 of 80 assignments on time**. Their mean exam scores were 51.58 and 51.50. See the [recovery and event study](PHASE4.md).

### Phase 5 · Browser demonstration

Two Chromium runs used seed 42, automatic events and optional Model A disabled. The two baseline students produced identical results across runs. The last two rows show alternative strategies for the same Rational student.

| Student or strategy | On time | Mean exam | Academic index | Physical wellbeing |
|---|---:|---:|---:|---:|
| Random | 0/4 | 29.33 | 14.67 | 67.03 |
| Rule-based | 4/4 | 48.33 | 74.17 | 63.04 |
| Balanced MDP | 4/4 | 51.67 | 75.83 | 87.52 |
| Expectimax + MDP | 4/4 | 53.00 | 76.50 | 88.09 |

The academic index weights mean assignment and exam scores equally. Wellbeing averages health, energy, inverse stress and inverse hunger. The [report screenshot](docs/screenshots/results.png) shows the Expectimax run. One seed illustrates trade-offs and cannot establish a general winner.

## Technology and project structure

The application uses **JavaScript**, **Phaser 3**, **Vite** and **Node.js**. Browser and headless runs share a simulation engine and isolated SHA-256 random streams.

| Location | Purpose |
|---|---|
| [src/main.js](src/main.js), [src/world](src/world), [src/ui](src/ui) | Phaser scene, campus, animated sprites, controls and reports |
| [src/simulation](src/simulation) | Clock, student mechanics, calendar, recovery, events and evaluation |
| [src/ai](src/ai) | A*, HMM, utility scoring, decision tree, Value Iteration and Expectimax |
| [models/phase1b3](models/phase1b3) | Frozen Model A, selection lock and split manifest |
| [src/dataset](src/dataset), [scripts](scripts), [test](test) | Data collection, reproducible experiments and regression tests |

Run `npm test` for the automated suite. Some research checks require external datasets and skip when unavailable. Run `npm run build` followed by `npx vite preview` to inspect the production build at the printed `/Unilife-AI/` path. The [Pages workflow](.github/workflows/deploy.yml) installs from the lockfile, tests, builds and publishes only `dist` from `feature/ml-infrastructure`.

## Limitations and next steps

- Sleep debt is a game mechanic. Future work could compare sleep schedules against realistic daily routines.
- Model A learned from the legacy environment. Dynamic events may affect calibration. In the earlier 500-seed study, the completion heuristic exceeded ML on timely submission by five percentage points.
- Short planning horizons simplify long-term trade-offs. Future evaluations could vary event timing and compare performance on lower-powered laptops.

[MDP design](PHASE2.md) · [Expectimax study](PHASE3.md) · [Experiment reproduction](docs/experiments.md) · [Font license](src/ui/OFL.txt)
