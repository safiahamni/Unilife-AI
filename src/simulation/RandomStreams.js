import { sha256 } from '@noble/hashes/sha2.js';
const encoder = new TextEncoder();

// Domain and counter determine each draw, so
// neither creation order nor draws from other domains advance this stream.
export function createStream(seed, domain) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
        throw new RangeError('Seed must be an unsigned 32-bit integer');
    }
    const prefix = JSON.stringify(['unilife-v1', seed, domain]);
    let counter = 0;
    return () => new DataView(sha256(encoder.encode(prefix + counter++)).buffer).getUint32(0) / 4294967296;
}

export function createStreams(seed) {
    const agents = {};
    for (const agent of ['random', 'rule', 'rational']) {
        agents[agent] = {
            policy: createStream(seed, agent + '.policy'),
            transition: createStream(seed, agent + '.transition'),
            observation: createStream(seed, agent + '.observation'),
            planning: createStream(seed, agent + '.planning')
        };
    }
    return { agents, events: createStream(seed, 'environment.events') };
}
