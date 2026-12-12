import { loadModelA } from '../src/ai/ml/AssignmentRiskPredictor.js';
import { runShadow } from '../src/simulation/runShadow.js';

const [directory, manifest, seed = '1', mode] = process.argv.slice(2);
if (!directory || !manifest) throw new Error('Expected model run directory and dataset manifest path');
console.log(JSON.stringify(runShadow(Number(seed), loadModelA(directory, manifest), mode)));
