import crypto from 'crypto';

const SESSION_COOKIE_NAME = 'catatuang_session';
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 hari

function getSigningSecret() {
  return (
    process.env.SESSION_SECRET ||
    `${process.env.OWNER_PIN || ''}::${process.env.DATABASE_URL || 'catatuang-dev'}`
  );
}

function parseCookies(cookieHeader = '') {
  const result = {};
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  });
  return result;
}

function safeCompare(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyOwnerPin(inputPin) {
  const expected = process.env.OWNER_PIN;
  if (!expected) return false;
  return safeCompare(String(inputPin || '').trim(), String(expected).trim());
}

export function createSessionToken() {
  const exp = Date.now() + SESSION_MAX_AGE_SEC * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'owner', exp })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  if (!safeCompare(sig, expectedSig)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (decoded?.role !== 'owner') return false;
    if (!decoded?.exp || Date.now() > Number(decoded.exp)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isOwnerAuthenticated(req) {
  if (!process.env.OWNER_PIN) {
    return true;
  }
  const cookies = parseCookies(req.headers?.cookie || '');
  const token = cookies[SESSION_COOKIE_NAME];
  return verifySessionToken(token);
}

export function setSessionCookie(res, token) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_MAX_AGE_SEC}`,
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res) {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isProd) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function requireOwnerAccess(req, res) {
  if (!process.env.OWNER_PIN) return true;
  if (isOwnerAuthenticated(req)) return true;

  res.status(401).json({
    error: 'Akses terkunci. Masuk dengan PIN Pemilik untuk mengakses data TiDB Cloud.',
  });
  return false;
}
