// Phase 1B.4C only. Fixed development seeds, isolated streams and one baseline per seed.
import assert from 'node:assert/strict';
import { openSync, writeSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { createIntervention } from '../src/simulation/runIntervention.js';
import { ASSIGNMENTS } from '../src/simulation/AcademicConfig.js';

const [output, directory, manifest, shardArg = '0', countArg = '1'] = process.argv.slice(2);
const shard = Number(shardArg), count = Number(countArg);
assert.ok(Number.isInteger(count) && count > 0 && count <= 200);
assert.ok(Number.isInteger(shard) && shard >= 0 && shard < count);
const grid = [null];
for (const maxBonus of [2,1,4]) for (const threshold of [0.6,0.8]) {
    for (const windowHours of [48,24,72]) grid.push({maxBonus,threshold,windowHours});
}

function measure(seed, options, events) {
    const run = createIntervention(seed, options ? {policy:'rational_ml',directory,manifest,options} : {});
    const {students, movements, clock} = run.engine;
    const initial = JSON.stringify([students,movements,clock]);
    const student = students[2], academic = student.academic;
    const hours = {Study:0,Assignment:0,Nap:0,Sleep:0,Relax:0,Exercise:0,Eat:0,Idle:0};
    const stats = {health:0,energy:0,stress:0,hunger:0};
    const deadlineProgress = {};
    let exhausted = 0, critical = 0, sleeps = 0, naps = 0;
    while (!clock.finished) {
        // The final tick of an activity resets it to Idle. Attribute that tick
        // to the activity already in progress; otherwise use the newly started one.
        const ongoing = student.remainingTicks > 0 ? student.currentActivity : null;
        assert.ok(run.step());
        const activity = ongoing ?? student.currentActivity;
        hours[activity] += 0.25;
        if (!ongoing && activity === 'Sleep') sleeps++;
        if (!ongoing && activity === 'Nap') naps++;
        for (const key of Object.keys(stats)) stats[key] += student[key];
        if (student.energy <= 20 || student.stress >= 80 || student.hunger >= 80) critical++;
        if (student.mentalFatigue.getActualState() === 'Exhausted') exhausted++;
        if (clock.hour === 23 && clock.minute === 45) {
            for (const a of ASSIGNMENTS) if (a.deadlineDay === clock.day) {
                deadlineProgress[a.id] = academic.assignments[a.id].progress;
            }
        }
    }
    assert.equal(run.ticks,1316);
    assert.equal(Object.values(hours).reduce((a,b)=>a+b),329);
    assert.equal(Object.keys(deadlineProgress).length,3);
    assert.ok(Object.values(academic.examResults).every(Number.isFinite));
    for (const key of Object.keys(stats)) stats[key] /= run.ticks;
    stats.wellbeing = (stats.health + stats.energy + 200 - stats.hunger - stats.stress)/4;
    stats.exhaustedPct = exhausted * 100 / run.ticks;
    stats.criticalHours = critical / 4;
    const assignments = ASSIGNMENTS.map(({id}) => {
        const a = academic.assignments[id];
        return {id, deadlineProgress:deadlineProgress[id], progress:a.progress,
            day:a.submittedDay ?? null, score:academic.getAssignmentScore(id),
            outcome:!a.submitted ? 'missing' : a.late ? 'late' : 'onTime'};
    });
    const id = options ? [options.maxBonus,options.threshold,options.windowHours].join('/') : 'original';
    let changes=0, bonuses=0;
    for (const d of run.decisions) {
        const positive = d.scores.filter(row=>row.bonus>0);
        if (d.changed) {
            assert.ok(positive.some(row=>row.action===d.selected));
            changes++;
        }
        if (!positive.length) continue;
        bonuses += positive.length;
        // Keep all bonus recipients, the original winner and the selected action.
        writeSync(events,JSON.stringify({seed,id,...d,originalScore:d.scores[0].originalScore,
            scores:positive})+'\n');
    }
    const controls = JSON.stringify([students.slice(0,2),movements.slice(0,2)]);
    return {initial,controls,result:{seed,id,options,model:run.modelVersion,stats,hours,sleeps,naps,
        assignments,exams:academic.examResults,changes,bonuses,decisions:run.decisions.length}};
}

const results=openSync(join(output,`runs-${shard}.jsonl`),'wx');
const events=openSync(join(output,`events-${shard}.jsonl`),'wx');
for (let seed=2001+shard;seed<=2200;seed+=count) {
    let baseline;
    for (const options of grid) {
        const run=measure(seed,options,events);
        baseline ??= run;
        assert.equal(run.initial,baseline.initial);
        assert.equal(run.controls,baseline.controls);
        writeSync(results,JSON.stringify(run.result)+'\n');
    }
}
closeSync(results);
closeSync(events);
