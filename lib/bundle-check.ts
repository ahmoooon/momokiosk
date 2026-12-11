/**
 * Returns the NAMES of secrets whose name, or whose value (when 8+ chars),
 * appears in any client file. Values are never returned or printed.
 */
export function findLeaks(files: { path: string; content: string }[], secrets: Record<string, string | undefined>): string[] {
  const leaks: string[] = [];
  for (const [name, value] of Object.entries(secrets)) {
    const needles = [name];
    if (value && value.trim().length >= 8) needles.push(value.trim());
    if (files.some((f) => needles.some((n) => f.content.includes(n)))) leaks.push(name);
  }
  return leaks;
}
