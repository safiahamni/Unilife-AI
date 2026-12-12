import { debtAfter, debtCost, fatigueMatrix, workFactor } from '../../simulation/Recovery.js';
import { ACTIONS } from '../DecisionMaker.js';
import { ACTIVITIES } from '../../simulation/Activities.js';
import { SUBJECTS, ACADEMIC_SETTINGS as settings } from '../../simulation/AcademicConfig.js';
import { EMISSION_MATRIX, FATIGUE_STATES, FATIGUE_MULTIPLIERS,
    FATIGUE_UPDATE_INTERVAL } from '../FatigueConfig.js';
import { valueIteration } from './ValueIteration.js';

const destinations = new Map(ACTIONS.map(a => [a.activity,a.destination]));
const clamp = x => Math.max(0,Math.min(100,Math.round(x)));
const work = x => x >= 100 ? 100 : Math.min(99,clamp(x));
const sum = xs => xs.reduce((a,b) => a+b,0);

// Project onto the probability simplex in tenths by largest remainder.
function bin(b) {
    if (!Array.isArray(b) || b.length !== 3 || !b.every(x => Number.isFinite(x) && x >= 0)
        || Math.abs(sum(b)-1) > 1e-8) throw new Error('Invalid belief');
    const counts = b.map(x => Math.floor(10*x));
    const order = [0,1,2].sort((i,j) => (10*b[j]-counts[j])-(10*b[i]-counts[i]));
    for (let i=0, left=10-sum(counts); i<left; i++) counts[order[i]]++;
    return counts.join(',');
}

const kernels = new Map();
function forecast(belief, action, ticks, debt) {
    const key = [belief,action,ticks,debt].join('/');
    if (kernels.has(key)) return kernels.get(key);
    let b = belief.split(',').map(x => Number(x)/10);

    let output = 0;
    for (let t=1; t<=ticks; t++) {
        debt = debtAfter(debt,action);
        if (t % FATIGUE_UPDATE_INTERVAL === 0) {
            const matrix = fatigueMatrix(action,debt);
            b = b.map((_,j) => sum(b.map((p,i) => p*matrix[i][j])));
        }
        output += workFactor(debt)*sum(b.map((p,i) => p*FATIGUE_MULTIPLIERS[FATIGUE_STATES[i]]));
    }
    // Marginalize intermediate evidence and condition only on the last observation.
    const branches = ticks < FATIGUE_UPDATE_INTERVAL ? [{p:1,belief}] :
        b.map((_,j) => {
            const joint = b.map((p,i) => p*EMISSION_MATRIX[i][j]);
            const p = sum(joint);
            return {p,belief:bin(joint.map(x => x/p))};
        });
    const result = {output,branches};
    kernels.set(key,result);
    return result;
}

function comfort(s) {
    return 0.08*(s.energy-s.stress-s.hunger) -
        0.9*(Math.max(0,35-s.energy)+Math.max(0,s.stress-65)+Math.max(0,s.hunger-65));
}

