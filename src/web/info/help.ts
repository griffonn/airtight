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
/** An airtight bonus: its mark, the type and what it pays. */
const bonus = (type: ModuleType, text: string) =>
  `<li>${sealIcon(type, { size: 20, hidden: true })}<span><b>${TYPE_NAMES[type]}</b> ${text}</span></li>`;
const block = (title: string, body: string, wide = false) =>
  `<section class="block${wide ? ' wide' : ''}"><h3>${title}</h3>${body}</section>`;

/** One legend row: the marks, then what they mean. */
const row = (marks: string, text: string) => `<dt>${marks}</dt><dd>${text}</dd>`;
/** Neighbour marks of one kind, beside an example type. */
const neighbours = (by: Icons['by'], points: readonly number[], type: ModuleType) =>
  points.map((p) => neighbourMark({ by, points: p, types: [type] })).join(' ');

function legend(): string {
  return `<p class="legend-types">${types.map((t) => typeLabel(t, { size: 20 })).join(' ')}</p>
    <dl class="legend">
      ${row(types.map((t) => sealIcon(t, { size: 20 })).join(' '), 'Airtight bonuses, one per type.')}
      ${row(neighbours('link', [1, 2, 3], 2), 'Points for each <b>linked</b> room of these types.')}
      ${row(neighbours('touch', [1, 2, 3], 1), 'Points for each room of these types <b>sharing a wall</b>.')}
      ${row(neighbours('touch', [-1, -2], 3), 'Points lost for each such room sharing a wall.')}
      ${row(blockedMark({ size: 20 }), 'Blocked hatch: −1 point.')}
      ${row(bountyMark({ size: 20 }), 'Bounty for buying a room left on the shelf.')}
      ${row(demandMark({ size: 20 }), 'In demand.')}
      ${row(contractMark({ size: 20 }), 'Contract.')}
      ${row(coinMark({ size: 20 }), 'Coins.')}
      ${row(tomatoMark({ size: 20 }), 'Tomatoes, 1 point each.')}
      ${row(tubeMark({ size: 20 }), 'Corridor.')}
    </dl>`;
}

export function showHelp(parent: HTMLElement): void {
  const dialog = openDialog(parent, `
    <header><h2>How to play</h2><button class="icon" data-close title="Close" aria-label="Close">✕</button></header>
    <p class="lead">Build the best station out from your hub. Most points wins; ties are shared. 2–4 players.</p>
    <div class="blocks">
      ${block('↻ A round', `<ol>
        <li><b>Refill</b> the shelf to 5 rooms. Deck empty: last round.</li>
        <li><b>Price tags:</b> everyone secretly puts 1–5 on the five rooms, one each. Then all are shown.</li>
        <li><b>One turn each</b>, fewest rooms first; of equals, whoever went later last round. (Round 1: clockwise from a random player.)</li>
        <li><b>End:</b> each airtight garden grows a tomato; unsold rooms gain 1 bounty.</li>
      </ol>`)}
      ${block('▶ Your turn', `<p>Do <b>one</b>, then end your turn:</p><ul>
        <li><b>Buy a room</b> and place it.</li>
        <li><b>Buy a corridor</b> (${coinMark({ hidden: true })} ${c.tubeCost}) and place it. Never more than one bought per turn.</li>
        <li><b>Scavenge:</b> +${c.scavengeCoins} coins.</li>
      </ul><p>${tubeMark({ hidden: true })} <b>Free corridors</b> take no action: place any number, before or after. They are used first.</p>`)}
      ${block(`${coinMark({ hidden: true })} The price`, `<p class="sum"><span><b>Highest rival tag</b>to that player</span><i>+</i><span><b>Your own tag</b>to the bank</span><i>−</i><span><b>${
        bountyMark({ hidden: true })} Bounty</b>${c.bountyPerRound} per round it waited</span></p>
        <p>Tag high what others want, low what you want. Rivals tied on the highest tag: the next one clockwise from you is paid. A big bounty can earn you money. Coins a placement earns come too late to pay for it.</p>`, true)}
      ${block('⬚ Placing', `<ul>
        <li>Rotate and flip freely; no overlaps.</li>
        <li>At least one hatch must meet a hatch of your station.</li>
        <li>${blockedMark({ hidden: true })} A hatch facing a wall is <b>blocked</b>: −1. Facing empty space costs nothing.</li>
        <li>Nothing may ever stand right behind an engine’s <b>exhaust</b>.</li>
      </ul>`)}
      ${block('✓ Airtight', `<p>All of a room’s hatches meet hatches: it pays once.</p><ul class="bonuses">
        ${bonus(0, 'At game end, 2 points per room you walk through to the hub (max 6). Shortest way in rooms; corridors don’t count.')}
        ${bonus(1, 'A tomato now and one more at the end of each round, up to hatches + 1. 1 point each.')}
        ${bonus(2, '1 free corridor.')}
        ${bonus(3, `${c.engineCoinsPerExhaustCell} coins per exhaust cell.`)}
        ${bonus(4, 'One extra action this turn (you may skip it).')}
      </ul>`)}
      ${block(`${contractMark({ hidden: true })} Contracts`, `<p>3 of these each game. First to do one: <b>+${c.contractFirst}</b>; later players: <b>+${c.contractLater}</b>. Never lost.</p>
        <ul>${CONTRACT_TEXT.map((k) => `<li><b>${k.name}:</b> ${k.text}</li>`).join('')}</ul>`)}
      ${block('★ Final score', `<ul>
        <li>Printed points of all your rooms.</li>
        <li>Neighbour icons: the room with the icon scores once per other room of those types it is <b>linked</b> to (hatch to hatch, also through corridors and the hub, not through a room) or <b>touches</b> (shares a wall).</li>
        <li>−1 per blocked hatch, corridors and hub too.</li>
        <li>Quarters, tomatoes and contracts.</li>
        <li>${demandMark({ hidden: true })} 2 types are in demand. For each, whoever has the most such rooms (at least 1; ties all) gets +${c.demandPoints}.</li>
        <li>1 point per ${c.coinsPerPoint} coins.</li>
      </ul>`)}
      ${block('Marks', legend())}
    </div>
    <p class="actions"><button class="primary" data-close>Close</button></p>`);
  dialog.classList.add('help');
  dialog.scrollTop = 0;
}
