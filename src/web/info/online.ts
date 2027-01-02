/** The screens around an online game: joining, who is at the table, and what is wrong with the connection. */
import './info.css';
import { linkTo } from '../core/net.ts';
import type { BotKind, HostSession, Refusal, Session, SessionState } from '../core/session.ts';
import { escapeHtml, SEAT_COLOURS } from '../core/text.ts';
import { showHelp } from './help.ts';

const swatch = (seat: number) => `<span class="swatch" style="background:${SEAT_COLOURS[seat]}"></span>`;

const REFUSALS: Record<Refusal, string> = {
  version: 'You and the host have different versions of the game. Reload the page on both devices, then try again.',
  full: 'This game is full: four players are the most.',
  started: 'This game has started without you. If you were in it, join with the same name as before.',
  elsewhere: 'You joined this game in another tab or window, so this one has stopped.',
  removed: 'The host has removed you from this game.',
};

function troubleText({ trouble }: SessionState, isHost: boolean): string {
  if (trouble === 'blocked') {
    return `${isHost ? 'Someone tried to join, but your' : 'Your'} networks do not allow a direct connection. Try another network on one side, such as phone data instead of Wi-Fi, or without a VPN.`;
  }
  if (trouble === 'relays') return 'The services that introduce players cannot be reached. Check your internet connection, then try again.';
  if (trouble === 'link') return isHost ? 'Someone tried to join with a damaged link.' : 'This invite link is damaged. Ask for it again.';
  return '';
}

/** Asks a guest for a name. */
export function showJoin(el: HTMLElement, name: string, join: (name: string) => void, cancel: () => void): void {
  el.innerHTML = `<main class="setup">
    <h1>Airtight</h1>
    <p class="dim">You are invited to a game.</p>
    <form class="box">
      <p><label>Your name <input name="name" value="${escapeHtml(name)}" maxlength="16" required autocomplete="nickname"></label></p>
      <p><button type="submit" class="primary">Join</button> <button type="button" data-cancel>Not now</button></p>
      <p class="dim">Players connect directly to each other, so they can see each other's internet address.</p>
    </form>
  </main>`;
  const input = el.querySelector<HTMLInputElement>('input')!;
  input.focus();
  el.querySelector('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value.trim()) join(input.value.trim());
  });
  el.querySelector<HTMLElement>('[data-cancel]')!.onclick = cancel;
}

