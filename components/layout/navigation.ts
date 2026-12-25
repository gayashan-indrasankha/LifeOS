import {
  BriefcaseBusiness,
  CalendarDays,
  ChartColumn,
  LayoutDashboard,
  ListTodo,
  NotebookPen,
  Repeat2,
  Settings,
  Target,
} from 'lucide-react';

export const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Today', href: '/today', icon: ListTodo },
  { name: 'Week', href: '/week', icon: CalendarDays },
  { name: 'Habits', href: '/habits', icon: Repeat2 },
  { name: 'Goals & Projects', shortName: 'Goals', href: '/goals', icon: Target },
  { name: 'Career', href: '/goals/evidence', icon: BriefcaseBusiness },
  { name: 'Monthly insights', href: '/review', icon: ChartColumn },
  { name: 'Journal', href: '/notes', icon: NotebookPen },
  { name: 'Settings', href: '/settings', icon: Settings },
];

/** The longest matching entry wins, so /goals/evidence marks Career and not Goals. */
export function isActivePath(pathname: string, href: string) {
  const match = navigation
    .map((item) => item.href)
    .filter((path) => pathname === path || pathname.startsWith(`${path}/`))
    .sort((a, b) => b.length - a.length)[0];
  return match === href;
}
