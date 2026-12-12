export function riskConfig(options = {}) {
    const defaults = { maxBonus: 2, threshold: 0.60, windowHours: 48 };
    const config = { ...defaults, ...options };
    const { maxBonus, threshold, windowHours } = config;
    if (Object.keys(config).some(key => !Object.hasOwn(defaults, key)) ||
        ![maxBonus, threshold, windowHours].every(Number.isFinite) ||
        maxBonus < 0 || threshold < 0 || threshold >= 1 || windowHours <= 0) {
        throw new RangeError('Invalid risk adjustment configuration');
    }
    return Object.freeze(config);
}

function protection({ energy, hunger, stress, health }) {
    if (energy <= 25 || hunger >= 65 || stress >= 60 || health <= 60) return 0;
    if (energy < 45 || hunger > 50 || stress > 45 || health < 80) return 0.5;
    return 1;
}

// Called once per eligible target with the validated Model A observation.
export function adjustment(features, probability, config) {
    const { maxBonus, threshold, windowHours } = config;
    if (!Number.isFinite(probability) || probability < 0 || probability > 1 ||
        !(features.minutesUntilDeadline > 0) || !(features.progress < 100)) {
        throw new RangeError('Invalid risk or ineligible assignment');
    }
    const risk = Math.max(0, (probability - threshold) / (1 - threshold));
    const deadline = Math.max(0, 1 - features.minutesUntilDeadline / 60 / windowHours);
    const wellbeing = protection(features);
    const bonus = Math.min(maxBonus, maxBonus * risk * deadline * wellbeing);
    let reason = 'active';
    if (!maxBonus) reason = 'disabled';
    else if (!wellbeing) reason = 'critical physical condition';
    else if (!risk) reason = 'below or at risk threshold';
    else if (!deadline) reason = 'outside deadline window';
    else if (wellbeing < 1) reason = 'reduced for wellbeing';
    return { probability, risk, deadline, wellbeing, bonus, reason };
}
