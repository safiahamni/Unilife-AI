import { ACTIVITIES } from './Activities.js';

// Evaluation only. Neither the accumulator nor its hidden-state measurement
// is passed to a decision policy.
export class Performance {
    constructor(engine) {
        this.engine = engine;
        this.ticks = 0;
        this.rows = engine.students.map(()=>({
            totals:{health:0,energy:0,stress:0,hunger:0,sleepDebt:0},
            hours:Object.fromEntries([...Object.keys(ACTIVITIES),'Idle'].map(k=>[k,0])),
            exhausted:0
        }));
    }
    step() {
        const {students} = this.engine;
        const ongoing = students.map(s=>s.remainingTicks ? s.currentActivity : null);
        if (!this.engine.tick()) return false;
        this.ticks++;
        students.forEach((s,i)=>{
            const r = this.rows[i];
            r.hours[ongoing[i] ?? s.currentActivity] += 0.25;
            for (const k in r.totals) r.totals[k]+=s[k] ?? 0;
            if (s.mentalFatigue.getActualState()==='Exhausted') r.exhausted++;
        });
        return true;
    }
    results() {
        const e = this.engine;
        if (!e.clock.finished) throw Error('Semester still running');
        const history = structuredClone(e.events?.history ?? []);
        const students = e.students.map((s,i)=>{
            const {hours,totals,exhausted} = this.rows[i];
            const avg = Object.fromEntries(Object.entries(totals).map(([k,v])=>[k,v/this.ticks]));
            const wellbeing = (avg.health+avg.energy+200-avg.stress-avg.hunger)/4;
            const assignments = Object.entries(s.academic.assignments).map(([id,a])=>({
                id,score:s.academic.getAssignmentScore(id),...a,
                status:!a.submitted?'missing':a.late?'late':'on time'
            }));
            const count = status=>assignments.filter(a=>a.status===status).length;
            const assignment = assignments.reduce((n,a)=>n+a.score,0)/assignments.length;
            const exam = s.academic.getAverageExamScore();
            return {agent:s.agentType,completed:assignments.filter(a=>a.completed).length,
                onTime:count('on time'),late:count('late'),missing:count('missing'),
                assignment,assignments,exam,exams:{...s.academic.examResults},index:(exam+assignment)/2,
                ...avg,wellbeing,exhaustion:100*exhausted/this.ticks,hours:{...hours},
                replans:history.flatMap(h=>h.routes ?? []).filter(r=>r.agent===s.agentType).length};
        });
        return {ticks:this.ticks,students,history,calendar:structuredClone(e.calendar)};
    }
}
