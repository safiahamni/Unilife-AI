import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeManifest, generateRows } from '../src/dataset/experiment.js';
import { auditDataset } from '../src/dataset/quality.js';

const [directory, count = '20', firstSeed = '1', splitSeed = '42'] = process.argv.slice(2);
if (!directory) throw new Error('Usage: npm run dataset -- OUTPUT_DIR [COUNT FIRST_SEED SPLIT_SEED]');
const manifest = makeManifest({
    count: Number(count), firstSeed: Number(firstSeed), splitSeed: Number(splitSeed)
});
mkdirSync(directory); // Require a fresh directory to avoid replacing previous runs.
const partitions = {};
for (const [name, seeds] of Object.entries(manifest.partitions)) {
    partitions[name] = seeds.flatMap(seed => generateRows(seed, manifest.config));
}
const report = auditDataset(manifest, partitions);
for (const [name, rows] of Object.entries(partitions)) {
    const data = rows.map(row => JSON.stringify(row)).join('\n') + '\n';
    writeFileSync(join(directory, name + '.jsonl'), data, { flag: 'wx' });
    console.log(name, report.summaries[name].observations, report.summaries[name].assignments);
}
for (const [name, content] of Object.entries({ manifest, report })) {
    writeFileSync(join(directory, name + '.json'), JSON.stringify(content, null, 2) + '\n', { flag: 'wx' });
}
