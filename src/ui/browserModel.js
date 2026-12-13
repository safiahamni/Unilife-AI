import model from '../../models/phase1b3/A.json?raw';
import lock from '../../models/phase1b3/lock.json?raw';
import manifest from '../../models/phase1b3/manifest.json?raw';
import { verifyModelA } from '../ai/ml/verifyModelA.js';

export function browserModel() {
    const encoder = new TextEncoder();
    return verifyModelA(...[model,lock,manifest].map(s=>encoder.encode(s)));
}
