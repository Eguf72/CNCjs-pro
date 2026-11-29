import type { ReactNode } from 'react';
import type { ToolType } from '../lib/tools';

// Outline-Piktogramm je Werkzeugtyp – Umsetzung nach Referenz
// image_3088c760.png: Linienzeichnung, weiche S-Schliken, currentColor
// (Zeile: normales Teal, aktive Zeile weiß), dünne Linien,
// Detailllinien dünner/ausgebleicht.

interface Props {
  type?: ToolType;
  size?: number;
  className?: string;
  title?: string;
}

export default function ToolIcon({ type, size = 28, className, title }: Props) {
  // Leere Stelle (kein Typ): leerer SVG-Platzhalter, damit die Zellhöhe
  // konsistent bleibt (kein Symbol).
  if (!type) {
    return (
      <svg
        className={className}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        aria-label={title ?? 'leer'}
      >
        {title ? <title>{title}</title> : null}
      </svg>
    );
  }
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      role="img"
      aria-label={title ?? type}
    >
      {title ? <title>{title}</title> : null}
      {ICONS[type]}
    </svg>
  );
}

// Konturen: dünn (Wunsch), runde Ecken/Kapitel wie in der Referenz.
const OUT = {
  fill: 'none',
  strokeWidth: 1.15,
  strokeLinejoin: 'round' as const,
  strokeLinecap: 'round' as const,
};

// Detaillinien: dünner und halbtransparent.
const DET = {
  fill: 'none',
  strokeWidth: 0.75,
  strokeOpacity: 0.65,
  strokeLinecap: 'round' as const,
};

