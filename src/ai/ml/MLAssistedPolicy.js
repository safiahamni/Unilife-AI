import { extractRisks } from './RiskFeatureExtractor.js';
import { adjustment, riskConfig } from './RiskAdjustment.js';

// Decorate the existing scorer. Never write adjusted values to the student.
export default class MLAssistedPolicy {
    constructor(baseline, model, clock, movement, record, options) {
        this.baseline = baseline;
        this.model = model;
        this.clock = clock;
        this.movement = movement;
        this.record = record;
        this.config = riskConfig(options);
    }

    chooseAction(student, day) {
        if (student.agentType !== 'rational') throw new Error('Expected Rational student');
        const original = this.baseline.chooseAction(student, day);
        const risks = new Map();
        for (const { assignmentId, features } of extractRisks(student, this.clock, this.movement)) {
            const probability = this.model.predict(features);
            risks.set(assignmentId, { features, ...adjustment(features, probability, this.config) });
        }

        // The baseline ranking is already duration-normalized and sorted.
        // Strict comparisons preserve its tie order, including with zero bonus.
        const scores = student.lastDecisionScores.map(({ action, score }) => {
            const assignment = action.activity === 'Assignment';
            const risk = assignment ? risks.get(action.target.assignmentId) : undefined;
            const bonus = risk?.bonus ?? 0;
            return {
                action, originalScore: score, adjustedScore: score + bonus, bonus,
                reason: risk?.reason ?? (assignment ? 'ineligible assignment' : 'other activity'),
                risk
            };
        });
        const winner = scores.reduce((best, row) =>
            row.adjustedScore > best.adjustedScore ? row : best);
        const changed = winner.action !== original;
        const { day: currentDay, hour, minute } = this.clock;
        this.record(structuredClone({
            day: currentDay, hour, minute, original, selected: winner.action, changed,
            originalGap: scores[0].originalScore - winner.originalScore,
            adjustedLead: winner.adjustedScore - scores[0].adjustedScore,
            reason: changed ? 'assignment bonus overtook original winner' : 'original winner retained',
            scores
        }));
        return winner.action;
    }
}
