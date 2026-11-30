
export const FATIGUE_STATES = [
    'Fresh',
    'Tired',
    'Exhausted'
];

export const FATIGUE_OBSERVATIONS = [
    'Good Focus',
    'Minor Mistakes',
    'Poor Focus'
];

// Initial belief distribution
export const INITIAL_BELIEF = [
    0.70,
    0.20,
    0.10
];

// Transition probabilities
// Rows: current hidden state
// Columns: next hidden state
export const TRANSITION_MATRIX = [
    [0.75, 0.20, 0.05],
    [0.15, 0.65, 0.20],
    [0.05, 0.25, 0.70]
];

// Emission probabilities
// Rows: hidden states
// Columns: observations
export const EMISSION_MATRIX = [
    [0.80, 0.15, 0.05],
    [0.30, 0.50, 0.20],
    [0.10, 0.25, 0.65]
];

// Actual effect of hidden fatigue
// on academic productivity
export const FATIGUE_MULTIPLIERS = {
    Fresh: 1.0,
    Tired: 0.75,
    Exhausted: 0.40
};


// Mental workload transition matrix
export const WORK_TRANSITION_MATRIX = [
    [0.60, 0.30, 0.10],
    [0.05, 0.55, 0.40],
    [0.02, 0.13, 0.85]
];

// Light mental recovery
export const REST_TRANSITION_MATRIX = [
    [0.85, 0.13, 0.02],
    [0.40, 0.50, 0.10],
    [0.15, 0.50, 0.35]
];

// Strong mental recovery
export const SLEEP_TRANSITION_MATRIX = [
    [0.95, 0.04, 0.01],
    [0.65, 0.30, 0.05],
    [0.35, 0.50, 0.15]
];

// Select transition matrix based on activity
export function getTransitionMatrix(activity) {

    switch (activity) {

        case 'Study':
        case 'Assignment':
            return WORK_TRANSITION_MATRIX;

        case 'Nap':
        case 'Relax':
            return REST_TRANSITION_MATRIX;

        case 'Sleep':
            return SLEEP_TRANSITION_MATRIX;

        default:
            return TRANSITION_MATRIX;
    }
}

// Number of simulation ticks between
// mental fatigue updates
export const FATIGUE_UPDATE_INTERVAL = 4;
