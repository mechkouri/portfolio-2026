// Signed session cookie (no database: it carries its own expiry and signature) and the local-only password.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'admin_session';
export const SESSION_SECONDS = 8 * 60 * 60;

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')): string {
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}

const equal = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function verifyPassword(password: string, stored: string): boolean {
  const value = stored.trim(); // a space or line break often comes along when pasting
  const [kind, salt] = value.split(':');
  return kind === 'scrypt' && !!salt && equal(hashPassword(password, salt), value);
}

// The allowed account is part of the key, so changing it signs everyone out.
const sign = (expires: number, secret: string, account: string) => createHmac('sha256', `${secret}.${account}`).update(String(expires)).digest('hex');

export function createSession(secret: string, account: string, now = Date.now()): string {
  const expires = now + SESSION_SECONDS * 1000;
  return `${expires}.${sign(expires, secret, account)}`;
}

export function hasSession(req: Request, secret: string, account: string, now = Date.now()): boolean {
  const value = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(req.headers.get('cookie') ?? '')?.[1];
  const [expires, signature] = value?.split('.') ?? [];
  return !!signature && Number(expires) > now && equal(signature, sign(Number(expires), secret, account));
}

export function sessionCookie(req: Request, value: string, maxAge = SESSION_SECONDS): string {
  const local = ['localhost', '127.0.0.1'].includes(new URL(req.url).hostname);
  return `${COOKIE}=${value}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${local ? '' : '; Secure'}`;
}
