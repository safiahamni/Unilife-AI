import { debtAfter, debtCost } from '../simulation/Recovery.js';
import { ACTIVITIES } from '../simulation/Activities.js';

import {
    SUBJECTS,
    ASSIGNMENTS
} from '../simulation/AcademicConfig.js';

import {
    getTransitionMatrix,
    FATIGUE_STATES,
    FATIGUE_MULTIPLIERS
} from './FatigueConfig.js';

export const ACTIONS = [
    { activity: 'Study', destination: 'library' },
    { activity: 'Assignment', destination: 'library' },
    { activity: 'Sleep', destination: 'dorm' },
    { activity: 'Nap', destination: 'dorm' },
    { activity: 'Eat', destination: 'cafeteria' },
    { activity: 'Exercise', destination: 'gym' },
    { activity: 'Relax', destination: 'park' }
];

export default class DecisionMaker {
    constructor(random = Math.random) {
        this.random = random;
    }


    chooseAction(student, currentDay = 1) {
        switch (student.agentType) {
            case 'random':
                return this.randomAction(student);

            case 'rule':
                return this.ruleBasedAction(
                    student, currentDay
                );

            case 'rational':
                return this.rationalAction(
                    student, currentDay
                );

            default:
                return this.randomAction(student);
        }
    }

    getAction(activity, target = null) {
        const action = ACTIONS.find(
            item => item.activity === activity
        );

        return {
            ...action,
            target
        };
    }

    // Select a random item from an array
    randomItem(items) {
        return items[
            Math.floor(this.random() * items.length)
        ];
    }

    // Find all available study targets
    getStudyTargets(student) {
        const targets = [];

        (student.academic.calendar?.subjects ?? SUBJECTS).forEach(subject => {
            // Skip exams that have already been taken
            if (
                student.academic.examResults[subject.id]
                !== null
            ) {
                return;
            }

            subject.topics.forEach(topic => {
                const mastery =
                    student.academic.mastery[subject.id][topic];

                if (mastery < 100) {
                    targets.push({
                        subjectId: subject.id,
                        topic,
                        mastery,
                        examDay: subject.examDay
                    });
                }
            });
        });

        return targets;
    }

    // Find all incomplete assignments
    getAssignmentTargets(student) {
        return (student.academic.calendar?.assignments ?? ASSIGNMENTS).filter(config =>
            !student.academic.assignments[config.id].completed
        ).map(config => ({
            assignmentId: config.id,
            deadlineDay: config.deadlineDay,
            progress:
                student.academic.assignments[config.id].progress
        }));
    }

    // Random agent
    randomAction(student) {
        const studyTargets =
            this.getStudyTargets(student);

        const assignmentTargets =
            this.getAssignmentTargets(student);

        const available = ACTIONS.filter(action => {
            if (action.activity === 'Study') {
                return studyTargets.length > 0;
            }

            if (action.activity === 'Assignment') {
                return assignmentTargets.length > 0;
            }

            return true;
        });

        const action = this.randomItem(available);

        if (action.activity === 'Study') {
            return this.getAction(
                'Study',
                this.randomItem(studyTargets)
            );
        }

        if (action.activity === 'Assignment') {
            return this.getAction(
                'Assignment',
                this.randomItem(assignmentTargets)
            );
        }

        return this.getAction(action.activity);
    }

    // Rule-based agent
    ruleBasedAction(student, currentDay) {

        // Physical needs have priority
        if (student.energy <= 25 || student.sleepDebt >= 18) {
            return this.getAction('Sleep');
        }

        if (student.hunger >= 65) {
            return this.getAction('Eat');
        }

        if (student.stress >= 60) {
            return this.getAction('Relax');
        }

        if (student.health <= 60) {
            return this.getAction('Sleep');
        }

        const assignments =
            this.getAssignmentTargets(student);

        assignments.sort(
            (a, b) => a.deadlineDay - b.deadlineDay
        );

        // Prioritize assignments due within two days
        if (
            assignments.length > 0 &&
            assignments[0].deadlineDay - currentDay <= 2
        ) {
            return this.getAction(
                'Assignment',
                assignments[0]
            );
        }

        const studyTargets =
            this.getStudyTargets(student);

        // Nearest exam first, weakest topic second
        studyTargets.sort((a, b) =>
            a.examDay - b.examDay ||
            a.mastery - b.mastery
        );

        if (studyTargets.length > 0) {
            return this.getAction(
                'Study',
                studyTargets[0]
            );
        }

        if (assignments.length > 0) {
            return this.getAction(
                'Assignment',
                assignments[0]
            );
        }

        return this.getAction('Relax');
    }



