import type { Mount } from '../core/ui.ts';
export const mountBoard: Mount = (el) => { el.textContent = 'board'; return () => {}; };
