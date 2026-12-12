import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { loadModelA } from '../src/ai/ml/AssignmentRiskPredictor.js';
import { extractRisks, validateFeatures } from '../src/ai/ml/RiskFeatureExtractor.js';
import { runShadow, shadowObserver } from '../src/simulation/runShadow.js';
import { createStreams } from '../src/simulation/RandomStreams.js';
import { createRandom } from '../src/simulation/SeededRandom.js';
import SimulationEngine from '../src/simulation/SimulationEngine.js';

const run = process.env.UNILIFE_TREE_RUN ?? '../phase1b3/run';
const data = process.env.UNILIFE_DATA ?? '../phase1b2/data';
const manifest = join(data, 'manifest.json');
const external = { skip: !process.env.UNILIFE_TREE_RUN && !process.env.UNILIFE_DATA &&
    !existsSync(run) && !existsSync(data) && 'Frozen experiment folders unavailable' };

test('only open Rational work is observed and hidden or HMM state is never read', () => {
    const e = new SimulationEngine({random:createRandom(1)});
    const s = e.students[2], m = e.movements[2];
    for (const key of ['mentalFatigue','hmm','random']) {
        Object.defineProperty(s, key, {get() { throw new Error('Unexpected access to ' + key); }});
    }
    assert.deepEqual(extractRisks(e.students[0],e.clock,m), []);
    assert.deepEqual(extractRisks(e.students[1],e.clock,m), []);
    Object.assign(e.clock,{day:5,hour:23,minute:45});
    const rows = extractRisks(s,e.clock,m);
    assert.equal(rows.length,3);
    assert.equal(rows[0].features.minutesUntilDeadline,15);
    assert.equal(rows[0].features.isNight,true);
    e.clock.tick();
    s.academic.assignments.cn_assignment.completed = true;
    const pending = extractRisks(s,e.clock,m);
    assert.deepEqual(pending.map(r=>r.assignmentId),['dv_assignment']);
    assert.equal(pending[0].features.pendingAssignments,2);
    assert.equal(rows[0].features.pendingAssignments,3);
    for (const bad of [{progress:100},{energy:NaN},{hunger:null},{isNight:0},
        {probabilityExhausted:0},{tileX:30},{minutesUntilDeadline:0},{pendingAssignments:0}]) {
        assert.throws(()=>validateFeatures({...rows[0].features,...bad}));
    }
});

test('loader rejects missing files, wrong versions, changed locks and model bytes',external,t=>{
    const tmp = mkdtempSync(join(tmpdir(),'unilife-shadow-'));
    t.after(()=>rmSync(tmp,{recursive:true,force:true}));
    assert.throws(()=>loadModelA(tmp,manifest),/ENOENT/);
    writeFileSync(join(tmp,'lock.json'),'{}');
    assert.throws(()=>loadModelA(tmp,manifest),/lock/);
    writeFileSync(join(tmp,'lock.json'),readFileSync(join(run,'lock.json')));
    writeFileSync(join(tmp,'manifest.json'),'{"datasetVersion":"0"}');
    assert.throws(()=>loadModelA(tmp,join(tmp,'manifest.json')),/version/);
    writeFileSync(join(tmp,'A.json'),readFileSync(join(run,'A.json'))+' ');
    assert.throws(()=>loadModelA(tmp,manifest),/hash/);
});

test('frozen Model A uses exact cut boundaries and rejects extra predictors',external,t=>{
    const model = loadModelA(run,manifest);
    t.mock.method(Math, 'random', () => { throw new Error('Unexpected global RNG draw'); });
    const f = runShadow(1,model).predictions[0].features;
    assert.equal(model.predict({...f,progress:94.40625}),577/615);
    assert.equal(model.predict({...f,progress:94.40626}),1938/1943);
    assert.throws(()=>model.predict({...f,missedDeadline:1}),/schema/);
});

test('paired full histories preserve choices, utility scores and random streams',external,t=>{
    const model = loadModelA(run,manifest);
    let choices=0, predictions=0;
    function trace(seed, mode, enabled) {
        const hash=createHash('sha256');
        const streams=createStreams(seed);
        const random=createRandom(seed);
        const e=new SimulationEngine({
            ...(mode==='legacy'?{random}:{streams}),
            onDecision:enabled?shadowObserver(model,()=>predictions++):undefined
        });
        for (const policy of e.policies.values()) {
            const choose=policy.chooseAction.bind(policy);
            policy.chooseAction=(student,day)=>{
                const action=choose(student,day);
                if (enabled) choices++;
                hash.update(JSON.stringify([student.agentType, action, student.lastDecisionScores]));
                return action;
            };
        }
        let ticks=0;
        while(e.tick()){
            ticks++;
            hash.update(JSON.stringify([e.clock,e.students,e.movements]));
        }
        assert.equal(ticks,1316);
        const draws=[random,streams.events,...Object.values(streams.agents).flatMap(Object.values)];
        return [hash.digest('hex'),draws.map(draw=>draw())];
    }
    for(const mode of ['legacy','isolated']) for(const seed of [0,1,42]){
        assert.deepEqual(trace(seed,mode,true),trace(seed,mode,false));
    }
    assert.ok(predictions>0);
    t.diagnostic(choices+' matched choices across both modes, '+predictions+' shadow predictions');
});

test('shadow features and probabilities match every frozen held-out decision',external,t=>{
    const model=loadModelA(run,manifest);
    const split=JSON.parse(readFileSync(manifest)).partitions;
    for(const part of ['validation','test']){
        const actual=new Map();
        const key=(s,r)=>[s,r.assignmentId,r.decisionTick].join(':');
        for(const s of split[part]){
            for(const row of runShadow(s,model).predictions){
                assert.ok(!actual.has(key(s,row)));
                actual.set(key(s,row),row);
            }
        }
        const lines=folder=>readFileSync(join(folder,part+'.jsonl'),'utf8').trim().split('\n');
        let count=0;
        for(const line of lines(run)){
            const r=JSON.parse(line);
            if(r.h!=='all') continue;
            assert.equal(actual.get(key(r.seed,r)).failureProbability,r.A);
            count++;
        }
        assert.equal(count,actual.size);
        for(const line of lines(data)){
            const {metadata:m,features}=JSON.parse(line);
            const {expectedMentalProductivity,probabilityExhausted,...inputs}=features;
            const id=key(m.seed,m);
            assert.deepEqual(actual.get(id).features,inputs);
            actual.delete(id);
        }
        assert.equal(actual.size,0);
        t.diagnostic(part+' matched '+count+' feature vectors and predictions');
    }
});
