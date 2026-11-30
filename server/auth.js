import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const sessionCookieName = 'techzone_session';
export const sessionSeconds = 8 * 60 * 60;
const passwordOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const derivePassword = promisify(scrypt);
const dummySalt = randomBytes(16).toString('hex');
const dummyHash = randomBytes(32);

export function passwordRecord(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 32, passwordOptions).toString('hex');
  return { salt, hash };
}

export async function credentialsMatch(account, password) {
  const actual = await derivePassword(password, account?.password_salt ?? dummySalt, 32, passwordOptions);
  const expected = account ? Buffer.from(account.password_hash, 'hex') : dummyHash;
  return timingSafeEqual(actual, expected) && !!account;
}

export const newSessionToken = () => randomBytes(32).toString('base64url');
export const sessionHash = token => createHash('sha256').update(token).digest('hex');

export function sessionToken(request) {
  const cookie = request.headers.get('cookie') ?? '';
  return cookie.match(/(?:^|;\s*)techzone_session=([A-Za-z0-9_-]{43})(?:;|$)/)?.[1];
}

export function sessionCookie(token, url) {
  const maxAge = token ? sessionSeconds : 0;
  return sessionCookieName + '=' + (token ?? '') + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge
    + (url.protocol === 'https:' ? '; Secure' : '');
}