const ICONS: Record<ToolType, ReactNode> = {
  // SCHAFTFRÄSER: Schaft + Körper, flacher Fuß, zwei große S-Schliken.
  endmill: (
    <>
      <path {...OUT} d="M9.6 2 L14.4 2 L14.4 8.4 L15.1 8.8 L15.1 21 L8.9 21 L8.9 8.8 L9.6 8.4 Z" />
      <path {...DET} d="M8.9 10.2 C11 10.2 12 13.4 15.1 13.4" />
      <path {...DET} d="M15.1 17.2 C12 17.2 11 20.4 8.9 20.4" />
      <path {...DET} d="M8.9 21 L15.1 21" />
    </>
  ),

  // TORUSFRÄSER: Schaft + Zylinder, unten gerundete Ecken, eine große Schliche.
  torus: (
    <>
      <path {...OUT} d="M10.2 2 L13.8 2 L13.8 9 C14.8 9.2 15.4 9.6 15.4 10.4 L15.4 18.6 C15.4 20 14.2 21 12 21 C9.8 21 8.6 20 8.6 18.6 L8.6 10.4 C8.6 9.6 9.2 9.2 10.2 9 Z" />
      <path {...DET} d="M8.6 10 C11.4 10 12.2 12.8 15.2 12.8 C13.8 13.6 13.4 14.2 14.2 15.6" />
    </>
  ),

  // KUGELFRÄSER: wie Torus, unten Kugel-Dome, eine Schliche.
  ballnose: (
    <>
      <path {...OUT} d="M10.2 2 L13.8 2 L13.8 9 C14.8 9.2 15.4 9.6 15.4 10.4 L15.4 15.4 C15.4 18.8 14.2 21 12 21 C9.8 21 8.6 18.8 8.6 15.4 L8.6 10.4 C8.6 9.6 9.2 9.2 10.2 9 Z" />
      <path {...DET} d="M8.6 10 C11.4 10 12.2 12.8 15.2 12.8 C13.8 13.6 13.4 14.2 14 15.6" />
    </>
  ),

  // FASENFRÄSER: Schaft + Senker-Kegel mit Fazetten und Spitze.
  chamfer: (
    <>
      <path {...OUT} d="M10.6 2 L13.4 2 L13.4 10.4 L15.1 10.4 L12 21.5 L8.9 10.4 L10.6 10.4 Z" />
      <path {...DET} d="M8.9 10.4 L12 14.8 L15.1 10.4 M12 14.8 L12 21.5" />
    </>
  ),

  // WALZENFRÄSER: dünner Schaft + breite Walze mit großen Top-Rundungen,
  // schräge parallele Schliken.
  roller: (
    <>
      <path {...OUT} d="M10.9 2 L13.1 2 L13.1 6 L16.2 6 C17.8 6.1 18.7 7.2 18.7 8.9 L18.7 20.6 L5.3 20.6 L5.3 8.9 C5.3 7.2 6.2 6.1 7.8 6 L10.9 6 Z" />
      <path {...DET} d="M7.4 20.6 L10.2 6 M10.8 20.6 L13.6 6 M14.2 20.6 L17 6" />
    </>
  ),

  // GEWINDEFRÄSER: Schaft + schraubiger Körper mit gewellter Silhouette.
  threadmill: (
    <>
      <path {...OUT} d="M10.3 2 L13.7 2 L13.7 8.6 C14.6 9 14.8 9.8 14.2 10.8 C13.4 12.2 14.6 12.8 13.8 14.2 C13 15.6 14.2 16.2 13.4 17.6 C12.8 18.8 12.6 19.6 12 21.2 C11.4 19.6 11.2 18.8 10.6 17.6 C9.8 16.2 11 15.6 10.2 14.2 C9.4 12.8 10.6 12.2 9.8 10.8 C9.2 9.8 9.4 9 10.3 8.6 Z" />
      <path {...DET} d="M12 8.9 C11.7 10.3 12.3 11.3 12 12.7 C11.7 14.1 12.3 15.1 12 16.5 C11.8 17.4 11.9 18.2 12 19.4" />
    </>
  ),

  // BOHRER: Schaft + Körper, unten Spitze mit Fazettnoten, S-Schliken.
  drill: (
    <>
      <path {...OUT} d="M9.5 2 L14.5 2 L14.5 8.6 L15.1 9 L15.1 17.4 L12.1 21.3 L8.9 17.4 L8.9 9 L9.5 8.6 Z" />
      <path {...DET} d="M8.9 9.8 C11.3 9.8 12 12.6 14.9 12.8 M15.1 14.8 C12.5 14.9 11.9 17.1 9.4 17.3 M9 17.4 L12.1 19.8 M15.1 17.4 L12.1 19.8" />
    </>
  ),

  // GEWINDEBOHRER: langer dünner Schaft + spitzer Körper mit Gewindezähnen.
  tap: (
    <>
      <path {...OUT} d="M10.8 2 L13.2 2 L13.2 13 L13.9 13.4 L12 21.6 L10.1 13.4 L10.8 13 Z" />
      <path {...DET} d="M10.3 14.2 L13.7 13.5 M10.3 15.6 L13.5 14.8 M10.4 17 L13.2 16.2 M10.7 18.3 L12.9 17.7" />
    </>
  ),

  // REIBAHLE: langer Zylinder mit zwei langen Längsschliken.
  reamer: (
    <>
      <path {...OUT} d="M9.6 2 L14.4 2 L14.4 19 C14.4 20.2 13.4 21 12 21 C10.6 21 9.6 20.2 9.6 19 Z" />
      <path {...DET} d="M10.3 3.4 C9.8 7 10.9 11.6 10.1 19.2 M13.7 3.4 C14.2 7 13.1 11.6 13.9 19.2" />
    </>
  ),

  // ZENTRIERBOHRER: gestufter Körper mit kleinem Bohrer an der Spitze.
  center: (
    <>
      <path {...OUT} d="M11 2 L13 2 L13 4.6 L15.3 4.6 C16.3 4.6 16.6 5.3 16.2 6.1 L13.4 13.9 L12.9 14.9 L13.6 15.4 L12.1 21.4 L10.6 15.4 L11.3 14.9 L11 13.9 L8.2 6.1 C7.8 5.3 8.1 4.6 9.1 4.6 L11 4.6 Z" />
      <path {...DET} d="M11 15.3 L12.1 18.2 M13.2 15.3 L12.1 18.2" />
    </>
  ),

  // 2D/3D TASTER: Kappe + Zylinder mit Ring + dünner Schaft + Kugelspitze.
  probe: (
    <>
      <path {...OUT} d="M10.8 4.4 C10.6 2.8 11.2 2.2 12 2.2 C12.8 2.2 13.4 2.8 13.2 4.4" />
      <path {...OUT} d="M10 4.4 L14 4.4 L14 13 C14 14.6 13.2 15.4 12.5 15.4 L11.5 15.4 C10.8 15.4 10 14.6 10 13 Z" />
      <path {...DET} d="M10 7.4 L14 7.4" />
      <path {...OUT} d="M11.5 15.4 L11.4 18.2 L12.6 18.2 L12.5 15.4" />
      <circle {...OUT} cx="12" cy="20.2" r="1.8" />
      <circle {...DET} cx="12.4" cy="20.6" r="0.45" />
    </>
  ),

  // SCHEIBENFRÄSER (T-Nuten): wie Walzenfräser, nur schlanker/schmal.
  tslot: (
    <>
      <path {...OUT} d="M10.9 2 L13.1 2 L13.1 6 L15.2 6 C16.6 6 17.6 7 17.6 8.6 L17.6 16.8 L6.4 16.8 L6.4 8.6 C6.4 7 7.4 6 8.8 6 L10.9 6 Z" />
      <path {...DET} d="M8.6 16.8 L10.6 6 M11.8 16.8 L13.8 6 M15.2 16.6 L16.9 6.4" />
    </>
  ),
};
