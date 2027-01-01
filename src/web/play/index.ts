import type { Mount } from '../core/ui.ts';
export const mountPlay: Mount = (el) => { el.textContent = 'shelf'; return () => {}; };
