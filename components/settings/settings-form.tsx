'use client';

import { useState, type FormEvent } from 'react';
import { useTheme } from 'next-themes';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { updateSettingsAction } from '@/lib/actions/settings-actions';
import type { SettingsActionState } from '@/lib/actions/settings-actions';
import { TimezoneSelect } from '@/components/settings/timezone-select';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const WEEK_START_OPTIONS = [
  { value: '1', label: 'Monday' },
  { value: '0', label: 'Sunday' },
  { value: '6', label: 'Saturday' },
];

const THEME_OPTIONS = [
  { value: 'system', label: 'System default' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

interface SettingsFormProps {
  defaultValues: {
    timezone: string;
    weekStartsOn: number;
    theme: string;
  };
}

const initialState: SettingsActionState = {};

export function SettingsForm({ defaultValues }: SettingsFormProps) {
  const [state, setState] = useState<SettingsActionState>(initialState);
  const [isPending, setIsPending] = useState(false);
  const { setTheme: setAppTheme } = useTheme();
  const [timezone, setTimezone] = useState(defaultValues.timezone);
  const [weekStartsOn, setWeekStartsOn] = useState(String(defaultValues.weekStartsOn));
  const [theme, setTheme] = useState(defaultValues.theme);
  const [changedSinceSubmit, setChangedSinceSubmit] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const submittedTheme = theme;
    setState({});
    setChangedSinceSubmit(false);
    setIsPending(true);
    try {
      const result = await updateSettingsAction({}, formData);
      setState(result);
      if (result.success) setAppTheme(submittedTheme);
    } catch {
      setState({ error: 'Could not save. Check your connection and try again.' });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border bg-card">
      <input type="hidden" name="timezone" value={timezone} />
      <input type="hidden" name="weekStartsOn" value={weekStartsOn} />
      <input type="hidden" name="theme" value={theme} />

      <div className="px-4 pt-5 sm:px-6">
        <h2 className="text-lg font-semibold tracking-tight">Preferences</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your timezone decides when a new day starts.
        </p>
      </div>

      <div className="grid gap-5 px-4 py-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="timezone">Timezone</Label>
          <TimezoneSelect
            id="timezone"
            value={timezone}
            onChange={(value) => {
              setTimezone(value);
              setChangedSinceSubmit(true);
            }}
          />
        </div>
        <PreferenceSelect
          id="week-start"
          label="Week starts on"
          value={weekStartsOn}
          options={WEEK_START_OPTIONS}
          onChange={(value) => {
            setWeekStartsOn(value);
            setChangedSinceSubmit(true);
          }}
        />
        <PreferenceSelect
          id="theme"
          label="Theme"
          value={theme}
          options={THEME_OPTIONS}
          onChange={(value) => {
            setTheme(value);
            setChangedSinceSubmit(true);
          }}
        />
      </div>

      {(state.error || state.fieldErrors) && !changedSinceSubmit && !isPending && (
        <div
          role="alert"
          className="mx-4 mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive sm:mx-6"
        >
          {state.error ??
            Object.values(state.fieldErrors ?? {})
              .flat()
              .join(' ')}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t px-4 py-4 sm:px-6">
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save settings
        </Button>
        {state.success && !isPending && !changedSinceSubmit && (
          <span role="status" className="flex items-center gap-1 text-sm text-success">
            <CheckCircle2 className="h-4 w-4" />
            Saved successfully
          </span>
        )}
      </div>
    </form>
  );
}

function PreferenceSelect({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
