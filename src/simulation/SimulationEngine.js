import CampusEvents from './CampusEvents.js';
import { SUBJECTS, ASSIGNMENTS } from './AcademicConfig.js';
import AStar from '../ai/AStar.js';
import DecisionMaker from '../ai/DecisionMaker.js';

import Clock from './Clock.js';
import Student from './Student.js';
import { ACTIVITIES } from './Activities.js';
import AcademicScheduler from './AcademicScheduler.js';

import CampusMap from '../world/CampusMap.js';
import Movement from './Movement.js';

export default class SimulationEngine {
    constructor({ random = Math.random, streams, onDecision, createMovement, environment = "legacy", events = "off" } = {}) {
        this.clock = new Clock();
        this.academicScheduler = new AcademicScheduler();
        this.campus = new CampusMap();
        this.astar = new AStar(this.campus);
        this.policies = new Map();
        this.onDecision = onDecision;

        const createStudent = (name, type, color) => {
            const sources = streams?.agents[type];
            const policyRandom = sources?.policy ?? random;
            this.policies.set(type, new DecisionMaker(policyRandom));
            return new Student(name, type, color, policyRandom, sources);
        };

        this.students = [
            createStudent('Random Agent', 'random', '#c77949'),
            createStudent('Rule-based Agent', 'rule', '#528ab8'),
            createStudent('Rational Agent', 'rational', '#9573bd')
        ];

        // Starting tile positions
        const positions = [
            { x: 4, y: 4 },
            { x: 25, y: 10 },
            { x: 4, y: 10 }
        ];

        this.movements = this.students.map((student, index) => {
            const { x, y } = positions[index];
            return createMovement
                ? createMovement(student, this.campus, x, y)
                : new Movement(x, y);
        });
        if (!['legacy','campus'].includes(environment) || !['off','manual','auto'].includes(events) ||
            (environment==='legacy' && events!=='off') || (events==='auto' && !streams?.events))
            throw Error('Invalid environment or event source');
        this.environment = environment;
        this.lastActions = {};
        if (environment==='campus') {
            this.calendar = structuredClone({subjects:SUBJECTS,assignments:ASSIGNMENTS});
            this.campus.revision = 0;
            for (const s of this.students) {
                s.academic.calendar = this.calendar;
                s.sleepDebt = 0;
            }
            this.events = new CampusEvents(this,events,streams?.events);
        }
    }

    triggerEvent(request) {
        return this.events?.trigger(request) ?? {outcome:'rejected',reason:'legacy'};
    }

    snapshot() {
        return structuredClone({
            day:this.clock.day,time:this.clock.getTime(),finished:this.clock.finished,
            environment:this.environment, policy:this.selectedPolicy ?? 'rational',
            calendar:this.calendar ?? {subjects:SUBJECTS,assignments:ASSIGNMENTS},
            active:this.events?.active ?? [], history:this.events?.history ?? [],
            students:this.students.map(s=>({
                agent:s.agentType,sleepDebt:s.sleepDebt ?? null,
                health:s.health,energy:s.energy,hunger:s.hunger,stress:s.stress,
                wellbeing:(s.health+s.energy+200-s.hunger-s.stress)/4,
                belief:s.hmm?.getBelief(),mastery:s.academic.getOverallMastery(),
                averageExam:s.academic.getAverageExamScore(),
                exams:s.academic.examResults,assignments:s.academic.assignments,
                onTime:Object.values(s.academic.assignments).filter(a=>a.submitted && !a.late).length,
                late:Object.values(s.academic.assignments).filter(a=>a.late).length,
                outstanding:s.academic.getIncompleteAssignments().length,
                decision:this.lastActions[s.agentType]
            }))
        });
    }

    updateAgent(student, movement, period) {

        // Case 1: Student is performing an activity
        if (student.remainingTicks > 0) {
            student.tick(period);
            return;
        }

        // Case 2: Student has no planned activity
        if (!movement.pendingAction) {

            this.onDecision?.(student, this.clock, movement);
            const action =
                this.policies.get(student.agentType).chooseAction(
                    student,
                    this.clock.day
                );

            this.lastActions[student.agentType] = {
                day:this.clock.day,time:this.clock.getTime(),action,
                basis:student.agentType==='random' ? 'Random legal activity' :
                    student.agentType==='rule' ? ({
                        Sleep:'Low energy, sleep debt or poor health',Eat:'High hunger',
                        Study:'Nearest exam and weakest topic',Assignment:'Earliest outstanding deadline',
                        Relax:'High stress or no remaining work'
                    })[action.activity] :
                    this.selectedPolicy ?? 'rational',
                scores:student.lastDecisionScores,plan:student.agentType==='rational' ? this.latestPlan : undefined
            };
            const building =
                this.campus.getBuilding(action.destination);

            const path = this.astar.findPath(
                {
                    x: movement.tileX,
                    y: movement.tileY
                },
                building.entrance
            );

            if (path.length === 0) {
                student.tick(period);
                return;
            }

            movement.pendingAction = action;
            movement.setPath(path);
        }

        // Case 3: Student is traveling
        if (movement.isMoving) {

            // Travel up to 6 tiles per simulation tick
            for (let i = 0; i < 6; i++) {
                if (!movement.isMoving) break;

                movement.moveOneStep();
            }

            student.tick(period);
            return;
        }

        // Case 4: Student has reached the destination
        const action = movement.pendingAction;

        student.startActivity(
            action.activity,
            ACTIVITIES[action.activity],
            action.target || null,
            action.destination
        );

        movement.pendingAction = null;

        student.tick(period);
    }

    tick() {
        if (this.clock.paused || this.clock.finished) {
            return false;
        }

        const period = this.clock.getPeriod();

        this.students.forEach((student, index) => {
            this.updateAgent(
                student,
                this.movements[index],
                period
            );
        });

        this.clock.tick();

        this.students.forEach(student => {
            this.academicScheduler.update(
                student,
                this.clock
            );
        });

        this.events?.update();
        return true;
    }
}
