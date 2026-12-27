const { getAdminClient } = require('./_access-helper');
const { sendTrialWelcomeEmail } = require('./_email-helper');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return res.status(401).json({ error: 'Falta el token de sesión.' });

    const admin = getAdminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user || !user.email) return res.status(401).json({ error: 'Sesión inválida.' });

    const result = await sendTrialWelcomeEmail({
      to: user.email,
      name: user.user_metadata?.name || '',
    });

    return res.status(200).json({ ok: true, email: result });
  } catch (error) {
    console.error('trial-welcome error:', error);
    return res.status(500).json({ error: 'No pudimos enviar el email de bienvenida.' });
  }
};
