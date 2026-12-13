import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { useStore } from '@/store';
import { BottomNav, MicFab } from './common';
import { Onboarding } from './Onboarding';
import { PageSkeleton } from '@/components/ui';

/** Mobile-first farmer app; on wider screens it sits in a phone-width frame so the demo reads like the real device. */
export function FarmerLayout() {
  const onboarded = useStore((s) => s.session.onboarded);
  return (
    <div className="md:py-6">
      <div className="relative mx-auto flex min-h-[calc(100dvh-56px)] w-full max-w-[430px] flex-col bg-bg md:min-h-[820px] md:overflow-hidden md:rounded-[32px] md:border md:border-border md:shadow-2xl">
        {onboarded ? (
          <>
            <main className="flex-1 px-4 pb-24 pt-4">
              <Suspense fallback={<PageSkeleton />}>
                <Outlet />
              </Suspense>
            </main>
            <MicFab />
            <BottomNav />
          </>
        ) : (
          <Onboarding />
        )}
      </div>
    </div>
  );
}
