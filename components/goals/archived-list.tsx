import { Disclosure } from '@/components/shared/disclosure';
import { RestoreButton } from './archive';

export function ArchivedList({
  kind,
  items,
}: {
  kind: 'goal' | 'project';
  items: { id: string; name: string; detail: string }[];
}) {
  if (!items.length) return null;
  return (
    <Disclosure summary={`Archived ${kind}s`} count={items.length}>
      <ul className="divide-y">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-4 py-2 text-sm sm:px-5">
            <div className="min-w-0 flex-1">
              <p className="break-words font-medium">{item.name}</p>
              <p className="text-xs text-muted-foreground">{item.detail}</p>
            </div>
            <RestoreButton kind={kind} id={item.id} />
          </li>
        ))}
      </ul>
    </Disclosure>
  );
}
