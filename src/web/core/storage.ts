import type { SavedGame } from './game.ts';
import { newToken } from './net.ts';

const KEY = 'airtight.save.v1';

export function loadSaved(): SavedGame | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedGame | null;
  } catch {
    return null;
  }
}
export function store(saved: SavedGame): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Playing without saving is better than not playing.
  }
}
export const clearSaved = () => localStorage.removeItem(KEY);

/** Small things remembered for online games; without storage they last as long as the page. */
const memory = new Map<string, string>();
function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? '';
  } catch {
    return memory.get(key) ?? '';
  }
}
function write(key: string, value: string): void {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // Kept in memory.
  }
}

export const myName = () => read('airtight.name');
export const setMyName = (name: string) => write('airtight.name', name);
const HOSTING = 'airtight.hosting';
/** Before a reload: this tab goes on hosting the online game with this code. */
export function setHosting(code: string): void {
  try {
    sessionStorage.setItem(HOSTING, code);
  } catch {
    // The start screen offers the saved game.
  }
}
/** The code set before the reload, once. */
export function takeHosting(): string | null {
  try {
    const code = sessionStorage.getItem(HOSTING);
    sessionStorage.removeItem(HOSTING);
    return code;
  } catch {
    return null;
  }
}
/** The code of the online game this device is a guest in. */
export const seatedIn = () => read('airtight.seated');
export const setSeatedIn = (code: string | null) => write('airtight.seated', code ?? '');
export function myToken(): string {
  const token = read('airtight.token') || newToken();
  write('airtight.token', token);
  return token;
}
