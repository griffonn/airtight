import './style.css';
import { createGame, type SavedGame } from './core/game.ts';
import { createSelection } from './core/selection.ts';
import { clearSaved, loadSaved, store } from './core/storage.ts';
import type { Setup } from './core/types.ts';
import type { UI } from './core/ui.ts';
import { createWorkerRunner } from './core/worker-runner.ts';
import { mountBoard } from './board/index.ts';
import { mountPlay } from './play/index.ts';
import { mountInfo } from './info/index.ts';
import { showSetup } from './info/setup.ts';

const root = document.querySelector<HTMLElement>('#app')!;

function menu(): void {
  showSetup(root, loadSaved(), (setup) => start(setup), (saved) => start(saved.setup, saved));
}

function start(setup: Setup, saved?: SavedGame): void {
  const runner = createWorkerRunner();
  let game;
  try {
    game = createGame(setup, { bot: runner.run, save: store, actions: saved?.actions });
  } catch {
    runner.close();
    clearSaved();
    menu();
    return;
  }
  root.innerHTML = '<div id="table"><div id="play"></div><div id="board"></div><div id="info"></div></div>';
  const selection = createSelection();
  const cleanups: (() => void)[] = [];
  const ui: UI = {
    game,
    selection,
    quit() {
      for (const cleanup of cleanups) cleanup();
      game.dispose();
      runner.close();
      menu();
    },
  };
  // What is held belongs to one turn.
  let turn = '';
  cleanups.push(game.subscribe(() => {
    const { actor, view, waiting } = game.snapshot();
    const now = `${actor}/${view.round}/${view.phase}/${waiting}`;
    // A station someone chose to look at stays up while the bots play, and gives way when a person has to act.
    const back = waiting === 'bot' || waiting === 'remote' || waiting === 'over' ? {} : { station: null };
    if (now !== turn) selection.set({ held: null, orientation: 0, ...back });
    turn = now;
  }));
  const part = (id: string) => root.querySelector<HTMLElement>(`#${id}`)!;
  cleanups.push(mountPlay(part('play'), ui), mountBoard(part('board'), ui), mountInfo(part('info'), ui));
}

menu();
