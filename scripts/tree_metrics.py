"""Summarize locked predictions, resampling whole seeds in paired draws."""
import csv
import json
import sys
from pathlib import Path

import numpy as np

MODELS = ['A', 'B', 'prior', 'fixed', 'A5', 'B5']
NAMES = ['accuracy', 'precision', 'recall', 'F1', 'ROC_AUC', 'AP', 'Brier', 'ECE10', 'meanRisk']


def metrics(pos, neg, scores):
    """Columns are distinct scores in descending order, including ties."""
    total = (pos + neg).sum(axis=1)
    p, n = pos.sum(axis=1), neg.sum(axis=1)
    tp, fp = pos[:, scores >= .5].sum(axis=1), neg[:, scores >= .5].sum(axis=1)
    precision = np.divide(tp, tp + fp, out=np.full(len(p), np.nan), where=(tp + fp > 0))
    auc = (pos * (n[:, None] - neg.cumsum(axis=1) + .5 * neg)).sum(axis=1) / (p*n)
    hits, seen = pos.cumsum(axis=1), (pos + neg).cumsum(axis=1)
    ap = (pos * hits / np.maximum(seen, 1)).sum(axis=1) / p
    brier = (pos * (1-scores)**2 + neg * scores**2).sum(axis=1) / total
    forecast = (pos + neg)*scores
    bins = np.minimum(9, (scores*10).astype(int))
    ece = sum(abs((forecast-pos)[:, bins == i].sum(axis=1)) for i in set(bins))/total
    return np.column_stack([(tp+n-fp)/total, precision, tp/p, 2*tp/(p+tp+fp),
                            auc, ap, brier, ece, forecast.sum(axis=1)/total])


def summarize(array):
    for name, values in zip(NAMES, array.T):
        valid = values[1:][np.isfinite(values[1:])]
        limits = np.percentile(valid, [2.5, 97.5]) if len(valid) else ['', '']
        yield [name, values[0] if np.isfinite(values[0]) else '', *limits, len(valid)]


def evaluate(directory):
    with (directory/'metrics.csv').open('x') as f, (directory/'calibration.csv').open('x') as g:
        output, calibration = csv.writer(f), csv.writer(g)
        output.writerow(['partition','hours','n','missed','model','metric','value','low','high','validDraws'])
        calibration.writerow(['partition','hours','model','score','n','missed','observedRate'])
        for part in ['validation', 'test']:
            rows = [json.loads(line) for line in (directory/(part+'.jsonl')).read_text().splitlines()]
            seeds = sorted({r['seed'] for r in rows})
            assert len(seeds) == 75
            rng = np.random.default_rng(42)
            draws = rng.multinomial(75, np.full(75,1/75), size=10000)
            weights = np.vstack([np.ones(75, dtype=int), draws])
            horizons = []
            for h in ['all', '72', '48', '24', '12']:
                group = [r for r in rows if r['h'] == h]
                if h != 'all':
                    assert len(group) == len({r['episodeId'] for r in group})
                values = {}
                for model in MODELS:
                    scores = np.array(sorted({r[model] for r in group}, reverse=True))
                    index = {s:i for i,s in enumerate(scores)}
                    counts = np.zeros((2,75,len(scores)), dtype=int)
                    for row in group:
                        counts[row['y'],seeds.index(row['seed']),index[row[model]]] += 1
                    neg,pos = counts
                    values[model] = metrics(weights @ pos, weights @ neg, scores)
                    for score,k,n in zip(scores,pos.sum(axis=0),(pos+neg).sum(axis=0)):
                        calibration.writerow([part,h,model,score,n,k,k/n])
                if h != 'all':
                    horizons.append(values)
                write_scores(output,[part,h,len(group),sum(r['y'] for r in group)],values)
            macro = {m:np.mean([v[m] for v in horizons], axis=0) for m in MODELS}
            write_scores(output,[part,'macro','',''],macro)


def write_scores(output, prefix, values):
    for a,b in [('B','A'),('A','prior'),('A','fixed'),('B5','A5')]:
        values[a+'-'+b] = values[a]-values[b]
    for model, arr in values.items():
        for row in summarize(arr):
            output.writerow(prefix+[model]+row)


if __name__ == '__main__':
    evaluate(Path(sys.argv[1]))
