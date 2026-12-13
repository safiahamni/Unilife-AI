import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadVerifiedModel } from './verifyModelA.js';

export function loadModelA(runDirectory, manifestPath) {
    return loadVerifiedModel(
        ()=>readFileSync(join(runDirectory,'lock.json')),
        ()=>readFileSync(manifestPath),
        ()=>readFileSync(join(runDirectory,'A.json'))
    );
}
