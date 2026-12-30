/** Totals of the rare-rule events recorded by the reference model over many games. */
export const RARE_EVENTS = [
  'contract 0 completed',
  'contract 1 completed',
  'contract 2 completed',
  'contract 3 completed',
  'contract 4 completed',
  'contract completed second',
  'second reactor in a turn',
  'reactor sealed by a tube',
  'free tube used',
  'old debt paid on sealing',
  'debts to different players paid at once',
  'unaffordable debt makes a placement illegal',
  'purchase with a net gain',
  'purchase for exactly nothing',
  'a purchase is affordable only thanks to its bounty',
  'debt of 10 or more',
  'bought at age 3+',
  'bought at age 6+',
  'tie for owner',
  'game ends because nobody bought',
  'game ends on last round',
  'partial last shelf',
  'span limit rejects a placement',
] as const;

export class Coverage {
  readonly total: Record<string, number> = {};
  readonly games: Record<string, number> = {};

  add(events: Readonly<Record<string, number>>): void {
    for (const [name, n] of Object.entries(events)) {
      this.total[name] = (this.total[name] ?? 0) + n;
      this.games[name] = (this.games[name] ?? 0) + 1;
    }
  }

  report(title: string): string {
    const rows = RARE_EVENTS.map((e) => `  ${e}: ${this.total[e] ?? 0} times in ${this.games[e] ?? 0} games`);
    return `${title}\n${rows.join('\n')}`;
  }
}
