import Link from 'next/link';
import { AccountSection } from '@/components/account/account-section';
import { requireUser } from '@/lib/auth/session';
import { getMealTemplates } from '@/lib/dal/nutrition';
import { getUserSettings } from '@/lib/dal/user-settings';
import { LegalLinks } from '@/components/legal/legal-links';
import { NutritionSettings } from '@/components/nutrition/nutrition-settings';
import { BackupImport } from '@/components/settings/backup-import';
import { SettingsForm } from '@/components/settings/settings-form';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const user = await requireUser();
  const [settings, meals] = await Promise.all([
    getUserSettings(user.id),
    getMealTemplates(user.id),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" />

      <AccountSection />
      <SettingsForm defaultValues={settings} />
      <NutritionSettings enabled={settings.nutritionEnabled} meals={meals} />

      <section aria-labelledby="data-heading" className="rounded-2xl border bg-card">
        <div className="px-4 pt-5 sm:px-6">
          <h2 id="data-heading" className="text-lg font-semibold tracking-tight">
            Your data
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Backups include private notes and reviews, so keep the file somewhere you trust.
          </p>
        </div>
        <div className="mt-2 divide-y">
          <div className="flex flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h3 className="font-semibold">Starter plan</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Add example goals, tasks and habits, then change them to fit.
              </p>
            </div>
            <Button asChild variant="outline" className="shrink-0">
              <Link href="/settings/life-os">Open setup</Link>
            </Button>
          </div>
          <div className="flex flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h3 className="font-semibold">Export your data</h3>
              <p className="mt-0.5 text-sm text-muted-foreground">
                One JSON file with your plans, progress, notes and reviews.
              </p>
            </div>
            <Button asChild variant="outline" className="shrink-0">
              <a href="/api/export" download>
                Download backup
              </a>
            </Button>
          </div>
          <BackupImport />
        </div>
      </section>

      <LegalLinks />
    </div>
  );
}
