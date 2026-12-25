'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

const MAX_RESULTS = 50;
const label = (zone: string) => zone.replaceAll('_', ' ');

function offset(zone: string) {
  return (
    new Intl.DateTimeFormat('en', { timeZone: zone, timeZoneName: 'shortOffset' })
      .formatToParts(new Date())
      .find((part) => part.type === 'timeZoneName')?.value ?? ''
  );
}

export function TimezoneSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (zone: string) => void;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const open = query !== null;

  // Browsers leave out UTC and may not list an older name that is already saved.
  const zones = useMemo(
    () => (open ? [...new Set([value, 'UTC', ...Intl.supportedValuesOf('timeZone')])] : []),
    [open, value],
  );
  const words = (query ?? '')
    .toLowerCase()
    .split(/[\s/_]+/)
    .filter(Boolean);
  const matches = zones
    .filter((zone) => words.every((word) => zone.toLowerCase().includes(word)))
    .slice(0, MAX_RESULTS);
  const active = Math.min(activeIndex, matches.length - 1);

  function choose(zone: string) {
    onChange(zone);
    setQuery(null);
  }

  return (
    <div className="relative">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && matches.length ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        className="field pl-10"
        value={query ?? label(value)}
        placeholder="Search by city or region"
        onFocus={() => {
          setQuery('');
          setActiveIndex(0);
        }}
        onBlur={() => setQuery(null)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActiveIndex(0);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setQuery(null);
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) setQuery('');
            else if (matches.length) {
              const step = event.key === 'ArrowDown' ? 1 : -1;
              const next = (active + step + matches.length) % matches.length;
              setActiveIndex(next);
              document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
            }
          }
          if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (matches.length) choose(matches[active]);
          }
        }}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Timezones"
          className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border bg-popover p-1 text-sm shadow-lg"
        >
          {matches.map((zone, index) => (
            <li
              key={zone}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={zone === value}
              // Keeps focus in the search box, so blur does not close the list before the click.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                choose(zone);
                inputRef.current?.blur();
              }}
              className={cn(
                'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 sm:min-h-9',
                index === active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
              )}
            >
              <span className="min-w-0 truncate">{label(zone)}</span>
              <span aria-hidden="true" className="shrink-0 text-xs text-muted-foreground">
                {offset(zone)}
              </span>
            </li>
          ))}
          {!matches.length && (
            <li className="px-3 py-3 text-muted-foreground">No timezone matches that search.</li>
          )}
        </ul>
      )}
    </div>
  );
}
