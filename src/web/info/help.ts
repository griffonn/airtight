/** Modal dialogs and the "How to play" text (plain words for docs/rules/v1.md). */
import { defaultConfig } from '../../engine/config.ts';
import { CONTRACT_TEXT, TYPE_NAMES } from '../core/text.ts';
import type { Icons, ModuleType } from '../../engine/types.ts';
import {
  blockedMark, bountyMark, coinMark, contractMark, demandMark, neighbourMark, sealIcon, tomatoMark, tubeMark,
  typeLabel,
} from '../marks/index.ts';

/** A modal dialog inside `parent`, removed when closed. Elements with data-close close it. */
export function openDialog(parent: HTMLElement, html: string): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = 'info-dialog';
  dialog.innerHTML = html;
  // Keys pressed here must not reach the game's shortcuts.
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());
  parent.append(dialog);
  dialog.showModal();
  return dialog;
}

const c = defaultConfig(2, []);
const types = [0, 1, 2, 3, 4] as const;
const [quarters, garden, tank, engine, reactor] = types.map((t) => `${sealIcon(t, { hidden: true })} <b>${TYPE_NAMES[t]}:</b>`);

/** One legend row: the marks, then what they mean. */
const row = (marks: string, text: string) => `<dt>${marks}</dt><dd>${text}</dd>`;
/** Neighbour marks of one kind, beside an example type. */
const neighbours = (by: Icons['by'], points: readonly number[], type: ModuleType) =>
  points.map((p) => neighbourMark({ by, points: p, types: [type] })).join(' ');

function legend(): string {
  return `<h3>Marks</h3>
    <p class="legend-types">${types.map((t) => typeLabel(t, { size: 20 })).join(' ')}</p>
    <dl class="legend">
      ${row(types.map((t) => sealIcon(t, { size: 20 })).join(' '), 'Sealing bonuses, in the order of the types above: what a room gives for being airtight.')}
      ${row(neighbours('link', [1, 2, 3], 2), 'Linked: points for each room of the shown types joined by hatches, directly or through corridors and the hub.')}
      ${row(neighbours('touch', [1, 2, 3], 1), 'Shares a wall: points for each room of the shown types sharing a wall.')}
      ${row(neighbours('touch', [-1, -2], 3), 'Shares a wall: points lost for each room of the shown types sharing a wall.')}
      ${row(blockedMark({ size: 20 }), 'Blocked hatch: lose 1 point for each.')}
      ${row(bountyMark({ size: 20 }), 'Bounty: coins for buying a room that has been left on the shelf.')}
      ${row(demandMark({ size: 20 }), 'Demand: end-game points for having the most rooms of a demanded type.')}
      ${row(contractMark({ size: 20 }), 'Contract: points for completing a public goal.')}
      ${row(coinMark({ size: 20 }), 'Coins.')}
      ${row(tomatoMark({ size: 20 }), 'Tomatoes, 1 point each.')}
      ${row(tubeMark({ size: 20 }), 'Corridor.')}
    </dl>`;
}

export function showHelp(parent: HTMLElement): void {
  const dialog = openDialog(parent, `
    <h2>How to play</h2>
    <p>2–4 players each build a space station out of rooms, starting from a hub. Most points at the end wins; ties are shared.</p>

    <h3>A round</h3>
    <ol>
      <li><b>Refill:</b> empty shelf slots are filled from the deck (the shelf holds 5 rooms). When the deck runs out, that is the last round.</li>
      <li><b>Price tags:</b> everyone secretly puts the tags 1–5 on the five shelf slots, one each. Then all are revealed.</li>
      <li><b>Turns:</b> one each. Fewest rooms goes first; of equals, whoever went later last round. (Round 1 goes clockwise from a random player.)</li>
      <li><b>End of round:</b> each airtight garden grows a tomato, and every unsold room gets one older.</li>
    </ol>

    <h3>Your turn</h3>
    <p>Do one of these: <b>buy a room</b> and place it at once, <b>buy a corridor</b> for ${c.tubeCost} coins and place it, or <b>scavenge</b> for +${c.scavengeCoins} coins. Then end your turn.</p>
    <p><b>Corridors</b> connect rooms. You can buy at most one per turn. Free corridors take no action: place any number of them before or after your action. A free corridor is used first.</p>

    <h3>What a room costs</h3>
    <p>You pay the <b>highest tag another player</b> put on it (to that player; tie: the one next clockwise from you),
    plus <b>your own tag</b> (to the bank). The bank gives you a ${bountyMark({ hidden: true })} <b>bounty</b> of ${c.bountyPerRound} coin per round the room has waited on the shelf.
    So tag high what others want, and low what you want yourself.</p>

    <h3>Placing</h3>
    <ul>
      <li>Rotate and flip freely. No overlapping. At least one hatch must meet a hatch of your station.</li>
      <li>A hatch facing a wall is ${blockedMark({ hidden: true })} <b>blocked</b> (−1 point). A hatch facing empty space is open and costs nothing.</li>
      <li>An engine's <b>exhaust</b>: the cells right behind it stay empty for good.</li>
    </ul>

    <h3>Airtight rooms</h3>
    <p>A room is <b>airtight</b> when all its hatches meet hatches. It then pays a bonus once:</p>
    <ul>
      <li>${quarters} at game end, 2 points per room you walk through to reach the hub (max 6).</li>
      <li>${garden} a tomato now, one more at the end of each round, up to hatches + 1. Each tomato is 1 point.</li>
      <li>${tank} 1 free corridor.</li>
      <li>${engine} ${c.engineCoinsPerExhaustCell} coins per exhaust cell.</li>
      <li>${reactor} one extra action this turn (you may skip it).</li>
    </ul>

    <h3>${contractMark({ hidden: true })} Contracts</h3>
    <p>Three are in play each game. First to complete one scores ${c.contractFirst}, later players ${c.contractLater}. Never lost.</p>
    <ul>${CONTRACT_TEXT.map((k) => `<li><b>${k.name}:</b> ${k.text}</li>`).join('')}</ul>

    <h3>Final score</h3>
    <ul>
      <li>Printed points of all your rooms, airtight or not.</li>
      <li>Neighbour icons: the room with the icon scores once for each other room of the named types that it is <b>linked</b> to
        (hatch to hatch, directly or through corridors and the hub, not through another room) or <b>touches</b> (shares a cell edge), as the icon says.</li>
      <li>−1 per blocked hatch (rooms, corridors and hub).</li>
      <li>Airtight quarters, tomatoes and contracts as above.</li>
      <li>${demandMark({ hidden: true })} Demand: two room types are in demand. For each, everyone tied for the most rooms of it (at least one) scores ${c.demandPoints}.</li>
      <li>1 point per ${c.coinsPerPoint} coins.</li>
    </ul>
    ${legend()}
    <p class="actions"><button class="primary" data-close>Close</button></p>`);
  dialog.scrollTop = 0;
}
