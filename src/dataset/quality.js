import { FEATURES, featureVector } from './experiment.js';
import { ASSIGNMENTS } from '../simulation/AcademicConfig.js';

function balance(total, missed) {
    return { total, missed, onTime: total - missed, missedRate: missed / total };
}

function distribution(values) {
    const sorted = values.filter(v => v !== null).map(Number).sort((a, b) => a - b);
    const missing = values.length - sorted.length;
    if (!sorted.length) return { missing, count: 0 };
    const quantile = p => sorted[Math.floor(p * (sorted.length - 1))];
    return {
        missing, count: sorted.length, min: sorted[0], max: sorted.at(-1),
        mean: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
        p25: quantile(0.25), median: quantile(0.5), p75: quantile(0.75)
    };
}

// Audit only. These statistics never affect partition membership or features.
export function auditDataset(manifest, partitions) {
    const { config } = manifest;
    const seenSeeds = new Set();
    const episodes = new Map();
    const vectors = {};
    const summaries = {};
    for (const [name, seeds] of Object.entries(manifest.partitions)) {
        const allowed = new Set(seeds);
        for (const seed of seeds) {
            if (seenSeeds.has(seed)) throw new Error('Seed appears more than once');
            seenSeeds.add(seed);
        }
        const rows = partitions[name];
        const counts = {};
        const columns = FEATURES.map(() => []);
        let missed = 0;
        let missedAssignments = 0;
        vectors[name] = rows.map(({ metadata, features, missedDeadline }) => {
            const { scenarioId, seed, agentType, assignmentId, episodeId, decisionTick } = metadata;
            if (!allowed.has(seed) || scenarioId !== config.scenarioId ||
                agentType !== config.agentType || !ASSIGNMENTS.some(a => a.id === assignmentId) ||
                episodeId !== [scenarioId, seed, agentType, assignmentId].join(':')) {
                throw new Error('Invalid episode or partition');
            }
            if (![0, 1].includes(missedDeadline)) throw new Error('Invalid label');
            if (!episodes.has(episodeId)) {
                episodes.set(episodeId, { name, label: missedDeadline, ticks: new Set() });
                missedAssignments += missedDeadline;
                counts[episodeId] = 0;
            }
            const episode = episodes.get(episodeId);
            if (episode.name !== name || episode.label !== missedDeadline ||
                episode.ticks.has(decisionTick)) throw new Error('Inconsistent or duplicate observation');
            episode.ticks.add(decisionTick);
            counts[episodeId]++;
            missed += missedDeadline;
            const vector = featureVector(features);
            vector.forEach((value, index) => columns[index].push(value));
            return JSON.stringify(vector);
        });
        const sizes = Object.values(counts);
        if (sizes.length !== seeds.length * ASSIGNMENTS.length) throw new Error('Missing episode');
        summaries[name] = {
            observations: balance(rows.length, missed),
            assignments: balance(sizes.length, missedAssignments),
            observationsPerAssignment: distribution(sizes),
            episodeCounts: counts,
            features: Object.fromEntries(FEATURES.map((key, i) => [key, distribution(columns[i])]))
        };
    }
    if (seenSeeds.size !== config.count) throw new Error('Incorrect seed count');
    const overlap = {};
    for (const [source, keys] of Object.entries(vectors)) {
        const seen = new Set(keys);
        for (const [destination, other] of Object.entries(vectors)) {
            if (source === destination) continue;
            const matches = other.filter(key => seen.has(key));
            overlap[destination + '_in_' + source] = {
                matchingRows: matches.length, totalRows: other.length,
                fraction: matches.length / other.length, uniqueShared: new Set(matches).size
            };
        }
    }
    return { summaries, overlap };
}
