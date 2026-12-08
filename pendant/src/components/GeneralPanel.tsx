import { loadNumPad, saveNumPad } from '../lib/numpad';
import { useState } from 'react';
import { LANGS, loadLang, loadTheme, storeLang, storeTheme, type ThemeName } from '../lib/prefs';

// Allgemein: Sprache, Theme (dunkel/hell), Onscreen-Nummernpad.
// Sprache: nur Deutsch lieferbar – weitere Einträge sind bewusst sichtbar
// und als „bald“ markiert, damit der Umfang erkennbar ist.
export default function GeneralPanel() {
  const [theme, setTheme] = useState<ThemeName>(() => loadTheme());
  const [lang, setLang] = useState<string>(() => loadLang());

  return (
    <div className="set-page">
      <div className="set-card">
        <h3>Sprache</h3>
        <div className="opt-row">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              className={l.id === lang ? 'opt-btn selected' : 'opt-btn'}
              disabled={!l.available}
              title={l.available ? undefined : 'bald verfügbar'}
              onClick={() => {
                setLang(l.id);
                storeLang(l.id);
              }}
            >
              {l.label}
              {!l.available && <span className="opt-soon">bald</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="set-card">
        <h3>Design</h3>
        <div className="opt-row">
          <button
            type="button"
            className={theme === 'dark' ? 'opt-btn selected' : 'opt-btn'}
            onClick={() => {
              setTheme('dark');
              storeTheme('dark');
            }}
          >
            Dunkel
          </button>
          <button
            type="button"
            className={theme === 'light' ? 'opt-btn selected' : 'opt-btn'}
            onClick={() => {
              setTheme('light');
              storeTheme('light');
            }}
          >
            Hell
          </button>
        </div>
        <div className="hint">Wechselt sofort die ganze Oberfläche (Einstellung bleibt gespeichert).</div>
      </div>

      <div className="set-card">
        <h3>Eingabe</h3>
        <NumPadToggle />
      </div>
    </div>
  );
}

// Nummernpad-Schalter (aus der alten Info-Seite); schreibt über die
// zentrale lib/numpad – das Pad reagiert ohne Neuladen (Event-Verteiler).
function NumPadToggle() {
  const [enabled, setEnabled] = useState<boolean>(() => loadNumPad().enabled);
  return (
    <label className="set-check">
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => {
          setEnabled(e.target.checked);
          saveNumPad({ enabled: e.target.checked });
        }}
      />
      <span>Onscreen-Nummernpad bei Zahleneingaben</span>
    </label>
  );
}
