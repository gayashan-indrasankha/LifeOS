import { ChangeEmailRow } from '@/components/account/change-email-row';
import { ChangePasswordRow } from '@/components/account/change-password-row';
import { DeleteAccountRow } from '@/components/account/delete-account-row';
import { DevicesRow } from '@/components/account/devices-row';
import { NameRow } from '@/components/account/name-row';
import { TwoStepRow } from '@/components/account/two-step-row';
import { describeDevice } from '@/lib/auth/device';
import { emailEnabled } from '@/lib/auth/server';
import { getCurrentSession } from '@/lib/auth/session';
import { getActiveSessions } from '@/lib/dal/sessions';

export async function AccountSection() {
  const current = await getCurrentSession();
  if (!current) return null;
  const { user, session } = current;
  const devices = (await getActiveSessions(user.id)).map((item) => ({
    id: item.id,
    name: describeDevice(item.userAgent),
    lastUsedAt: item.lastUsedAt.toISOString(),
    current: item.id === session.id,
  }));

  return (
    <section aria-labelledby="account-heading" className="rounded-2xl border bg-card">
      <div className="px-4 pt-5 sm:px-6">
        <h2 id="account-heading" className="text-lg font-semibold tracking-tight">
          Account and security
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Who you are, how you sign in, and where you are signed in.
        </p>
      </div>
      <div className="mt-2 divide-y">
        <NameRow name={user.name} />
        <ChangeEmailRow
          email={user.email}
          verified={user.emailVerified}
          canSendEmail={emailEnabled}
        />
        <ChangePasswordRow />
        {emailEnabled && (
          <TwoStepRow enabled={Boolean(user.twoFactorEnabled)} emailVerified={user.emailVerified} />
        )}
        <DevicesRow devices={devices} />
        <DeleteAccountRow />
      </div>
    </section>
  );
}
