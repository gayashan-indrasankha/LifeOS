'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';

type Toast = {
  id: number;
  title: string;
  tone?: 'success' | 'error';
  action?: { label: string; onClick: () => void };
};

const VISIBLE_MS = 6000;
const NO_TOASTS: Toast[] = [];
let toasts = NO_TOASTS;
let nextId = 1;
const listeners = new Set<() => void>();

function update(next: Toast[]) {
  toasts = next;
  listeners.forEach((listener) => listener());
}

function dismiss(id: number) {
  update(toasts.filter((item) => item.id !== id));
}

/** Shows a short confirmation. Only the latest two stay visible. */
export function toast(options: Omit<Toast, 'id'>) {
  update([...toasts, { ...options, id: nextId++ }].slice(-2));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function Toaster() {
  const items = useSyncExternalStore(
    subscribe,
    () => toasts,
    () => NO_TOASTS,
  );
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 sm:left-auto sm:right-6 sm:items-end lg:bottom-6"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}

function ToastCard({ item }: { item: Toast }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => dismiss(item.id), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [item.id, paused]);

  const Icon = item.tone === 'error' ? CircleAlert : CircleCheck;
  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="surface-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border bg-popover py-1.5 pl-4 pr-1.5 text-sm text-popover-foreground shadow-lg"
    >
      <Icon
        aria-hidden="true"
        className={`size-4 shrink-0 ${item.tone === 'error' ? 'text-destructive' : 'text-success'}`}
      />
      <p className="min-w-0 flex-1 break-words py-1.5">{item.title}</p>
      {item.action && (
        <button
          type="button"
          onClick={() => {
            dismiss(item.id);
            item.action!.onClick();
          }}
          className="min-h-11 rounded-lg px-3 font-semibold text-primary hover:bg-accent sm:min-h-9"
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => dismiss(item.id)}
        className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-accent sm:size-9"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
