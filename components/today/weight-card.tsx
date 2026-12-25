import { addWeightAction, changeWeightAction } from '@/lib/actions/weight-actions';
import { ActionForm } from '@/components/life/action-form';
import { formatDate } from '@/components/shared/format-day';

type Weight = { id: string; date: string; value: number; note: string | null };

export function WeightCard({ date, latest }: { date: string; latest: Weight | null }) {
  const recorded = latest?.date === date ? latest : null;
  return (
    <section id="today-weight" className="scroll-mt-24 rounded-2xl border bg-card p-4">
      <h2 className="text-base font-semibold">Today’s weight</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {latest ? (
          <>
            {recorded ? 'Recorded today' : `Last recorded ${formatDate(latest.date)}`}:{' '}
            <span className="font-semibold tabular-nums text-foreground">{latest.value} kg</span>
          </>
        ) : (
          'Record it to see your trend on the dashboard.'
        )}
      </p>
      <ActionForm
        key={recorded?.id ?? 'new'}
        action={recorded ? changeWeightAction : addWeightAction}
        submitLabel={recorded ? 'Update weight' : 'Save weight'}
        buttonVariant="secondary"
        showSuccess={false}
        successToast="Weight saved"
        className="mt-3 flex flex-wrap items-end gap-2"
      >
        <input type="hidden" name="date" value={date} />
        {recorded && (
          <>
            <input type="hidden" name="id" value={recorded.id} />
            <input type="hidden" name="operation" value="edit" />
            <input type="hidden" name="note" value={recorded.note ?? ''} />
          </>
        )}
        <label className="block min-w-28 flex-1 text-sm font-medium">
          Weight (kg)
          <input
            type="number"
            inputMode="decimal"
            name="value"
            step="0.1"
            min="20"
            max="500"
            required
            defaultValue={recorded?.value ?? ''}
            placeholder="e.g. 70.5"
            className="field mt-1.5"
          />
        </label>
      </ActionForm>
    </section>
  );
}
