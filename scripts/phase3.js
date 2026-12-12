// Run with node scripts/phase3.js > ../phase3/runs.jsonl
import assert from 'node:assert/strict';
import { createIntervention } from '../src/simulation/runIntervention.js';
import { ACTIVITIES } from '../src/simulation/Activities.js';

const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
function measure(seed, policy) {
    const start = performance.now();
    const directory = 'models/phase1b3';
    const run = createIntervention(seed,{policy,directory,manifest:directory+'/manifest.json',
        options:{maxBonus:4}});
    const agent = run.engine.policies.get('rational');
    const decide = agent.chooseAction.bind(agent);
    let planning = 0, decisions = 0;
    agent.chooseAction = (...args)=>{
        const t = performance.now();
        const action = decide(...args);
        planning += performance.now()-t;
        decisions++;
        return action;
    };
    const {students,movements,clock} = run.engine;
    const initial = JSON.stringify([students,movements,clock]);
    const s = students[2];
    const stats = {health:0,energy:0,hunger:0,stress:0};
    const hours = Object.fromEntries([...Object.keys(ACTIVITIES),'Idle'].map(k=>[k,0]));
    let exhaustion = 0, actual = 0;
    while (!clock.finished) {
        const ongoing = s.remainingTicks ? s.currentActivity : null;
        assert.ok(run.step());
        hours[ongoing ?? s.currentActivity] += 0.25;
        for (const k in stats) stats[k] += s[k];
        actual += Number(s.mentalFatigue.getActualState() === "Exhausted");
        exhaustion += s.hmm.getBelief()[2];
    }
    const ms = performance.now()-start;
    assert.equal(run.ticks,1316);
    assert.equal(Object.values(hours).reduce((a,b)=>a+b),329);
    for (const k in stats) stats[k] /= run.ticks;
    const wellbeing = (stats.health+stats.energy+200-stats.hunger-stats.stress)/4;
    const {assignments,examResults} = s.academic;
    assert.ok(Object.values(examResults).every(Number.isFinite));
    const counts = {onTime:0,late:0,missing:0};
    for (const a of Object.values(assignments)) counts[!a.submitted?'missing':a.late?'late':'onTime']++;
    const metrics = {...counts,assignment:mean(Object.keys(assignments).map(id=>s.academic.getAssignmentScore(id))),
        exam:mean(Object.values(examResults)),...examResults,...stats,wellbeing,
        estimatedExhaustion:100*exhaustion/run.ticks,...hours,ms};

    metrics.exhausted = 100*actual/run.ticks; // evaluation only
    metrics.index = (metrics.assignment+metrics.exam)/2;
    metrics.planMs = planning/decisions;
    metrics.decisions = decisions;
    for (const k of ['states','nodes','leaves']) metrics[k] = run.decisions.length ?
        mean(run.decisions.map(d=>d[k] ?? 0)) : 0;
    const first = seed===30001 && policy==='rational_expectimax' ? run.decisions[0] : undefined;
    return {initial,controls:JSON.stringify([students.slice(0,2),movements.slice(0,2)]),
        data:{seed,policy,metrics,first}};
}

for (let seed=30001;seed<=30030;seed++) {
    let base;
    for (const policy of ['rational','rational_ml','rational_heuristic','rational_mdp',
        'rational_balanced','rational_expectimax']) {
        const run = measure(seed,policy);
        base ??= run;
        assert.equal(base.initial,run.initial);
        assert.equal(base.controls,run.controls);
        console.log(JSON.stringify(run.data));
    }
}
