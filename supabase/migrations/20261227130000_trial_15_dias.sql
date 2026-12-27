-- Protege a todos los usuarios actuales antes de activar la prueba gratis de 15 días.
-- Quienes ya tenían cuenta en auth.users conservan acceso 'legacy' permanente.

insert into public.access_entitlements (
  product_code,
  user_id,
  email,
  status,
  source,
  hotmart_transaction,
  purchased_at,
  last_event
)
select
  'W106077396L',
  u.id,
  lower(u.email),
  'legacy',
  'legacy',
  'legacy-' || u.id::text,
  u.created_at,
  'LEGACY_TRIAL_ROLLOUT_MIGRATION'
from auth.users u
where u.email is not null
  and not exists (
    select 1
    from public.access_entitlements e
    where e.product_code = 'W106077396L'
      and (e.user_id = u.id or lower(e.email) = lower(u.email))
  )
on conflict (hotmart_transaction) do update
set user_id = excluded.user_id,
    email = excluded.email,
    updated_at = now();