    getExpectedMentalRecovery(student, activity) {

        if (!student.hmm) {
            return 0;
        }

        const currentProductivity =
            student.hmm.getExpectedProductivity();

        const transitionMatrix =
            getTransitionMatrix(activity);

        const predictedBelief =
            student.hmm.predict(transitionMatrix);

        const predictedProductivity =
            predictedBelief.reduce(
                (total, probability, index) => {

                    const state = FATIGUE_STATES[index];

                    return total +
                        probability *
                        FATIGUE_MULTIPLIERS[state];
                },
                0
            );

        return predictedProductivity - currentProductivity;
    }

    // Utility-based rational agent
    rationalAction(student, currentDay) {
        const candidates = [];

        // Add physical activities
        ACTIONS.forEach(action => {
            if (
                action.activity !== 'Study' &&
                action.activity !== 'Assignment'
            ) {
                candidates.push(
                    this.getAction(action.activity)
                );
            }
        });

        // Add every possible study target
        this.getStudyTargets(student).forEach(target => {
            candidates.push(
                this.getAction('Study', target)
            );
        });

        // Add every incomplete assignment
        this.getAssignmentTargets(student).forEach(target => {
            candidates.push(
                this.getAction('Assignment', target)
            );
        });

        const expectedMentalProductivity =
            student.hmm
                ? student.hmm.getExpectedProductivity()
                : 1;

        const scores = candidates.map(action => {
            const effects = ACTIVITIES[action.activity];

            const energyNeed =
                (100 - student.energy) / 100;

            const healthNeed =
                (100 - student.health) / 100;

            const stressNeed =
                student.stress / 100;

            const hungerNeed =
                student.hunger / 100;

            // Physical utility
            let score =
                effects.energy * energyNeed +
                effects.health * healthNeed -
                effects.stress * stressNeed -
                effects.hunger * hungerNeed;

            // Academic utility for studying
            if (action.activity === 'Study') {
                const daysLeft = Math.max(
                    0,
                    action.target.examDay - currentDay
                );

                const urgency =
                    1 / (daysLeft + 1);

                const knowledgeGap =
                    (100 - action.target.mastery) / 100;

                score +=
                    (20 + 60 * urgency) *
                    knowledgeGap *
                    student.getProductivityMultiplier() *
                    expectedMentalProductivity;
            }

            // Academic utility for assignments
            if (action.activity === 'Assignment') {
                const daysLeft = Math.max(
                    0,
                    action.target.deadlineDay - currentDay
                );

                const urgency =
                    1 / (daysLeft + 1);

                const remainingWork =
                    (100 - action.target.progress) / 100;

                const completionBonus =
                    action.target.progress >= 70 ? 15 : 0;

                score +=
                    (25 + 70 * urgency) *
                    remainingWork *
                    expectedMentalProductivity +
                    completionBonus;
            }

            // Reward activities that improve mental fatigue
            if (
                action.activity === 'Sleep' ||
                action.activity === 'Nap' ||
                action.activity === 'Relax'
            ) {

                const expectedRecovery =
                    this.getExpectedMentalRecovery(
                        student,
                        action.activity
                    );

                const recoveryBonus =
                    Math.max(0, expectedRecovery) * 80;

                score += recoveryBonus;
            }

            if (student.sleepDebt !== undefined) {
                score += debtCost(student.sleepDebt) -
                    debtCost(debtAfter(student.sleepDebt,action.activity,effects.duration));
            }
            // Prefer time-efficient activities
            score /= Math.sqrt(effects.duration);

            return {
                action,
                score
            };
        });

        scores.sort((a, b) => b.score - a.score);

        // Save scores for our future AI decision panel
        student.lastDecisionScores = scores;

        return scores[0].action;
    }
}
