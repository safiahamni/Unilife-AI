
import {
    SUBJECTS,
    ASSIGNMENTS
} from './AcademicConfig.js';

export default class AcademicScheduler {

    update(student, clock) {
        this.checkAssignments(student, clock);
        this.checkExams(student, clock);
    }

    checkAssignments(student, clock) {
        (student.academic.calendar?.assignments ?? ASSIGNMENTS).forEach(config => {
            const assignment =
                student.academic.assignments[config.id];

            if (
                assignment.completed &&
                !assignment.submitted
            ) {
                student.academic.submitAssignment(
                    config.id,
                    clock.day
                );
            }
        });
    }

    checkExams(student, clock) {
        (student.academic.calendar?.subjects ?? SUBJECTS).forEach(subject => {
            const alreadyTaken =
                student.academic.examResults[subject.id] !== null;

            if (alreadyTaken) return;

            const examTimeReached =
                clock.day > subject.examDay ||
                (
                    clock.day === subject.examDay &&
                    clock.hour >= subject.examHour
                );

            if (examTimeReached) {
                student.academic.takeExam(
                    subject.id,
                    student.health,
                    student.energy,
                    student.stress
                );
            }
        });
    }
}
