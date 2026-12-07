import { createHash, randomBytes } from 'crypto';

export function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export function generateEphemeralToken(): { rawToken: string; tokenHash: string } {
  const raw = `wbds_${randomBytes(24).toString('hex')}`;
  return { rawToken: raw, tokenHash: hashToken(raw) };
}
