interface Props {
  count: number;
  target: number;
  onIncrement: () => void;
  onReset: () => void;
  onSetTarget: (n: number) => void;
}

export default function CounterPanel({ count, target, onIncrement, onReset, onSetTarget }: Props) {
  return (
    <div className="counter">
      <div className="counter-row">
        <label htmlFor="counter-target">Werkstücke Soll</label>
        <input
          id="counter-target"
          type="number"
          min={0}
          value={target}
          onChange={(e) => onSetTarget(Math.max(0, Number(e.target.value)))}
        />
      </div>
      <div className="counter-row">
        <label>Werkstücke Ist</label>
        <b className="counter-value">{count}</b>
      </div>
      <div className="counter-actions">
        <button type="button" className="btn btn-go" onClick={onIncrement}>+1</button>
        <button type="button" className="btn" onClick={onReset}>Reset</button>
      </div>
    </div>
  );
}
