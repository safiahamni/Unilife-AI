import { MDPPolicy, studentModel } from './StudentMDP.js';
import { valueIteration } from './ValueIteration.js';
import { expectimax, jointWork } from './Expectimax.js';
import { extractRisks } from '../ml/RiskFeatureExtractor.js';

// Moderate strain at the midpoint of the action, in points per hour.
// Phase 2 comfort changes and critical penalties still apply.
export function exposure(s,n,ticks) {
    const avg = k => (s[k]+n[k])/2;
    return 0.13*ticks/4*(Math.max(0,65-avg('energy'))+
        Math.max(0,avg('stress')-22)+Math.max(0,avg('hunger')-25));
}

export function balancedModel(student,catalog,clock,travel,movement,predictor) {
    // Rank all subjects once per real decision. Carry only one topic in the DP.
    const priority = t => 100-student.academic.getSubjectMastery(t.subjectId)
        + 18/(1+t.examDay-clock.day);
    const topic = catalog.getStudyTargets(student).sort((a,b)=>
        priority(b)-priority(a) || a.mastery-b.mastery)[0];
    const assignments = catalog.getAssignmentTargets(student).sort((a,b)=>a.deadlineDay-b.deadlineDay);
    let assignment = assignments[0];
    // Optional baseline risk breaks target priority within the urgent window.
    // It never changes rewards, progress or outcome probabilities.
    let risk = null;
    if (predictor) {
        const candidates = extractRisks(student,clock,movement)
            .filter(x=>x.features.minutesUntilDeadline<=96*60)
            .map(x=>({...x,risk:predictor.predict(x.features)}))
            .sort((a,b)=>b.risk-a.risk);
        if (candidates.length) {
            risk = candidates[0].risk;
            if (risk>=0.6) assignment = assignments.find(a=>a.assignmentId===candidates[0].assignmentId);
        }
    }
    const base = studentModel(student,catalog,clock,travel,{topic,assignment});
    const model = {...base,risk,
        transitions(s,a,outputAt) {
            const rows = base.transitions(s,a,outputAt);
            const cost = exposure(s,rows[0].next,rows[0].ticks);
            for (const row of rows) row.reward -= cost;
            return rows;
        },
        outcomes(s,a) {
            if (a!=='Study' && a!=='Assignment') return model.transitions(s,a);
            const ticks = model.transitions(s,a)[0].ticks;
            const walk = Math.min(ticks, travel(s.place,'library'));
            return jointWork(model,s,a,ticks-walk,walk);
        }
    };
    return model;
}

export class BalancedPolicy extends MDPPolicy {
    constructor(engine,report,search,predictor) {
        super(engine,report);
        this.search = search;
        this.predictor = predictor;
    }
    chooseAction(student) {
        const model = balancedModel(student,this.catalog,this.clock,this.travel,this.movement,this.predictor);
        const plan = this.search ? expectimax(model) : valueIteration(model,model.root);
        this.report?.({...plan,root:model.root,risk:model.risk,subject:model.topic?.subjectId});
        return this.catalog.getAction(plan.action,plan.action==='Study' ? model.topic :
            plan.action==='Assignment' ? model.assignment : null);
    }
}
