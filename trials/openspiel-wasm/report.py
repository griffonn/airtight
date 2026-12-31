"""Summarises selfplay.ts output. report.py <file.jsonl>... ; means are followed by their standard error."""
import json, sys
from math import sqrt
G = [json.loads(l) for f in sys.argv[1:] for l in open(f)]
n = len(G[0]['scores']); N = len(G); R = range(n)
def ms(v):
    v = list(v); m = sum(v) / len(v)
    return f"{m:.2f}±{sqrt(sum((x - m) ** 2 for x in v) / max(1, len(v) - 1) / len(v)):.2f}"
tot = [[s['total'] for s in g['scores']] for g in G]
share = [[(t[p] == max(t)) / t.count(max(t)) for p in R] for t in tot]
print(f"{N} games, {n} players; fair share of wins {1 / n:.2f}")
print("wins by position     ", [ms(s[p] for s in share) for p in R])
print("score minus table avg", [ms(t[p] - sum(t) / n for t in tot) for p in R])
print("score", ms(x for t in tot for x in t), " winner minus last", ms(max(t) - min(t) for t in tot), " winner minus second", ms(sorted(t)[-1] - sorted(t)[-2] for t in tot))
print("rounds", ms(g['rounds'] for g in G), " ended with cards left", sum(g['deckLeft'] > 0 for g in G))
print("parts per player", {k: round(sum(s[k] for g in G for s in g['scores']) / N / n, 1) for k in G[0]['scores'][0]})
mods = sum(sum(g['modules']) for g in G); print("modules", round(mods / N / n, 1), " airtight", f"{sum(sum(g['airtight']) for g in G) / mods:.0%}", " tubes", round(sum(sum(g['tubes']) for g in G) / N / n, 1), " final coins", round(sum(sum(g['coins']) for g in G) / N / n, 1))
T = [t for g in G for t in g['turns']]; B = [b for g in G for b in g['buys']]
for o in R:
    t = [x for x in T if x['order'] == o]; b = [x for x in B if x['order'] == o]
    print(f"turn order {o + 1}: nothing affordable {sum(x['buyable'] == 0 for x in t) / len(t):.0%}, affordable modules {sum(x['buyable'] for x in t) / len(t):.1f}, purchases per turn {len(b) / len(t):.2f}")
for r in range(6):
    t = [x for x in T if x['round'] == r]
    if t: print(f"  round {r + 1}: nothing affordable {sum(x['buyable'] == 0 for x in t) / len(t):.0%}, coins {sum(x['coins'] for x in t) / len(t):.1f}")
print("price: rival tag", ms(b['top'] for b in B), " own tag", ms(b['own'] for b in B), " age", ms(b['age'] for b in B), " age 4+", f"{sum(b['age'] >= 4 for b in B) / len(B):.0%}", " bounty covers price", f"{sum(b['age'] >= b['top'] + b['own'] for b in B) / len(B):.0%}")
print("own tag on bought module 1..5", [f"{sum(b['own'] == k for b in B) / len(B):.0%}" for k in range(1, 6)], " top share of a tag search", ms(g['tagTopShare'] for g in G))
if any('tag' in f for f in sys.argv[1:]):  # runs with random-tags, by file name
    d = [t[g['deal'] % n] - (sum(t) - t[g['deal'] % n]) / (n - 1) for g, t in zip(G, tot)]
    print("random tagger minus others", ms(d), " its wins", ms(s[g['deal'] % n] for g, s in zip(G, share)))
