/** The one thing to look at first. */
export function NextAction({
  task,
  habit,
  focusCount,
  otherCount,
  otherOpenCount,
}: {
  task?: { title: string; area: string };
  habit?: string;
  focusCount: number;
  otherCount: number;
  otherOpenCount: number;
}) {
  let detail: string;
  if (task) detail = `First on your focus list · ${task.area}`;
  else if (habit) detail = 'Check it off under Habits when you are done.';
  else if (focusCount)
    detail = otherOpenCount
      ? 'Your focus tasks are done. Other planned tasks are below.'
      : 'You are caught up with your focus tasks and habits.';
  else if (otherCount) detail = 'You have tasks planned for today. Pick one to focus on.';
  else detail = 'Nothing is due right now. Add a focus task if you want one.';

  return (
    <section
      aria-label="Next action"
      className="rounded-2xl border border-primary/25 bg-primary/5 px-4 py-4 sm:px-5"
    >
      <p className="text-xs font-semibold text-primary">{task ? 'Start here' : 'Up next'}</p>
      {(task || habit) && (
        <h2 className="mt-1 break-words text-lg font-semibold leading-snug">
          {task?.title ?? habit}
        </h2>
      )}
      <p className="mt-1 text-sm text-muted-foreground">
        {detail}{' '}
        {!task && !habit && !focusCount && (
          <a href="#today-priorities" className="font-semibold text-primary hover:underline">
            Choose a task
          </a>
        )}
      </p>
    </section>
  );
}
