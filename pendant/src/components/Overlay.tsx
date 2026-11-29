import type { ReactNode } from 'react';

interface Props {
  title: string;
  tone?: 'amber' | 'blue' | 'red';
  onClose: () => void;
  children: ReactNode;
}

export default function Overlay({ title, tone = 'blue', onClose, children }: Props) {
  return (
    <div className="overlay" role="dialog" aria-label={title}>
      <div className={`overlay-panel tone-${tone}`}>
        <div className="overlay-head">
          <span>{title}</span>
          <button type="button" className="overlay-close" onClick={onClose} aria-label="Schließen">×</button>
        </div>
        <div className="overlay-body">{children}</div>
      </div>
    </div>
  );
}
