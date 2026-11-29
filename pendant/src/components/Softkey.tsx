interface Props {
  label: string;
  active?: boolean;
  tone?: 'red' | 'bottom' | 'green' | 'amber' | 'teal';
  disabled?: boolean;
  // empty = unbesetztes Feld: kein Text, keine Funktion, abgedunkelt.
  empty?: boolean;
  onClick?: () => void;
}

export default function Softkey({ label, active = false, tone = 'red', disabled = false, empty = false, onClick }: Props) {
  // Inline style for active tone border — guaranteed to work regardless of CSS cascade
  const activeStyle: React.CSSProperties = {
    ...(tone === 'amber' && active
      ? { borderColor: '#e0a800', borderStyle: 'solid', borderWidth: '2px' }
      : {}),
    ...(tone === 'green' && active
      ? { borderColor: '#2ea043', borderStyle: 'solid', borderWidth: '2px' }
      : {}),
    ...(tone === 'red' && active
      ? { borderColor: '#c0392b', borderStyle: 'solid', borderWidth: '2px' }
      : {}),
    ...(tone === 'teal' && active
      ? { borderColor: '#00a99d', borderStyle: 'solid', borderWidth: '2px' }
      : {}),
  };

  if (empty) {
    // Unbesetztes Feld: kein Text, keine Funktion – nur die Graphit-Fläche.
    return <button type="button" className="softkey softkey-empty" tabIndex={-1} aria-hidden />;
  }

  return (
    <button
      type="button"
      className={`softkey softkey-${tone}${active ? ' active' : ''}`}
      style={activeStyle}
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
    >
      {label.split('\n').map((line, i) => (
        <span key={i} style={{ display: 'block' }}>{line}</span>
      ))}
    </button>
  );
}
