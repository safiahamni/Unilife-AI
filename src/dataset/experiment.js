import { createStream } from '../simulation/RandomStreams.js';
import { runHeadless } from '../simulation/runHeadless.js';
import { ASSIGNMENTS } from '../simulation/AcademicConfig.js';
import Clock from '../simulation/Clock.js';

export const FEATURES = Object.freeze([
    'minutesUntilDeadline', 'progress', 'pendingAssignments', 'energy', 'health',
    'stress', 'hunger', 'tileX', 'tileY', 'isNight',
    'expectedMentalProductivity', 'probabilityExhausted'
]);

// Reject schema drift instead of silently admitting new predictors.
export function featureVector(features) {
    if (Object.keys(features).length !== FEATURES.length ||
        FEATURES.some(key => !Object.hasOwn(features, key))) {
        throw new Error('Unexpected predictor schema');
    }
    return FEATURES.map(key => {
        const value = features[key];
        if (value == null) return null;
        if (key === 'isNight' ? typeof value !== 'boolean' : !Number.isFinite(value)) {
            throw new Error('Invalid feature ' + key);
        }
        return value;
    });
}

export function makeManifest({ count = 20, firstSeed = 1, splitSeed = 42 } = {}) {
    if (!Number.isInteger(count) || count < 20 || count % 20 !== 0) {
        throw new RangeError('Use a positive multiple of 20 for exact 70/15/15 splits');
    }
    if (!Number.isInteger(firstSeed) || firstSeed < 0 || firstSeed + count > 2 ** 32) {
        throw new RangeError('Simulation seeds must fit uint32');
    }
    const random = createStream(splitSeed, 'dataset.split');
    const seeds = Array.from({ length: count }, (_, i) => firstSeed + i);
    for (let i = seeds.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [seeds[i], seeds[j]] = [seeds[j], seeds[i]];
    }
    const trainEnd = count * 14 / 20;
    const validationEnd = count * 17 / 20;
    return {
        datasetVersion: '1.0.0',
        config: {
            scenarioId: 'campus-default-v1', agentType: 'rational',
            mode: 'isolated', generator: 'sha256-counter-v1',
            count, firstSeed, splitSeed, ratios: [70, 15, 15],
            sampling: 'pre-decision, incomplete through deadline day',
            target: 'missedDeadline', features: FEATURES
        },
        partitions: {
            train: seeds.slice(0, trainEnd),
            validation: seeds.slice(trainEnd, validationEnd),
            test: seeds.slice(validationEnd)
        }
    };
}

export function generateRows(seed, config) {
    const { scenarioId, agentType, mode } = config;
    const run = runHeadless(seed, { mode });
    const start = new Clock();
    const assignments = run.results.find(r => r.agent === agentType).assignments;
    return run.samples.filter(s => s.agent === agentType).map(sample => {
        const { assignmentId, day, hour, minute, features, missedDeadline } = sample;
        const { deadlineDay } = ASSIGNMENTS.find(a => a.id === assignmentId);
        const elapsed = (day - start.day) * 1440 + (hour - start.hour) * 60 + minute - start.minute;
        const decisionTick = elapsed / start.minutesPerTick;
        const remaining = (deadlineDay + 1 - day) * 1440 - hour * 60 - minute;
        if (!Number.isInteger(decisionTick) || decisionTick < 0 || decisionTick >= run.ticks ||
            remaining <= 0 || features.minutesUntilDeadline !== remaining || features.progress >= 100) {
            throw new Error('Invalid pre-decision observation');
        }
        // Independently cross-check the label against the actual submission day.
        const onTime = assignments[assignmentId].submittedDay <= deadlineDay;
        if (missedDeadline !== Number(!onTime)) throw new Error('Invalid deadline label');
        featureVector(features);
        return {
            metadata: {
                seed, scenarioId, agentType, assignmentId, decisionTick,
                episodeId: [scenarioId, seed, agentType, assignmentId].join(':')
            },
            features,
            missedDeadline
        };
    });
}
