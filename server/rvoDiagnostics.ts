import { createHmac, randomBytes } from 'node:crypto';

// Process-scoped key makes identifiers correlatable in this runtime without logging them.
const correlationKey = randomBytes(32);

export function hashRvoIdentifier(value: string | null | undefined): string {
  const normalized = String(value ?? '').trim();
  return normalized
    ? createHmac('sha256', correlationKey).update(normalized).digest('hex').slice(0, 16)
    : 'none';
}
