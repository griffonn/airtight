import type { Mount } from '../core/ui.ts';
export const mountInfo: Mount = (el) => { el.textContent = 'info'; return () => {}; };
