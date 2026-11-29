// Onscreen-Nummernpad: Einstellung (localStorage) + Event-Verteiler.

export interface NumPadSettings {
  enabled: boolean;
}

const KEY = 'cncjs-pro.numpad.v1';
export const NUMPAD_EVENT = 'cncjs-pro-numpad';

export function loadNumPad(): NumPadSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<NumPadSettings>;
    return { enabled: raw.enabled !== false };
  } catch {
    return { enabled: true };
  }
}

export function saveNumPad(s: NumPadSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* ignorieren */ }
  window.dispatchEvent(new CustomEvent(NUMPAD_EVENT));
}

export function subscribeNumPad(cb: (s: NumPadSettings) => void): () => void {
  const h = () => cb(loadNumPad());
  window.addEventListener(NUMPAD_EVENT, h);
  return () => window.removeEventListener(NUMPAD_EVENT, h);
}

/** Manuell ein Zahleneingabefeld für das Nummernpad anmelden
 *  (für Felder, die per autoFocus beim Render fokussiert werden). */
export function dispatchNumPadFocus(input: HTMLInputElement | HTMLElement): void {
  input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
}
