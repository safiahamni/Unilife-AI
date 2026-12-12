import test from 'node:test';
import assert from 'node:assert/strict';
import { balancedModel, exposure } from '../src/ai/mdp/BalancedPolicy.js';
import { maxNode, chance, expectimax } from '../src/ai/mdp/Expectimax.js';
import { valueIteration } from '../src/ai/mdp/ValueIteration.js';
import { createIntervention } from '../src/simulation/runIntervention.js';

function fixture() {
    const {engine:e} = createIntervention(81);
    const s = e.students[2];
    const build = predictor => balancedModel(s,e.policies.get('rational'),e.clock,()=>1,e.movements[2],predictor);
    return {s,e,build};
}
const close = (a,b)=>assert.ok(Math.abs(a-b)<1e-9);

test('MAX and CHANCE use discounted continuation once and stable tie order',()=>{
    const gamble = [{p:0.75,reward:2,ticks:2,next:8},{p:0.25,reward:-2,ticks:2,next:0}];
    const model = {terminal:s=>s===0,actions:()=>['gamble','quit','tie'],
        outcomes:(_,a)=>a==='quit'?[{p:1,reward:2,ticks:1,next:0}]:gamble};
    const leaf = n=>{assert.equal(n,8); return n;};
    const result = maxNode(model,1,leaf,0.5);
    assert.equal(result.action,'gamble');
    assert.equal(result.value,2.5);
    assert.equal(maxNode(model,0,leaf).value,0);
    assert.throws(()=>chance(gamble.slice(1),leaf,0.5));
    assert.throws(()=>chance([{...gamble[0],p:-1}],leaf,0.5));
});

test('joint productivity branches retain observation marginals and feed real MDP leaves',()=>{
    const m = fixture().build();
    const plan = expectimax(m);
    for (const a of m.actions(m.root)) {
        const rows = m.outcomes(m.root,a);
        close(rows.reduce((acc,r)=>acc+r.p,0),1);
        assert.ok(rows.every(r=>r.p>0));
        const first = plan.branches[a][0];
        close(first.continuation,valueIteration(m,rows[0].next,2).value);
        close(first.total,first.reward+0.98**first.ticks*first.continuation);
    }
    const rows = m.outcomes(m.root,'Assignment');
    const progress = j=>rows.filter(r=>r.observation===j);
    m.transitions(m.root,'Assignment').forEach((r,j)=>{
        close(progress(j).reduce((x,y)=>x+y.p,0),r.p);
        assert.ok(new Set(progress(j).map(x=>x.next.progress)).size>1);
    });
    const avg = j=>progress(j).reduce((x,r)=>x+r.p*r.next.progress,0)/m.transitions(m.root,'Assignment')[j].p;
    assert.ok(avg(0)>avg(2));
});

test('midnight, unavailable work and semester end constrain chance nodes',()=>{
    const m = fixture().build();
    const at = time=>m.outcomes({...m.root,time,progress:99},'Assignment');
    assert.ok(at(477)[0].reward>at(478)[0].reward);
    assert.throws(()=>m.outcomes({...m.root,progress:100},'Assignment'));
    const last = {...m.root,time:1343,progress:100};
    assert.ok(!m.actions(last).includes('Study'));
    const result = expectimax({...m,root:last});
    assert.equal(result.leaves,0);
    assert.ok(Object.values(result.branches).flat().every(r=>r.ticks===1 && r.continuation===0));
});

test('sustained strain costs scale with time and all recovery activities remain legal',()=>{
    const m = fixture().build();
    const s = {...m.root,stress:42,energy:60,hunger:40};
    assert.ok(exposure(s,s,4)>0);
    close(exposure(s,s,8),2*exposure(s,s,4));
    for (const a of ['Nap','Sleep','Eat','Relax'])
        assert.ok(m.actions({...s,stress:90,hunger:90,energy:5}).includes(a));
    assert.ok(m.transitions({...s,energy:100,hunger:0},'Eat')[0].reward<0);
});

test('subject deficits influence focus and optional risk only selects a target',()=>{
    const {s,e,build} = fixture();
    assert.equal(build().topic.subjectId,'ai');
    s.academic.study('ai','Search',60);
    assert.equal(build().topic.subjectId,'cn');
    e.clock.day = 4;
    const high = build({predict:f=>f.minutesUntilDeadline>2880?1:0});
    assert.equal(high.assignment.assignmentId,'cn_assignment');
    const same = build({predict:()=>1});
    assert.deepEqual(same.outcomes(same.root,'Assignment'),build().outcomes(same.root,'Assignment'));
    const directory = 'models/phase1b3';
    const run = createIntervention(4,{policy:'rational_expectimax',directory,
        manifest:directory+'/manifest.json',options:{useRisk:true}});
    run.engine.clock.day = 4;
    run.step();
    assert.ok(Number.isFinite(run.decisions[0].risk));
});

test('advanced policies isolate hidden state, avoid RNG and replay matched decisions',()=>{
    for (const policy of ['rational_balanced','rational_expectimax']) {
        function play() {
            const run = createIntervention(913,{policy});
            const e = run.engine, s = e.students[2];
            const trap = ()=>{throw Error('private');};
            const student = new Proxy(s,{get:(obj,k)=>k==='mentalFatigue'?trap():k==='random'?trap:obj[k]});
            const agent = e.policies.get('rational');
            agent.catalog.random = trap;
            const belief = s.hmm.getBelief().slice();
            const choice = agent.chooseAction(student);
            assert.equal(choice.activity,run.decisions[0].action);
            assert.deepEqual(s.hmm.getBelief(),belief);
            for(let i=0;i<48;i++) run.step();
            return run.decisions;
        }
        assert.deepEqual(play(),play());
    }
});

test('Phase 2 first decision remains unchanged',()=>{
    const run = createIntervention(20001,{policy:'rational_mdp'});
    run.step();
    assert.equal(run.decisions[0].action,'Assignment');
    close(run.decisions[0].value,31.003948972992063);
});
