import test from 'node:test';
import assert from 'node:assert/strict';
import { createStreams } from '../src/simulation/RandomStreams.js';
import SimulationEngine from '../src/simulation/SimulationEngine.js';
import { runHeadless } from '../src/simulation/runHeadless.js';
import { makeManifest, generateRows, featureVector } from '../src/dataset/experiment.js';
import { auditDataset } from '../src/dataset/quality.js';

test('each agent and purpose owns a reproducible stream', () => {
    function sequences(seed) {
        const { agents, events } = createStreams(seed);
        return [events, ...Object.values(agents).flatMap(Object.values)]
            .map(draw => Array.from({ length: 8 }, draw));
    }
    const samples = sequences(0);
    assert.equal(new Set(samples.map(s => s.join(','))).size, 13);
    assert.deepEqual(samples, sequences(0));
    assert.notDeepEqual(samples, sequences(1));
    assert.throws(() => runHeadless(1, { mode: 'typo' }), RangeError);
});

test('extra random agent draws and hypothetical planning cannot perturb other agents', () => {
    function simulate(extra) {
        const streams = createStreams(7);
        const engine = new SimulationEngine({ streams });
        for (const student of engine.students) {
            const sources = streams.agents[student.agentType];
            assert.equal(engine.policies.get(student.agentType).random, sources.policy);
            assert.equal(student.mentalFatigue.random, sources.transition);
            assert.equal(student.mentalFatigue.observationRandom, sources.observation);
        }
        const history = [];
        while (engine.tick()) {
            if (extra) streams.agents.rational.planning();
            if (extra === 'agent') {
                const random = streams.agents.random;
                random.policy();
                random.transition();
                random.observation();
            }
            history.push(JSON.stringify(engine.students.slice(1)));
        }
        return { history, random: JSON.stringify(engine.students[0]), event: streams.events() };
    }
    const baseline = simulate();
    assert.deepEqual(simulate('planning'), baseline);
    const changed = simulate('agent');
    assert.notEqual(changed.random, baseline.random);
    assert.deepEqual(changed.history, baseline.history);
    assert.equal(changed.event, baseline.event);
});

test('legacy remains the default and isolated replay is deterministic', () => {
    const isolated = runHeadless(42, { mode: 'isolated' });
    assert.deepEqual(isolated, runHeadless(42, { mode: 'isolated' }));
    assert.deepEqual(runHeadless(42), runHeadless(42, { mode: 'legacy' }));
    assert.notDeepEqual(isolated.results, runHeadless(42).results);
});

test('grouped split covers each seed once with reproducible exact proportions', () => {
    const manifest = makeManifest();
    assert.deepEqual(manifest, makeManifest());
    assert.notDeepEqual(manifest.partitions, makeManifest({ splitSeed: 43 }).partitions);
    const groups = Object.values(manifest.partitions);
    assert.deepEqual(groups.map(g => g.length), [14, 3, 3]);
    assert.deepEqual(groups.flat().sort((a,b) => a-b), Array.from({ length: 20 }, (_, i) => i+1));
    assert.throws(() => makeManifest({ count: 21 }), RangeError);
    assert.throws(() => makeManifest({ firstSeed: 0xffffffff }), RangeError);
});

test('pilot enforces episode groups, predictor schema, labels and overlap reporting', () => {
    const manifest = makeManifest();
    const data = {};
    for (const [name, seeds] of Object.entries(manifest.partitions)) {
        data[name] = seeds.flatMap(seed => generateRows(seed, manifest.config));
        assert.ok(data[name].every(r => r.metadata.agentType === 'rational'));
    }
    const report = auditDataset(manifest, data);
    assert.equal(report.summaries.train.assignments.total, 42);
    assert.equal(report.summaries.test.assignments.total, 9);
    assert.equal(report.summaries.validation.assignments.total, 9);
    assert.ok(report.overlap.test_in_train.matchingRows >= 3);
    const first = data.train[0];
    assert.equal(first.metadata.decisionTick, 0);
    assert.equal(featureVector(first.features).length, 12);
    for (const field of ['missedDeadline', 'submittedDay', 'agentType', 'actualFatigue']) {
        assert.throws(() => featureVector({ ...first.features, [field]: 1 }), /schema/);
    }
    data.test.push(first);
    assert.throws(() => auditDataset(manifest, data), /partition/);
    data.test.pop();
    first.missedDeadline ^= 1;
    assert.throws(() => auditDataset(manifest, data), /Inconsistent/);
    first.missedDeadline ^= 1;
    first.features.health = null;
    assert.equal(auditDataset(manifest, data).summaries.train.features.health.missing, 1);
});
