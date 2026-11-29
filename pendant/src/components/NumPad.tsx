import { useEffect, useRef, useState } from 'react';
import { loadNumPad, subscribeNumPad } from '../lib/numpad';

// Globales Onscreen-Nummernpad: erscheint, wenn ein <input type="number">
// den Fokus bekommt (DRO überschreiben, CAM-Formular, Antasten, Einstellungen).
// Schreibt gültige Zahlenwerte direkt in das Feld; Zwischenzustände wie "1."
// oder "-" hält das Pad-Display fest. Deaktivierbar in den Einstellungen (Tab Info).

const validValue = (s: string): boolean => /^-?\d*\.?\d+$/.test(s) && s !== '-';

function writeValue(input: HTMLInputElement, v: string): void {
  // Text-Modus während der Pad-Session: Zwischenwerte ("7.") bleiben erhalten.
  if (input.type === 'number') {
    input.dataset.numpad = '1';
    input.type = 'text';
    input.setAttribute('inputmode', 'decimal');
  }
  const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  desc?.set?.call(input, v);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function keepTextType(input: HTMLInputElement): void {
  if (input.type === 'number') {
    input.dataset.numpad = '1';
    input.type = 'text';
    input.setAttribute('inputmode', 'decimal');
  }
}

function restoreType(input: HTMLInputElement): void {
  if (input.dataset.numpad === '1') {
    input.type = 'number';
    delete input.dataset.numpad;
  }
}

export default function NumPad() {
  const [enabled, setEnabled] = useState<boolean>(() => loadNumPad().enabled);
  const [target, setTarget] = useState<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState<string>('');
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Platzierung neben dem fokussierten Eingabefeld (ohne Softkeyzeilen zu
  // überdecken, sofern der Platz reicht).
  const place = (t: HTMLInputElement | null): void => {
    if (!t) return;
    const r = t.getBoundingClientRect();
    const padW = 216;
    const padH = 372;
    let top = r.bottom + 10;
    if (top + padH > window.innerHeight - 8) top = Math.max(8, r.top - padH - 10);
    let left = r.left - 24;
    left = Math.max(8, Math.min(left, window.innerWidth - padW - 8));
    setPos({ top, left });
  };

  useEffect(() => { if (target) place(target); }, [target]);
  useEffect(() => {
    const onResize = () => place(inputRef.current);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Einstellung (Einstellungen → Info) live verfolgen.
  useEffect(() => subscribeNumPad((s) => setEnabled(s.enabled)), []);

  // Fokus-Verfolgung: Zahleneingabefelder beobachten, Typ temporär auf Text
  // umstellen, damit Zwischenzustände ("1.") nicht weggefiltert werden.
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      if (!(t instanceof HTMLInputElement)) return;
      if (t.type !== 'number' && t.dataset.numpad !== '1' && t.dataset.numpadD !== '1') return;
      if (inputRef.current === t) return;
      if (t.disabled || t.readOnly || t.dataset.numpadIgnore === '1') return;
      inputRef.current = t;
      keepTextType(t);
      setDraft('');   // Überschreiben neu beginnen (wie beim Telefon-Dialpad)
      setTarget(t);
    };
    const onFocusOut = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      if (!(t instanceof HTMLInputElement) || inputRef.current !== t) return;
      restoreType(t);
      inputRef.current = null;
      setTarget(null);
    };
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    // Rückfallebene: Klicks prüfen, ob das fokussierte Element ein
    // Zahleneingabefeld ist (fängt Fälle, in denen das focus-Event vor dem
    // Listener-Mount lag bzw. nach dem Klick unsicher ist).
    const onAnyClick = () => {
      const ae = document.activeElement as HTMLInputElement | null;
      if (!(ae instanceof HTMLInputElement)) return;
      if (ae.type !== 'number' || ae.disabled || ae.readOnly || ae === inputRef.current) return;
      inputRef.current = ae;
      keepTextType(ae);
      setDraft(ae.value);
      setTarget(ae);
    };
    document.addEventListener('click', onAnyClick, true);
    // Aufräumen bei verlorenem/entferntem Feld (Feld gelöst oder Fokus weg):
    const iv = setInterval(() => {
      const t = inputRef.current;
      if (!t || !document.contains(t)) {
        inputRef.current = null;
        setTarget(null);
      }
    }, 250);
    return () => {
      clearInterval(iv);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
      document.removeEventListener('click', onAnyClick, true);
    };
  }, []);

  const press = (k: string): void => {
    const input = inputRef.current;
    if (!input) return;
    const d = draft;
    let next: string;
    if (k === '⌫') next = d.slice(0, -1);
    else if (k === '±') next = d.startsWith('-') ? d.slice(1) : (d === '' ? '-' : `-${d}`);
    else if (k === '.') next = d.includes('.') ? d : d === '' ? '0.' : d === '-' ? '-0.' : `${d}.`;
    else next = `${d}${k}`;
    if (next === d) return;
    setDraft(next);
    if (validValue(next)) writeValue(input, next);
  };

  const ok = (): void => {
    const t = inputRef.current;
    if (!t) { setTarget(null); return; }
    // Eingabefeld informieren: Nummernpad schließt (z. B. DRO übernimmt
    // den überschriebenen Wert, wenn das Feld data-numpadCommit trägt).
    t.dispatchEvent(new CustomEvent('numpad-ok', { bubbles: true }));
    restoreType(t);
    t.blur();
    inputRef.current = null;
    setTarget(null);
  };

  if (!enabled || !target) return null;

  const key = (label: string, extra = '') => (
    <button
      type="button"
      className={`np-key ${extra}`}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => press(label)}
    >
      {label}
    </button>
  );

  return (
    <div className="numpad" role="dialog" aria-label="Nummernpad" style={{ top: pos.top, left: pos.left }}>
      <div className="np-display">{draft === '' ? '\u2014' : draft}</div>
      {['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) => (
        <button key={`d${d}`} type="button" className="np-key" onPointerDown={(e) => e.preventDefault()} onClick={() => press(d)}>{d}</button>
      ))}
      {key('.', 'np-dot')}
      <button type="button" className="np-key" onPointerDown={(e) => e.preventDefault()} onClick={() => press('0')}>0</button>
      {key('⌫', 'np-back')}
      {key('±', 'np-sign')}
      <button type="button" className="np-ok" onPointerDown={(e) => e.preventDefault()} onClick={ok}>Übernehmen</button>
    </div>
  );
}
