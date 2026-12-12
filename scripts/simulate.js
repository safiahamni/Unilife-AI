import { runHeadless } from '../src/simulation/runHeadless.js';

const seed = Number(process.argv[2] ?? 1);
console.log(JSON.stringify(runHeadless(seed)));
