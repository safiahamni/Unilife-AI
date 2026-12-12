
import {
    SUBJECTS,
    ASSIGNMENTS,
    ACADEMIC_SETTINGS
} from './AcademicConfig.js';

export default class AcademicProgress {
    constructor() {
        this.mastery = {};
        this.assignments = {};
        this.examResults = {};

        // Initialize topic mastery
        SUBJECTS.forEach(subject => {
            this.mastery[subject.id] = {};

            subject.topics.forEach(topic => {
                this.mastery[subject.id][topic] =
                    ACADEMIC_SETTINGS.initialMastery;
            });

            this.examResults[subject.id] = null;
        });

        // Initialize assignment progress
        ASSIGNMENTS.forEach(assignment => {
            this.assignments[assignment.id] = {
                progress: 0,
                completed: false,
                submitted: false,
                late: false
            };
        });
    }

    study(subjectId, topic, amount) {
        if (!this.mastery[subjectId]) return false;

        if (!(topic in this.mastery[subjectId])) {
            return false;
        }

        this.mastery[subjectId][topic] = Math.min(
            ACADEMIC_SETTINGS.maxMastery,
            this.mastery[subjectId][topic] + Math.max(0, amount)
        );

        return true;
    }

    getSubjectMastery(subjectId) {
        if (!this.mastery[subjectId]) return 0;

        const values = Object.values(
            this.mastery[subjectId]
        );

        const total = values.reduce(
            (sum, value) => sum + value, 0
        );

        return total / values.length;
    }

    getOverallMastery() {
        const total = SUBJECTS.reduce(
            (sum, subject) =>
                sum + this.getSubjectMastery(subject.id),
            0
        );

        return total / SUBJECTS.length;
    }

    workOnAssignment(assignmentId, amount) {
        const assignment = this.assignments[assignmentId];

        if (!assignment || assignment.completed) {
            return false;
        }

        assignment.progress = Math.min(
            100,
            assignment.progress + Math.max(0, amount)
        );

        if (assignment.progress >= 100) {
            assignment.completed = true;
        }

        return true;
    }

    getIncompleteAssignments() {
        return (this.calendar?.assignments ?? ASSIGNMENTS).filter(assignment =>
            !this.assignments[assignment.id].completed
        );
    }

    getWeakestTopic(subjectId) {
        if (!this.mastery[subjectId]) return null;

        const topics = Object.entries(
            this.mastery[subjectId]
        );

        topics.sort((a, b) => a[1] - b[1]);

        return topics[0][0];
    }


    submitAssignment(assignmentId, currentDay) {
        const assignment = this.assignments[assignmentId];

        const config = (this.calendar?.assignments ?? ASSIGNMENTS).find(
            item => item.id === assignmentId
        );

        if (
            !assignment ||
            !config ||
            !assignment.completed ||
            assignment.submitted
        ) {
            return false;
        }

        assignment.submitted = true;
        assignment.late = currentDay > config.deadlineDay;
        assignment.submittedDay = currentDay;

        return true;
    }

    getAssignmentScore(assignmentId) {
        const assignment = this.assignments[assignmentId];

        if (!assignment || !assignment.submitted) {
            return 0;
        }

        return assignment.late ? 70 : 100;
    }

    takeExam(subjectId, health, energy, stress) {
        if (!(subjectId in this.examResults)) {
            return null;
        }

        // Prevent taking the same exam twice
        if (this.examResults[subjectId] !== null) {
            return this.examResults[subjectId];
        }

        const mastery = this.getSubjectMastery(subjectId);

        const physicalReadiness =
            (health + energy) / 2;

        const stressPenalty = stress * 0.15;

        const rawScore =
            mastery * 0.8 +
            physicalReadiness * 0.2 -
            stressPenalty;

        const score = Math.round(
            Math.max(0, Math.min(100, rawScore))
        );

        this.examResults[subjectId] = score;

        return score;
    }

    getAverageExamScore() {
        const scores = Object.values(this.examResults)
            .filter(score => score !== null);

        if (scores.length === 0) {
            return 0;
        }

        return scores.reduce(
            (sum, score) => sum + score, 0
        ) / scores.length;
    }

}

