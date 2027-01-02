import './style.css';
import { createGame, type SavedGame } from './core/game.ts';
import { codeFrom, newCode } from './core/net.ts';
import { createSelection } from './core/selection.ts';
import { guestSession, hostSession, type HostSession, type Session } from './core/session.ts';
import { clearSaved, loadSaved, myName, myToken, seatedIn, setHosting, setMyName, setSeatedIn, store, takeHosting } from './core/storage.ts';
import { connectTrystero } from './core/trystero.ts';
import type { Game, Setup } from './core/types.ts';
import type { UI } from './core/ui.ts';
import { createWorkerRunner } from './core/worker-runner.ts';
import { mountFx } from './fx/index.ts';
import { showStars } from './fx/stars.ts';
import { mountBoard } from './board/index.ts';
import { mountPlay } from './play/index.ts';
import { mountInfo } from './info/index.ts';
import { mountLobby, mountNotice, showJoin } from './info/online.ts';
import { showSetup } from './info/setup.ts';

const root = document.querySelector<HTMLElement>('#app')!;
/** Slow enough to follow a bot's room to its station. */
const BOT_DELAY = 1100;
showStars();

function menu(): void {
  const code = codeFrom(location.hash);
  if (code) {
    invited(code);
    return;
  }
  const saved = loadSaved();
  const hosting = takeHosting();
  if (hosting) {
    host(hosting, saved?.online?.code === hosting ? saved : undefined);
    return;
  }
  showSetup(root, saved, {
    start: (setup) => start(setup),
    resume: (saved) => (saved.online ? host(saved.online.code, saved) : start(saved.setup, saved)),
    online: () => host(newCode()),
  });
}

/** Shows a game until the returned cleanup is called. */
function table(game: Game, quit: () => void, session?: { session: Session; host: HostSession | null; retry: () => void }): () => void {
  root.innerHTML = '<div id="net" role="status" hidden></div><div id="table"><div id="play"></div><div id="board"></div><div id="info"></div></div>';
  // A button left focused by the mouse would take Enter and space away from the game's shortcuts. Keys click with detail 0.
  root.querySelector('#table')!.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('button,[role=button]');
    if (event instanceof MouseEvent && event.detail > 0 && button && !button.closest('dialog')) button.blur();
  }, true);
  const selection = createSelection();
  const ui: UI = {
    game, selection, quit,
    ...(session && { online: { again: session.host && (() => session.host!.start()) } }),
  };
  const cleanups: (() => void)[] = [];
  // Subscribes before anything redraws, and once more after all of it has.
  const fx = mountFx(root, ui);
  // What is held belongs to one turn.
  let turn = '';
  cleanups.push(game.subscribe(() => {
    const { actor, view, waiting } = game.snapshot();
    const now = `${actor}/${view.round}/${view.phase}/${waiting}`;
    // A station someone chose to look at stays up while others play, and gives way when a person here has to act.
    const back = waiting === 'bot' || waiting === 'remote' || waiting === 'over' ? {} : { station: null };
    if (now !== turn) selection.set({ held: null, orientation: 0, ...back });
    turn = now;
  }));
  const part = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  if (session) cleanups.push(mountNotice(part('net'), session.session, session.host !== null, session.retry));
  cleanups.push(mountPlay(part('play'), ui), mountBoard(part('board'), ui), mountInfo(part('info'), ui));
  cleanups.push(fx());
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

/** A game on this device alone. */
function start(setup: Setup, saved?: SavedGame): void {
  const runner = createWorkerRunner();
  let game: Game;
  try {
    game = createGame(setup, { bot: runner.run, botDelay: BOT_DELAY, save: store, actions: saved?.actions });
  } catch {
    runner.close();
    clearSaved();
    menu();
    return;
  }
  const close = table(game, () => {
    close();
    game.dispose();
    runner.close();
    menu();
  });
}

function host(code: string, saved?: SavedGame): void {
  const runner = createWorkerRunner();
  let session: HostSession;
  try {
    session = hostSession({
      connect: connectTrystero, version: RULES_VERSION, code, name: myName() || 'Host', bot: runner.run, botDelay: BOT_DELAY, save: store, saved,
    });
  } catch {
    runner.close();
    clearSaved();
    menu();
    return;
  }
  run(session, session);
}

function invited(code: string): void {
  const saved = loadSaved();
  // The host's own link, opened by the host.
  if (saved?.online?.code === code) {
    forgetInvite();
    host(code, saved);
    return;
  }
  const join = (name: string) => {
    setMyName(name);
    setSeatedIn(code);
    run(guestSession({ connect: connectTrystero, version: RULES_VERSION, code, name, token: myToken() }), null);
  };
  // After a reload, straight back to the seat.
  if (seatedIn() === code && myName()) join(myName());
  else showJoin(root, myName(), join, () => { forgetInvite(); menu(); });
}

/** So that a reload shows the start screen. */
function forgetInvite(): void {
  history.replaceState(null, '', location.pathname + location.search);
  setSeatedIn(null);
}

/**
 * Shows the lobby, then every game of an online session. It ends with a reload, because a page can connect only once: the
 * start screen follows, or after `retry` the same session.
 */
function run(session: Session, asHost: HostSession | null): void {
  let close = () => {};
  let showing: Game | 'lobby' | null = null;
  const reload = () => {
    close();
    // Telling the others must not keep anyone here.
    void Promise.race([session.leave(), new Promise((done) => { setTimeout(done, 500); })]).then(() => location.reload());
  };
  const retry = () => {
    if (asHost) setHosting(session.code);
    reload();
  };
  const leave = () => {
    forgetInvite();
    reload();
  };
  const update = () => {
    const { game } = session.state();
    const next = game ?? 'lobby';
    if (next === showing) return;
    showing = next;
    close();
    close = next === 'lobby' ? mountLobby(root, session, asHost, retry, leave) : table(next, leave, { session, host: asHost, retry });
  };
  session.subscribe(update);
  update();
}

// An invite pasted into a tab that already shows the game.
window.addEventListener('hashchange', () => { if (codeFrom(location.hash)) location.reload(); });

menu();
