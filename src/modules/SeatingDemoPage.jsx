import { useEffect, useMemo, useState } from "react";
import { buildHotmartCheckoutUrl, trackProductEvent, PURCHASE_PRICE_LABEL, NO_CARD_WHATSAPP_URL } from "../App.jsx";
import { trackBeginCheckout } from "../analytics.js";
import { closeDemoMesas } from "../nav.js";
import "./SeatingDemoPage.css";

// Demo completa del organizador de mesas: invitados, grupos, reglas de conflicto,
// orden automático y capacidad por mesa. No guarda nada.

import { GROUPS, GUESTS, byId, INITIAL_RULES, makeTables, initials, autoAssign } from "./seatingData.js";

export default function SeatingDemoPage() {
  const [tables, setTables] = useState(() => makeTables(6));
  const [seats, setSeats] = useState({});
  const [rules, setRules] = useState(INITIAL_RULES);
  const [selected, setSelected] = useState(null);
  const [openTable, setOpenTable] = useState(null);
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [onlyUnseated, setOnlyUnseated] = useState(true);
  const [ruleForm, setRuleForm] = useState(null);
  const [flash, setFlash] = useState(null);
  const djTableId = tables[tables.length - 1].id;

  useEffect(() => {
    const prev = document.title;
    document.title = "Organizador de mesas · Tu Boda Organizada";
    track("seating_demo_opened");
    return () => { document.title = prev; };
  }, []);

  function track(name, payload = {}) { try { trackProductEvent(name, { source: "seating_demo_page", ...payload }); } catch (e) {} }
  const say = (text, tone = "warn") => { setFlash({ text, tone }); setTimeout(() => setFlash(null), 2600); };

  const tableGuests = useMemo(() => {
    const map = Object.fromEntries(tables.map((t) => [t.id, []]));
    Object.entries(seats).forEach(([gid, tid]) => map[tid]?.push(byId[gid]));
    return map;
  }, [seats, tables]);

  const alerts = useMemo(() => {
    const list = [];
    tables.forEach((t) => {
      const ids = tableGuests[t.id].map((g) => g.id);
      rules.forEach(([a, b]) => { if (ids.includes(a) && ids.includes(b)) list.push({ table: t.id, text: `Mesa ${t.id}: ${byId[a].name} y ${byId[b].name} no deberían compartir mesa.` }); });
      if (t.id === djTableId) tableGuests[t.id].filter((g) => g.quiet).forEach((g) => list.push({ table: t.id, text: `Mesa ${t.id} está junto al DJ y ${g.name} pidió un lugar tranquilo.` }));
    });
    return list;
  }, [tableGuests, rules, djTableId, tables]);
  const alertTables = new Set(alerts.map((a) => a.table));

  const seatedCount = Object.keys(seats).length;
  const capacityTotal = tables.reduce((s, t) => s + t.capacity, 0);
  const visibleGuests = GUESTS.filter((g) =>
    (groupFilter === "all" || g.group === groupFilter) &&
    (!onlyUnseated || !seats[g.id]) &&
    (!query || g.name.toLowerCase().includes(query.toLowerCase())));

  const pick = (gid) => { setSelected((c) => (c === gid ? null : gid)); setOpenTable(null); };

  const clickTable = (tid, gid = selected) => {
    if (!gid) { setOpenTable((c) => (c === tid ? null : tid)); return; }
    const t = tables.find((x) => x.id === tid);
    const others = tableGuests[tid].filter((g) => g.id !== gid).length;
    if (others >= t.capacity) { say(`La mesa ${tid} ya está completa (${t.capacity}/${t.capacity}).`); track("seating_demo_table_full"); return; }
    setSeats((s) => ({ ...s, [gid]: tid }));
    setSelected(null);
    track("seating_demo_guest_seated");
  };

  const unseat = (gid) => setSeats((s) => { const n = { ...s }; delete n[gid]; return n; });

  const runAuto = () => {
    setSeats(autoAssign(tables, rules, djTableId));
    setSelected(null); setOpenTable(null);
    track("seating_demo_auto");
  };

  const addTable = () => {
    if (tables.length >= 9) return say("En la demo hay un máximo de 9 mesas. En la plataforma no hay límite.", "info");
    setTables((ts) => [...ts, { id: ts.length + 1, capacity: 8 }]);
    track("seating_demo_add_table");
  };

  const reset = () => { setTables(makeTables(6)); setSeats({}); setRules(INITIAL_RULES); setSelected(null); setOpenTable(null); track("seating_demo_reset"); };

  const addRule = () => {
    const { a, b } = ruleForm || {};
    if (!a || !b || a === b) return say("Elegí dos invitados distintos.", "info");
    if (rules.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return say("Esa regla ya existe.", "info");
    setRules((r) => [...r, [a, b]]);
    setRuleForm(null);
    track("seating_demo_rule_added");
  };

  const buy = (source) => {
    track("checkout_started", { cta_source: source });
    try { trackBeginCheckout(source); } catch (e) {}
    const url = buildHotmartCheckoutUrl();
    setTimeout(() => { window.location.href = url; }, 160);
  };

  const status = flash
    ? flash
    : alerts.length
      ? { tone: "warn", text: alerts[0].text }
      : seatedCount === GUESTS.length
        ? { tone: "ok", text: "¡Listo! Los 40 invitados tienen lugar y se respetan todas las reglas." }
        : selected
          ? { tone: "info", text: `Tocá la mesa donde querés sentar a ${byId[selected].name}.` }
          : { tone: "info", text: "Tocá un invitado de la lista y después una mesa, o probá el orden automático." };

  return (
    <div className="sdp">
      <header className="sdp-header">
        <button type="button" className="sdp-back" onClick={() => { track("seating_demo_back"); closeDemoMesas(); }}>← Volver</button>
        <div className="sdp-brand"><span>El Violín de Ceci</span><b>Tu Boda Organizada</b></div>
        <span className="sdp-badge">Demo · 10% de la app</span>
      </header>

      <main className="sdp-main">
        <section className="sdp-intro">
          <h1>Organizador de mesas</h1>
          <p>Sin estrés por quién se sienta dónde ✨ Probalo con una boda de ejemplo.</p>
          <div className="sdp-percent">
            <div className="sdp-percent-bar"><i /></div>
            <span><b>Esto es apenas un 10% de la app.</b> El organizador de mesas es una parte del módulo de Invitados; además tenés presupuesto, proveedores, checklist, cronograma del día, guía para novios y tu banda sonora con IA.</span>
          </div>
        </section>

        <section className="sdp-card sdp-stats">
          <div className="sdp-stats-row">
            <div><strong>{seatedCount} de {GUESTS.length}</strong><small>invitados sentados</small></div>
            <div className="sdp-stats-meta">{Math.round((seatedCount / GUESTS.length) * 100)}% · {tables.length} mesas · {capacityTotal} lugares</div>
          </div>
          <div className="sdp-progress"><i style={{ width: `${(seatedCount / GUESTS.length) * 100}%` }} /></div>
          <div className="sdp-actions">
            <button type="button" className="sdp-btn is-primary" onClick={runAuto}>✨ Ordenar automáticamente</button>
            <button type="button" className="sdp-btn" onClick={addTable}>+ Agregar mesa</button>
            <button type="button" className="sdp-btn is-ghost" onClick={reset}>↺ Reiniciar</button>
          </div>
        </section>

        <div className="sdp-layout">
          <div className="sdp-side">
            <section className="sdp-card sdp-rules-card">
              <div className="sdp-card-head">
                <h2>⚠️ Reglas de conflicto <span className="sdp-pill is-coral">{rules.length}</span></h2>
                <button type="button" className="sdp-link" onClick={() => setRuleForm(ruleForm ? null : { a: "", b: "" })}>{ruleForm ? "Cancelar" : "+ Agregar regla"}</button>
              </div>
              {ruleForm && (
                <div className="sdp-rule-form">
                  <p>Estas dos personas no pueden sentarse en la misma mesa.</p>
                  <select value={ruleForm.a} onChange={(e) => setRuleForm({ ...ruleForm, a: e.target.value })} aria-label="Invitado A">
                    <option value="">Elegir invitado…</option>
                    {GUESTS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                  <span className="sdp-rule-x">no se sienta con</span>
                  <select value={ruleForm.b} onChange={(e) => setRuleForm({ ...ruleForm, b: e.target.value })} aria-label="Invitado B">
                    <option value="">Elegir invitado…</option>
                    {GUESTS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                  <button type="button" className="sdp-btn is-primary" onClick={addRule}>Agregar regla</button>
                </div>
              )}
              <div className="sdp-rules">
                {rules.map(([a, b], i) => (
                  <span key={`${a}-${b}`} className="sdp-rule">
                    {byId[a].name} <em>✕</em> {byId[b].name}
                    <button type="button" aria-label="Quitar regla" onClick={() => setRules((r) => r.filter((_, j) => j !== i))}>🗑</button>
                  </span>
                ))}
                <span className="sdp-rule is-soft">🤫 Abuela Rosa, Nonna Pía y Abuelo Raúl: lejos del DJ</span>
              </div>
            </section>

            <section className="sdp-card sdp-guests">
              <div className="sdp-card-head">
                <h2>Invitados</h2>
                <span className="sdp-pill">{GUESTS.length - seatedCount} sin mesa</span>
              </div>
              <input className="sdp-search" type="search" placeholder="Buscar…" value={query} onChange={(e) => setQuery(e.target.value)} />
              <div className="sdp-filters">
                <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} aria-label="Filtrar por grupo">
                  <option value="all">Todos los grupos</option>
                  {Object.entries(GROUPS).map(([k, g]) => <option key={k} value={k}>{g.label}</option>)}
                </select>
                <label><input type="checkbox" checked={onlyUnseated} onChange={(e) => setOnlyUnseated(e.target.checked)} /> Solo sin mesa</label>
              </div>
              <div className="sdp-guest-list">
                {visibleGuests.length === 0 && <p className="sdp-empty">{onlyUnseated && seatedCount === GUESTS.length ? "Todos tienen mesa ✓" : "No hay invitados con ese filtro."}</p>}
                {visibleGuests.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    draggable
                    onDragStart={(e) => { e.dataTransfer.setData("text/plain", g.id); setSelected(g.id); }}
                    className={`sdp-guest${selected === g.id ? " is-selected" : ""}`}
                    style={{ "--g": GROUPS[g.group].color }}
                    onClick={() => pick(g.id)}
                  >
                    <i>{initials(g.name)}</i>
                    <span className="sdp-guest-name">{g.name}{g.quiet ? " 🤫" : ""}<small>{GROUPS[g.group].label}</small></span>
                    {seats[g.id]
                      ? <span className="sdp-tag">Mesa {seats[g.id]}</span>
                      : <span className={`sdp-status is-${g.status}`}>{g.status === "ok" ? "Confirmado" : "Pendiente"}</span>}
                  </button>
                ))}
              </div>
            </section>
          </div>

          <section className={`sdp-card sdp-room${selected ? " is-picking" : ""}`}>
            <div className="sdp-room-top">
              <span className="sdp-head-table">Mesa principal · Novios</span>
              <span className="sdp-dance">Pista de baile</span>
            </div>
            <div className="sdp-tables">
              {tables.map((t) => {
                const list = tableGuests[t.id];
                const full = list.length >= t.capacity;
                return (
                  <div key={t.id} className="sdp-table-wrap">
                    <button
                      type="button"
                      className={`sdp-table${full ? " is-full" : ""}${alertTables.has(t.id) ? " is-alert" : ""}${openTable === t.id ? " is-open" : ""}`}
                      onClick={() => clickTable(t.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => { e.preventDefault(); const gid = e.dataTransfer.getData("text/plain"); if (gid) clickTable(t.id, gid); }}
                      aria-label={`Mesa ${t.id}, ${list.length} de ${t.capacity}`}
                    >
                      {Array.from({ length: t.capacity }).map((_, i) => {
                        const g = list[i];
                        const ang = (i / t.capacity) * Math.PI * 2 - Math.PI / 2;
                        return <span key={i} className={`sdp-seat${g ? " is-taken" : ""}`} title={g?.name}
                          style={{ left: `${50 + Math.cos(ang) * 39}%`, top: `${50 + Math.sin(ang) * 39}%`, background: g ? GROUPS[g.group].color : undefined }}>{g ? initials(g.name) : ""}</span>;
                      })}
                      <span className="sdp-table-top"><b>Mesa {t.id}</b><small>{list.length}/{t.capacity}</small></span>
                    </button>
                    {t.id === djTableId && <span className="sdp-dj">🎧 junto al DJ</span>}
                    {openTable === t.id && (
                      <div className="sdp-pop">
                        <div><b>Mesa {t.id}</b><button type="button" onClick={() => setOpenTable(null)} aria-label="Cerrar">×</button></div>
                        {list.length === 0 ? <p>Vacía. Elegí un invitado de la lista.</p> : list.map((g) => (
                          <span key={g.id} className="sdp-pop-row"><i style={{ background: GROUPS[g.group].color }} />{g.name}<button type="button" onClick={() => unseat(g.id)}>Quitar</button></span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="sdp-legend">
              {Object.entries(GROUPS).map(([k, g]) => <span key={k}><i style={{ background: g.color }} />{g.label}</span>)}
            </div>
          </section>
        </div>

        <div className={`sdp-status-bar is-${status.tone}`} role="status">
          {status.tone === "warn" ? "⚠️ " : status.tone === "ok" ? "🎉 " : "👉 "}{status.text}
        </div>

        <section className="sdp-card sdp-full">
          <h2>El otro 90%: lo que tenés en tu cuenta</h2>
          <ul>
            <li>Tu lista de invitados con confirmaciones, grupos y restricciones</li>
            <li>Mesas redondas, rectangulares e imperiales, con las medidas de tu salón</li>
            <li>Presupuesto, proveedores, checklist, cronograma y música en el mismo lugar</li>
            <li>Exportar la lista por mesa para el salón o el catering</li>
            <li>Banda Sonora de Boda: tu guion musical personalizado con IA</li>
            <li>Guía para novios y 9 recursos Excel</li>
          </ul>
        </section>
      </main>

      <footer className="sdp-sticky">
        <div>
          <button type="button" className="sdp-buy" onClick={() => buy("seating_demo_sticky")}>Organizar mi boda · {PURCHASE_PRICE_LABEL} →</button>
          <a href={NO_CARD_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("no_card_whatsapp_click", { placement: "seating_demo" })}>¿No tenés tarjeta? Escribinos por WhatsApp</a>
        </div>
      </footer>
    </div>
  );
}
