// node scripts/phase4.js > ../phase4/runs.jsonl
import assert from 'node:assert/strict';
import { createIntervention } from '../src/simulation/runIntervention.js';

function measure(seed,policy,mode) {
    const start = performance.now();
    const run = createIntervention(seed,{policy,environment:mode==='legacy'?'legacy':'campus',
        events:mode==='auto'?'auto':'off'});
    const {students,clock,movements,events} = run.engine;
    const initial = JSON.stringify([students,movements,clock]);
    const s = students[2];
    const stats = {health:0,energy:0,hunger:0,stress:0};
    let Sleep=0, Nap=0, debt=0, exhausted=0;
    while (!clock.finished) {
        const ongoing = s.remainingTicks ? s.currentActivity : null;
        assert.ok(run.step());
        const a = ongoing ?? s.currentActivity;
        if (a==='Sleep') Sleep+=0.25;
        if (a==='Nap') Nap+=0.25;
        debt += s.sleepDebt ?? 0;
        for (const k in stats) stats[k] += s[k];
        // Outcome instrumentation only. Policies have no access to this value.
        exhausted += Number(s.mentalFatigue.getActualState()==='Exhausted');
    }
    const ms = performance.now()-start;
    assert.equal(run.ticks,1316);
    for (const k in stats) stats[k] /= run.ticks;
    const wellbeing = (stats.health+stats.energy+200-stats.hunger-stats.stress)/4;
    const {assignments,examResults} = s.academic;
    assert.ok(Object.values(examResults).every(Number.isFinite));
    assert.equal(Object.keys(assignments).length,mode==='auto'?4:3);
    const history = events?.history ?? [];
    if (mode==='auto') assert.deepEqual(history.map(r=>r.outcome),
        ['applied','applied','applied','applied','restored']);
    const counts = {onTime:0,late:0,missing:0};
    for (const a of Object.values(assignments)) counts[!a.submitted?'missing':a.late?'late':'onTime']++;
    const metrics = {...counts,...examResults,exam:Object.values(examResults).reduce((a,b)=>a+b)/3,
        ...stats,wellbeing,exhausted:100*exhausted/run.ticks,Sleep,Nap,
        debt:mode==='legacy'?null:debt/run.ticks,ms};
    return {initial,controls:JSON.stringify([students.slice(0,2),movements.slice(0,2)]),
        schedule:history.map(({routes,...event})=>event),
        data:{seed,policy,mode,metrics,history,surprise:assignments.surprise}};
}

for (let seed=40001;seed<=40020;seed++) {
    for (const mode of ['legacy','off','auto']) {
        let base;
        for (const policy of ['rational','rational_balanced','rational_expectimax']) {
            const run = measure(seed,policy,mode);
            base ??= run;
            assert.equal(base.initial,run.initial);
            assert.equal(base.controls,run.controls);
            assert.deepEqual(base.schedule,run.schedule);
            console.log(JSON.stringify(run.data));
        }
    }
}
