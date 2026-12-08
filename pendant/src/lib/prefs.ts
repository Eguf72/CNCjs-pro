// Nutzer-Präferenzen des Pendants (im Browser persistiert):
//   - Theme (dunkel / hell)
//   - Sprache (deutsch v1; weitere stehen im Auswahlmenü als „bald“)
// Apply setzt data-theme auf <html> – sämtliche Farben laufen über die
// CSS-Variablen in styles.css ([data-theme='light']).

export type ThemeName = 'dark' | 'light';

const THEME_KEY = 'cncjs-pro.theme';
const LANG_KEY = 'cncjs-pro.lang';

export function loadTheme(): ThemeName {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme: ThemeName): void {
  try {
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : '';
  } catch {
    // ohne document (SSR/Test) ignorieren
  }
}

export function storeTheme(theme: ThemeName): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignorieren (Privatmodus)
  }
  applyTheme(theme);
}

// Sprachen: id + Label + „bald“-Kennzeichen (nur Deutsch lieferbar).
export interface LangOption {
  id: string;
  label: string;
  available: boolean;
}
export const LANGS: LangOption[] = [
  { id: 'de', label: 'Deutsch', available: true },
  { id: 'en', label: 'English', available: false },
  { id: 'fr', label: 'Français', available: false },
  { id: 'es', label: 'Español', available: false },
];

export function loadLang(): string {
  try {
    const l = localStorage.getItem(LANG_KEY);
    return l && LANGS.some((x) => x.id === l && x.available) ? l : 'de';
  } catch {
    return 'de';
  }
}

export function storeLang(id: string): void {
  try {
    localStorage.setItem(LANG_KEY, id);
  } catch {
    // Ignorieren
  }
}
