import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { predict } from './DecisionTree.js';
import { MODEL_A_FEATURES, validateFeatures } from './RiskFeatureExtractor.js';

// The original artifact has no semantic version. Its exact bytes identify this release.
const SHA = '2fc6c14a0815afb1b6d2e07872e197e309a60aff0944260b3c053de42b058026';
const LOCK = 'd4dfc38ed6ad5c2a5d077d9192ceedbb516a1f821b0d27bc8dcfe2afdcf23779';
const digest = bytes => bytesToHex(sha256(bytes));
const parse = bytes => JSON.parse(new TextDecoder().decode(bytes));

export function verifyModelA(bytes,lockBytes,manifestBytes) {
    return loadVerifiedModel(()=>lockBytes,()=>manifestBytes,()=>bytes);
}

export function loadVerifiedModel(readLock,readManifest,readTree) {
    const lockBytes = readLock();
    if (digest(lockBytes) !== LOCK) throw new Error('Unexpected Phase 1B.3 lock');
    const lock = parse(lockBytes);
    const manifestBytes = readManifest();
    const manifest = parse(manifestBytes);
    if (manifest.datasetVersion !== '1.0.0' || digest(manifestBytes) !== lock.manifest) {
        throw new Error('Unexpected dataset version or manifest hash');
    }
    const bytes = readTree();
    if (digest(bytes) !== SHA || lock.hashes.A !== SHA) throw new Error('Unrecognized Model A hash');
    const {features, tree} = parse(bytes);
    if (JSON.stringify(features) !== JSON.stringify(MODEL_A_FEATURES) ||
        JSON.stringify(features) !== JSON.stringify(manifest.config.features.slice(0, 10))) {
        throw new Error('Unexpected Model A feature order');
    }
    const settings = lock.selected.A;
    function inspect(node, depth) {
        if (depth > settings.depth || node.n < settings.minLeaf ||
            node.risk !== node.hits / node.n || node.risk < 0 || node.risk > 1) {
            throw new Error('Invalid tree node');
        }
        if (!node.feature) return 1;
        if (!features.includes(node.feature) || !Number.isFinite(node.threshold)) {
            throw new Error('Invalid split');
        }
        return inspect(node.left, depth + 1) + inspect(node.right, depth + 1);
    }
    if (inspect(tree, 0) !== settings.leaves) throw new Error('Invalid leaf count');
    return Object.freeze({
        version: 'sha256:' + SHA,
        predict(inputs) {
            validateFeatures(inputs);
            return predict(tree, inputs);
        }
    });
}
