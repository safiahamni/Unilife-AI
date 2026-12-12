"""Analyze Phase 1B.4C matched runs. No model fitting or test partition access."""
import csv
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

out = Path(sys.argv[1])
seeds = list(range(2001, 2201))
runs = defaultdict(dict)
events = defaultdict(Counter)
displaced = defaultdict(Counter)


def records(prefix):
    for path in sorted(out.glob(prefix+'-*.jsonl')):
        with path.open() as f:
            for line in f:
                yield json.loads(line)


for e in records('events'):
    count = events[e['id'], e['seed']]
    count['bonuses'] += len(e['scores'])
    count['changes'] += e['changed']
    if e['changed']:
        displaced[e['id']][e['original']['activity']] += 1

for r in records('runs'):
    name, seed = r['id'], r['seed']
    assert seed not in runs[name]
    for field in ('changes', 'bonuses'):
        assert events[name, seed][field] == r[field]
    runs[name][seed] = r
assert len(runs) == 19 and all(sorted(group)==seeds for group in runs.values())


def metrics(r):
    a = r['assignments']
    counts = Counter(x['outcome'] for x in a)
    exams = r['exams']
    exam = sum(exams.values())/3
    assignment = sum(x['score'] for x in a)/3
    return {**{key:100*counts[key]/3 for key in ('onTime','late','missing')},
            'deadlineProgress':sum(x['deadlineProgress'] for x in a)/3,
            'finalProgress':sum(x['progress'] for x in a)/3,
            'strandedPct':100*sum(90 <= x['deadlineProgress'] < 100 for x in a)/3,
            'exam':exam,'assignment':assignment,'academic':(exam+assignment)/2,
            **exams, **r['stats'], **r['hours'], 'sleeps':r['sleeps'], 'naps':r['naps'],
            'changes':r['changes'],'bonuses':r['bonuses']}


def matrix(group):
    return np.array([list(metrics(group[s]).values()) for s in seeds])


names = list(metrics(runs['original'][2001]))
data = {name:matrix(group) for name,group in runs.items()}
means = {key:dict(zip(names,m.mean(axis=0))) for key,m in data.items()}
base = means['original']


def eligible(m):
    return (m['onTime']-base['onTime'] >= 5 and
            all(m[k]-base[k] >= -2 for k in ['exam','health','wellbeing']) and
            m['energy']-base['energy'] >= -3 and m['stress']-base['stress'] <= 3 and
            m['exhaustedPct']-base['exhaustedPct'] <= 5)


pool = [k for k in means if eligible(means[k])]
if pool:
    best = max(means[k]['academic'] for k in pool)
    shortlist = [k for k in pool if means[k]['academic'] >= best-0.5]
    selected = min(shortlist,key=lambda k:(means[k]['changes'],-means[k]['academic']))
else:
    selected = 'original'
print('Selected',selected,'eligible',len(pool))
weights = np.random.default_rng(42).multinomial(200,np.full(200,1/200),size=10000)/200
with (out/'paired.csv').open('w') as f:
    writer = csv.writer(f)
    writer.writerow(['config','reference','metric','difference','low','high'])
    for ref in ['original','2/0.6/48',selected]:
        for key,values in data.items():
            if key == ref:
                continue
            delta = values-data[ref]
            ci = np.percentile(weights @ delta,[2.5,97.5],axis=0)
            writer.writerows([key,ref,n,*row] for n,row in zip(names,np.vstack([delta.mean(axis=0),ci]).T))

with (out/'summary.csv').open('w') as f:
    writer = csv.writer(f)
    writer.writerow(['config','eligible',*names,'wins','ties','losses','prevented','introduced','changedSeeds'])
    for k,m in means.items():
        delta = data[k][:,0]-data['original'][:,0]
        transitions = Counter((a['outcome']=='onTime',b['outcome']=='onTime')
            for s in seeds for a,b in zip(runs['original'][s]['assignments'],runs[k][s]['assignments']))
        row = [sum(delta>0),sum(delta==0),sum(delta<0),transitions[False,True],
               transitions[True,False],sum(r['changes']>0 for r in runs[k].values())]
        writer.writerow([k,eligible(m),*m.values(),*row])
        print(k,*[round(m[n],3) for n in ['onTime','late','missing','exam','academic','wellbeing','exhaustedPct','changes']])
(out/'displaced.json').write_text(json.dumps(displaced,indent=2))
(out/'choice.json').write_text(json.dumps({'selected':selected,'options':runs[selected][2001]['options'],
    'model':runs[selected][2001].get('model'),'developmentSeeds':[2001,2200]},indent=2))
