import { z } from '@/lib/validations/zod';

export const ChecklistItemSchema = z.object({
  id: z.uuid(),
  text: z.string().trim().min(1).max(160),
  done: z.boolean(),
  section: z.string().trim().min(1).max(100).optional(),
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
const MAX_CHECKLIST_ITEMS = 750;

export function readChecklist(value: string | null): ChecklistItem[] {
  if (!value) return [];
  try {
    const saved: unknown = JSON.parse(value);
    if (!Array.isArray(saved)) return [];
    // One damaged item must not hide the rest, or the next edit would erase them.
    return saved.slice(0, MAX_CHECKLIST_ITEMS).flatMap((item) => {
      const parsed = ChecklistItemSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

/** At least half of the words survived, so this is an edit and not a new item. */
function isRewording(before: string, after: string) {
  const words = (value: string) => new Set(value.toLowerCase().split(/\s+/));
  const [first, second] = [words(before), words(after)];
  const shared = [...first].filter((word) => second.has(word)).length;
  return shared * 2 >= Math.max(first.size, second.size);
}

export function checklistFromForm(
  enabled: boolean,
  raw: string,
  previous: ChecklistItem[] = [],
): { items: ChecklistItem[]; error?: string } {
  if (!enabled) return { items: [] };
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  let section: string | undefined;
  const entries: { text: string; section?: string }[] = [];
  for (const line of lines) {
    if (line.startsWith('# ')) {
      section = line.slice(2).trim();
      if (!section || section.length > 100)
        return { items: [], error: 'Keep section headings to 100 characters or fewer.' };
      continue;
    }
    entries.push({ text: line.replace(/^[-*] /, '').trim(), section });
  }
  if (!entries.length) return { items: [], error: 'Add at least one checklist item.' };
  if (entries.length > MAX_CHECKLIST_ITEMS)
    return { items: [], error: `Keep the checklist to ${MAX_CHECKLIST_ITEMS} items or fewer.` };
  if (entries.some(({ text }) => !text || text.length > 160))
    return { items: [], error: 'Keep each checklist item to 160 characters or fewer.' };
  const used = new Set<string>();
  const matches = entries.map(({ text }) => {
    const same = previous.find((item) => item.text === text && !used.has(item.id));
    if (same) used.add(same.id);
    return same;
  });
  return {
    items: entries.map(({ text, section }, index) => {
      // A reworded item keeps its id, because recorded days refer to that id.
      const before = previous.length === entries.length ? previous[index] : undefined;
      const reworded =
        before && !used.has(before.id) && isRewording(before.text, text) ? before : undefined;
      const existing = matches[index] ?? reworded;
      return {
        id: existing?.id ?? crypto.randomUUID(),
        text,
        done: existing?.done ?? false,
        ...(section ? { section } : {}),
      };
    }),
  };
}

export function checklistToForm(items: ChecklistItem[]): string {
  let section: string | undefined;
  return items
    .flatMap((item) => {
      const lines: string[] = [];
      if (item.section !== section) {
        section = item.section;
        if (section) lines.push(`# ${section}`);
      }
      lines.push(item.section ? `- ${item.text}` : item.text);
      return lines;
    })
    .join('\n');
}

export function checklistActiveOn(
  task: {
    scheduledDate: string | null;
    dueDate: string | null;
    status: string;
    recurrence?: string;
  },
  date: string,
) {
  // An overdue one-time task is carried over to today, and so is its checklist.
  const open = task.recurrence === 'once' && !['done', 'cancelled'].includes(task.status);
  return (
    task.status !== 'cancelled' &&
    Boolean(
      task.scheduledDate &&
      date >= task.scheduledDate &&
      (open || !task.dueDate || date <= task.dueDate),
    )
  );
}
