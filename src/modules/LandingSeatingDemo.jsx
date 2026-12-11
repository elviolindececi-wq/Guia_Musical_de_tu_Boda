import { useMemo, useState } from "react";
import "./LandingSeatingDemo.css";

// Demo de la landing: sentar invitados en mesas, con capacidad, grupos y alertas.
// No guarda nada: es una muestra de cómo se relacionan Invitados ↔ Mesas en la app.

const GROUPS = {
  novia: { label: "Familia de la novia", color: "#C96D5A" },
  novio: { label: "Familia del novio", color: "#4A5E3A" },
  amigos: { label: "Amigos", color: "#C9A96E" },
  trabajo: { label: "Trabajo", color: "#6C7FA6" },
};

const GUESTS = [
  { id: "rosa", name: "Abuela Rosa", group: "novia", rule: "quiet" },
  { id: "marta", name: "Tía Marta", group: "novia" },
  { id: "jorge", name: "Tío Jorge", group: "novia" },
  { id: "sofi", name: "Prima Sofi", group: "novia" },
  { id: "vale", name: "Prima Vale", group: "novia" },
  { id: "beto", name: "Padrino Beto", group: "novia" },
  { id: "carlos", name: "Tío Carlos", group: "novio" },
  { id: "ana", name: "Tía Ana", group: "novio" },
  { id: "raul", name: "Abuelo Raúl", group: "novio", rule: "quiet" },
  { id: "nico", name: "Primo Nico", group: "novio" },
  { id: "ines", name: "Madrina Inés", group: "novio" },
  { id: "cami", name: "Cami", group: "amigos" },
  { id: "juli", name: "Juli", group: "amigos" },
  { id: "tomi", name: "Tomi", group: "amigos" },
  { id: "fer", name: "Fer", group: "amigos" },
  { id: "lu", name: "Lu", group: "amigos" },
  { id: "pablo", name: "Pablo", group: "trabajo" },
  { id: "sole", name: "Sole", group: "trabajo" },
  { id: "diego", name: "Diego", group: "trabajo" },
  { id: "mica", name: "Mica", group: "trabajo" },
];

const AVOID_PAIRS = [["carlos", "marta"]];
const CAPACITY = 6;
const TABLES = [
  { id: 1, x: 19, y: 35 },
  { id: 2, x: 81, y: 35 },
  { id: 3, x: 19, y: 77 },
  { id: 4, x: 81, y: 77, nearDj: true },
];
const AUTO_PLAN = {
  1: ["rosa", "marta", "jorge", "sofi", "vale", "beto"],
  2: ["carlos", "ana", "raul", "nico", "ines"],
  3: ["cami", "juli", "tomi", "fer", "lu"],
  4: ["pablo", "sole", "diego", "mica"],
};

const byId = Object.fromEntries(GUESTS.map((g) => [g.id, g]));
const initials = (name) => name.replace(/^(Abuela|Abuelo|Tía|Tío|Prima|Primo|Padrino|Madrina)\s+/, "").slice(0, 2);

