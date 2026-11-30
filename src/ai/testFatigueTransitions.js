
import assert from 'node:assert/strict';

import {
    TRANSITION_MATRIX,
    WORK_TRANSITION_MATRIX,
    REST_TRANSITION_MATRIX,
    SLEEP_TRANSITION_MATRIX,
    getTransitionMatrix
} from './FatigueConfig.js';

import HiddenMarkovModel
    from './HiddenMarkovModel.js';

import MentalFatigue
    from '../simulation/MentalFatigue.js';

// Test 1: Validate probability matrices

const matrices = {
    Ordinary: TRANSITION_MATRIX,
    Work: WORK_TRANSITION_MATRIX,
    Rest: REST_TRANSITION_MATRIX,
    Sleep: SLEEP_TRANSITION_MATRIX
};

for (const [name, matrix] of Object.entries(matrices)) {

    assert.equal(matrix.length, 3);

    for (const row of matrix) {

        assert.equal(row.length, 3);

        assert.ok(
            row.every(p => p >= 0 && p <= 1)
        );

        const total = row.reduce(
            (sum, probability) => sum + probability,
            0
        );

        assert.ok(
            Math.abs(total - 1) < 0.000001
        );
    }

    console.log(`${name} matrix: valid`);
}

// Test 2: Correct activity mapping

assert.equal(
    getTransitionMatrix('Study'),
    WORK_TRANSITION_MATRIX
);

assert.equal(
    getTransitionMatrix('Assignment'),
    WORK_TRANSITION_MATRIX
);

assert.equal(
    getTransitionMatrix('Relax'),
    REST_TRANSITION_MATRIX
);

assert.equal(
    getTransitionMatrix('Nap'),
    REST_TRANSITION_MATRIX
);

assert.equal(
    getTransitionMatrix('Sleep'),
    SLEEP_TRANSITION_MATRIX
);

assert.equal(
    getTransitionMatrix('Eat'),
    TRANSITION_MATRIX
);

assert.equal(
    getTransitionMatrix('Idle'),
    TRANSITION_MATRIX
);

console.log('\nActivity mapping: passed');

// Test 3: Compare HMM predictions

const hmm = new HiddenMarkovModel();

const workPrediction = hmm.predict(
    getTransitionMatrix('Study')
);

const restPrediction = hmm.predict(
    getTransitionMatrix('Relax')
);

const sleepPrediction = hmm.predict(
    getTransitionMatrix('Sleep')
);

function formatBelief(belief) {
    return belief.map(
        p => `${(p * 100).toFixed(2)}%`
    );
}

console.log('\nPredicted fatigue after activities:');

console.log(
    'Study:',
    formatBelief(workPrediction)
);

console.log(
    'Relax:',
    formatBelief(restPrediction)
);

console.log(
    'Sleep:',
    formatBelief(sleepPrediction)
);

assert.ok(
    sleepPrediction[0] > restPrediction[0]
);

assert.ok(
    restPrediction[0] > workPrediction[0]
);

assert.ok(
    workPrediction[2] > sleepPrediction[2]
);

// Test 4: Controlled mental workload

const workValues = [0.8, 0.9, 0.9];

const worker = new MentalFatigue(
    () => workValues.shift()
);

assert.equal(
    worker.getActualState(),
    'Tired'
);

const workObservation = worker.step(
    getTransitionMatrix('Study')
);

assert.equal(
    worker.getActualState(),
    'Exhausted'
);

console.log('\nStudy transition:',
    'Tired -> Exhausted'
);

console.log('Observation:', workObservation);

// Test 5: Controlled recovery

const sleepValues = [0.95, 0.2, 0.1];

const sleeper = new MentalFatigue(
    () => sleepValues.shift()
);

assert.equal(
    sleeper.getActualState(),
    'Exhausted'
);

const sleepObservation = sleeper.step(
    getTransitionMatrix('Sleep')
);

assert.equal(
    sleeper.getActualState(),
    'Fresh'
);

console.log('\nSleep transition:',
    'Exhausted -> Fresh'
);

console.log('Observation:', sleepObservation);

// Test 6: HMM uses activity information

const studyingHMM = new HiddenMarkovModel();
const sleepingHMM = new HiddenMarkovModel();

studyingHMM.update(
    'Minor Mistakes',
    getTransitionMatrix('Study')
);

sleepingHMM.update(
    'Minor Mistakes',
    getTransitionMatrix('Sleep')
);

console.log('\nSame observation, different activities:');

console.log(
    'After studying:',
    formatBelief(studyingHMM.getBelief())
);

console.log(
    'After sleeping:',
    formatBelief(sleepingHMM.getBelief())
);

assert.ok(
    sleepingHMM.getBelief()[0] >
    studyingHMM.getBelief()[0]
);

console.log(
    '\nAll fatigue transition tests passed!'
);
