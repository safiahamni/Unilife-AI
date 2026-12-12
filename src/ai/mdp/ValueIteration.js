// Finite-horizon value iteration. Evaluate only reachable entries of V[k,s].
// A zero terminal value makes the layered Bellman system exact after H backups.
export function valueIteration(model, root, horizon = 3, gamma = 0.98) {
    if (!Number.isInteger(horizon) || horizon < 1 || !(gamma > 0 && gamma <= 1) ||
        !Number.isFinite(gamma)) throw new RangeError('Invalid horizon or discount');
    const layers = Array.from({length:horizon + 1}, () => new Map());
    const scores = {};
    function value(s, k) {
        if (!k || model.terminal(s)) return 0;
        const key = JSON.stringify(s);
        if (layers[k].has(key)) return layers[k].get(key);
        let best = -Infinity;
        for (const a of model.actions(s)) {
            let mass = 0, q = 0;
            for (const {p, ticks, reward, next} of model.transitions(s,a)) {
                if (!(p >= 0 && p <= 1) || !Number.isFinite(p) ||
                    !Number.isFinite(reward) || !Number.isInteger(ticks) || ticks < 1)
                    throw new Error('Invalid outcome');
                mass += p;
                q += p * (reward + gamma ** ticks * value(next,k-1));
            }
            if (!(Math.abs(mass-1) < 1e-9)) throw new Error('Invalid probability mass');
            if (k === horizon) scores[a] = q;
            best = Math.max(best,q);
        }
        if (!Number.isFinite(best)) throw new Error('No valid action');
        layers[k].set(key,best);
        return best;
    }
    const result = value(root,horizon);
    return {value:result, action:Object.keys(scores).find(a => scores[a] === result) ?? null,
        scores, states:layers.reduce((n,l) => n+l.size,0)};
}
