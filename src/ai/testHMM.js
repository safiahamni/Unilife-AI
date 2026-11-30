
import assert from 'node:assert/strict';
import HiddenMarkovModel from './HiddenMarkovModel.js';

const hmm = new HiddenMarkovModel();

function formatBelief(belief) {
    return belief.map(
        probability =>
            `${(probability * 100).toFixed(2)}%`
    );
}

// Test 1: Initial belief
console.log(
    'Initial belief:',
    formatBelief(hmm.getBelief())
);

assert.deepEqual(
    hmm.getBelief(),
    [0.7, 0.2, 0.1]
);

// Test 2: Prediction
const prediction = hmm.predict();

console.log(
    'Predicted belief:',
    formatBelief(prediction)
);

const expectedPrediction = [0.56, 0.295, 0.145];

prediction.forEach((probability, index) => {
    assert.ok(
        Math.abs(
            probability - expectedPrediction[index]
        ) < 0.000001
    );
});

// Test 3: Receive Poor Focus
hmm.update('Poor Focus');

console.log(
    'After Poor Focus:',
    formatBelief(hmm.getBelief())
);

console.log(
    'Most likely state:',
    hmm.getMostLikelyState()
);

assert.equal(
    hmm.getMostLikelyState(),
    'Exhausted'
);

// Test 4: Check normalization
const total = hmm.getBelief().reduce(
    (sum, probability) => sum + probability,
    0
);

console.log('Probability sum:', total);

assert.ok(Math.abs(total - 1) < 0.000001);

// Test 5: Repeated Poor Focus
hmm.update('Poor Focus');
hmm.update('Poor Focus');

console.log(
    'After repeated Poor Focus:',
    formatBelief(hmm.getBelief())
);

assert.ok(hmm.getBelief()[2] > 0.8);

// Test 6: Repeated Good Focus
for (let i = 0; i < 5; i++) {
    hmm.update('Good Focus');
}

console.log(
    'After repeated Good Focus:',
    formatBelief(hmm.getBelief())
);

assert.equal(
    hmm.getMostLikelyState(),
    'Fresh'
);

// Test 7: Expected productivity
console.log(
    'Expected productivity:',
    hmm.getExpectedProductivity().toFixed(4)
);

assert.ok(
    hmm.getExpectedProductivity() >= 0.4 &&
    hmm.getExpectedProductivity() <= 1
);

// Test 8: Independent HMM instances
const secondHMM = new HiddenMarkovModel();

assert.deepEqual(
    secondHMM.getBelief(),
    [0.7, 0.2, 0.1]
);

// Test 9: Invalid observation
assert.throws(
    () => hmm.update('Unknown')
);

// Test 10: Reset
hmm.reset();

assert.deepEqual(
    hmm.getBelief(),
    [0.7, 0.2, 0.1]
);

assert.equal(hmm.observationCount, 0);

console.log('Reset belief:', formatBelief(hmm.getBelief()));

console.log('\nAll HMM tests passed!');
