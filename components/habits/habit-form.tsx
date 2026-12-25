'use client';

import { startTransition, useActionState, useRef, type ReactNode } from 'react';
import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { HabitCreateSchema, type HabitCreateInput } from '@/lib/validations/habit';
import type { HabitActionState } from '@/lib/actions/habit-actions';
import { toast } from '@/components/shared/toaster';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const SCHEDULE_OPTIONS = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Weekdays (Mon–Fri)' },
  { value: 'weekends', label: 'Weekends (Sat–Sun)' },
  { value: 'custom:1111100', label: 'Selected weekdays' },
  { value: 'weekly:1', label: 'Once per week, any day' },
  { value: 'weekly:2', label: 'Twice per week, any days' },
  { value: 'weekly:3', label: 'Three times per week, any days' },
  { value: 'weekly:4', label: 'Four times per week, any days' },
  { value: 'weekly:5', label: 'Five times per week, any days' },
  { value: 'weekly:6', label: 'Six times per week, any days' },
  { value: 'weekly:7', label: 'Seven times per week' },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const ICON_OPTIONS = [
  '💪',
  '🏃',
  '📚',
  '💧',
  '🧘',
  '🥗',
  '😴',
  '✍️',
  '🎵',
  '🧹',
  '💊',
  '🌿',
  '☀️',
  '🎯',
  '🧠',
  '❤️',
];

interface HabitFormProps {
  action: (prevState: HabitActionState, formData: FormData) => Promise<HabitActionState>;
  defaultValues?: Partial<HabitCreateInput>;
  defaultStartDate: string;
  effectiveDateDefault?: string;
}

