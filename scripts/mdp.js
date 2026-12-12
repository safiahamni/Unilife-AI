// Run with node scripts/mdp.js > ../phase2/pairs.json
import assert from 'node:assert/strict';
import { createIntervention } from '../src/simulation/runIntervention.js';
import { ACTIVITIES } from '../src/simulation/Activities.js';

const mean = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
function measure(seed, policy) {
    const start = performance.now();
    const run = createIntervention(seed,{policy});
    const {students,movements,clock} = run.engine;
    const initial = JSON.stringify([students,movements,clock]);
    const s = students[2];
    const stats = {health:0,energy:0,hunger:0,stress:0};
    const hours = Object.fromEntries([...Object.keys(ACTIVITIES),'Idle'].map(k=>[k,0]));
    let exhaustion = 0;
    while (!clock.finished) {
        const ongoing = s.remainingTicks ? s.currentActivity : null;
        assert.ok(run.step());
        hours[ongoing ?? s.currentActivity] += 0.25;
        for (const k in stats) stats[k] += s[k];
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
    const states = run.decisions.map(d=>d.states);
    const examples = seed===20001 ? [...new Set(run.decisions.map(d=>d.action))]
        .map(a=>run.decisions.find(d=>d.action===a)) : undefined;
    return {initial,controls:JSON.stringify([students.slice(0,2),movements.slice(0,2)]),
        data:{metrics,states,examples}};
}

const pairs = [];
for (let seed=20001;seed<=20032;seed++) {
    const base = measure(seed,'rational');
    const mdp = measure(seed,'rational_mdp');
    assert.equal(base.initial,mdp.initial);
    assert.equal(base.controls,mdp.controls);
    pairs.push({seed,base:base.data,mdp:mdp.data});
}
const summary = {};
for (const k in pairs[0].base.metrics) {
    const base = mean(pairs.map(x=>x.base.metrics[k]));
    const mdp = mean(pairs.map(x=>x.mdp.metrics[k]));
    summary[k] = [base,mdp,mdp-base];
}
const states = pairs.flatMap(x=>x.mdp.states);
console.log(JSON.stringify({summary,plans:states.length,mean:mean(states),max:Math.max(...states),pairs},null,2));
