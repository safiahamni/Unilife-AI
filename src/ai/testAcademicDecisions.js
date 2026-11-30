
import DecisionMaker from './DecisionMaker.js';
import Student from '../simulation/Student.js';

const decisionMaker = new DecisionMaker();

const random = new Student(
    'Random Agent', 'random', '#c77949'
);

const rule = new Student(
    'Rule-based Agent', 'rule', '#528ab8'
);

const rational = new Student(
    'Rational Agent', 'rational', '#9573bd'
);

// Test 1: Random decisions
console.log('\n--- Random Agent ---');

for (let i = 0; i < 5; i++) {
    console.log(
        decisionMaker.chooseAction(random, 1)
    );
}

// Test 2: Rule-based agent on Day 1
console.log('\n--- Rule-based Agent: Day 1 ---');

console.log(
    decisionMaker.chooseAction(rule, 1)
);

// Test 3: Rule-based agent near deadline
console.log('\n--- Rule-based Agent: Day 4 ---');

console.log(
    decisionMaker.chooseAction(rule, 4)
);

// Test 4: Rule-based agent with low energy
rule.energy = 15;

console.log('\n--- Rule-based Agent: Low Energy ---');

console.log(
    decisionMaker.chooseAction(rule, 4)
);

// Test 5: Rational agent near deadline
console.log('\n--- Rational Agent: Day 5 ---');

console.log(
    decisionMaker.chooseAction(rational, 5)
);

console.log(
    'Top 5 utility scores:',
    rational.lastDecisionScores.slice(0, 5)
);

// Test 6: Rational agent with severe hunger
rational.hunger = 95;
rational.energy = 60;

console.log('\n--- Rational Agent: Severe Hunger ---');

console.log(
    decisionMaker.chooseAction(rational, 5)
);

// Test 7: Completed assignment is excluded
rational.academic.workOnAssignment(
    'ai_assignment', 100
);

console.log('\n--- Remaining Assignment Targets ---');

console.log(
    decisionMaker.getAssignmentTargets(rational)
);
