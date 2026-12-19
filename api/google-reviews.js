// api/google-reviews.js — Reseñas de Google del perfil de El Violín de Ceci (Places API New)
// Variables de entorno en Vercel:
//   GOOGLE_PLACES_API_KEY  clave restringida a "Places API (New)"
//   GOOGLE_PLACE_ID        (opcional) ID del lugar; si falta, se busca una vez por nombre.
// La respuesta queda en la caché de Vercel unas horas para no consultar a Google en cada visita.

const ALLOWED = ["https://elviolindececi.com", "https://www.elviolindececi.com", "http://localhost", "http://127.0.0.1"];
let placeIdMemo = null;

async function findPlaceId(key) {
  if (process.env.GOOGLE_PLACE_ID) return process.env.GOOGLE_PLACE_ID;
  if (placeIdMemo) return placeIdMemo;
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id" },
    body: JSON.stringify({ textQuery: "El Violín de Ceci violinista bodas Asunción Paraguay", languageCode: "es" }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j?.error?.message || `searchText ${r.status}`);
  placeIdMemo = j.places?.[0]?.id || null;
  if (!placeIdMemo) throw new Error("No se encontró el perfil de Google");
  return placeIdMemo;
}

export default async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (ALLOWED.some((o) => origin.startsWith(o))) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  if (req.method === "OPTIONS") return res.status(204).end();

  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return res.status(503).json({ configured: false });
  try {
    const id = await findPlaceId(key);
    const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=es&regionCode=PY`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "displayName,rating,userRatingCount,googleMapsUri,reviews" },
    });
    const p = await r.json();
    if (!r.ok) throw new Error(p?.error?.message || `details ${r.status}`);
    const reviews = (p.reviews || []).map((v) => ({
      rating: v.rating,
      text: v.originalText?.text || v.text?.text || "",
      when: v.relativePublishTimeDescription || "",
      published: v.publishTime || null,
      author: v.authorAttribution?.displayName || "Usuario de Google",
      authorUri: v.authorAttribution?.uri || null,
      authorPhoto: v.authorAttribution?.photoUri || null,
      uri: v.googleMapsUri || null,
    })).filter((v) => v.text);
    res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
    return res.status(200).json({
      configured: true,
      name: p.displayName?.text || "El Violín de Ceci",
      rating: p.rating ?? null,
      count: p.userRatingCount ?? 0,
      mapsUri: p.googleMapsUri || null,
      reviewUri: "https://g.page/r/Cfdemfq4x3GZEBM/review",
      reviews,
    });
  } catch (e) {
    res.setHeader("Cache-Control", "public, s-maxage=300");
    return res.status(502).json({ configured: true, error: String(e.message || e) });
  }
}
