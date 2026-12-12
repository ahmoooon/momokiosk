export function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="h-4 w-full overflow-hidden rounded-full border-3 border-ink bg-white"
    >
      <div className="h-full bg-sage transition-[width] duration-200 ease-linear" style={{ width: `${pct}%` }} />
    </div>
  );
}
