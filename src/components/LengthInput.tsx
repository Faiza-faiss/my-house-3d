import { useEffect, useState } from 'react';
import type { LengthUnit } from '../types/house';
import { formatLength, parseLengthInput } from '../utils/units';

interface LengthInputProps {
  label: string;
  valueM: number;
  unit: LengthUnit;
  onChangeM: (meters: number) => void;
  minM?: number;
  maxM?: number;
  id?: string;
}

export function LengthInput({
  label,
  valueM,
  unit,
  onChangeM,
  minM = 0,
  maxM = 500,
  id,
}: LengthInputProps) {
  const [text, setText] = useState(() => formatLength(valueM, unit));
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!focused) {
      setText(formatLength(valueM, unit));
      setError(null);
    }
  }, [valueM, unit, focused]);

  const commit = () => {
    const parsed = parseLengthInput(text, unit);
    if (parsed === null) {
      setError(`Try e.g. 12'6", 12 ft 6 in, or 3.8 m`);
      setText(formatLength(valueM, unit));
      return;
    }
    const clamped = Math.max(minM, Math.min(maxM, parsed));
    setError(null);
    onChangeM(clamped);
    setText(formatLength(clamped, unit));
  };

  return (
    <div className="field-group">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        type="text"
        className={`text-input ${error ? 'input-error' : ''}`}
        value={text}
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          setFocused(false);
          commit();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
          }
        }}
        placeholder={`e.g. 12'6" or 3.8 m`}
      />
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
