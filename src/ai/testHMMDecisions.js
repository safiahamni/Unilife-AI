
import assert from 'node:assert/strict';

import Student from '../simulation/Student.js';
import DecisionMaker from './DecisionMaker.js';

const decisionMaker = new DecisionMaker();

// Create students with identical visible conditions
function createStudent(belief) {

    const student = new Student(
        'Rational Agent',
        'rational',
        '#9573bd'
    );

    student.health = 100;
    student.energy = 90;
    student.stress = 15;
    student.hunger = 10;

    student.hmm.belief = [...belief];

    return student;
}

const freshStudent = createStudent(
    [0.90, 0.08, 0.02]
);

const exhaustedStudent = createStudent(
    [0.02, 0.08, 0.90]
);

// Test 1: Expected mental productivity

const freshProductivity =
    freshStudent.hmm.getExpectedProductivity();

const exhaustedProductivity =
    exhaustedStudent.hmm.getExpectedProductivity();

console.log('Expected mental productivity:');

console.log('Mostly Fresh:', freshProductivity);
console.log('Mostly Exhausted:', exhaustedProductivity);

assert.ok(
    freshProductivity > exhaustedProductivity
);

// Test 2: Expected recovery

console.log('\nExpected mental recovery:');

for (const activity of ['Sleep', 'Nap', 'Relax']) {

    const freshRecovery =
        decisionMaker.getExpectedMentalRecovery(
            freshStudent,
            activity
        );

    const exhaustedRecovery =
        decisionMaker.getExpectedMentalRecovery(
            exhaustedStudent,
            activity
        );

    console.log({
        activity,
        freshRecovery: freshRecovery.toFixed(4),
        exhaustedRecovery: exhaustedRecovery.toFixed(4)
    });

    assert.ok(
        exhaustedRecovery > freshRecovery
    );
}

// Test 3: Compare decisions

const freshAction =
    decisionMaker.chooseAction(freshStudent, 1);

const exhaustedAction =
    decisionMaker.chooseAction(exhaustedStudent, 1);

console.log('\nMostly Fresh decision:');
console.log(freshAction);

console.log('\nMostly Exhausted decision:');
console.log(exhaustedAction);

// Helper: retrieve highest score for an activity

function getScore(student, activity) {

    const scores = student.lastDecisionScores
        .filter(item =>
            item.action.activity === activity
        )
        .map(item => item.score);

    return Math.max(...scores);
}

// Test 4: Compare activity utility scores

console.log('\nActivity score comparison:');

for (const activity of [
    'Study',
    'Assignment',
    'Sleep',
    'Nap',
    'Relax'
]) {

    console.log({
        activity,
        fresh: getScore(
            freshStudent, activity
        ).toFixed(4),
        exhausted: getScore(
            exhaustedStudent, activity
        ).toFixed(4)
    });
}

assert.ok(
    getScore(freshStudent, 'Study') >
    getScore(exhaustedStudent, 'Study')
);

assert.ok(
    getScore(freshStudent, 'Assignment') >
    getScore(exhaustedStudent, 'Assignment')
);

assert.ok(
    getScore(exhaustedStudent, 'Sleep') >
    getScore(freshStudent, 'Sleep')
);

assert.ok(
    getScore(exhaustedStudent, 'Nap') >
    getScore(freshStudent, 'Nap')
);

assert.ok(
    getScore(exhaustedStudent, 'Relax') >
    getScore(freshStudent, 'Relax')
);

// Test 5: Decision must not access actual fatigue

const hiddenStateStudent = createStudent(
    [0.70, 0.20, 0.10]
);

const beliefBefore =
    hiddenStateStudent.hmm.getBelief();

hiddenStateStudent.mentalFatigue = {

    getActualState() {
        throw new Error(
            'Agent accessed hidden fatigue!'
        );
    },

    getProductivityMultiplier() {
        throw new Error(
            'Agent accessed hidden productivity!'
        );
    }
};

decisionMaker.chooseAction(
    hiddenStateStudent, 1
);

assert.deepEqual(
    hiddenStateStudent.hmm.getBelief(),
    beliefBefore
);

console.log(
    '\nHidden state isolation: passed'
);

console.log(
    'Decision prediction does not modify belief: passed'
);

console.log(
    '\nAll HMM decision tests passed!'
);

