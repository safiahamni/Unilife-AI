// Binary CART. Each node retains training support for auditing repeated observations.
export function fitTree(rows, features, maxDepth = 5, minLeaf = 100) {
    if (!rows.length || !Number.isInteger(minLeaf) || minLeaf < 1 ||
        !Number.isInteger(maxDepth) || maxDepth < 0) throw new RangeError('Invalid tree options');
    const columns = features.map(key => rows.map(row => {
        const value = row.features[key];
        if (typeof value !== 'boolean' && !Number.isFinite(value)) throw new Error('Invalid ' + key);
        return Number(value);
    }));
    const labels = rows.map(r => r.missedDeadline);
    if (labels.some(y => y !== 0 && y !== 1)) throw new Error('Expected binary labels');

    // Weighted Gini multiplied by the node's sample count.
    const cost = (n, hits) => 2 * hits * (n - hits) / n;
    function grow(ids, depth) {
        const n = ids.length;
        const hits = ids.reduce((sum, i) => sum + labels[i], 0);
        const node = {
            n, hits, risk: hits / n,
            seeds: new Set(ids.map(i => rows[i].metadata.seed)).size,
            episodes: new Set(ids.map(i => rows[i].metadata.episodeId)).size
        };
        if (depth >= maxDepth || n < minLeaf * 2 || !hits || hits === n) return node;
        let best = cost(n, hits);
        let split;
        for (const [index, column] of columns.entries()) {
            const order = ids.slice().sort((a, b) => column[a] - column[b]);
            let leftHits = 0;
            for (let k = 1; k <= n - minLeaf; k++) {
                leftHits += labels[order[k - 1]];
                const low = column[order[k - 1]], high = column[order[k]];
                if (k < minLeaf || low === high) continue;
                const score = cost(k, leftHits) + cost(n - k, hits - leftHits);
                if (score < best - 1e-10) {
                    best = score;
                    const midpoint = low + (high - low) / 2;
                    split = { index, threshold: midpoint < high ? midpoint : low };
                }
            }
        }
        if (!split) return node;
        const { index, threshold } = split;
        const left = [], right = [];
        for (const i of ids) (columns[index][i] <= threshold ? left : right).push(i);
        return {
            ...node, feature: features[index], threshold, gain: cost(n, hits) - best,
            left: grow(left, depth + 1), right: grow(right, depth + 1)
        };
    }
    return grow(rows.map((_, i) => i), 0);
}

export function predict(tree, features) {
    let node = tree;
    while (node.feature) {
        const value = features[node.feature];
        if (typeof value !== 'boolean' && !Number.isFinite(value)) throw new Error('Missing ' + node.feature);
        node = value <= node.threshold ? node.left : node.right;
    }
    return node.risk;
}
