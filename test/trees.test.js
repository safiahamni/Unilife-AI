import test from 'node:test';
import assert from 'node:assert/strict';
import { fitTree, predict } from '../src/ai/ml/DecisionTree.js';

const rows = [0,0,1,1,1,0].map((missedDeadline,i)=>({
    metadata:{seed:Math.floor(i/3),episodeId:Math.floor(i/2)},
    features:{x:i,constant:1}, missedDeadline
}));

test('Gini finds the best feasible cut and retains group support',()=>{
    const tree = fitTree(rows,['constant','x'],1,2);
    assert.equal(tree.threshold,1.5);
    assert.equal(tree.seeds,2);
    assert.equal(tree.episodes,3);
    assert.equal(tree.left.seeds,1);
    assert.equal(tree.right.episodes,2);
    assert.equal(predict(tree,{x:1.5}),0);
    assert.equal(predict(JSON.parse(JSON.stringify(tree)),{x:2}),.75);
    assert.throws(()=>predict(tree,{}));
});

test('constant, depth-limited and undersized nodes retain prevalence',()=>{
    for (const tree of [fitTree(rows,['constant'],5,1),fitTree(rows,['x'],0,1),fitTree(rows,['x'],5,4)]) {
        assert.equal(tree.feature,undefined);
        assert.equal(predict(tree,{}),.5);
    }
    assert.throws(()=>fitTree(rows,['unknown']));
});
