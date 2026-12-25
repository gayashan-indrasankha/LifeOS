import Link from 'next/link';
import { PriorityPicker, type BacklogChoice } from '@/components/life/priority-picker';
import { DailyNoteEditor } from '@/components/notes/daily-note-editor';
import { Disclosure } from '@/components/shared/disclosure';

/** The evening routine: write the journal, then choose tasks for tomorrow. */
export function FinishDay({
  open,
  date,
  note,
  stillOpen,
  tomorrow,
  tomorrowTasks,
  tomorrowChoices,
}: {
  open: boolean;
  date: string;
  note: string;
  stillOpen: string[];
  tomorrow: string;
  tomorrowTasks: { id: string; title: string; dailyPriority: number | null }[];
  tomorrowChoices: BacklogChoice[];
}) {
  return (
    <Disclosure
      id="finish-your-day"
      open={open}
      summary={
        <>
          <span className="block text-base">Finish your day</span>
          <span className="mt-0.5 block text-sm font-normal text-muted-foreground">
            Write in your journal, then look at tomorrow
          </span>
        </>
      }
    >
      <section aria-labelledby="today-note-heading" className="p-4 sm:p-5">
        <h3 id="today-note-heading" className="font-semibold">
          Today’s journal
        </h3>
        <p className="mb-3 mt-1 text-sm text-muted-foreground">
          Only you can read it. You will find it again in Journal.
        </p>
        {stillOpen.length > 0 && (
          <p className="mb-3 rounded-lg bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
            Still open today: {stillOpen.join(', ')}
          </p>
        )}
        <DailyNoteEditor date={date} initialContent={note} />
      </section>
      <section aria-labelledby="tomorrow-priorities-heading" className="border-t p-4 sm:p-5">
        <h3 id="tomorrow-priorities-heading" className="font-semibold">
          Tomorrow’s focus tasks
        </h3>
        {tomorrowTasks.length > 0 && (
          <ol className="mt-3 list-inside list-decimal space-y-1.5 text-sm">
            {tomorrowTasks.map((task) => (
              <li key={task.id} className="break-words">
                {task.title}
              </li>
            ))}
          </ol>
        )}
        <div className="mt-3">
          {tomorrowChoices.length > 0 ? (
            <PriorityPicker
              date={tomorrow}
              choices={tomorrowChoices}
              occupied={[1, 2, 3].map(
                (rank) => tomorrowTasks.find((task) => task.dailyPriority === rank)?.title ?? null,
              )}
              triggerLabel="Plan tomorrow"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              No open tasks to choose from.{' '}
              <Link href="/goals" className="font-semibold text-primary hover:underline">
                Add a task
              </Link>
            </p>
          )}
        </div>
      </section>
    </Disclosure>
  );
}
