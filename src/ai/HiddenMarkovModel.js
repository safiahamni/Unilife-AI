
import {
    FATIGUE_STATES,
    FATIGUE_OBSERVATIONS,
    INITIAL_BELIEF,
    TRANSITION_MATRIX,
    EMISSION_MATRIX,
    FATIGUE_MULTIPLIERS
} from './FatigueConfig.js';

export default class HiddenMarkovModel {

    constructor() {
        this.belief = [...INITIAL_BELIEF];
        this.lastObservation = null;
        this.observationCount = 0;
    }

    // STEP 1: Predict the next hidden state
    predict(transitionMatrix = TRANSITION_MATRIX) {

        const prediction = FATIGUE_STATES.map(
            () => 0
        );

        for (let j = 0; j < FATIGUE_STATES.length; j++) {

            for (let i = 0; i < FATIGUE_STATES.length; i++) {

                prediction[j] +=
                    this.belief[i] *
                    transitionMatrix[i][j];
            }
        }

        return prediction;
    }

    // STEP 2: Update belief using an observation
    update(
        observation,
        transitionMatrix = TRANSITION_MATRIX
    ) {

        const observationIndex =
            FATIGUE_OBSERVATIONS.indexOf(observation);

        if (observationIndex === -1) {
            throw new Error(
                `Invalid observation: ${observation}`
            );
        }

        const prediction = this.predict(
            transitionMatrix
        );

        const updatedBelief = prediction.map(
            (probability, stateIndex) =>
                probability *
                EMISSION_MATRIX[stateIndex][observationIndex]
        );

        // STEP 3: Normalize probabilities
        this.belief = this.normalize(updatedBelief);

        this.lastObservation = observation;
        this.observationCount++;

        return this.getBelief();
    }

    // Make probabilities sum to 1
    normalize(probabilities) {

        const total = probabilities.reduce(
            (sum, probability) => sum + probability,
            0
        );

        if (total <= 0) {
            throw new Error(
                'Cannot normalize zero probability'
            );
        }

        return probabilities.map(
            probability => probability / total
        );
    }

    // Return a copy of the current belief
    getBelief() {
        return [...this.belief];
    }

    // Find the most probable hidden state
    getMostLikelyState() {

        const highestProbability = Math.max(
            ...this.belief
        );

        const stateIndex = this.belief.indexOf(
            highestProbability
        );

        return FATIGUE_STATES[stateIndex];
    }

    // Estimate academic productivity
    getExpectedProductivity() {

        return this.belief.reduce(
            (total, probability, index) => {

                const state = FATIGUE_STATES[index];

                return total +
                    probability *
                    FATIGUE_MULTIPLIERS[state];
            },
            0
        );
    }

    // Reset the HMM
    reset() {
        this.belief = [...INITIAL_BELIEF];
        this.lastObservation = null;
        this.observationCount = 0;
    }
}
