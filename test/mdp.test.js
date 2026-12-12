import test from 'node:test';
import assert from 'node:assert/strict';
import { valueIteration } from '../src/ai/mdp/ValueIteration.js';
import { studentModel, MDPPolicy } from '../src/ai/mdp/StudentMDP.js';
import { createIntervention, runIntervention } from '../src/simulation/runIntervention.js';
import { ACTIVITIES } from '../src/simulation/Activities.js';

const outcome = (reward,next,p=1,ticks=1) => ({p,reward,next,ticks});
const toy = {
    terminal:s=>s==='done',
    actions:s=>s==='start'?['quit','invest']:['collect'],
    transitions:(_,a)=>({
        quit:[outcome(2,'done')],
        invest:[outcome(1,'good',0.75,2),outcome(1,'done',0.25,2)],
        collect:[outcome(8,'done')]
    })[a]
};

test('Bellman expectation accounts for duration and converges on a two-stage graph',()=>{
    assert.equal(valueIteration(toy,'start',1,0.5).action,'quit');
    const result = valueIteration(toy,'start',2,0.5);
    assert.equal(result.value,2.5); // 1 + 0.75 * 0.5^2 * 8
    assert.equal(result.action,'invest');
    assert.equal(valueIteration(toy,'start',3,0.5).value,result.value);
    assert.equal(valueIteration(toy,'done').value,0);
    assert.equal(valueIteration(toy,'done').action,null);
});

function setup() {
    const {engine:e} = createIntervention(40);
    const s = e.students[2];
    const build = () => studentModel(s,e.policies.get('rational'),e.clock,()=>1);
    return {e,s,build};
}

test('student outcomes are legal normalized states with travel and clipped end time',()=>{
    const m = setup().build();
    assert.equal(m.actions(m.root).length,7);
    for (const a of m.actions(m.root)) {
        const rows = m.transitions(m.root,a);
        assert.ok(Math.abs(rows.reduce((v,r)=>v+r.p,0)-1)<1e-10);
        for (const {p,next,ticks} of rows) {
            assert.ok(p>0);
            assert.equal(ticks,1+ACTIVITIES[a].duration);
            assert.equal(next.time,m.root.time+ticks);
            assert.equal(next.belief.split(',').reduce((v,x)=>v+Number(x),0),10);
            for (const k of ['energy','stress','hunger','mastery','progress'])
                assert.ok(Number.isInteger(next[k]) && next[k]>=0 && next[k]<=100);
        }
    }
    const last = {...m.root,time:1343,progress:100};
    assert.ok(!m.actions(last).includes('Assignment'));
    assert.ok(!m.actions(last).includes('Study'));
    const [row] = m.transitions(last,'Sleep');
    assert.equal(row.ticks,1);
    assert.ok(m.terminal(row.next));
    assert.deepEqual(m.actions(row.next),[]);
});

test('deadline crossing at midnight counts as late and exams stop study credit',()=>{
    const m = setup().build();
    const finish = time=>m.transitions({...m.root,time,progress:99},'Assignment')[0];
    assert.ok(finish(477).reward>finish(478).reward);
    assert.equal(finish(478).next.progress,100);
    assert.equal(m.transitions({...m.root,time:999},'Study')[0].next.mastery,0);
});

test('reject invalid solver, state, belief and action inputs',()=>{
    for (const args of [[0,1],[2,1.1],[1,NaN]]) assert.throws(()=>valueIteration(toy,'start',...args));
    for (const row of [outcome(1,'done',0.2),outcome(NaN,'done'),outcome(1,'done',1,0)])
        assert.throws(()=>valueIteration({...toy,transitions:()=>[row]},'start'));
    const {s,build} = setup();
    const m = build();
    assert.throws(()=>m.transitions(m.root,'invalid'));
    s.energy = -1;
    assert.throws(build);
    s.energy = 50;
    s.hmm.getBelief = ()=>[0,0,0];
    assert.throws(build);
});

test('only observable beliefs are used and the policy executes the best action',()=>{
    const {e,s} = setup();
    const belief = s.hmm.getBelief().slice();
    Object.defineProperty(s,'mentalFatigue',{get(){throw Error('hidden');}});
    s.random = ()=>{throw Error('random');};
    let plan;
    const policy = new MDPPolicy(e,x=>plan=x);
    const action = policy.chooseAction(s);
    assert.equal(action.activity,'Assignment');
    assert.equal(action.target.assignmentId,'ai_assignment');
    assert.equal(plan.scores[action.activity],Math.max(...Object.values(plan.scores)));
    assert.deepEqual(s.hmm.getBelief(),belief);
});

test('matched semester remains reproducible with independent controls and Rational baseline',()=>{
    const baseline = runIntervention(42);
    const run = ()=>runIntervention(42,{policy:'rational_mdp'});
    const mdp = run();
    assert.deepEqual(run(),mdp);
    assert.deepEqual(baseline,runIntervention(42,{policy:'rational'}));
    assert.deepEqual(mdp.results.slice(0,2),baseline.results.slice(0,2));
    assert.equal(mdp.ticks,1316);
    assert.ok(mdp.decisions.length>0);
});
