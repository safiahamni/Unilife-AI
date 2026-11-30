
import assert from 'node:assert/strict';

import Student from './Student.js';
import MentalFatigue from './MentalFatigue.js';
import { ACTIVITIES } from './Activities.js';

// Helper: create a student with controlled fatigue
function createStudent(name, agentType, randomValue) {

    const student = new Student(
        name,
        agentType,
        '#9573bd'
    );

    student.mentalFatigue = new MentalFatigue(
        () => randomValue
    );

    return student;
}

// Helper: compare decimal values
function assertClose(actual, expected) {
    assert.ok(
        Math.abs(actual - expected) < 0.000001,
        `Expected ${expected}, received ${actual}`
    );
}

// Test 1: All students experience fatigue

const randomStudent = new Student(
    'Random Agent', 'random', '#c77949'
);

const ruleStudent = new Student(
    'Rule-based Agent', 'rule', '#528ab8'
);

const rationalStudent = new Student(
    'Rational Agent', 'rational', '#9573bd'
);

assert.ok(randomStudent.mentalFatigue);
assert.ok(ruleStudent.mentalFatigue);
assert.ok(rationalStudent.mentalFatigue);

assert.notEqual(
    randomStudent.mentalFatigue,
    rationalStudent.mentalFatigue
);

console.log('Independent fatigue systems: passed');

// Test 2: Only rational agent has HMM

assert.equal(randomStudent.hmm, null);
assert.equal(ruleStudent.hmm, null);
assert.ok(rationalStudent.hmm);

console.log('HMM ownership: passed');

// Test 3: Compare academic productivity

const fresh = createStudent(
    'Fresh Student', 'random', 0.1
);

const tired = createStudent(
    'Tired Student', 'random', 0.8
);

const exhausted = createStudent(
    'Exhausted Student', 'random', 0.95
);

const students = [fresh, tired, exhausted];

console.log('\nStudy productivity comparison:');

for (const student of students) {

    student.startActivity(
        'Study',
        ACTIVITIES.Study,
        {
            subjectId: 'ai',
            topic: 'Search'
        },
        'library'
    );

    // One tick, before any fatigue transition
    student.tick('Day');

    console.log({
        fatigue: student.mentalFatigue.getActualState(),
        mastery: student.academic.mastery.ai.Search
    });
}

assertClose(
    fresh.academic.mastery.ai.Search,
    2.25
);

assertClose(
    tired.academic.mastery.ai.Search,
    1.6875
);

assertClose(
    exhausted.academic.mastery.ai.Search,
    0.9
);

// Test 4: Assignment productivity

const assignmentStudent = createStudent(
    'Tired Student', 'random', 0.8
);

assignmentStudent.startActivity(
    'Assignment',
    ACTIVITIES.Assignment,
    {
        assignmentId: 'ai_assignment'
    },
    'library'
);

assignmentStudent.tick('Day');

const assignmentProgress =
    assignmentStudent.academic
        .assignments.ai_assignment.progress;

console.log(
    '\nTired assignment progress:',
    assignmentProgress
);

assertClose(assignmentProgress, 2.8125);

// Test 5: Fatigue update interval

const observer = createStudent(
    'Rational Agent', 'rational', 0.1
);

observer.startActivity(
    'Study',
    ACTIVITIES.Study,
    {
        subjectId: 'ai',
        topic: 'Search'
    },
    'library'
);

for (let i = 0; i < 3; i++) {
    observer.tick('Day');
}

assert.equal(
    observer.hmm.observationCount,
    0
);

console.log('\nAfter 3 ticks: no observation');

observer.tick('Day');

assert.equal(
    observer.hmm.observationCount,
    1
);

assert.ok(observer.lastFatigueObservation);

console.log(
    'After 4 ticks:',
    observer.lastFatigueObservation
);

console.log(
    'Updated HMM belief:',
    observer.hmm.getBelief().map(
        p => `${(p * 100).toFixed(2)}%`
    )
);

// Test 6: Physical productivity remains separate

assert.equal(
    exhausted.getProductivityMultiplier(),
    1
);

assert.equal(
    exhausted.mentalFatigue
        .getProductivityMultiplier(),
    0.4
);

console.log(
    '\nPhysical and mental productivity separation: passed'
);

console.log(
    '\nAll fatigue integration tests passed!'
);