export default function LandingSeatingDemo({ onBuy, trackEvent, priceLabel }) {
  const [seats, setSeats] = useState({}); // guestId -> tableId
  const [selected, setSelected] = useState(null);
  const [openTable, setOpenTable] = useState(null);
  const [flash, setFlash] = useState(null);

  const track = (control, extra = {}) => {
    try { trackEvent?.("salon_demo_interaction", { source: "landing_seating_demo", control, ...extra }); } catch (e) {}
  };

  const tableGuests = useMemo(() => {
    const map = Object.fromEntries(TABLES.map((t) => [t.id, []]));
    Object.entries(seats).forEach(([gid, tid]) => map[tid]?.push(byId[gid]));
    return map;
  }, [seats]);

  const alerts = useMemo(() => {
    const list = [];
    TABLES.forEach((t) => {
      const ids = tableGuests[t.id].map((g) => g.id);
      AVOID_PAIRS.forEach(([a, b]) => {
        if (ids.includes(a) && ids.includes(b)) list.push({ table: t.id, text: `Mesa ${t.id}: ${byId[a].name} y ${byId[b].name} prefieren no compartir mesa.` });
      });
      if (t.nearDj) tableGuests[t.id].filter((g) => g.rule === "quiet").forEach((g) => list.push({ table: t.id, text: `Mesa ${t.id} está al lado del DJ: ${g.name} pidió un lugar tranquilo.` }));
    });
    return list;
  }, [tableGuests]);

  const seatedCount = Object.keys(seats).length;
  const unseated = GUESTS.filter((g) => !seats[g.id]);
  const alertTables = new Set(alerts.map((a) => a.table));

  const pickGuest = (gid) => {
    setSelected((cur) => (cur === gid ? null : gid));
    setOpenTable(null);
    track("guest_selected");
  };

  const seatIn = (tid, gid = selected) => {
    if (!gid) { setOpenTable((cur) => (cur === tid ? null : tid)); return; }
    const current = tableGuests[tid].filter((g) => g.id !== gid).length;
    if (current >= CAPACITY) {
      setFlash({ table: tid, text: `La mesa ${tid} ya está completa (${CAPACITY}/${CAPACITY}).` });
      setTimeout(() => setFlash(null), 2200);
      track("table_full", { table: tid });
      return;
    }
    setSeats((s) => ({ ...s, [gid]: tid }));
    setSelected(null);
    track("guest_seated", { table: tid });
  };

  const unseat = (gid) => {
    setSeats((s) => { const n = { ...s }; delete n[gid]; return n; });
    track("guest_removed");
  };

  const autoSeat = () => {
    const next = {};
    Object.entries(AUTO_PLAN).forEach(([tid, ids]) => ids.forEach((gid) => { next[gid] = Number(tid); }));
    setSeats(next);
    setSelected(null);
    setOpenTable(null);
    track("auto_seat");
  };

  const reset = () => { setSeats({}); setSelected(null); setOpenTable(null); track("reset"); };

  const status = alerts.length
    ? { tone: "warn", text: alerts[0].text }
    : seatedCount === GUESTS.length
      ? { tone: "ok", text: "¡Listo! Todos tienen lugar y no hay conflictos. Así se ve cuando la distribución deja de estar en tu cabeza." }
      : selected
        ? { tone: "info", text: `Ahora tocá la mesa donde querés sentar a ${byId[selected].name}.` }
        : { tone: "info", text: "Tocá un invitado y después una mesa. O probá el orden automático." };

  return (
    <div className="seat-demo">
      <div className="seat-demo-top">
        <div className="seat-demo-counter">
          <strong>{seatedCount}<span>/{GUESTS.length}</span></strong>
          <small>invitados con mesa</small>
          <div className="seat-demo-bar"><i style={{ width: `${(seatedCount / GUESTS.length) * 100}%` }} /></div>
        </div>
        <div className="seat-demo-actions">
          <button type="button" className="seat-demo-auto" onClick={autoSeat}>✨ Ordenar automáticamente</button>
          {seatedCount > 0 && <button type="button" className="seat-demo-reset" onClick={reset}>↺ Reiniciar</button>}
        </div>
      </div>

      <div className="seat-demo-grid">
        <aside className="seat-demo-guests" aria-label="Invitados sin mesa">
          <div className="seat-demo-guests-head">
            <span>Sin mesa</span><b>{unseated.length}</b>
          </div>
          {unseated.length === 0 && <p className="seat-demo-empty">Todos sentados ✓</p>}
          <div className="seat-demo-scroll">
          {Object.entries(GROUPS).map(([gk, g]) => {
            const items = unseated.filter((x) => x.group === gk);
            if (!items.length) return null;
            return (
              <div key={gk} className="seat-demo-group">
                <span className="seat-demo-group-label"><i style={{ background: g.color }} />{g.label}</span>
                <div className="seat-demo-chips">
                  {items.map((guest) => (
                    <button
                      key={guest.id}
                      type="button"
                      draggable
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", guest.id); setSelected(guest.id); }}
                      onClick={() => pickGuest(guest.id)}
                      className={`seat-demo-chip${selected === guest.id ? " is-selected" : ""}`}
                      style={{ "--chip": g.color }}
                    >
                      {guest.name}{guest.rule === "quiet" ? " 🤫" : ""}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          </div>
          <p className="seat-demo-legend">🤫 pidió un lugar tranquilo · Tío Carlos y Tía Marta prefieren no compartir mesa.</p>
        </aside>

        <div className={`seat-demo-room${selected ? " is-picking" : ""}`}>
          <div className="seat-demo-head-table">Mesa principal · Novios</div>
          <div className="seat-demo-dance"><span>Pista</span></div>
          <div className="seat-demo-dj">🎧 DJ</div>
          <div className="seat-demo-bar-zone">Barra</div>

          {TABLES.map((t) => {
            const list = tableGuests[t.id];
            const full = list.length >= CAPACITY;
            return (
              <button
                key={t.id}
                type="button"
                className={`seat-demo-table${full ? " is-full" : ""}${alertTables.has(t.id) ? " is-alert" : ""}${flash?.table === t.id ? " is-flash" : ""}${openTable === t.id ? " is-open" : ""}`}
                style={{ left: `${t.x}%`, top: `${t.y}%` }}
                onClick={() => seatIn(t.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); seatIn(t.id, e.dataTransfer.getData("text/plain")); }}
                aria-label={`Mesa ${t.id}, ${list.length} de ${CAPACITY} lugares ocupados`}
              >
                {Array.from({ length: CAPACITY }).map((_, i) => {
                  const g = list[i];
                  const angle = (i / CAPACITY) * Math.PI * 2 - Math.PI / 2;
                  return (
                    <span
                      key={i}
                      className={`seat-demo-seat${g ? " is-taken" : ""}`}
                      style={{ left: `${50 + Math.cos(angle) * 50}%`, top: `${50 + Math.sin(angle) * 50}%`, background: g ? GROUPS[g.group].color : undefined }}
                      title={g?.name}
                    >{g ? initials(g.name) : ""}</span>
                  );
                })}
                <span className="seat-demo-table-top">
                  <b>Mesa {t.id}</b>
                  <small>{list.length}/{CAPACITY}</small>
                </span>
              </button>
            );
          })}

          {openTable && (
            <div className="seat-demo-popover" role="dialog" aria-label={`Invitados de la mesa ${openTable}`}>
              <div><b>Mesa {openTable}</b><button type="button" onClick={() => setOpenTable(null)} aria-label="Cerrar">×</button></div>
              {tableGuests[openTable].length === 0
                ? <p>Todavía no hay nadie. Elegí un invitado de la lista.</p>
                : tableGuests[openTable].map((g) => (
                  <span key={g.id} className="seat-demo-pop-row">
                    <i style={{ background: GROUPS[g.group].color }} />{g.name}
                    <button type="button" onClick={() => unseat(g.id)}>Quitar</button>
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className={`seat-demo-status is-${flash ? "warn" : status.tone}`} role="status">
        {flash ? `⚠️ ${flash.text}` : `${status.tone === "warn" ? "⚠️ " : status.tone === "ok" ? "✓ " : "👉 "}${status.text}`}
      </div>

      <div className="seat-demo-unlock">
        <span className="seat-demo-unlock-title">En la plataforma completa</span>
        <div className="seat-demo-lock-grid">
          <span>Tu lista real de invitados y confirmaciones</span>
          <span>Mesas redondas, rectangulares e imperiales</span>
          <span>Salón con medidas, pista, barra y decoración</span>
          <span>Exportar el plano y la lista por mesa</span>
        </div>
        <button type="button" className="landing-v11-primary seat-demo-buy" onClick={onBuy}>
          Organizar mis invitados y mesas · {priceLabel}
        </button>
        <small>Esta prueba no guarda información.</small>
      </div>
    </div>
  );
}
