// api/ping.js — Keep-alive para los proyectos Supabase Free
// 1) Tu Boda Organizada (variables de entorno VITE_SUPABASE_*)
// 2) Web Ceci · Private Wedding Experience (función pública pwe_ping, sin datos de parejas)
// Se llama desde el cron de Vercel (vercel.json) y desde cron-job.org cada 5 días.

const WEB_CECI_URL = "https://otpuehfoxrlhjskncebz.supabase.co";
const WEB_CECI_KEY = "sb_publishable_lSkLpUm7iNYkW0iuf-8u2g_oCL1ya9t"; // clave pública

async function pingTbo() {
  const SB_URL = process.env.VITE_SUPABASE_URL;
  const SB_KEY = process.env.VITE_SUPABASE_ANON_KEY;
  if (!SB_URL || !SB_KEY) throw new Error("Missing env vars");
  const r = await fetch(`${SB_URL}/rest/v1/wedding_data?select=user_id&limit=1`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
  });
  if (!r.ok) throw new Error(`Supabase status ${r.status}`);
}

async function pingWebCeci() {
  const r = await fetch(`${WEB_CECI_URL}/rest/v1/rpc/pwe_ping`, {
    method: "POST",
    headers: { apikey: WEB_CECI_KEY, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!r.ok) throw new Error(`Web Ceci status ${r.status}`);
}

export default async function handler(req, res) {
  const [tbo, ceci] = await Promise.allSettled([pingTbo(), pingWebCeci()]);
  const ok = tbo.status === "fulfilled" && ceci.status === "fulfilled";
  res.status(ok ? 200 : 500).json({
    ok,
    timestamp: new Date().toISOString(),
    tu_boda_organizada: tbo.status === "fulfilled" ? "activo ✓" : tbo.reason?.message,
    web_ceci: ceci.status === "fulfilled" ? "activo ✓" : ceci.reason?.message,
  });
}
