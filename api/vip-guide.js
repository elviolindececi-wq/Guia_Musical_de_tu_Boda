// api/vip-guide.js — Regalo para Novios VIP (bodas con Ceci): la guía completa "Nos comprometimos, ¿y ahora qué?".
// Valida la sesión de Novias VIP (proyecto Supabase "Web Ceci") y entrega un link temporal al PDF privado de Tu Boda Organizada.
import { createClient } from "@supabase/supabase-js";

const WEB_CECI_URL = "https://otpuehfoxrlhjskncebz.supabase.co";
const WEB_CECI_KEY = "sb_publishable_lSkLpUm7iNYkW0iuf-8u2g_oCL1ya9t"; // clave pública
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET = process.env.FULL_GUIDE_BUCKET || "private-guides";
const FILE_PATH = process.env.FULL_GUIDE_PATH || "Nos-comprometimos-y-ahora-que-El-Violin-de-Ceci.pdf";
const ALLOWED = ["https://elviolindececi.com", "https://www.elviolindececi.com", "http://127.0.0.1", "http://localhost"];

export default async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED.some((o) => origin.startsWith(o))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  }
  res.setHeader("Vary", "Origin");
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Método no permitido." });

  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return res.status(401).json({ error: "Ingresá a Novias VIP para descargar tu guía." });
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return res.status(500).json({ error: "La descarga todavía no está configurada." });

  try {
    const headers = { apikey: WEB_CECI_KEY, Authorization: auth };
    const u = await fetch(`${WEB_CECI_URL}/auth/v1/user`, { headers });
    if (!u.ok) return res.status(401).json({ error: "Tu sesión venció. Volvé a ingresar a Novias VIP." });
    // Las reglas de Novias VIP solo devuelven las bodas de esta persona (o todas, si es del equipo de Ceci).
    const w = await fetch(`${WEB_CECI_URL}/rest/v1/pwe_weddings?select=id,violinist&limit=50`, { headers });
    const weddings = w.ok ? await w.json() : [];
    const adm = await fetch(`${WEB_CECI_URL}/rest/v1/rpc/pwe_is_admin`, { method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}" });
    const isAdmin = adm.ok ? (await adm.json()) === true : false;
    if (!isAdmin && !weddings.some((x) => x.violinist !== "equipo")) {
      return res.status(403).json({ error: "La guía es un regalo para las parejas Novios VIP." });
    }
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(FILE_PATH, 120, { download: "Nos-comprometimos-y-ahora-que-GUIA-COMPLETA.pdf" });
    if (error || !data?.signedUrl) { console.error("vip-guide signed url", error); return res.status(500).json({ error: "No pudimos preparar la guía. Probá de nuevo en unos minutos." }); }
    return res.status(200).json({ url: data.signedUrl });
  } catch (e) {
    console.error("vip-guide", e);
    return res.status(500).json({ error: "No pudimos preparar la descarga." });
  }
}
