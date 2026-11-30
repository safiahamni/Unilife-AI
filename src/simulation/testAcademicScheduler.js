
import Student from './Student.js';
import Clock from './Clock.js';
import AcademicScheduler from './AcademicScheduler.js';

const student = new Student(
    'Test Student',
    'rational',
    '#9573bd'
);

const clock = new Clock();
const scheduler = new AcademicScheduler();

// Test 1: Incomplete assignment
student.academic.workOnAssignment(
    'ai_assignment', 50
);

scheduler.update(student, clock);

console.log(
    'Incomplete assignment submitted:',
    student.academic.assignments.ai_assignment.submitted
);

// Test 2: Automatic on-time submission
clock.day = 5;
clock.hour = 23;
clock.minute = 45;

student.academic.workOnAssignment(
    'ai_assignment', 50
);

scheduler.update(student, clock);

console.log(
    'Automatic on-time submission:',
    student.academic.assignments.ai_assignment
);

// Test 3: Automatic late submission
clock.day = 8;
clock.hour = 10;
clock.minute = 0;

student.academic.workOnAssignment(
    'cn_assignment', 100
);

scheduler.update(student, clock);

console.log(
    'Automatic late submission:',
    student.academic.assignments.cn_assignment
);

// Test 4: Prepare for AI exam
student.academic.study('ai', 'Search', 80);
student.academic.study('ai', 'Probability', 80);
student.academic.study('ai', 'Decision Making', 80);

student.health = 90;
student.energy = 70;
student.stress = 30;

// Test 5: Before scheduled exam
clock.day = 11;
clock.hour = 9;
clock.minute = 45;

scheduler.update(student, clock);

console.log(
    'Before AI exam:',
    student.academic.examResults.ai
);

// Test 6: Clock reaches exam time
clock.tick();
scheduler.update(student, clock);

console.log('Exam time:', clock.getTime());

console.log(
    'Automatic AI exam result:',
    student.academic.examResults.ai
);

// Test 7: Prevent duplicate exam
student.health = 100;
student.energy = 100;
student.stress = 0;

clock.tick();
scheduler.update(student, clock);

console.log(
    'Exam result remains:',
    student.academic.examResults.ai
);

// Test 8: Future exam remains pending
console.log(
    'Networks exam result:',
    student.academic.examResults.cn
);
