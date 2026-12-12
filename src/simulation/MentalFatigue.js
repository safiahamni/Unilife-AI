
import {
    FATIGUE_STATES,
    FATIGUE_OBSERVATIONS,
    INITIAL_BELIEF,
    TRANSITION_MATRIX,
    EMISSION_MATRIX,
    FATIGUE_MULTIPLIERS
} from '../ai/FatigueConfig.js';

export default class MentalFatigue {

    constructor(random = Math.random, observationRandom = random) {

        this.random = random;
        this.observationRandom = observationRandom;

        // Sample the initial actual hidden state
        this.stateIndex = this.sample(
            INITIAL_BELIEF
        );

        this.lastObservation = null;
    }

    // Randomly select an index according
    // to a probability distribution
    sample(probabilities, random = this.random) {

        const randomValue = random();

        let cumulative = 0;

        for (let i = 0; i < probabilities.length; i++) {

            cumulative += probabilities[i];

            if (randomValue < cumulative) {
                return i;
            }
        }

        return probabilities.length - 1;
    }

    // Transition to the next hidden state
    transition(
        transitionMatrix = TRANSITION_MATRIX
    ) {

        const probabilities =
            transitionMatrix[this.stateIndex];

        this.stateIndex = this.sample(
            probabilities
        );

        return this.getActualState();
    }

    // Generate observable evidence
    generateObservation() {

        const probabilities =
            EMISSION_MATRIX[this.stateIndex];

        const observationIndex = this.sample(
            probabilities, this.observationRandom
        );

        this.lastObservation =
            FATIGUE_OBSERVATIONS[observationIndex];

        return this.lastObservation;
    }

    // Advance the hidden state and
    // generate an observation
    step(
        transitionMatrix = TRANSITION_MATRIX
    ) {

        this.transition(transitionMatrix);

        return this.generateObservation();
    }

    // Actual hidden state
    // For simulation and debugging only
    getActualState() {

        return FATIGUE_STATES[this.stateIndex];
    }

    // Actual effect on academic productivity
    getProductivityMultiplier() {

        return FATIGUE_MULTIPLIERS[
            this.getActualState()
        ];
    }
}
