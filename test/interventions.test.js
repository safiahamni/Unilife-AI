import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { adjustment, riskConfig } from '../src/ai/ml/RiskAdjustment.js';
import MLAssistedPolicy from '../src/ai/ml/MLAssistedPolicy.js';
import { createIntervention, runIntervention } from '../src/simulation/runIntervention.js';
import SimulationEngine from '../src/simulation/SimulationEngine.js';
import { createStreams } from '../src/simulation/RandomStreams.js';
import { runHeadless } from '../src/simulation/runHeadless.js';

const directory = process.env.UNILIFE_TREE_RUN ?? '../phase1b3/run';
const data = process.env.UNILIFE_DATA ?? '../phase1b2/data';
const ml = { policy: 'rational_ml', directory, manifest: join(data, 'manifest.json') };
const external = { skip: !process.env.UNILIFE_TREE_RUN && !process.env.UNILIFE_DATA &&
    !existsSync(directory) && !existsSync(data) && 'Frozen experiment folders unavailable' };
const state = { progress: 96, minutesUntilDeadline: 720, energy: 90, hunger: 10, stress: 10, health: 100 };

test('bounded risk, deadline and wellbeing factors respect their boundaries', () => {
    const config = riskConfig();
    assert.deepEqual(config, {maxBonus:2, threshold:0.6, windowHours:48});
    const bonus = (changes, p=1) => adjustment({...state,...changes}, p, config).bonus;
    assert.equal(bonus({}), 1.5);
    for (const changes of [{energy:25},{stress:60},{health:60},{hunger:65}]) {
        assert.equal(bonus(changes), 0);
    }
    for (const changes of [{energy:44},{stress:46},{health:79},{hunger:51},{stress:50,energy:40}]) {
        assert.equal(bonus(changes), 0.75);
    }
    assert.equal(bonus({},0.6), 0);
    assert.equal(bonus({minutesUntilDeadline:2880}), 0);
    assert.equal(bonus({minutesUntilDeadline:3000}), 0);
    for (const maxBonus of [0,1,2,4]) {
        for (const minutesUntilDeadline of [1,15,720,1440,2880]) {
            const {bonus} = adjustment({...state,minutesUntilDeadline},1,
                riskConfig({maxBonus, threshold:0.8, windowHours:24}));
            assert.ok(bonus >= 0 && bonus <= maxBonus);
        }
    }
    for (const options of [{threshold:1},{maxBonus:-1},{windowHours:0},{typo:1}]) {
        assert.throws(()=>riskConfig(options));
    }
    assert.throws(()=>bonus({},NaN));
});

test('completed and overdue work excluded, bonuses separate, no hidden access or score mutation', () => {
    const e = new SimulationEngine({streams:createStreams(1)});
    const s = e.students[2];
    for (const key of ['mentalFatigue','random','hmm']) {
        Object.defineProperty(s,key,{get(){throw new Error(key);}});
    }
    const scores = ['ai_assignment','cn_assignment','dv_assignment'].map(assignmentId=>({
        action:{activity:'Assignment',target:{assignmentId}}, score:5
    }));
    scores.unshift({action:{activity:'Sleep'},score:6});
    s.lastDecisionScores = scores;
    const original = structuredClone(scores);
    const baseline = {chooseAction:()=>scores[0].action};
    const records = [];
    const policy = new MLAssistedPolicy(baseline,{predict:()=>1},e.clock,e.movements[2],
        row=>records.push(row),{windowHours:120});
    Object.assign(e.clock,{day:6,hour:12});
    policy.chooseAction(s,6);
    assert.deepEqual(records[0].scores.map(r=>r.bonus),[0,0,2*(1-36/120),2*(1-84/120)]);
    s.academic.assignments.cn_assignment.completed=true;
    policy.chooseAction(s,6);
    assert.equal(records[1].scores[2].bonus,0);
    assert.equal(records[1].scores[3].bonus,records[0].scores[3].bonus);
    s.energy=25;
    assert.equal(policy.chooseAction(s,6),scores[0].action);
    assert.ok(records[2].scores.every(r=>r.bonus===0));
    assert.deepEqual(scores,original);
    records[0].scores[0].action.activity='Eat';
    assert.deepEqual(scores,original);
});

test('unmodified baseline matches existing runner and never requires Model A',()=>{
    const baseline=runIntervention(42);
    assert.deepEqual(baseline.results,runHeadless(42,{mode:'isolated'}).results);
    assert.deepEqual(baseline.decisions,[]);
    assert.throws(()=>createIntervention(42,{...ml,directory:'missing-model'}),/ENOENT/);
});

test('zero bonus reproduces full original histories and active ML preserves independent agents',external,()=>{
    const reference=new SimulationEngine({streams:createStreams(42)});
    const baseline=createIntervention(42);
    const zero=createIntervention(42,{...ml,options:{maxBonus:0}});
    const active=createIntervention(42,ml);
    const history=(engine,n)=>JSON.stringify([engine.clock,engine.students.slice(0,n),engine.movements.slice(0,n)]);
    assert.deepEqual(active.engine.students.map(s=>Boolean(s.hmm)),[false,false,true]);
    while(reference.tick()){
        const student=active.engine.students[2];
        const due=student.remainingTicks===0 && !active.engine.movements[2].pendingAction;
        const previous=active.decisions.length;
        for(const run of [baseline,zero,active]) assert.ok(run.step());
        assert.equal(history(baseline.engine,3),history(reference,3));
        assert.equal(history(zero.engine,3),history(reference,3));
        assert.equal(history(active.engine,2),history(reference,2));
        assert.equal(active.decisions.length,previous+Number(due));
        if(due){
            const d=active.decisions.at(-1);
            assert.equal(d.decisionTick,active.ticks-1);
            assert.deepEqual(student.lastDecisionScores,d.scores.map(r=>({action:r.action,score:r.originalScore})));
            for (const row of d.scores) {
                assert.equal(row.adjustedScore,row.originalScore+row.bonus);
                assert.ok(row.bonus>=0 && row.bonus<=2);
                if(row.bonus) assert.equal(row.action.activity,'Assignment');
            }
        }
    }
    assert.equal(active.ticks,1316);
    assert.ok(zero.decisions.every(d=>!d.changed && d.scores.every(r=>r.bonus===0)));
    const change=active.decisions.find(d=>d.changed);
    assert.equal(change.decisionTick,819);
    assert.equal(change.original.activity,'Study');
    assert.equal(change.selected.target.assignmentId,'dv_assignment');
    assert.ok(change.adjustedLead>0 && change.originalGap>0);
});
