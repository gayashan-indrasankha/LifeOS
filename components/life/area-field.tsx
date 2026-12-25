'use client';

import { useId, useState } from 'react';
import { normalizeLifeArea } from '@/lib/life-areas';

export function AreaField({
  label,
  options,
  defaultValue = options[0] ?? '',
  className = '',
}: {
  label: string;
  options: string[];
  defaultValue?: string;
  className?: string;
}) {
  const id = useId();
  const choices = [...new Set(options.map(normalizeLifeArea))];
  const selectedDefault = normalizeLifeArea(defaultValue);
  const [selection, setSelection] = useState(
    choices.includes(selectedDefault) ? selectedDefault : '',
  );
  const [newArea, setNewArea] = useState(choices.includes(selectedDefault) ? '' : selectedDefault);

  return (
    <div className={`text-sm font-medium ${className}`}>
      <label htmlFor={`${id}-select`}>{label}</label>
      <select
        id={`${id}-select`}
        name={selection ? 'area' : undefined}
        value={selection}
        onChange={(event) => setSelection(event.target.value)}
        className="field mt-1.5"
      >
        {choices.map((area) => (
          <option key={area} value={area}>
            {area}
          </option>
        ))}
        <option value="">+ New area…</option>
      </select>
      {selection === '' && (
        <label htmlFor={`${id}-new`} className="mt-3 block">
          New area name
          <input
            id={`${id}-new`}
            name="area"
            value={newArea}
            onChange={(event) => setNewArea(event.target.value)}
            required
            maxLength={80}
            placeholder="Enter an area name"
            className="field mt-1.5"
          />
        </label>
      )}
    </div>
  );
}
