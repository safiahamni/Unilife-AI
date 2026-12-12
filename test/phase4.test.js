import test from 'node:test';
import assert from 'node:assert/strict';
import { createIntervention } from '../src/simulation/runIntervention.js';
import { debtAfter, fatigueMatrix, workFactor } from '../src/simulation/Recovery.js';
import { ACTIVITIES } from '../src/simulation/Activities.js';
import { balancedModel } from '../src/ai/mdp/BalancedPolicy.js';
import { extractRisks } from '../src/ai/ml/RiskFeatureExtractor.js';
import { BUILDINGS } from '../src/world/CampusMap.js';

const campus = (events='manual',policy='rational',seed=17)=>createIntervention(seed,{
    environment:'campus',events,policy,directory:'models/phase1b3',manifest:'models/phase1b3/manifest.json'
}).engine;
const surprise = {type:'surprise',subjectId:'cn',deadlineDay:4};
const block = {type:'block',x:4,y:7,duration:4};

test('debt bounds, travel, recovery and fatigue effects are shared and bounded',()=>{
    assert.equal(debtAfter(23,'Study',20),24);
    assert.equal(debtAfter(16,'Nap',4),15);
    assert.equal(debtAfter(18,'Sleep',24),0);
    assert.equal(debtAfter(1,'Sleep',24),0);
    assert.equal(workFactor(18),0.8);
    assert.equal(workFactor(17),1);
    assert.ok(fatigueMatrix('Study',20)[0][2]>fatigueMatrix('Study',10)[0][2]);
    for (const row of fatigueMatrix('Study',20))
        assert.ok(Math.abs(row.reduce((a,b)=>a+b)-1)<1e-10);
    for (const s of campus().students) {
        s.tick();
        assert.equal(s.sleepDebt,0.25);
        s.startActivity('Nap',ACTIVITIES.Nap);
        s.tick();
        assert.equal(s.sleepDebt,0);
    }
});

test('advanced projections use real travel and activity debt transitions',()=>{
    for (const a of Object.keys(ACTIVITIES)) {
        const e = campus(), s = e.students[2];
        s.sleepDebt = 17.5;
        const model = balancedModel(s,e.policies.get('rational'),e.clock,()=>1,e.movements[2]);
        const rows = model.outcomes(model.root,a);
        s.tick();
        s.startActivity(a,ACTIVITIES[a],a==='Study'?model.topic:a==='Assignment'?model.assignment:null);
        for (let i=0;i<ACTIVITIES[a].duration;i++) s.tick();
        assert.ok(rows.every(r=>r.next.sleepDebt===s.sleepDebt));
        assert.ok(Math.abs(rows.reduce((p,r)=>p+r.p,0)-1)<1e-9);
    }
});

test('calendar changes are local, observable and respected by scheduler and target selection',()=>{
    const e = campus(), catalog = e.policies.get('rational');
    assert.equal(e.triggerEvent(surprise).outcome,'applied');
    assert.equal(e.triggerEvent({type:'extension',id:'surprise',deadlineDay:7}).outcome,'applied');
    assert.equal(e.triggerEvent({type:'exam',id:'ai',examDay:9}).outcome,'applied');
    assert.equal(campus().calendar.assignments.length,3);
    for (const s of e.students) {
        assert.equal(catalog.getAssignmentTargets(s).find(a=>a.assignmentId==='surprise').deadlineDay,7);
        assert.equal(catalog.getStudyTargets(s)[0].examDay,9);
        s.academic.workOnAssignment('surprise',100);
        e.academicScheduler.update(s,{day:6,hour:1});
        assert.equal(s.academic.assignments.surprise.late,false);
        e.academicScheduler.update(s,{day:9,hour:9});
        assert.equal(s.academic.examResults.ai,null);
        e.academicScheduler.update(s,{day:9,hour:10});
        assert.ok(Number.isFinite(s.academic.examResults.ai));
    }
    assert.equal(e.triggerEvent({type:'extension',id:'surprise',deadlineDay:8}).outcome,'rejected');
    assert.equal(e.triggerEvent({type:'exam',id:'ai',examDay:7}).outcome,'rejected');
});

