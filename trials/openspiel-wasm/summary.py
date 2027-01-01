"""Summarises match.ts output. summary.py <file.jsonl>... ; standard errors are over deals. A deal in two files counts once."""
import json, sys
from math import sqrt

def ms(v):
    v = list(v); m = sum(v) / len(v)
    return m, sqrt(sum((x - m) ** 2 for x in v) / max(1, len(v) - 1) / len(v))

for f in sys.argv[1:]:
    G = list({g['seed']: g for g in map(json.loads, open(f))}.values())
    (w, we), (m, me) = ms(g['share'] for g in G), ms(g['margin'] for g in G)
    d = {k: sum(g['decisions'][k] for g in G) for k in ('turns', 'tags')}
    t = {k: sum(g['ms'][k] for g in G) / max(1, d[k]) for k in d}
    print(f"{f.rsplit('/', 1)[-1]}: {len(G)} deals, win {w:.3f}±{we:.3f}, margin {m:+.1f}±{me:.1f}; ms/decision turns {t['turns']:.0f}, tags {t['tags']:.0f}")
