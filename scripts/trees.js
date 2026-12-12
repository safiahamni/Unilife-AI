import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { FEATURES } from '../src/dataset/experiment.js';
import { fitTree, predict } from '../src/ai/ml/DecisionTree.js';

const [stage, input, output] = process.argv.slice(2);
assert.ok(['select', 'evaluate'].includes(stage) && input && output);
assert.ok(!resolve(output).startsWith(resolve('.') + '/') && resolve(output) !== resolve('.'));
const read = path => readFileSync(path, 'utf8');
const load = name => JSON.parse(read(join(output, name)));
const save = (name, value) => writeFileSync(join(output, name), JSON.stringify(value, null, 2)+'\n', {flag:'wx'});
const digest = s => createHash('sha256').update(s).digest('hex');
const raw = read(join(input, 'data/manifest.json'));
assert.equal(digest(raw), '1fc6ee88568537269ca5af4dea32fe50369734ebb91b151dc2b4badcaa415d21');
const manifest = JSON.parse(raw);
assert.deepEqual(manifest.config.features, FEATURES);
const horizons = [72,48,24,12];
const closed = new Map(JSON.parse(read(join(input,'checkpoints.json'))).map(([s,a,h,v])=>[[s,a,h].join(),v]));

function dataset(part) {
    const seeds = new Set(manifest.partitions[part]);
    const rows = read(join(input,'data',part+'.jsonl')).trim().split('\n').map(line=>JSON.parse(line));
    const snapshots = Object.fromEntries(horizons.map(h=>[h,new Map()]));
    for (const row of rows) {
        const {seed, assignmentId, episodeId, decisionTick} = row.metadata;
        assert.ok(seeds.has(seed));
        for (const h of horizons) {
            const submitted = closed.get([seed,assignmentId,h].join());
            assert.equal(typeof submitted, 'boolean');
            if (submitted || row.features.minutesUntilDeadline < 60*h) continue;
            const prior = snapshots[h].get(episodeId);
            if (!prior || prior.metadata.decisionTick < decisionTick) snapshots[h].set(episodeId,row);
        }
    }
    return {all:rows, ...Object.fromEntries(horizons.map(h=>[h,[...snapshots[h].values()]]))};
}
const mean = values => values.reduce((a,b)=>a+b,0)/values.length;
const brier = (tree, rows) => mean(rows.map(r=>(predict(tree,r.features)-r.missedDeadline)**2));
function leaves(node, path = []) {
    if (!node.feature) return [{...node, rule:path.join(' AND ')}];
    const {feature, threshold} = node;
    return [...leaves(node.left,[...path,feature+' <= '+threshold]),
            ...leaves(node.right,[...path,feature+' > '+threshold])];
}

if (stage === 'select') {
    mkdirSync(output);
    const train = dataset('train'), validation = dataset('validation');
    const priors = Object.fromEntries(Object.entries(train).map(([h,rs])=>[h,mean(rs.map(r=>r.missedDeadline))]));
    const selected = {}, hashes = {};
    for (const [name,features] of Object.entries({A:FEATURES.slice(0,10),B:FEATURES})) {
        const grid = [];
        for (const depth of [5,3,7]) for (const minLeaf of [100,250,500]) {
            const tree = fitTree(train.all,features,depth,minLeaf);
            const scores = horizons.map(h=>brier(tree,validation[h]));
            const rules = leaves(tree);
            grid.push({depth,minLeaf,scores,meanBrier:mean(scores),leaves:rules.length,
                minSeeds:Math.min(...rules.map(l=>l.seeds)),minEpisodes:Math.min(...rules.map(l=>l.episodes)),tree});
        }
        grid.sort((a,b)=>a.meanBrier-b.meanBrier || a.depth-b.depth || b.minLeaf-a.minLeaf);
        save(name+'-validation.json',grid.map(({tree,...record})=>record));
        const {tree,...settings} = grid[0];
        selected[name] = settings;
        const initial = grid.find(g=>g.depth===5 && g.minLeaf===100);
        for (const [key,root] of [[name,tree],[name+'5',initial.tree]]) {
            save(key+'.json',{features,tree:root});
            hashes[key] = digest(read(join(output,key+'.json')));
            save(key+'-rules.json',leaves(root));
        }
        console.log(name, settings);
    }
    save('lock.json',{manifest:digest(raw),threshold:0.5,priors,horizons,selected,hashes});
} else {
    const lock = load('lock.json');
    assert.equal(lock.manifest,digest(raw));
    const models = Object.entries(lock.hashes).map(([key,hash])=>{
        assert.equal(digest(read(join(output,key+'.json'))),hash);
        return [key,load(key+'.json').tree];
    });
    for (const part of ['validation','test']) {
        const predictions = [];
        for (const [h,rs] of Object.entries(dataset(part))) {
            for (const r of rs) {
                const scores = Object.fromEntries(models.map(([key,tree])=>[key,predict(tree,r.features)]));
                predictions.push(JSON.stringify({h,...r.metadata,y:r.missedDeadline,...scores,
                    prior:lock.priors[h],fixed:Number(r.features.progress<50)}));
            }
        }
        writeFileSync(join(output,part+'.jsonl'),predictions.join('\n')+'\n',{flag:'wx'});
    }
}
