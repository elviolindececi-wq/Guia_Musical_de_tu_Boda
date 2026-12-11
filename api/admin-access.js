const { createClient } = require('@supabase/supabase-js');

// Panel de administración: permite a las cuentas admin habilitar manualmente
// el acceso a emails que pagaron por otra vía (transferencia, efectivo, etc.).
const PRODUCT_CODE = process.env.HOTMART_PRODUCT_CODE || 'W106077396L';
const ADMIN_EMAILS = String(process.env.ADMIN_EMAILS || 'elviolindececi@gmail.com')
  .split(',')
  .map((e) => e.toLowerCase().trim())
  .filter(Boolean);

const FIELDS = 'id,email,status,source,buyer_name,buyer_phone,hotmart_transaction,purchased_at,revoked_at,last_event,user_id,created_at,updated_at';

function getAdminClient() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRole) throw new Error('Faltan VITE_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
  return createClient(url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } });
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return req.body;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });

  try {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return res.status(401).json({ error: 'Falta el token de sesión.' });

    const admin = getAdminClient();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    const user = authData?.user;
    if (authError || !user) return res.status(401).json({ error: 'Sesión inválida.' });

    const adminEmail = String(user.email || '').toLowerCase().trim();
    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return res.status(403).json({ error: 'Esta cuenta no tiene permisos de administración.', is_admin: false });
    }

    if (req.method === 'GET') {
      const q = String(req.query?.q || '').toLowerCase().trim();
      let query = admin
        .from('access_entitlements')
        .select(FIELDS)
        .eq('product_code', PRODUCT_CODE)
        .order('updated_at', { ascending: false })
        .limit(200);
      if (q) query = query.ilike('email', `%${q.replace(/[%_]/g, '')}%`);
      const { data, error } = await query;
      if (error) throw error;
      return res.status(200).json({ is_admin: true, admin_email: adminEmail, entitlements: data || [] });
    }

    // POST: { action: 'grant' | 'revoke', email, name?, phone?, note? }
    const body = parseBody(req);
    const action = String(body.action || 'grant');
    const email = String(body.email || '').toLowerCase().trim();
    if (!validEmail(email)) return res.status(400).json({ error: 'Email inválido.' });

    const now = new Date().toISOString();
    const manualKey = `manual-${email}`;

    if (action === 'grant') {
      const name = String(body.name || '').trim().slice(0, 140) || null;
      const phone = String(body.phone || '').trim().slice(0, 40) || null;
      const note = String(body.note || '').trim().slice(0, 120);
      const { data, error } = await admin
        .from('access_entitlements')
        .upsert({
          product_code: PRODUCT_CODE,
          email,
          status: 'active',
          source: 'manual',
          hotmart_transaction: manualKey,
          buyer_name: name,
          buyer_phone: phone,
          purchased_at: now,
          revoked_at: null,
          last_event: `MANUAL_GRANT by ${adminEmail}${note ? ` · ${note}` : ''}`.slice(0, 250),
          updated_at: now,
        }, { onConflict: 'hotmart_transaction' })
        .select(FIELDS)
        .single();
      if (error) throw error;

      await admin
        .from('purchase_leads')
        .update({ status: 'purchased', hotmart_transaction: manualKey, converted_at: now, updated_at: now })
        .eq('product_code', PRODUCT_CODE)
        .ilike('email', email)
        .in('status', ['new', 'checkout_started']);

      return res.status(200).json({ ok: true, entitlement: data });
    }

    if (action === 'revoke') {
      // Solo se revocan altas manuales: las compras de Hotmart se gestionan por webhook.
      const { data, error } = await admin
        .from('access_entitlements')
        .update({ status: 'revoked', revoked_at: now, last_event: `MANUAL_REVOKE by ${adminEmail}`, updated_at: now })
        .eq('hotmart_transaction', manualKey)
        .select(FIELDS)
        .maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'No hay un alta manual para ese email.' });
      return res.status(200).json({ ok: true, entitlement: data });
    }

    return res.status(400).json({ error: 'Acción no válida.' });
  } catch (error) {
    console.error('admin-access error:', { message: error?.message, code: error?.code, details: error?.details });
    return res.status(500).json({ error: 'No pudimos completar la operación.', detail: error?.message || null });
  }
};
