/** The strip beside (or under) the board: prices of what is held, and what others did meanwhile. */
import type { Config } from '../../engine/types.ts';
import { newsStart } from '../core/news.ts';
import { escapeHtml, SEAT_COLOURS, TYPE_NAMES } from '../core/text.ts';
import { bountyMark, coinMark, contractMark, tubeMark, typeIcon } from '../marks/index.ts';
import type { LogEntry, Price, Snapshot } from '../core/types.ts';

export const dot = (seat: number) => `<i class="dot" style="background:${SEAT_COLOURS[seat]}"></i>`;

/** A small figure; the title says it in words. */
export const chip = (html: string, title: string, cls = '') =>
  `<span class="bchip ${cls}" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}" role="img">${html}</span>`;

const coins = () => coinMark({ hidden: true, size: 13 });
const tube = () => tubeMark({ hidden: true, size: 13 });

/** What a room costs, and who gets it. */
export function roomPrice(p: Price, snap: Snapshot): string {
  return [
    chip(`${coins()} <b>${p.net}</b>`, `Price: ${p.net} coins`),
    chip(`${dot(p.owner)} ${p.rival}`, `${p.rival} to ${snap.setup.seats[p.owner]!.name}`),
    chip(`bank ${p.own}`, `${p.own} to the bank`, 'dim'),
    p.bounty ? chip(`${bountyMark({ hidden: true, size: 13 })} −${p.bounty}`, `${p.bounty} bounty off`, 'good') : '',
  ].join('');
}

export function corridorPrice(free: boolean, config: Config): string {
  if (free) return chip(`${tube()} free`, 'Uses a free corridor', 'good');
  return chip(`${coins()} <b>${config.tubeCost}</b>`, `Costs ${config.tubeCost} coins`)
    + (config.tubeTakesAction ? chip('1 action', 'Takes your action', 'dim') : '');
}

function newsRow(e: LogEntry, snap: Snapshot): string {
  const { config, viewer, setup } = snap;
  const seat = e.seat!;
  const room = (name: string) => {
    const def = config.modules.find((m) => m.name === name);
    return `${def ? typeIcon(def.type, { hidden: true, size: 13 }) : ''}<span class="what">${escapeHtml(name)}</span>`;
  };
  const built = new RegExp(`^built (.*) \\((?:${TYPE_NAMES.join('|')})\\):`).exec(e.text)?.[1];
  const sealed = /^sealed (.*) airtight$/.exec(e.text)?.[1];
  const corridor = /^placed a corridor: (\S+)/.exec(e.text)?.[1];
  const contract = /^completed a contract: \+(\d+)/.exec(e.text)?.[1];
  const scavenged = /^scavenged (\d+)/.exec(e.text)?.[1];
  let body: string;
  if (built !== undefined) body = room(built);
  else if (sealed !== undefined) body = `<b class="good">✔</b>${room(sealed)}`;
  else if (corridor) body = `${tube()}<span class="what">${corridor[0]!.toUpperCase()}${corridor.slice(1)}</span>`;
  else if (contract) body = `${contractMark({ hidden: true, size: 13 })}<span class="what">Contract</span><b>+${contract}</b>`;
  else if (scavenged) body = `${coins()}<span class="what">Scavenged +${scavenged}</span>`;
  else body = `<span class="what">${escapeHtml(e.text)}</span>`;

  const paid = e.paid?.to === viewer ? e.paid.coins : 0;
  const to = viewer === snap.you ? 'you' : setup.seats[viewer]!.name;
  const words = escapeHtml(`${setup.seats[seat]!.name} ${e.text}${paid ? ` (+${paid} coins to ${to})` : ''}`);
  return `<li><button data-seat="${seat}" title="${words}" aria-label="${words}. Show their station">${dot(seat)}${body}${
    paid ? `<b class="pay">+${paid} ${coins()}</b>` : ''}</button></li>`;
}

/** What others did since the viewer's last turn, oldest first. */
export function newsHtml(snap: Snapshot): string {
  const { log, viewer, waiting, setup } = snap;
  if (waiting === 'over' || !setup.seats.some((s) => s.kind === 'human')) return '';
  const news = log.slice(newsStart(log, viewer, waiting === 'turn')).filter((e) => e.seat !== null && e.seat !== viewer);
  if (!news.length) return '';
  const whose = viewer !== snap.you && setup.seats.filter((s) => s.kind === 'human').length > 1
    ? `${escapeHtml(setup.seats[viewer]!.name)}'s` : 'your';
  return `<div class="news"><span class="label">Since ${whose} last turn</span><ol>${news.map((e) => newsRow(e, snap)).join('')}</ol></div>`;
}
