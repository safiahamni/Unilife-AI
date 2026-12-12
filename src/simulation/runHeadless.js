import { createStreams } from './RandomStreams.js';
import SimulationEngine from './SimulationEngine.js';
import { createRandom } from './SeededRandom.js';
import AssignmentRiskCollector from './AssignmentRiskCollector.js';

export function runHeadless(seed = 1, { mode = 'legacy' } = {}) {
    if (!['legacy', 'isolated'].includes(mode)) throw new RangeError('Unknown random mode');
    const collector = new AssignmentRiskCollector();
    const engine = new SimulationEngine({
        ...(mode === 'legacy' ? { random: createRandom(seed) } : { streams: createStreams(seed) }),
        onDecision: (student, clock, movement) => collector.capture(student, clock, movement)
    });
    let ticks = 0;
    while (engine.tick()) ticks++;

    return {
        seed,
        ticks,
        results: engine.students.map(student => ({
            agent: student.agentType,
            exams: student.academic.examResults,
            assignments: student.academic.assignments
        })),
        samples: collector.label(engine)
    };
}
