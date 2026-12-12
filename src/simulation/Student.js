import { debtAfter, fatigueMatrix, workFactor } from './Recovery.js';
import AcademicProgress from './AcademicProgress.js';

import {
    SUBJECTS,
    ACADEMIC_SETTINGS
} from './AcademicConfig.js';

import MentalFatigue from './MentalFatigue.js';

import HiddenMarkovModel
    from '../ai/HiddenMarkovModel.js';

import {
    FATIGUE_UPDATE_INTERVAL
} from '../ai/FatigueConfig.js';

export default class Student {
    constructor(name, agentType, color, random = Math.random, streams) {
        this.random = random;
        this.name = name;
        this.agentType = agentType;
        this.color = color;

        // Initial attributes
        this.health = 100;
        this.energy = 90;
        this.stress = 15;
        this.hunger = 10;

        // Health deterioration counters
        this.lowEnergyTicks = 0;
        this.highStressTicks = 0;
        this.highHungerTicks = 0;

        // Current activity
        this.currentActivity = 'Idle';
        this.remainingTicks = 0;
        this.activityEffects = null;
        // Academic progress
        this.academic = new AcademicProgress();

        // Actual hidden mental fatigue
        this.mentalFatigue = new MentalFatigue(
            streams?.transition ?? random, streams?.observation ?? random
        );

        // HMM estimator for the rational agent only
        this.hmm = agentType === 'rational'
            ? new HiddenMarkovModel()
            : null;

        // Track time spent on the current fatigue activity
        this.fatigueTicks = 0;
        this.fatigueActivity = null;

        // Most recent observable evidence
        this.lastFatigueObservation = null;
        this.academicTarget = null;
        this.studyLocation = 'library';
    }

    clampStats() {
        this.health = Math.max(0, Math.min(100, this.health));
        this.energy = Math.max(0, Math.min(100, this.energy));
        this.stress = Math.max(0, Math.min(100, this.stress));
        this.hunger = Math.max(0, Math.min(100, this.hunger));
    }

    getMood() {
        if (this.health <= 25) {
            return '🤒';
        }

        if (this.energy <= 20) {
            return '😴';
        }

        if (this.stress >= 80) {
            return '😫';
        }

        if (this.hunger >= 70) {
            return '😣';
        }

        if (this.stress >= 50) {
            return '😟';
        }

        if (
            this.energy >= 60 &&
            this.stress <= 25 &&
            this.hunger <= 40 &&
            this.health >= 80
        ) {
            return '😊';
        }

        return '😐';
    }

    startActivity(name, activity, target = null, location = 'library') {
        if (this.remainingTicks > 0) {
            return false;
        }

        this.currentActivity = name;
        this.remainingTicks = activity.duration;
        this.activityEffects = activity;
        this.studyLocation = location;
        this.academicTarget = target;

        // Select a default study target
        if (name === 'Study' && !this.academicTarget) {
            const subjects = SUBJECTS.filter(subject =>
                this.academic.getSubjectMastery(subject.id) < 100
            );

            if (subjects.length > 0) {
                const subject = subjects[
                    Math.floor(this.random() * subjects.length)
                ];

                this.academicTarget = {
                    subjectId: subject.id,
                    topic: this.academic.getWeakestTopic(subject.id)
                };
            }
        }

        // Select a default assignment target
        if (name === 'Assignment' && !this.academicTarget) {
            const assignments =
                this.academic.getIncompleteAssignments();

            if (assignments.length > 0) {
                this.academicTarget = {
                    assignmentId: assignments[0].id
                };
            }
        }

        return true;
    }
    updateHealth() {
        // Track prolonged low energy
        if (this.energy <= 20) {
            this.lowEnergyTicks++;
        } else {
            this.lowEnergyTicks = 0;
        }

        // Track prolonged high stress
        if (this.stress >= 80) {
            this.highStressTicks++;
        } else {
            this.highStressTicks = 0;
        }

        // Track prolonged hunger
        if (this.hunger >= 80) {
            this.highHungerTicks++;
        } else {
            this.highHungerTicks = 0;
        }

        // Energy penalties
        if (this.energy === 0) {
            this.health -= 2;
        } else if (this.lowEnergyTicks > 4) {
            this.health -= 1;
        }

        // Stress penalty after 2 hours
        if (this.highStressTicks > 8) {
            this.health -= 0.75;
        }

        // Hunger penalty after 2 hours
        if (this.highHungerTicks > 8) {
            this.health -= 0.75;
        }
    }