test('temporary closure detours pending A* and invalidates planner route cache',()=>{
    const e = campus('manual','rational_balanced');
    const m = e.movements[2], agent = e.policies.get('rational');
    const goal = e.campus.getBuilding('library').entrance;
    m.pendingAction = agent.catalog.getAction('Study',agent.catalog.getStudyTargets(e.students[2])[0]);
    m.setPath(e.astar.findPath({x:4,y:10},goal));
    assert.equal(agent.travel('start','library'),1);
    const result = e.triggerEvent(block);
    assert.equal(result.routes[0].before,6);
    assert.equal(result.routes[0].after,26);
    assert.equal(agent.travel('start','library'),5);
    assert.ok(!m.path.some(p=>p.x===4 && p.y===7));
    assert.ok(BUILDINGS.every(b=>e.astar.findPath(goal,b.entrance).length));
    assert.equal(e.triggerEvent(block).outcome,'rejected');
    for(let i=0;i<4;i++) e.tick();
    assert.equal(e.events.history.at(-1).outcome,'restored');
    assert.equal(agent.travel('dorm','library'),1);
    assert.equal(e.events.active.length,0);
    e.tick();
    assert.equal(m.tileY,4);
});

test('invalid, duplicate, disabled and disconnected events are rejected',()=>{
    const e = campus();
    assert.equal(campus('off').triggerEvent(block).outcome,'rejected');
    for (const event of [null,{}, {...block,y:4},{...block,y:5},{...block,x:0},
        {...block,duration:-1},{...surprise,subjectId:'bogus'},{...surprise,deadlineDay:15},
        {type:'exam',id:'ai',examDay:1},{type:'exam',id:'dv',examDay:12},
        {type:'extension',id:'ai_assignment',deadlineDay:3}])
        assert.equal(e.triggerEvent(event).outcome,'rejected');
    assert.ok(e.campus.isWalkable(4,5));
    e.triggerEvent(surprise);
    assert.equal(e.triggerEvent(surprise).outcome,'rejected');
    assert.equal(e.snapshot().active.length,1);
});

test('seeded schedules replay independently of policy draws and agent choices',()=>{
    const replay = (policy,seed)=>{
        const e = campus('auto',policy,seed);
        if (policy==='rational_ml') for(let i=0;i<50;i++) e.students[0].random();
        while(e.tick()) { /* full run */ }
        return e.events.history.map(({routes,...event})=>event);
    };
    const a = replay('rational',42);
    assert.deepEqual(a.map(r=>r.outcome),['applied','applied','applied','applied','restored']);
    assert.deepEqual(replay('rational_ml',42),a);
    assert.deepEqual(replay('rational',42),a);
    assert.notDeepEqual(replay('rational',43),a);
});

test('frozen predictor abstains outside the original workload and respects new deadlines',()=>{
    const e = campus(),s=e.students[2];
    const rows = ()=>extractRisks(s,e.clock,e.movements[2]);
    const before = rows()[0].features.minutesUntilDeadline;
    e.triggerEvent({type:'extension',id:'ai_assignment',deadlineDay:6});
    assert.equal(rows()[0].features.minutesUntilDeadline,before+1440);
    e.triggerEvent(surprise);
    assert.deepEqual(rows(),[]);
    s.academic.workOnAssignment('surprise',100);
    assert.equal(rows().length,3);
});

test('advanced decisions and snapshots avoid hidden fatigue and random consumption',()=>{
    for (const policy of ['rational_mdp','rational_balanced','rational_expectimax']) {
        const e = campus('manual',policy);
        const s = e.students[2], agent = e.policies.get('rational');
        const trap = ()=>{throw Error('forbidden');};
        Object.defineProperty(s,'mentalFatigue',{get:trap});
        agent.catalog.random = s.random = trap;
        s.sleepDebt = 19;
        e.triggerEvent(surprise);
        agent.chooseAction(s);
        assert.equal(e.latestPlan.root.sleepDebt,19);
        assert.equal(e.snapshot().policy,policy);
        const view = e.snapshot();
        view.calendar.assignments.length=0;
        assert.equal(e.calendar.assignments.length,4);
    }
});

test('legacy default has no recovery or event changes',()=>{
    const e = createIntervention(1).engine;
    assert.equal(e.triggerEvent(surprise).outcome,'rejected');
    e.tick();
    assert.ok(e.students.every(s=>!('sleepDebt' in s) && !s.academic.calendar));
});

test('all six policies expose observable decision summaries in campus mode',()=>{
    for (const policy of ['rational','rational_mdp','rational_balanced','rational_expectimax',
        'rational_ml','rational_heuristic']) {
        const e = campus('manual',policy);
        e.triggerEvent(surprise);
        e.tick();
        const view = e.snapshot();
        assert.equal(view.policy,policy);
        for (const student of view.students) {
            assert.ok(student.decision.action.activity && student.decision.basis);
            assert.equal(student.outstanding,4);
            assert.equal(typeof student.wellbeing,'number');
            assert.equal(student.mentalFatigue,undefined);
        }
    }
});
