import { requireUser } from '@/lib/auth/session';
import { headers } from 'next/headers';
import { getUserSettings } from '@/lib/dal/user-settings';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { MobileNav } from '@/components/layout/mobile-nav';
import { AppHeader } from '@/components/layout/app-header';
import { CloudRefresh } from '@/components/providers/cloud-refresh';
import { AndroidCloudRefresh } from '@/components/providers/android-cloud-refresh';
import { Toaster } from '@/components/shared/toaster';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await getUserSettings(user.id);
  const isAndroidApp = (await headers()).get('user-agent')?.includes('LifeOSAndroid/1');

  return (
    <div className={`${isAndroidApp ? 'lifeos-android ' : ''}min-h-screen bg-background`}>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      {isAndroidApp ? <AndroidCloudRefresh /> : <CloudRefresh />}
      <AppSidebar />
      <div className="flex min-h-screen min-w-0 flex-col lg:pl-60">
        <AppHeader user={user} settings={settings} />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 pb-28 pt-5 outline-none md:px-6 lg:p-8"
        >
          {children}
        </main>
      </div>
      <MobileNav />
      <Toaster />
    </div>
  );
}
