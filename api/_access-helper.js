const { createClient } = require('@supabase/supabase-js');

const PRODUCT_CODE = process.env.HOTMART_PRODUCT_CODE || 'W106077396L';
const TRIAL_DAYS = 15;
const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;
const TRIAL_LAUNCH_AT = Date.parse(process.env.TRIAL_LAUNCH_AT || '2026-12-27T00:00:00Z');

const ACTIVE_STATUSES = new Set(['active', 'legacy']);
const BLOCKED_STATUSES = new Set(['refunded', 'chargeback', 'canceled', 'revoked']);

function getAdminClient() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRole) throw new Error('Faltan VITE_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.');
  return createClient(url, serviceRole, { auth: { persistSession: false, autoRefreshToken: false } });
}

function pickBestEntitlement(rows) {
  if (!Array.isArray(rows) || !rows.length) return null;
  return (
    rows.find((r) => ACTIVE_STATUSES.has(r.status)) ||
    rows.find((r) => BLOCKED_STATUSES.has(r.status)) ||
    rows[0]
  );
}

async function evaluateUserAccess(admin, user) {
  const normalizedEmail = String(user.email || '').toLowerCase().trim();
  const selectFields = 'id,status,source,purchased_at,hotmart_transaction,user_id,email,updated_at';

  const byUser = await admin
    .from('access_entitlements')
    .select(selectFields)
    .eq('product_code', PRODUCT_CODE)
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(5);

  if (byUser.error) throw byUser.error;
  let entitlement = pickBestEntitlement(byUser.data);

  if ((!entitlement || !ACTIVE_STATUSES.has(entitlement.status)) && normalizedEmail) {
    const byEmail = await admin
      .from('access_entitlements')
      .select(selectFields)
      .eq('product_code', PRODUCT_CODE)
      .ilike('email', normalizedEmail)
      .order('updated_at', { ascending: false })
      .limit(5);

    if (byEmail.error) throw byEmail.error;
    const emailMatch = pickBestEntitlement(byEmail.data);

    if (emailMatch && (!entitlement || ACTIVE_STATUSES.has(emailMatch.status))) {
      entitlement = emailMatch;
      if (!entitlement.user_id) {
        const linked = await admin
          .from('access_entitlements')
          .update({ user_id: user.id, updated_at: new Date().toISOString() })
          .eq('id', entitlement.id)
          .select(selectFields)
          .single();
        if (linked.error) throw linked.error;
        entitlement = linked.data;
      }
    }
  }

  if (entitlement && ACTIVE_STATUSES.has(entitlement.status)) {
    return {
      has_access: true,
      access_type: entitlement.status,
      is_trial: false,
      can_download: true,
      trial_expired: false,
      days_remaining: null,
      trial_ends_at: null,
      entitlement,
      product_code: PRODUCT_CODE,
    };
  }

  if (entitlement && BLOCKED_STATUSES.has(entitlement.status)) {
    return {
      has_access: false,
      access_type: entitlement.status,
      is_trial: false,
      can_download: false,
      trial_expired: false,
      days_remaining: 0,
      trial_ends_at: null,
      entitlement,
      product_code: PRODUCT_CODE,
    };
  }

  // Usuarios existentes antes del lanzamiento de la prueba conservan acceso completo.
  const createdAtMs = user.created_at ? new Date(user.created_at).getTime() : Date.now();
  if (Number.isFinite(TRIAL_LAUNCH_AT) && Number.isFinite(createdAtMs) && createdAtMs < TRIAL_LAUNCH_AT) {
    return {
      has_access: true,
      access_type: 'legacy',
      is_trial: false,
      can_download: true,
      trial_expired: false,
      days_remaining: null,
      trial_ends_at: null,
      entitlement: null,
      product_code: PRODUCT_CODE,
    };
  }

  const trialEndsAtMs = createdAtMs + TRIAL_MS;
  const now = Date.now();

  if (now < trialEndsAtMs) {
    const daysRemaining = Math.max(1, Math.ceil((trialEndsAtMs - now) / (24 * 60 * 60 * 1000)));
    return {
      has_access: true,
      access_type: 'trial',
      is_trial: true,
      can_download: false,
      trial_expired: false,
      days_remaining: daysRemaining,
      trial_ends_at: new Date(trialEndsAtMs).toISOString(),
      entitlement: null,
      product_code: PRODUCT_CODE,
    };
  }

  return {
    has_access: false,
    access_type: 'trial_expired',
    is_trial: false,
    can_download: false,
    trial_expired: true,
    days_remaining: 0,
    trial_ends_at: new Date(trialEndsAtMs).toISOString(),
    entitlement: null,
    product_code: PRODUCT_CODE,
  };
}

module.exports = {
  PRODUCT_CODE,
  TRIAL_DAYS,
  getAdminClient,
  evaluateUserAccess,
};
