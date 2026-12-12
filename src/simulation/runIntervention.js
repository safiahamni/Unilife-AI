import { MDPPolicy } from '../ai/mdp/StudentMDP.js';
import SimulationEngine from './SimulationEngine.js';
import { createStreams } from './RandomStreams.js';
import MLAssistedPolicy from '../ai/ml/MLAssistedPolicy.js';
import { loadModelA } from '../ai/ml/AssignmentRiskPredictor.js';

// Single-run integration entry point. The baseline has no artifact dependency.
export function createIntervention(seed, { policy = 'rational', directory, manifest, options } = {}) {
    if (!['rational', 'rational_ml', 'rational_mdp'].includes(policy)) throw new Error('Unknown experimental policy');
    const engine = new SimulationEngine({ streams: createStreams(seed) });
    const decisions = [];
    let ticks = 0;
    let config, modelVersion;
    if (policy === 'rational_mdp') {
        engine.policies.set('rational', new MDPPolicy(engine, plan =>
            decisions.push({decisionTick:ticks, ...plan})));
    }
    if (policy === 'rational_ml') {
        const model = loadModelA(directory, manifest);
        const index = engine.students.findIndex(s => s.agentType === 'rational');
        const assisted = new MLAssistedPolicy(
            engine.policies.get('rational'), model, engine.clock, engine.movements[index],
            decision => decisions.push({ decisionTick: ticks, ...decision }), options
        );
        engine.policies.set('rational', assisted);
        config = assisted.config;
        modelVersion = model.version;
    }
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
