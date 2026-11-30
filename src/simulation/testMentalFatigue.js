
import assert from 'node:assert/strict';

import MentalFatigue from './MentalFatigue.js';

import HiddenMarkovModel
    from '../ai/HiddenMarkovModel.js';

// Test 1: Initial hidden states

const fresh = new MentalFatigue(() => 0.1);
const tired = new MentalFatigue(() => 0.8);
const exhausted = new MentalFatigue(() => 0.95);

assert.equal(fresh.getActualState(), 'Fresh');
assert.equal(tired.getActualState(), 'Tired');
assert.equal(exhausted.getActualState(), 'Exhausted');

console.log('Initial states:',
    fresh.getActualState(),
    tired.getActualState(),
    exhausted.getActualState()
);

// Test 2: Productivity multipliers

assert.equal(fresh.getProductivityMultiplier(), 1);
assert.equal(tired.getProductivityMultiplier(), 0.75);
assert.equal(exhausted.getProductivityMultiplier(), 0.4);

console.log('Productivity multipliers:',
    fresh.getProductivityMultiplier(),
    tired.getProductivityMultiplier(),
    exhausted.getProductivityMultiplier()
);

// Test 3: Controlled transition

const randomValues = [0.1, 0.8, 0.9];

const controlledFatigue = new MentalFatigue(
    () => randomValues.shift()
);

assert.equal(
    controlledFatigue.getActualState(),
    'Fresh'
);

const observation = controlledFatigue.step();

assert.equal(
    controlledFatigue.getActualState(),
    'Tired'
);

assert.equal(observation, 'Poor Focus');

console.log('Controlled transition:',
    'Fresh -> Tired'
);

console.log('Generated observation:', observation);

// Test 4: Connect observation to HMM

const hmm = new HiddenMarkovModel();

hmm.update(observation);

console.log('Actual hidden state:',
    controlledFatigue.getActualState()
);

console.log('HMM estimated state:',
    hmm.getMostLikelyState()
);

console.log('HMM belief:',
    hmm.getBelief().map(
        p => `${(p * 100).toFixed(2)}%`
    )
);

assert.equal(
    hmm.getMostLikelyState(),
    'Exhausted'
);

// Test 5: Random simulation

const simulation = new MentalFatigue();
const estimator = new HiddenMarkovModel();

console.log('\nRandom fatigue simulation:');

for (let i = 0; i < 10; i++) {

    const evidence = simulation.step();

    estimator.update(evidence);

    console.log({
        step: i + 1,
        actual: simulation.getActualState(),
        observation: evidence,
        estimated: estimator.getMostLikelyState(),
        expectedProductivity:
            estimator.getExpectedProductivity()
                .toFixed(3)
    });

    const total = estimator.getBelief().reduce(
        (sum, probability) => sum + probability,
        0
    );

    assert.ok(Math.abs(total - 1) < 0.000001);
}

console.log('\nAll mental fatigue tests passed!');
