import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRandom } from '../src/simulation/SeededRandom.js';
import SimulationEngine from '../src/simulation/SimulationEngine.js';
import AssignmentRiskCollector from '../src/simulation/AssignmentRiskCollector.js';
import { runHeadless } from '../src/simulation/runHeadless.js';
import { ASSIGNMENTS } from '../src/simulation/AcademicConfig.js';

test('random streams are independent and accept only uint32 seeds', () => {
    for (const seed of [-1, 2 ** 32, 1.5, NaN, '1']) {
        assert.throws(() => createRandom(seed), RangeError);
    }
    const a = createRandom(0);
    const b = createRandom(0);
    for (let i = 0; i < 100; i++) {
        const value = a();
        assert.ok(value >= 0 && value < 1);
        assert.equal(value, b());
    }
    assert.notEqual(createRandom(0)(), createRandom(1)());
});

test('full tick history matches the original dab63ad scene with seed 1', () => {
    const engine = new SimulationEngine({ random: createRandom(1) });
    const hash = createHash('sha256');
    engine.clock.togglePause();
    assert.equal(engine.tick(), false);
    engine.clock.togglePause();
    for (let tick = 0; tick < 1316; tick++) {
        assert.equal(engine.tick(), true);
        const movement = engine.movements.map(m => [m.tileX, m.tileY, m.pendingAction, m.path]);
        hash.update(JSON.stringify([engine.clock, engine.students, movement]));
    }
    assert.equal(engine.clock.finished, true);
    assert.equal(engine.tick(), false);
    assert.equal(hash.digest('hex'), 'beac896cf18a433460ef0819b50e3b6875651362b47fec670976d0a358fabe68');
});

test('repeatable full runs label on-time, late and missing submissions', () => {
    const run = runHeadless(1);
    assert.deepEqual(run, runHeadless(1));
    assert.equal(run.ticks, 1316);
    assert.equal(run.samples.length, 536);
    assert.deepEqual(run.results.map(r => r.agent), ['random', 'rule', 'rational']);
    const outcomes = new Set();
    for (const row of run.samples) {
        const result = run.results.find(r => r.agent === row.agent);
        const { deadlineDay } = ASSIGNMENTS.find(a => a.id === row.assignmentId);
        const { submittedDay } = result.assignments[row.assignmentId];
        assert.equal(row.missedDeadline, Number(!(submittedDay <= deadlineDay)));
        outcomes.add(submittedDay == null ? 'missing' : row.missedDeadline ? 'late' : 'on time');
        assert.ok(row.day <= deadlineDay && row.features.minutesUntilDeadline > 0);
        assert.ok(row.features.progress < 100);
        assert.equal(row.features.probabilityExhausted === null, row.agent !== 'rational');
    }
    assert.equal(outcomes.size, 3);
});

test('snapshots precede decisions, exclude hidden state and stop at midnight', () => {
    const collector = new AssignmentRiskCollector();
    const engine = new SimulationEngine({
        random: createRandom(42),
        onDecision: (...args) => collector.capture(...args)
    });
    assert.throws(() => collector.label(engine), /still running/);
    engine.tick();
    assert.equal(collector.snapshots.length, 9);
    const first = collector.snapshots[0];
    assert.equal('missedDeadline' in first, false);
    assert.deepEqual(first.features, {
        minutesUntilDeadline: 6780, progress: 0, pendingAssignments: 3,
        energy: 90, health: 100, stress: 15, hunger: 10,
        tileX: 4, tileY: 4, isNight: false,
        expectedMentalProductivity: null, probabilityExhausted: null
    });
    const student = engine.students[0];
    student.academic.assignments.ai_assignment.progress = 75;
    Object.assign(engine.clock, { day: 5, hour: 23, minute: 45 });
    collector.capture(student, engine.clock, engine.movements[0]);
    assert.equal(first.features.progress, 0);
    assert.equal(collector.snapshots[9].features.minutesUntilDeadline, 15);
    engine.clock.tick();
    collector.capture(student, engine.clock, engine.movements[0]);
    assert.equal(collector.snapshots.length, 14);
});
