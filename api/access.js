const { getAdminClient, evaluateUserAccess } = require('./_access-helper');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return res.status(401).json({ error: 'Falta el token de sesión.' });

    const admin = getAdminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) return res.status(401).json({ error: 'Sesión inválida.' });

    const access = await evaluateUserAccess(admin, user);
    return res.status(200).json(access);
  } catch (error) {
    console.error('access error:', {
      message: error?.message,
      code: error?.code,
      status: error?.status,
      details: error?.details,
      hint: error?.hint,
    });

    return res.status(500).json({
      error: 'No pudimos verificar el acceso.',
      detail: error?.message || 'Error desconocido',
      code: error?.code || null,
    });
  }
};
