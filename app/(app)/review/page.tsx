import { AdjustSection } from '@/components/review/adjust-section';
import { LearnSection } from '@/components/review/learn-section';
import { NoticeSection } from '@/components/review/notice-section';
import { PageHeader } from '@/components/shared/page-header';
import { buildMonthlyReview } from '@/lib/analytics/monthly-review';
import { requireUser } from '@/lib/auth/session';
import { getMonthlyReviewData } from '@/lib/dal/monthly-review';
import { getUserSettings } from '@/lib/dal/user-settings';
import { getTodayInTimezone, shortDate, toDateString } from '@/lib/utils/date';

export const metadata = { title: 'Monthly insights' };

export default async function ReviewPage() {
  const userId = (await requireUser()).id;
  const settings = await getUserSettings(userId);
  const today = toDateString(getTodayInTimezone(settings.timezone));
  const review = buildMonthlyReview(await getMonthlyReviewData(userId, settings, today), today);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        title="Monthly insights"
        description={`What you recorded from ${shortDate(review.start)} to ${shortDate(today)}, and the next steps that need your attention.`}
      />
      <NoticeSection review={review} />
      <LearnSection review={review} />
      <AdjustSection steps={review.nextSteps} />
      <p className="text-xs text-muted-foreground">
        Planned habit percentages include habits assigned to specific days. Flexible weekly habits
        appear in total check-ins. All figures use your saved entries through today.
      </p>
    </div>
  );
}