/** Label, control, help and error of one field, linked for screen readers. */
function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: (props: {
    id: string;
    'aria-invalid': boolean;
    'aria-describedby'?: string;
  }) => ReactNode;
}) {
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
      })}
      {help && (
        <p id={`${id}-help`} className="text-sm text-muted-foreground">
          {help}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function HabitForm({
  action,
  defaultValues,
  defaultStartDate,
  effectiveDateDefault,
}: HabitFormProps) {
  const isEditing = Boolean(effectiveDateDefault);
  const [state, formAction, isPending] = useActionState(
    async (previous: HabitActionState, form: FormData): Promise<HabitActionState> => {
      try {
        return await action(previous, form);
      } catch (error) {
        try {
          unstable_rethrow(error);
        } catch (redirect) {
          // A saved habit answers with a redirect to the list.
          toast({ title: isEditing ? 'Habit saved' : 'Habit created' });
          throw redirect;
        }
        return { error: 'Could not save. Check your connection and try again.' };
      }
    },
    {},
  );

  const {
    register,
    formState: { errors },
    setValue,
    control,
    handleSubmit,
  } = useForm<HabitCreateInput>({
    resolver: zodResolver(HabitCreateSchema),
    defaultValues: {
      name: defaultValues?.name ?? '',
      description: defaultValues?.description ?? '',
      icon: defaultValues?.icon ?? '',
      category: defaultValues?.category ?? '',
      monthlyTarget: defaultValues?.monthlyTarget ?? 20,
      schedule: defaultValues?.schedule ?? 'daily',
      startDate: defaultValues?.startDate ?? defaultStartDate,
      endDate: defaultValues?.endDate ?? '',
    },
  });

  const selectedSchedule =
    useWatch({ control, name: 'schedule' }) ?? defaultValues?.schedule ?? 'daily';
  const selectedIcon = useWatch({ control, name: 'icon' }) ?? defaultValues?.icon ?? '';
  const formRef = useRef<HTMLFormElement>(null);

  function errorFor(name: keyof HabitCreateInput) {
    const fieldErrors: Record<string, string[] | undefined> | undefined = state.fieldErrors;
    return errors[name]?.message ?? fieldErrors?.[name]?.[0];
  }
  function chooseIcon(icon: string) {
    setValue('icon', icon, { shouldDirty: true, shouldValidate: true });
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void handleSubmit(() =>
          startTransition(() => {
            if (formRef.current) formAction(new FormData(formRef.current));
          }),
        )(event);
      }}
      className="space-y-6 rounded-2xl border bg-card p-4 sm:p-6"
    >
      <Field id="name" label="Habit name" error={errorFor('name')}>
        {(props) => <Input {...props} required placeholder="Read 20 pages" {...register('name')} />}
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="schedule">Schedule</Label>
          <Select
            value={selectedSchedule.startsWith('custom:') ? 'custom:1111100' : selectedSchedule}
            onValueChange={(value) => setValue('schedule', value, { shouldValidate: true })}
          >
            <SelectTrigger id="schedule">
              <SelectValue placeholder="Select schedule" />
            </SelectTrigger>
            <SelectContent>
              {SCHEDULE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errorFor('schedule') && (
            <p role="alert" className="text-sm text-destructive">
              {errorFor('schedule')}
            </p>
          )}
          <input type="hidden" {...register('schedule')} value={selectedSchedule} />
        </div>
        <Field
          id="monthlyTarget"
          label="Monthly target"
          help="Days per month you aim for"
          error={errorFor('monthlyTarget')}
        >
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={31}
              {...register('monthlyTarget', { valueAsNumber: true })}
            />
          )}
        </Field>
      </div>

      {selectedSchedule.startsWith('custom:') && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Scheduled weekdays">
          {WEEKDAYS.map((label, index) => {
            const selected = selectedSchedule[7 + index] === '1';
            return (
              <button
                key={label}
                type="button"
                aria-pressed={selected}
                className={`min-h-11 rounded-lg border px-3 text-sm font-medium sm:min-h-10 ${selected ? 'border-primary bg-primary/10 text-primary' : 'border-input text-muted-foreground'}`}
                onClick={() => {
                  const bits = selectedSchedule.slice(7).split('');
                  bits[index] = selected ? '0' : '1';
                  setValue('schedule', `custom:${bits.join('')}`, { shouldValidate: true });
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="startDate" label="Start date" error={errorFor('startDate')}>
          {(props) => <Input {...props} type="date" {...register('startDate')} />}
        </Field>
        <Field id="endDate" label="End date (optional)" error={errorFor('endDate')}>
          {(props) => <Input {...props} type="date" {...register('endDate')} />}
        </Field>
      </div>

      {effectiveDateDefault && (
        <Field
          id="effectiveDate"
          label="Apply schedule changes from"
          help="Days before this keep their old schedule and check-ins."
          error={state.fieldErrors?.effectiveDate?.[0]}
        >
          {(props) => (
            <Input
              {...props}
              name="effectiveDate"
              type="date"
              min={effectiveDateDefault}
              defaultValue={effectiveDateDefault}
              required
            />
          )}
        </Field>
      )}

      <fieldset className="min-w-0 border-t pt-6">
        <legend className="float-left mb-2 w-full text-sm font-medium">Icon (optional)</legend>
        <div className="clear-both flex flex-wrap gap-2">
          {ICON_OPTIONS.map((icon) => (
            <button
              key={icon}
              type="button"
              onClick={() => chooseIcon(selectedIcon === icon ? '' : icon)}
              aria-label={`Icon ${icon}`}
              aria-pressed={selectedIcon === icon}
              className={`flex size-11 items-center justify-center rounded-lg border text-lg sm:size-10 ${
                selectedIcon === icon
                  ? 'border-primary bg-primary/10 ring-1 ring-primary'
                  : 'hover:border-primary/50'
              }`}
            >
              {icon}
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Label htmlFor="custom-icon" className="font-normal text-muted-foreground">
            Or type your own emoji
          </Label>
          <Input
            id="custom-icon"
            type="text"
            value={selectedIcon}
            onChange={(event) => chooseIcon(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            maxLength={50}
            autoComplete="off"
            spellCheck={false}
            className="w-20 text-center text-lg sm:text-lg"
          />
        </div>
        {errorFor('icon') && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {errorFor('icon')}
          </p>
        )}
        <input type="hidden" {...register('icon')} />
      </fieldset>

      <Field id="category" label="Category (optional)" error={errorFor('category')}>
        {(props) => <Input {...props} placeholder="Health" {...register('category')} />}
      </Field>

      <Field id="description" label="Description (optional)" error={errorFor('description')}>
        {(props) => (
          <Textarea
            {...props}
            rows={2}
            placeholder="Why it matters, or how you do it"
            {...register('description')}
          />
        )}
      </Field>

      {state.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t pt-6 sm:flex-row sm:justify-end">
        <Button asChild variant="outline">
          <Link href="/habits">Cancel</Link>
        </Button>
        <Button type="submit" disabled={isPending} className="sm:min-w-32">
          {isPending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Save habit
        </Button>
      </div>
    </form>
  );
}
