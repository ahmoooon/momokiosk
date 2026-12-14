'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';

/** A staff page failed on the server. Staff pages are English only. */
export default function StaffError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error('staff page failed:', (error as Error)?.message);
  }, [error]);
  return (
    <div role="alert" className="flex flex-col gap-4 rounded-tile border-3 border-ink bg-white p-6">
      <h1 className="text-2xl font-bold">This page didn&apos;t load</h1>
      <p>Something went wrong on our side. Try again; if it keeps happening, check the connection and the Supabase status.</p>
      <div>
        <Button onClick={() => retry()}>Try again</Button>
      </div>
    </div>
  );
}
