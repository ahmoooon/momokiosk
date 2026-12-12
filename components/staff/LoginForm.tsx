'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';

export function LoginForm() {
  const t = useTranslations();
  const router = useRouter();
  const id = useId();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/staff/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        router.replace('/staff');
        router.refresh();
        return;
      }
      setError(res.status === 401 || res.status === 400 ? t('staff.login.wrongPassword') : t('errors.server_error'));
    } catch {
      setError(t('errors.network'));
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <label htmlFor={id} className="font-bold">
        {t('staff.login.password')}
      </label>
      <input
        id={id}
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-11 rounded-input border-3 border-ink bg-white px-3 text-base"
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="rounded-xl border-2 border-peach bg-white px-3 py-2 font-bold">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy || password.length === 0}>
        {t('staff.login.submit')}
      </Button>
    </form>
  );
}
