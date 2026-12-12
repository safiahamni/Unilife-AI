import { ASSIGNMENTS } from './AcademicConfig.js';

export default class AssignmentRiskCollector {
    snapshots = [];

    capture(student, clock, movement) {
        const pending = ASSIGNMENTS.filter(
            config => !student.academic.assignments[config.id].completed
        );
        for (const { id, deadlineDay } of pending) {
            if (clock.day > deadlineDay) continue;

            // Copy only observations available before the policy chooses an action.
            this.snapshots.push({
                agent: student.agentType,
                assignmentId: id,
                day: clock.day,
                hour: clock.hour,
                minute: clock.minute,
                features: {
                    minutesUntilDeadline: (deadlineDay + 1 - clock.day) * 1440
                        - clock.hour * 60 - clock.minute,
                    progress: student.academic.assignments[id].progress,
                    pendingAssignments: pending.length,
                    energy: student.energy,
                    health: student.health,
                    stress: student.stress,
                    hunger: student.hunger,
                    tileX: movement.tileX,
                    tileY: movement.tileY,
                    isNight: clock.getPeriod() === 'Night',
                    expectedMentalProductivity: student.hmm?.getExpectedProductivity() ?? null,
                    probabilityExhausted: student.hmm?.getBelief()[2] ?? null
                }
            });
        }
    }

    label(engine) {
        if (!engine.clock.finished) throw new Error('Simulation is still running');
        const byAgent = new Map(engine.students.map(s => [s.agentType, s.academic]));
        return this.snapshots.map(snapshot => {
            const assignment = byAgent.get(snapshot.agent).assignments[snapshot.assignmentId];
            return {
                ...snapshot,
                missedDeadline: Number(!assignment.submitted || assignment.late)
            };
        });
    }
}
