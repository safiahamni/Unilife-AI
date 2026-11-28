
import { ACTIVITIES } from '../simulation/Activities.js';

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

    chooseAction(student) {
        switch (student.agentType) {
            case 'random':
                return this.randomAction();

            case 'rule':
                return this.ruleBasedAction(student);

            case 'rational':
                return this.rationalAction(student);

            default:
                return this.randomAction();
        }
    }

    getAction(activity) {
        return ACTIONS.find(
            action => action.activity === activity
        );
    }

    // Random agent
    randomAction() {
        const index = Math.floor(
            Math.random() * ACTIONS.length
        );

        return ACTIONS[index];
    }

    // Rule-based agent
    ruleBasedAction(student) {
        if (student.energy <= 25) {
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

        return this.getAction('Study');
    }

    // Temporary rational agent
    rationalAction(student) {
        const scores = ACTIONS.map(action => {
            const effects = ACTIVITIES[action.activity];

            const energyNeed =
                (100 - student.energy) / 100;

            const healthNeed =
                (100 - student.health) / 100;

            const stressNeed =
                student.stress / 100;

            const hungerNeed =
                student.hunger / 100;

            let score =
                effects.energy * energyNeed +
                effects.health * healthNeed -
                effects.stress * stressNeed -
                effects.hunger * hungerNeed;

            // Temporary academic reward
            if (
                action.activity === 'Study' ||
                action.activity === 'Assignment'
            ) {
                score += 20;
            }

            // Prefer efficient activities
            score /= Math.sqrt(effects.duration);

            return {
                action,
                score
            };
        });

        scores.sort((a, b) => b.score - a.score);

        return scores[0].action;
    }
}
