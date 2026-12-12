import { debtAfter, fatigueMatrix, workFactor } from '../../simulation/Recovery.js';
import { EMISSION_MATRIX, FATIGUE_STATES, FATIGUE_MULTIPLIERS,
    FATIGUE_UPDATE_INTERVAL } from '../FatigueConfig.js';
import { ACTIVITIES } from '../../simulation/Activities.js';
import { valueIteration } from './ValueIteration.js';

// One explicit decision. Each leaf starts AFTER the activity and travel.
export function chance(rows, leaf, gamma) {
    let mass = 0, value = 0;
    const outcomes = rows.map(({p,reward,ticks,next,observation}) => {
        if (!Number.isFinite(p) || p<=0 || p>1 || !Number.isFinite(reward) ||
            !Number.isInteger(ticks) || ticks<1) throw Error('Invalid chance outcome');
        const continuation = leaf(next);
        const total = reward + gamma ** ticks * continuation;
        if (!Number.isFinite(total)) throw Error('Invalid return');
        mass += p;
        value += p * total;
        return {p,reward,ticks,observation,progress:next.progress,mastery:next.mastery,continuation,total};
    });
    if (Math.abs(mass-1)>1e-9) throw Error('Unnormalized chance node');
    return {value,outcomes};
}

export function maxNode(model, state, leaf, gamma=0.98) {
    if (!(gamma>0 && gamma<=1)) throw Error('Invalid discount');
    if (model.terminal(state)) return {action:null,value:0,scores:{},branches:{}};
    let action = null, value = -Infinity;
    const scores = {}, branches = {};
    for (const a of model.actions(state)) {
        const result = chance(model.outcomes(state,a),s=>model.terminal(s)?0:leaf(s),gamma);
        scores[a] = result.value;
        branches[a] = result.outcomes;
        if (result.value>value) {
            action = a;
            value = result.value;
        }
    }
    if (!action) throw Error('Missing legal actions');
    return {action,value,scores,branches};
}

// Marginalize short work paths under the belief. No sampled or actual state.
// Keep the engine's observation-only HMM posterior for each final observation.
export function jointWork(model,s,a,active,walk=0) {
    const arrival = debtAfter(s.sleepDebt,"Idle",walk);
    const grouped = new Map();
    function path(i,t,p,gains) {
        if (p===0) return;
        if (t>active) {
            const rows = model.transitions(s,a,n=>gains[n]);
            rows.forEach((row,j)=>{
                const mass = p*(rows.length===1 ? 1 : EMISSION_MATRIX[i][j]);
                const key = [j,row.next.progress,row.next.mastery,row.reward].join('/');
                if (!grouped.has(key)) grouped.set(key,{...row,observation:rows.length===1?null:j,p:0});
                grouped.get(key).p += mass;
            });
            return;
        }
        const debt = debtAfter(arrival,a,t);
        function advance(k,weight) {
            const gain = workFactor(debt)*FATIGUE_MULTIPLIERS[FATIGUE_STATES[k]];
            path(k,t+1,p*weight,[...gains,gains[t-1]+gain]);
        }
        if (t % FATIGUE_UPDATE_INTERVAL === 0) fatigueMatrix(a,debt)[i].forEach((q,k)=>advance(k,q));
        else advance(i,1);
    }
    if (!['Study','Assignment'].includes(a) || !Number.isInteger(active) ||
        active<0 || active>ACTIVITIES[a].duration) throw Error('Invalid work interval');
    s.belief.split(',').forEach((n,i)=>path(i,1,Number(n)/10,[0]));
    return [...grouped.values()];
}

export function expectimax(model) {
    const cache = new Map();
    let states = 0;
    const result = maxNode(model,model.root,s=>{
        const key = JSON.stringify(s);
        if (!cache.has(key)) {
            const plan = valueIteration(model,s,2,0.98);
            states += plan.states;
            cache.set(key,plan.value);
        }
        return cache.get(key);
    });
    return {...result,states,leaves:cache.size,
        nodes:1+Object.keys(result.scores).length+Object.values(result.branches).flat().length};
}
