'use client';

import { useState, useTransition } from 'react';
import { FormMessage } from '@/components/auth/form-parts';
import { Button } from '@/components/ui/button';
import {
  revokeOtherSessionsAction,
  revokeSessionAction,
  type AccountActionState,
} from '@/lib/actions/account-actions';

interface Device {
  id: string;
  name: string;
  lastUsedAt: string;
  current: boolean;
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export function DevicesRow({ devices }: { devices: Device[] }) {
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const others = devices.filter((device) => !device.current);

  function run(action: () => Promise<AccountActionState>) {
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) setError(result.error);
      } catch {
        setError('Could not sign the device out. Check your connection and try again.');
      }
    });
  }

  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Where you are signed in</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Sign out anything you do not recognise, then change your password.
          </p>
        </div>
        {others.length > 1 && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => run(revokeOtherSessionsAction)}
          >
            Sign out all others
          </Button>
        )}
      </div>
      <ul className="mt-3 divide-y rounded-xl border">
        {devices.map((device) => (
          <li key={device.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{device.name}</p>
              <p className="text-xs text-muted-foreground">
                {device.current
                  ? 'This device'
                  : `Last used ${dateFormat.format(new Date(device.lastUsedAt))}`}
              </p>
            </div>
            {!device.current && (
              <Button
                variant="ghost"
                disabled={pending}
                aria-label={`Sign out ${device.name}`}
                onClick={() => run(() => revokeSessionAction(device.id))}
              >
                Sign out
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <div className="mt-3">
          <FormMessage>{error}</FormMessage>
        </div>
      )}
    </div>
  );
}
