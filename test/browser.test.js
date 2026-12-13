import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createStream,createStreams} from '../src/simulation/RandomStreams.js';
import {createRandom} from '../src/simulation/SeededRandom.js';
import SimulationEngine from '../src/simulation/SimulationEngine.js';
import {Performance} from '../src/simulation/Performance.js';
import {selectPolicy} from '../src/simulation/selectPolicy.js';
import {verifyModelA} from '../src/ai/ml/verifyModelA.js';
import {decision} from '../src/ui/views.js';

test('portable counters match original SHA-256 bytes and frozen model rejects corruption',()=>{
    for (const domain of ['environment.events','random.policy','rational.transition','rule.observation']) {
        const stream=createStream(42,domain);
        for(let i=0;i<100;i++) assert.equal(stream(),createHash('sha256')
            .update(JSON.stringify(['unilife-v1',42,domain])+i).digest().readUInt32BE(0)/4294967296);
    }
    const files=['A','lock','manifest'].map(k=>readFileSync('models/phase1b3/'+k+'.json'));
    assert.match(verifyModelA(...files).version,/^sha256:2fc6c14/);
    for(const file of files) {
        file[0]^=1;
        assert.throws(()=>verifyModelA(...files));
        file[0]^=1;
    }
});

test('legacy full histories match original campus for additional seeds',()=>{
    for (const [seed,expected] of [[42,'ec5992041f823c4e525346abf135e6c1c420245553d9a33c3d6be703b8c8c19a'],
        [0,'8856c0ff1c56f013aff01cb32c0cedc5aca08c005b10949899feaf7f207faafe']]) {
        const engine=new SimulationEngine({random:createRandom(seed)});
        const hash=createHash('sha256');
        while(engine.tick()) hash.update(JSON.stringify([engine.clock,engine.students,
            engine.movements.map(m=>[m.tileX,m.tileY,m.pendingAction,m.path])]));
        assert.equal(hash.digest('hex'),expected);
    }
});

test('UI decisions match real returns and end report accounts for all ticks',()=>{
    const e=new SimulationEngine({environment:'campus',events:'auto',streams:createStreams(42)});
    selectPolicy(e,'rational_balanced');
    const metrics=new Performance(e);
    assert.throws(()=>metrics.results());
    e.clock.togglePause();
    assert.equal(metrics.step(),false);
    e.clock.togglePause();
    const sum=[0,0,0];
    while(metrics.step()) {
        e.students.forEach((s,i)=>sum[i]+=s.energy);
        const d=decision(e);
        assert.equal(d.scores[0][1],e.latestPlan.value);
        assert.ok(d.choice.startsWith(e.latestPlan.action));
        assert.ok(!JSON.stringify(d).includes('branches'));
    }
    const report=metrics.results();
    assert.equal(report.ticks,1316);
    assert.equal(report.history.length,5);
    report.students.forEach((r,i)=>{
        assert.equal(Object.values(r.hours).reduce((a,b)=>a+b),329);
        assert.equal(r.energy,sum[i]/1316);
        assert.equal(r.missing+r.late+r.onTime,4);
        assert.deepEqual(r.exams,e.students[i].academic.examResults);
        assert.equal(r.index,(r.assignment+r.exam)/2);
    });
});
