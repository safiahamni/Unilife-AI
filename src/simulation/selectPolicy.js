import { BalancedPolicy } from '../ai/mdp/BalancedPolicy.js';
import { MDPPolicy } from '../ai/mdp/StudentMDP.js';
import MLAssistedPolicy from '../ai/ml/MLAssistedPolicy.js';

// Browser-safe assembly. Inject the verified model when a risk signal is requested.
export function selectPolicy(engine, policy, {options,modelA,report=()=>{}}={}) {
    if (!['rational', 'rational_ml', 'rational_mdp', 'rational_balanced', 'rational_expectimax', 'rational_heuristic'].includes(policy)) throw new Error('Unknown experimental policy');
    if (engine.selectedPolicy) throw Error('Select a policy once on a fresh engine');
    if ((policy==='rational_ml' || (options?.useRisk && ['rational_balanced','rational_expectimax'].includes(policy)))
        && typeof modelA?.predict!=='function') throw Error('Verified Model A required');
    engine.selectedPolicy = policy;
    const record = plan=>{
        engine.latestPlan = plan;
        report(plan);
    };
    let config, modelVersion;
    if (policy === 'rational_mdp') {
        engine.policies.set('rational', new MDPPolicy(engine,record));
    }
    if (policy === 'rational_balanced' || policy === 'rational_expectimax') {
        const predictor = options?.useRisk ? modelA : undefined;
        modelVersion = predictor?.version;
        engine.policies.set('rational',new BalancedPolicy(engine,
            record,policy==='rational_expectimax',predictor));
    }
    if (policy === 'rational_ml' || policy === 'rational_heuristic') {
        const model = policy === 'rational_ml' ? modelA :
            {predict:({progress})=>Number(progress>=90)};
        const index = engine.students.findIndex(s => s.agentType === 'rational');
        const assisted = new MLAssistedPolicy(
            engine.policies.get('rational'), model, engine.clock, engine.movements[index],
            record, options
        );
        engine.policies.set('rational', assisted);
        config = assisted.config;
        modelVersion = model.version;
    }
    return {config,modelVersion};
}
