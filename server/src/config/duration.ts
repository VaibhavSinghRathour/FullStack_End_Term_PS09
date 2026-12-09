/** Durations like `30s`, `15m`, `12h`, `7d`. */
export const DURATION_PATTERN = /^(\d+)([smhd])$/;

const UNIT_SECONDS: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400 };

export function parseDurationSeconds(value: string): number {
  const match = DURATION_PATTERN.exec(value);
  const amount = match?.[1];
  const unit = match?.[2];
  if (amount === undefined || unit === undefined) {
    throw new Error('Invalid duration format');
  }
  return Number(amount) * (UNIT_SECONDS[unit] ?? 0);
}
