
import Student from './Student.js';
import { ACTIVITIES } from './Activities.js';

const student = new Student(
    'Test Student',
    'Test',
    '#9573bd'
);

function printStats(label) {
    console.log(label, {
        health: Number(student.health.toFixed(2)),
        energy: Number(student.energy.toFixed(2)),
        stress: Number(student.stress.toFixed(2)),
        hunger: Number(student.hunger.toFixed(2)),
        mood: student.getMood()
    });
}

// Test 1: Initial attributes
printStats('Initial state:');

// Test 2: Study for 2 hours
student.startActivity('Study', ACTIVITIES.Study);

for (let i = 0; i < 8; i++) {
    student.tick('Day');
}

printStats('After studying:');

// Test 3: Prolonged low energy
student.energy = 20;

for (let i = 0; i < 8; i++) {
    student.tick('Day');
}

printStats('After 2 hours of low energy:');

// Test 4: Sleep for 6 hours
student.startActivity('Sleep', ACTIVITIES.Sleep);

for (let i = 0; i < 24; i++) {
    student.tick('Night');
}

printStats('After sleeping:');

// Test 5: Eat
student.startActivity('Eat', ACTIVITIES.Eat);

for (let i = 0; i < 2; i++) {
    student.tick('Day');
}

printStats('After eating:');
