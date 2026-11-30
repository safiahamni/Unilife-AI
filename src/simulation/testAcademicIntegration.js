
import Student from './Student.js';
import { ACTIVITIES } from './Activities.js';

const student = new Student(
    'Test Student',
    'rational',
    '#9573bd'
);

// Test 1: Study at the library
student.startActivity(
    'Study',
    ACTIVITIES.Study,
    {
        subjectId: 'ai',
        topic: 'Search'
    },
    'library'
);

for (let i = 0; i < 8; i++) {
    student.tick('Day');
}

console.log(
    'Search mastery after library study:',
    student.academic.mastery.ai.Search
);

// Test 2: Study at the dorm
student.startActivity(
    'Study',
    ACTIVITIES.Study,
    {
        subjectId: 'ai',
        topic: 'Probability'
    },
    'dorm'
);

for (let i = 0; i < 8; i++) {
    student.tick('Day');
}

console.log(
    'Probability mastery after dorm study:',
    student.academic.mastery.ai.Probability
);

// Test 3: Work on an assignment
student.startActivity(
    'Assignment',
    ACTIVITIES.Assignment,
    {
        assignmentId: 'ai_assignment'
    },
    'library'
);

for (let i = 0; i < 8; i++) {
    student.tick('Day');
}

console.log(
    'AI assignment progress:',
    student.academic.assignments.ai_assignment
);

// Test 4: Academic target resets
console.log(
    'Current activity:',
    student.currentActivity
);

console.log(
    'Academic target:',
    student.academicTarget
);

// Test 5: Student independence
const anotherStudent = new Student(
    'Another Student',
    'random',
    '#c77949'
);

console.log(
    'Another student AI mastery:',
    anotherStudent.academic.getSubjectMastery('ai')
);
