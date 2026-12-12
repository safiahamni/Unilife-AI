import { ASSIGNMENTS } from '../../simulation/AcademicConfig.js';
import { COLS, ROWS } from '../../world/CampusMap.js';

export const MODEL_A_FEATURES = Object.freeze([
    'minutesUntilDeadline', 'progress', 'pendingAssignments', 'energy', 'health',
    'stress', 'hunger', 'tileX', 'tileY', 'isNight'
]);

function check(value, min, max, integer = false) {
    if (!Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
        throw new RangeError('Invalid Model A feature value');
    }
}

export function validateFeatures(f) {
    if (!f || Object.keys(f).length !== MODEL_A_FEATURES.length ||
        MODEL_A_FEATURES.some(key => !Object.hasOwn(f, key)) || typeof f.isNight !== 'boolean') {
        throw new TypeError('Invalid Model A schema');
    }
    check(f.minutesUntilDeadline, 1, 14 * 1440, true);
    check(f.progress, 0, 100);
    if (f.progress === 100) throw new RangeError('Completed assignment');
    check(f.pendingAssignments, 1, ASSIGNMENTS.length, true);
    for (const key of ['energy', 'health', 'stress', 'hunger']) check(f[key], 0, 100);
    check(f.tileX, 0, COLS - 1, true);
    check(f.tileY, 0, ROWS - 1, true);
}

// The training collector counts unfinished overdue work in the workload,
// but never emits a prediction for that overdue assignment itself.
export function extractRisks(student, clock, movement) {
    if (student.agentType !== 'rational' || clock.finished) return [];
    const assignments = student.academic.assignments;
    const pending = (student.academic.calendar?.assignments ?? ASSIGNMENTS).filter(({id}) => !assignments[id].completed && !assignments[id].submitted);
    // Never fabricate a supported workload or score unseen assignment types.
    if (pending.length > ASSIGNMENTS.length) return [];
    const observations = [];
    for (const {id, deadlineDay} of pending) {
        if (!ASSIGNMENTS.some(a=>a.id===id) || clock.day > deadlineDay) continue;
        const features = {
            minutesUntilDeadline: (deadlineDay + 1 - clock.day) * 1440 - clock.hour * 60 - clock.minute,
            progress: assignments[id].progress,
            pendingAssignments: pending.length,
            energy: student.energy,
            health: student.health,
            stress: student.stress,
            hunger: student.hunger,
            tileX: movement.tileX,
            tileY: movement.tileY,
            isNight: clock.getPeriod() === 'Night'
        };
        validateFeatures(features);
        observations.push({assignmentId: id, features});
    }
    return observations;
}
