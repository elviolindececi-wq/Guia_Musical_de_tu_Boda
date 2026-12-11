import { useEffect, useState } from "react";
import { supabase } from "./App.jsx";

// Panel de administración (/admin): habilitar acceso a emails que pagaron por otra vía.
const GREEN = "#4A5E3A";
const label = { display: "block", textAlign: "left", fontFamily: "'Lora',serif", fontSize: ".76rem", fontWeight: 700, color: GREEN };
const card = { background: "#FFFDF7", border: "1px solid rgba(74,94,58,.16)", borderRadius: 18, padding: "clamp(18px,4vw,30px)", marginBottom: 18 };
const STATUS_LABEL = { active: "Activo", legacy: "Activo (anterior)", refunded: "Reembolsado", chargeback: "Contracargo", canceled: "Cancelado", revoked: "Revocado" };
const SOURCE_LABEL = { hotmart: "Hotmart", manual: "Manual", legacy: "Anterior" };

function fmtDate(value) {
  if (!value) return "—";
  try { return new Date(value).toLocaleString("es-PY", { dateStyle: "short", timeStyle: "short" }); } catch (e) { return value; }
}

export default function AdminPanel() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [isAdmin, setIsAdmin] = useState(null);
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ email: "", name: "", phone: "", note: "Transferencia" });
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session || null); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s || null));
    return () => sub?.subscription?.unsubscribe();
  }, []);

  async function api(method, body, query = "") {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch(`/api/admin-access${query}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    const payload = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, payload };
  }

  async function load(search = q) {
    setErr("");
    const r = await api("GET", null, search ? `?q=${encodeURIComponent(search)}` : "");
    if (r.status === 403) { setIsAdmin(false); return; }
    if (!r.ok) { setErr(r.payload?.error || "No pudimos cargar la lista."); return; }
    setIsAdmin(true);
    setRows(r.payload.entitlements || []);
  }

  useEffect(() => { if (session) load(""); else setIsAdmin(null); }, [session?.user?.id]);

  async function signIn() {
    setAuthErr(""); setAuthMsg(""); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setAuthErr("Email o contraseña incorrectos.");
  }

  async function sendReset() {
    setAuthErr(""); setAuthMsg("");
    if (!email.trim()) return setAuthErr("Escribí tu email primero.");
    setBusy(true);
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/` });
    setBusy(false);
    setAuthMsg("Te enviamos un enlace para crear o cambiar la contraseña. Después volvé a /admin.");
  }

  async function grant() {
    setMsg(""); setErr("");
    const target = form.email.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return setErr("Escribí un email válido.");
    setBusy(true);
    const r = await api("POST", { action: "grant", ...form, email: target });
    setBusy(false);
    if (!r.ok) return setErr(r.payload?.error || "No pudimos dar de alta el acceso.");
    setMsg(`✓ Acceso habilitado para ${target}. Ya puede entrar en tu-boda-organizada.vercel.app → "Ya compré / Ingresar" → crear su contraseña con ese mismo email.`);
    setForm({ email: "", name: "", phone: "", note: "Transferencia" });
    load("");
  }

  async function revoke(target) {
    if (!window.confirm(`¿Quitar el acceso manual de ${target}?`)) return;
    setMsg(""); setErr("");
    const r = await api("POST", { action: "revoke", email: target });
    if (!r.ok) return setErr(r.payload?.error || "No pudimos revocar el acceso.");
    setMsg(`Acceso de ${target} revocado.`);
    load(q);
  }

  const wrap = (children) => (
    <div style={{ minHeight: "100svh", padding: "clamp(18px,4vw,48px) 16px 80px", display: "grid", placeItems: "start center" }}>
      <div style={{ width: "100%", maxWidth: 860 }}>
        <div className="brand-logo" style={{ marginBottom: 6, textAlign: "center" }}>El Violín de Ceci</div>
        <h1 style={{ fontFamily: "'Playfair Display',serif", fontSize: "clamp(1.6rem,5vw,2.2rem)", fontWeight: 600, textAlign: "center", margin: "0 0 22px" }}>Administración · Tu Boda Organizada</h1>
        {children}
      </div>
    </div>
  );

  if (!supabase) return wrap(<p style={card}>Falta configurar Supabase.</p>);
  if (!ready) return wrap(<p style={{ textAlign: "center" }}>Cargando…</p>);

  if (!session) return wrap(
    <div style={{ ...card, maxWidth: 460, margin: "0 auto" }}>
      <p className="brand-copy" style={{ margin: "0 0 18px", textAlign: "center" }}>Ingresá con la cuenta de administración.</p>
      <label style={label} htmlFor="adm-email">Email</label>
      <input id="adm-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="elviolindececi@gmail.com" style={{ marginBottom: 12 }} />
      <label style={label} htmlFor="adm-pass">Contraseña</label>
      <input id="adm-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => e.key === "Enter" && signIn()} style={{ marginBottom: 18 }} />
      {authErr && <p role="alert" style={{ color: "#B5443A", fontFamily: "'Lora',serif", fontSize: ".9rem" }}>{authErr}</p>}
      {authMsg && <p role="status" style={{ color: "#31512C", fontFamily: "'Lora',serif", fontSize: ".9rem" }}>{authMsg}</p>}
      <button className="pbtn" disabled={busy} onClick={signIn} style={{ width: "100%", marginBottom: 10 }}>{busy ? "Ingresando…" : "Ingresar →"}</button>
      <button className="gbtn" disabled={busy} onClick={sendReset} style={{ width: "100%" }}>No tengo contraseña / la olvidé</button>
    </div>
  );

  if (isAdmin === false) return wrap(
    <div style={{ ...card, textAlign: "center" }}>
      <p className="brand-copy">La cuenta <b>{session.user.email}</b> no tiene permisos de administración.</p>
      <button className="gbtn" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
    </div>
  );

  return wrap(<>
    <div style={card}>
      <h2 style={{ fontFamily: "'Playfair Display',serif", margin: "0 0 6px", fontSize: "1.3rem" }}>Dar de alta un acceso</h2>
      <p className="brand-copy" style={{ margin: "0 0 16px", fontSize: ".9rem" }}>Para novias que pagaron por transferencia u otra vía. Usá el mismo email con el que va a ingresar a la app.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "4px 18px" }}>
        <div><label style={label} htmlFor="g-email">Email *</label><input id="g-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="novia@email.com" /></div>
        <div><label style={label} htmlFor="g-name">Nombre</label><input id="g-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Opcional" /></div>
        <div><label style={label} htmlFor="g-phone">Celular</label><input id="g-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Opcional" /></div>
        <div><label style={label} htmlFor="g-note">Medio de pago / nota</label><input id="g-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
      </div>
      <button className="pbtn" disabled={busy} onClick={grant} style={{ width: "100%", marginTop: 18 }}>{busy ? "Guardando…" : "Habilitar acceso →"}</button>
      {msg && <p role="status" style={{ color: "#31512C", background: "rgba(74,94,58,.08)", borderRadius: 10, padding: "10px 12px", fontFamily: "'Lora',serif", fontSize: ".9rem", marginTop: 14 }}>{msg}</p>}
      {err && <p role="alert" style={{ color: "#B5443A", background: "rgba(181,68,58,.07)", borderRadius: 10, padding: "10px 12px", fontFamily: "'Lora',serif", fontSize: ".9rem", marginTop: 14 }}>{err}</p>}
    </div>

    <div style={card}>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 12 }}>
        <h2 style={{ fontFamily: "'Playfair Display',serif", margin: 0, fontSize: "1.3rem", flex: "1 1 200px" }}>Accesos ({rows.length})</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load(q)} placeholder="Buscar email…" style={{ flex: "1 1 200px", fontSize: "1rem" }} />
        <button className="gbtn" onClick={() => load(q)} style={{ minHeight: 42, padding: "8px 18px" }}>Buscar</button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: "'Lora',serif", fontSize: ".84rem" }}>
          <thead><tr style={{ textAlign: "left", color: GREEN }}>
            <th style={{ padding: 8 }}>Email</th><th style={{ padding: 8 }}>Estado</th><th style={{ padding: 8 }}>Origen</th><th style={{ padding: 8 }}>Fecha</th><th style={{ padding: 8 }}></th>
          </tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.id} style={{ borderTop: "1px solid rgba(74,94,58,.12)" }}>
              <td style={{ padding: 8 }}>{r.email}{r.buyer_name ? <div style={{ opacity: .55, fontSize: ".76rem" }}>{r.buyer_name}</div> : null}</td>
              <td style={{ padding: 8 }}>{STATUS_LABEL[r.status] || r.status}</td>
              <td style={{ padding: 8 }}>{SOURCE_LABEL[r.source] || r.source}</td>
              <td style={{ padding: 8, whiteSpace: "nowrap" }}>{fmtDate(r.purchased_at || r.created_at)}</td>
              <td style={{ padding: 8, textAlign: "right" }}>{r.source === "manual" && r.status === "active"
                ? <button onClick={() => revoke(r.email)} style={{ background: "transparent", border: "none", color: "#B5443A", textDecoration: "underline", cursor: "pointer", fontFamily: "'Lora',serif" }}>Quitar</button>
                : null}</td>
            </tr>)}
            {!rows.length && <tr><td colSpan={5} style={{ padding: 14, opacity: .6 }}>Sin resultados.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    <p style={{ textAlign: "center", fontFamily: "'Lora',serif", fontSize: ".85rem" }}>
      Sesión: {session.user.email} · <button onClick={() => supabase.auth.signOut()} style={{ background: "transparent", border: "none", color: GREEN, textDecoration: "underline", cursor: "pointer" }}>Cerrar sesión</button> · <a href="/" style={{ color: GREEN }}>Ir a la app</a>
    </p>
  </>);
}
