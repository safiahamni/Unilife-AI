import { extractRisks } from '../ai/ml/RiskFeatureExtractor.js';
import SimulationEngine from './SimulationEngine.js';
import { createStreams } from './RandomStreams.js';
import { createRandom } from './SeededRandom.js';

export function shadowObserver(model, record) {
    return (student, clock, movement) => {
        for (const {assignmentId, features} of extractRisks(student, clock, movement)) {
            record({assignmentId, features, failureProbability: model.predict(features)});
        }
    };
}

export function runShadow(seed, model, mode = 'isolated') {
    if (!['isolated', 'legacy'].includes(mode)) throw new RangeError('Unknown random mode');
    const predictions = [];
    let ticks = 0;
    const engine = new SimulationEngine({
        ...(mode === 'legacy' ? {random: createRandom(seed)} : {streams: createStreams(seed)}),
        onDecision: shadowObserver(model, row => predictions.push({decisionTick: ticks, ...row}))
    });
    while (engine.tick()) ticks++;
    return {seed, mode, ticks, modelVersion: model.version, predictions};
}
