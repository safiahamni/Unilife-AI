
import AcademicProgress from './AcademicProgress.js';

const academic = new AcademicProgress();

// Test 1: Initial mastery
console.log(
    'Initial AI mastery:',
    academic.getSubjectMastery('ai')
);

// Test 2: Study different topics
academic.study('ai', 'Search', 30);
academic.study('ai', 'Probability', 15);

console.log(
    'AI topic mastery:',
    academic.mastery.ai
);

console.log(
    'Average AI mastery:',
    academic.getSubjectMastery('ai')
);

// Test 3: Weakest topic
console.log(
    'Weakest AI topic:',
    academic.getWeakestTopic('ai')
);

// Test 4: Assignment progress
academic.workOnAssignment('ai_assignment', 25);

console.log(
    'Assignment after working:',
    academic.assignments.ai_assignment
);

// Test 5: Assignment completion
academic.workOnAssignment('ai_assignment', 75);

console.log(
    'Completed assignment:',
    academic.assignments.ai_assignment
);

// Test 6: Maximum mastery limit
academic.study('ai', 'Search', 200);

console.log(
    'Maximum mastery:',
    academic.mastery.ai.Search
);

// Test 7: Remaining assignments
console.log(
    'Incomplete assignments:',
    academic.getIncompleteAssignments()
        .map(assignment => assignment.name)
);

// Test 8: Independent student progress
const anotherStudent = new AcademicProgress();

console.log(
    'Another student AI mastery:',
    anotherStudent.getSubjectMastery('ai')
);

