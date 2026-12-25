'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { FormField, FormMessage, SubmitButton } from '@/components/auth/form-parts';
import { Button } from '@/components/ui/button';
import { CodeSchema } from '@/lib/validations/auth';

const RESEND_SECONDS = 60;

interface CodeFormProps {
  email: string;
  submitLabel: string;
  pendingLabel?: string;
  /** Resolves to a message to show, or nothing when the code was accepted. */
  onSubmit: (code: string) => Promise<string | void>;
  onResend: () => Promise<string | void>;
  children?: ReactNode;
}

/** Ask for the six-digit code that was just emailed. */
export function CodeForm({
  email,
  submitLabel,
  pendingLabel = 'Checking…',
  onSubmit,
  onResend,
  children,
}: CodeFormProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [pending, setPending] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => inputRef.current?.focus(), []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = CodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setPending(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const problem = await onSubmit(parsed.data);
      if (problem) {
        setError(problem);
        inputRef.current?.select();
      }
    } catch {
      setError('Could not reach LifeOS. Check your connection and try again.');
    } finally {
      setPending(false);
    }
  }

  async function resend() {
    setWait(RESEND_SECONDS);
    setError(undefined);
    try {
      const problem = await onResend();
      if (problem) setError(problem);
      else setNotice('A new code is on its way. Older codes no longer work.');
    } catch {
      setError('Could not reach LifeOS. Check your connection and try again.');
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <p className="text-sm text-muted-foreground">
        We sent a 6-digit code to{' '}
        <strong className="break-all font-medium text-foreground">{email}</strong>. It can take a
        minute. Check your spam folder too.
      </p>
      <FormField
        ref={inputRef}
        label="6-digit code"
        name="code"
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        className="h-12 text-center text-xl font-semibold tracking-[0.5em]"
        error={error}
      />
      {children}
      <FormMessage tone="info">{notice}</FormMessage>
      <SubmitButton pending={pending} pendingLabel={pendingLabel}>
        {submitLabel}
      </SubmitButton>
      <Button type="button" variant="ghost" className="w-full" onClick={resend} disabled={wait > 0}>
        {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
      </Button>
    </form>
  );
}
