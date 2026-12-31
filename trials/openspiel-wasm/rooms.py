"""Where the search's 5 and 1 go. rooms.py <match.jsonl>...
Only decisions with five rooms of unequal age. "Chance" is what random tags would give."""
import json, sys
for f in sys.argv[1:]:
    T = [t for g in map(json.loads, open(f)) for t in g['tags'] if t['rooms'] == 5 and len(set(t['age'])) > 1 and t['wanted']]
    old = [{i for i, a in enumerate(t['age']) if a == max(t['age'])} for t in T]
    print(f"{f.rsplit('/', 1)[-1]}: {len(T)} decisions")
    for tag in ('five', 'one'):
        kinds = {'oldest only': 0, 'wanted only': 0, 'both': 0, 'neither': 0}; chance = dict(kinds)
        for t, o in zip(T, old):
            want = set(t['wanted'])
            def kind(i): return 'both' if i in o and i in want else 'oldest only' if i in o else 'wanted only' if i in want else 'neither'
            kinds[kind(t[tag])] += 1
            for i in range(5): chance[kind(i)] += 0.2
        print(f"  {tag}: " + ", ".join(f"{k} {v / len(T):.0%} (chance {chance[k] / len(T):.0%})" for k, v in kinds.items()))
