import Link from 'next/link';

export function NotesPreview({ content }: { content: string }) {
  const written = Boolean(content.trim());
  return (
    <div className="flex flex-1 flex-col justify-between gap-4">
      <p
        className={
          written
            ? 'line-clamp-6 whitespace-pre-wrap text-sm leading-6'
            : 'text-sm leading-6 text-muted-foreground'
        }
      >
        {written ? content : 'Nothing written today. A line or two is enough.'}
      </p>
      <Link
        href={written ? '/notes' : '/today?finish=1#finish-your-day'}
        className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-primary underline-offset-4 hover:underline sm:min-h-0"
      >
        {written ? 'Read journal' : 'Write today’s entry'}
      </Link>
    </div>
  );
}
