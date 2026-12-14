import { cookies } from 'next/headers';

// Lets Playwright show the error pages without breaking the database. Only the
// test server (MAPS_FAKE=1) listens; production never sets that flag.
export type FaultPage = 'playground' | 'big-buns' | 'mall' | 'inbox';
export const FAULT_COOKIE = 'momo_fault';

export function isTestFault(fakeFlag: string | undefined, cookie: string | undefined, page: FaultPage): boolean {
  return fakeFlag === '1' && cookie === page;
}

export async function throwIfTestFault(page: FaultPage): Promise<void> {
  if (process.env.MAPS_FAKE !== '1') return;
  if (isTestFault(process.env.MAPS_FAKE, (await cookies()).get(FAULT_COOKIE)?.value, page)) throw new Error('test fault');
}
