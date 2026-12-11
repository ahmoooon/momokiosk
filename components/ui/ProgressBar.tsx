export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="h-3 w-full overflow-hidden border border-ink bg-paper"
    >
      <div className="h-full bg-ink transition-[width] duration-200 ease-linear" style={{ width: `${pct}%` }} />
    </div>
  );
}
