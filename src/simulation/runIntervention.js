import { selectPolicy } from './selectPolicy.js';
import SimulationEngine from './SimulationEngine.js';
import { createStreams } from './RandomStreams.js';
import { loadModelA } from '../ai/ml/AssignmentRiskPredictor.js';

// Single-run integration entry point. The baseline has no artifact dependency.
export function createIntervention(seed, { policy = 'rational', directory, manifest, options, environment, events } = {}) {
    const engine = new SimulationEngine({ streams: createStreams(seed), environment, events });
    const decisions = [];
    let ticks = 0;
    const useRisk = policy==='rational_ml' ||
        (options?.useRisk && ['rational_balanced','rational_expectimax'].includes(policy));
    const {config,modelVersion} = selectPolicy(engine,policy,{
        options, modelA:useRisk ? loadModelA(directory,manifest) : undefined,
        report:plan=>decisions.push({decisionTick:ticks,...plan})
    });
    return {
        engine, policy, modelVersion, config, decisions,
        get ticks() { return ticks; },
        step() {
            if (!engine.tick()) return false;
            ticks++;
            return true;
        }
    };
}

export function runIntervention(seed, settings) {
    const run = createIntervention(seed, settings);
    while (run.step()) { /* stop at the semester boundary */ }
    const { engine, policy, modelVersion, config, ticks, decisions } = run;
    const results = engine.students.map(student => ({
        agent: student.agentType,
        exams: student.academic.examResults,
        assignments: student.academic.assignments
    }));
    return { seed, policy, modelVersion, config, ticks, results, decisions };
}