/** Everything before the first game starts. `host` is the same session, if this device has it. Returns the cleanup. */
export function mountLobby(el: HTMLElement, session: Session, host: HostSession | null, retry: () => void, leave: () => void): () => void {
  const link = linkTo(location.href, session.code);
  let copied = false;
  /** A guest who waits long should hear why. */
  let slow = false;
  const timer = setTimeout(() => { slow = true; render(); }, 15_000);

  function render(): void {
    const s = session.state();
    const full = s.seats.length >= 4;
    const trouble = troubleText(s, host !== null);
    const waiting = s.phase === 'refused' ? `<p role="alert">${REFUSALS[s.refusal!] ?? REFUSALS.version}</p>`
      : s.phase === 'connecting' ? `<p role="status">Looking for the host…</p>${slow ? '<p class="dim">This takes a few seconds as a rule. The host has to keep their page open.</p>' : ''}`
        : host ? '' : `<p role="status">${s.connected ? `Waiting for ${escapeHtml(s.seats[0]!.name)} to start the game.` : 'The host is gone. Waiting for them to come back.'}</p>`;
    el.innerHTML = `<main class="setup">
      <h1>Airtight</h1>
      ${host ? `<section class="box"><h2>Invite friends</h2>
        <p>Send them this link. Keep this page open: the game runs here.</p>
        <p class="invite"><input readonly value="${escapeHtml(link)}" aria-label="Invite link">
          <button type="button" data-do="copy" class="${s.seats.length < 2 ? 'primary' : ''}">${copied ? 'Copied' : 'Copy'}</button>
          ${'share' in navigator ? '<button type="button" data-do="share">Share</button>' : ''}</p>
      </section>` : ''}
      <section class="box">
        ${s.seats.length ? `<h2>Players</h2><div class="seats">${s.seats.map((seat, i) => `<div class="seat">${swatch(i)}
          <span class="name">${escapeHtml(seat.name)}${i === s.seat ? ' <span class="dim">(you)</span>' : ''}</span>
          <span class="dim">${i === 0 ? 'host' : seat.kind === 'human' ? 'joined' : seat.kind}</span>
          ${host && i > 0 ? `<button type="button" data-remove="${i}" title="Remove ${escapeHtml(seat.name)}" aria-label="Remove ${escapeHtml(seat.name)}">✕</button>` : ''}</div>`).join('')}</div>` : ''}
        ${waiting}
        ${trouble ? `<p role="alert">${trouble}</p>` : ''}
        ${host ? `<p>Add a bot: ${(['easy', 'normal', 'hard'] as const).map((kind) =>
          `<button type="button" data-bot="${kind}" ${full ? 'disabled' : ''}>${kind[0]!.toUpperCase()}${kind.slice(1)}</button>`).join(' ')}</p>` : ''}
        <p>${host ? `<button type="button" data-do="start" class="${s.seats.length > 1 ? 'primary' : ''}" ${s.seats.length > 1 ? '' : 'disabled'}>Start</button>` : ''}
          ${trouble || (!host && slow && !s.connected && s.phase !== 'refused') ? '<button type="button" data-do="retry">Try again</button>' : ''}
          ${s.phase === 'refused' ? '<button type="button" data-do="retry">Reload</button>' : ''}
          <button type="button" data-do="help">How to play</button>
          <button type="button" data-do="leave">${host ? 'Cancel' : 'Leave'}</button>
          ${host && s.seats.length < 2 ? '<span class="dim">Waiting for someone to join…</span>' : ''}</p>
      </section></main>`;
  }

  async function copy(): Promise<void> {
    const input = el.querySelector<HTMLInputElement>('.invite input')!;
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
      render();
    } catch {
      input.select();
    }
  }

  function click(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!button || button.closest('dialog')) return;
    const what = button.dataset.do;
    if (button.dataset.bot) host?.addBot(button.dataset.bot as BotKind);
    else if (button.dataset.remove) host?.remove(Number(button.dataset.remove));
    else if (what === 'copy') void copy();
    else if (what === 'share') navigator.share({ title: 'Airtight', text: 'Play Airtight with me', url: link }).catch(() => {});
    else if (what === 'start') host?.start();
    else if (what === 'retry') retry();
    // The dialog goes outside what gets redrawn when someone joins.
    else if (what === 'help') showHelp(el.parentElement!);
    else if (what === 'leave') leave();
  }

  el.addEventListener('click', click);
  const off = session.subscribe(render);
  render();
  return () => {
    off();
    clearTimeout(timer);
    el.removeEventListener('click', click);
    el.innerHTML = '';
  };
}

/** During a game: says who is missing; empty while all is well. Returns the cleanup. */
export function mountNotice(el: HTMLElement, session: Session, isHost: boolean, retry: () => void): () => void {
  function render(): void {
    const s = session.state();
    const away = s.seats.filter((seat) => !seat.here).map((seat) => `<b>${escapeHtml(seat.name)}</b>`);
    const text = !s.connected ? 'Connection to the host lost. The game goes on when it is back.'
      : away.length ? `${away.join(' and ')} ${away.length > 1 ? 'are' : 'is'} not connected. ${isHost ? 'They can come back with the same invite link.' : 'The game waits when it is their turn.'}` : '';
    const trouble = text ? troubleText(s, isHost) : '';
    el.hidden = !text;
    el.innerHTML = text && `<span>${text} ${trouble}</span>
      ${isHost ? '<button data-do="copy">Copy invite link</button>' : ''}
      ${isHost || !s.connected ? '<button data-do="retry">Try again</button>' : ''}`;
  }
  function click(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (button?.dataset.do === 'retry') retry();
    else if (button?.dataset.do === 'copy') {
      const link = linkTo(location.href, session.code);
      navigator.clipboard.writeText(link).then(() => { button.textContent = 'Copied'; }, () => prompt('Invite link', link));
    }
  }
  el.addEventListener('click', click);
  const off = session.subscribe(render);
  render();
  return () => {
    off();
    el.removeEventListener('click', click);
  };
}