// Context (targets, health multiplier and routes) stays fixed for one solve.
export function studentModel(student, catalog, clock, travel, focus = {}) {
    const assignment = focus.assignment ?? catalog.getAssignmentTargets(student).sort((a,b)=>a.deadlineDay-b.deadlineDay)[0];
    const topic = focus.topic ?? catalog.getStudyTargets(student).sort((a,b)=>a.examDay-b.examDay || a.mastery-b.mastery)[0];
    const due = assignment ? assignment.deadlineDay*96 : Infinity;
    const exam = topic ? (topic.examDay-1)*96 +
        SUBJECTS.find(x=>x.id===topic.subjectId).examHour*4 : Infinity;
    const end = clock.maxDays*96;
    const productivity = student.getProductivityMultiplier()*settings.libraryMultiplier;
    const root = {
        time:(clock.day-1)*96+clock.hour*4+Math.floor(clock.minute/15), place:'start',
        energy:clamp(student.energy), stress:clamp(student.stress), hunger:clamp(student.hunger),
        progress:work(assignment?.progress ?? 100), mastery:work(topic?.mastery ?? 100),
        belief:bin(student.hmm.getBelief())
    };
    if (student.sleepDebt !== undefined) root.sleepDebt = student.sleepDebt;
    if (![student.energy,student.stress,student.hunger,assignment?.progress ?? 0,topic?.mastery ?? 0]
        .every(x=>Number.isFinite(x) && x>=0 && x<=100) || !Number.isInteger(root.time) ||
        root.time<0 || root.time>=end || clock.finished) throw new Error('Invalid decision state');

    function available(s,a) {
        return s.time < end && destinations.has(a) &&
            (a !== 'Assignment' || s.progress < 100) &&
            (a !== 'Study' || (s.mastery < 100 && s.time < exam));
    }
    function transitions(s,a, outputAt) {
        if (!available(s,a)) throw new Error('Unavailable action');
        const place = destinations.get(a), effect = ACTIVITIES[a];
        const walk = Math.min(end-s.time,travel(s.place,place));
        const active = Math.min(effect.duration,end-s.time-walk);
        const ticks = walk+active, fraction = active/effect.duration;
        const arrival = debtAfter(s.sleepDebt,'Idle',walk);
        const {output,branches} = forecast(s.belief,a,active,arrival);
        const next = {...s, time:s.time+ticks, place,
            energy:clamp(Math.max(0,s.energy-walk)+effect.energy*fraction),
            stress:clamp(s.stress+effect.stress*fraction),
            hunger:clamp(Math.min(100,s.hunger+1.5*walk)+effect.hunger*fraction)};
        // Reward observable gains, with additional urgency inside 48 hours.
        let timely = false;
        let reward = comfort(next)-comfort(s)-0.12*ticks;
        if (arrival !== undefined) {
            next.sleepDebt = debtAfter(arrival,a,active);
            reward += debtCost(s.sleepDebt)-debtCost(next.sleepDebt);
        }
        if (a === 'Assignment') {
            const rate = settings.baseAssignmentGain*productivity/effect.duration;
            next.progress = work(s.progress+rate*(outputAt ? outputAt(active) : output));
            const timelyTicks = Math.max(0,Math.min(active,due-1-s.time-walk));
            timely = s.progress+rate*(outputAt ? outputAt(timelyTicks) : forecast(s.belief,a,timelyTicks,arrival).output) >= 100;
            const weight = s.time>=due ? 0.45 : due-s.time<=192 ? 1.2 : 0.8;
            reward += weight*(next.progress-s.progress);
            if (next.progress===100) reward += timely ? 12 : 4;
        }
        if (s.time<due && next.time>=due && s.progress<100 && !timely)
            reward -= 12;
        if (a === 'Study') {
            const useful = Math.max(0,Math.min(active,exam-s.time-walk));
            next.mastery = work(s.mastery+settings.baseStudyGain*productivity*
                (outputAt ? outputAt(useful) : forecast(s.belief,a,useful,arrival).output)/effect.duration);
            reward += (exam-s.time<=192 ? 1.35 : 1)*(next.mastery-s.mastery);
        }
        return branches.map(({p,belief}) => ({p,ticks,reward,next:{...next,belief}}));
    }
    return {root,assignment,topic,terminal:s=>s.time>=end,
        actions:s=>[...destinations.keys()].filter(a=>available(s,a)),transitions};
}

export class MDPPolicy {
    constructor(engine, report) {
        this.catalog = engine.policies.get('rational');
        this.clock = engine.clock;
        this.movement = engine.movements[2];
        this.report = report;
        const routes = new Map();
        const entrance = name => engine.campus.getBuilding(name).entrance;
        this.travel = (from,to) => {
            const point = from==='start' ? {x:this.movement.tileX,y:this.movement.tileY} : entrance(from);
            const key = [engine.campus.revision,point.x,point.y,to].join('/');
            if (!routes.has(key)) {
                const path = engine.astar.findPath(point,entrance(to));
                if (!path.length) throw new Error('Unreachable destination');
                routes.set(key,Math.ceil((path.length-1)/6));
            }
            return routes.get(key);
        };
    }
    chooseAction(student) {
        const model = studentModel(student,this.catalog,this.clock,this.travel);
        const plan = valueIteration(model,model.root);
        this.report?.({...plan,root:model.root});
        const target = plan.action==='Study' ? model.topic :
            plan.action==='Assignment' ? model.assignment : null;
        return this.catalog.getAction(plan.action,target);
    }
}
