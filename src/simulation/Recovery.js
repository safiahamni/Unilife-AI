import { getTransitionMatrix } from '../ai/FatigueConfig.js';

// Game parameters in equivalent awake hours. Undefined means legacy.
export function debtAfter(debt, activity, ticks = 1) {
    if (debt === undefined) return undefined;
    const rate = activity === 'Sleep' ? -0.75 : activity === 'Nap' ? -0.25 : 0.25;
    return Math.max(0, Math.min(24, debt + rate*ticks));
}
export const workFactor = debt => debt >= 18 ? 0.8 : 1;
export const debtCost = debt => 5*Math.max(0,debt-12);

export function fatigueMatrix(activity,debt) {
    const matrix = getTransitionMatrix(activity);
    if (!(debt >= 18) || activity==='Sleep' || activity==='Nap') return matrix;
    return matrix.map(row=>row.map((p,i)=>0.9*p+(i===2 ? 0.1 : 0)));
}
