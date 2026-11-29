import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';

interface Props {
  className?: string;
  onFire: () => void;
  repeat?: boolean;
  intervalMs?: number;
  title?: string;
  children: ReactNode;
}

/** Button mit Press-and-Hold-Wiederholung (ideal fuer Jog auf Touchscreens). */
export default function HoldButton({ className, onFire, repeat = true, intervalMs = 90, title, children }: Props) {
  const timer = useRef<number | null>(null);

  const stop = () => {
    if (timer.current != null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => stop, []);

  const start = () => {
    onFire();
    if (repeat) {
      stop();
      timer.current = window.setInterval(onFire, intervalMs);
    }
  };

  const prevent = (e: ReactMouseEvent) => e.preventDefault();

  return (
    <button
      type="button"
      className={className}
      title={title}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={prevent}
    >
      {children}
    </button>
  );
}
