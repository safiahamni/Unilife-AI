
import AcademicProgress from './AcademicProgress.js';

const academic = new AcademicProgress();

// Test 1: On-time assignment
academic.workOnAssignment('ai_assignment', 100);
academic.submitAssignment('ai_assignment', 4);

console.log(
    'On-time assignment:',
    academic.assignments.ai_assignment
);

console.log(
    'On-time score:',
    academic.getAssignmentScore('ai_assignment')
);

// Test 2: Late assignment
academic.workOnAssignment('cn_assignment', 100);
academic.submitAssignment('cn_assignment', 8);

console.log(
    'Late assignment:',
    academic.assignments.cn_assignment
);

console.log(
    'Late score:',
    academic.getAssignmentScore('cn_assignment')
);

// Test 3: Unsubmitted assignment
console.log(
    'Unsubmitted score:',
    academic.getAssignmentScore('dv_assignment')
);

// Test 4: Prepare for AI exam
academic.study('ai', 'Search', 80);
academic.study('ai', 'Probability', 80);
academic.study('ai', 'Decision Making', 80);

const aiScore = academic.takeExam(
    'ai',
    90,
    70,
    30
);

console.log('AI exam score:', aiScore);

// Test 5: Prevent exam retake
academic.study('ai', 'Search', 20);
academic.study('ai', 'Probability', 20);
academic.study('ai', 'Decision Making', 20);

console.log(
    'Attempted exam retake:',
    academic.takeExam('ai', 100, 100, 0)
);

// Test 6: Average exam score
console.log(
    'Average exam score:',
    academic.getAverageExamScore()
);
