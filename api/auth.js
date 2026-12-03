import {
  verifyOwnerPin,
  createSessionToken,
  isOwnerAuthenticated,
  setSessionCookie,
  clearSessionCookie,
} from './_auth.js';

export default async function handler(req, res) {
  const cloudConfigured = Boolean(process.env.DATABASE_URL);
  const pinRequired = Boolean(process.env.OWNER_PIN);

  if (req.method === 'GET') {
    const authenticated = pinRequired ? isOwnerAuthenticated(req) : false;
    return res.status(200).json({
      cloudConfigured,
      pinRequired,
      authenticated,
    });
  }

  if (req.method === 'POST') {
    if (!pinRequired) {
      return res.status(400).json({
        error: 'OWNER_PIN belum diatur di Environment Variables server.',
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { pin } = body || {};

    if (!verifyOwnerPin(pin)) {
      return res.status(401).json({ error: 'PIN / Password pemilik salah.' });
    }

    const token = createSessionToken();
    setSessionCookie(res, token);
    return res.status(200).json({
      cloudConfigured,
      pinRequired,
      authenticated: true,
    });
  }

  if (req.method === 'DELETE') {
    clearSessionCookie(res);
    return res.status(200).json({
      cloudConfigured,
      pinRequired,
      authenticated: false,
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