    getProductivityMultiplier() {
        if (this.health >= 80) return 1.0;
        if (this.health >= 60) return 0.9;
        if (this.health >= 40) return 0.75;
        if (this.health >= 20) return 0.5;

        return 0.25;
    }


    updateMentalFatigue() {

        const activity = this.currentActivity;

        // Restart the interval when activity changes
        if (this.fatigueActivity !== activity) {
            this.fatigueActivity = activity;
            this.fatigueTicks = 0;
        }

        this.fatigueTicks++;

        if (this.fatigueTicks < FATIGUE_UPDATE_INTERVAL) {
            return;
        }

        this.fatigueTicks = 0;

        // Choose transition probabilities
        // based on the current activity
        const transitionMatrix =
            fatigueMatrix(activity,this.sleepDebt);

        // Environment updates the actual hidden state
        // and generates observable evidence
        const observation = this.mentalFatigue.step(
            transitionMatrix
        );

        this.lastFatigueObservation = observation;

        // Rational agent updates its beliefs
        // using only the observable evidence
        if (this.hmm) {

            this.hmm.update(
                observation,
                transitionMatrix
            );
        }
    }


    updateAcademicProgress() {
        if (!this.academicTarget || !this.activityEffects) {
            return;
        }

        const healthMultiplier =
            this.getProductivityMultiplier();

        const locationMultiplier =
            this.studyLocation === 'library'
                ? ACADEMIC_SETTINGS.libraryMultiplier
                : ACADEMIC_SETTINGS.dormMultiplier;

        const fatigueMultiplier =
            this.mentalFatigue.getProductivityMultiplier();

        const productivity =
            healthMultiplier * workFactor(this.sleepDebt) *
            locationMultiplier *
            fatigueMultiplier;

        const duration = this.activityEffects.duration;

        if (this.currentActivity === 'Study') {
            const gain =
                (ACADEMIC_SETTINGS.baseStudyGain / duration)
                * productivity;

            this.academic.study(
                this.academicTarget.subjectId,
                this.academicTarget.topic,
                gain
            );
        }

        if (this.currentActivity === 'Assignment') {
            const gain =
                (ACADEMIC_SETTINGS.baseAssignmentGain / duration)
                * productivity;

            this.academic.workOnAssignment(
                this.academicTarget.assignmentId,
                gain
            );
        }
    }

    tick(period = 'Day') {

        if (this.sleepDebt !== undefined)
            this.sleepDebt = debtAfter(this.sleepDebt,this.currentActivity);
        this.updateMentalFatigue();

        const isSleeping =
            this.currentActivity === 'Sleep' ||
            this.currentActivity === 'Nap';

        if (this.remainingTicks > 0) {
            const effects = this.activityEffects;

            this.health += effects.health / effects.duration;
            this.energy += effects.energy / effects.duration;
            this.stress += effects.stress / effects.duration;
            this.hunger += effects.hunger / effects.duration;

            this.updateAcademicProgress();

            this.remainingTicks--;

            if (this.remainingTicks === 0) {
                this.currentActivity = 'Idle';
                this.activityEffects = null;
                this.academicTarget = null;
            }
        } else {
            // Natural effects while idle
            this.energy -= 1;
            this.hunger += 1.5;
        }

        // Additional energy loss at night
        if (period === 'Night' && !isSleeping) {
            this.energy -= 0.5;
        }

        this.clampStats();
        this.updateHealth();
        this.clampStats();
    }
}
