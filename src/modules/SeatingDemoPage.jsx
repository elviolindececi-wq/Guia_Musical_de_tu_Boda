import { useEffect, useMemo, useState } from "react";
import { buildHotmartCheckoutUrl, trackProductEvent, PURCHASE_PRICE_LABEL, PURCHASE_PRICE_USD, NO_CARD_WHATSAPP_URL } from "../App.jsx";
import { trackBeginCheckout } from "../analytics.js";
import { closeDemoMesas } from "../nav.js";
import SalonCanvas from "./SalonCanvas.jsx";
import "./SeatingDemoPage.css";
import "./SalonCanvas.css";

// Demo completa del organizador de mesas: invitados, grupos, reglas de conflicto,
// orden automático y capacidad por mesa. No guarda nada.

import { GROUPS, GUESTS as INITIAL_GUESTS, INITIAL_RULES, makeTables, initials, autoAssign } from "./seatingData.js";

function useIsMobile(query = "(max-width: 760px)") {
  const get = () => typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false;
  const [m, setM] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener ? mq.addEventListener("change", on) : mq.addListener(on);
    return () => { mq.removeEventListener ? mq.removeEventListener("change", on) : mq.removeListener(on); };
  }, [query]);
  return m;
}

export default function SeatingDemoPage() {
  const [tables, setTables] = useState(() => makeTables(6));
  const [guests, setGuests] = useState(INITIAL_GUESTS);
  const byId = useMemo(() => Object.fromEntries(guests.map((g) => [g.id, g])), [guests]);
  const [seats, setSeats] = useState({});
  const [rules, setRules] = useState(INITIAL_RULES);
  const [selected, setSelected] = useState(null);
  const [openTable, setOpenTable] = useState(null);
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [onlyUnseated, setOnlyUnseated] = useState(true);
  const [ruleForm, setRuleForm] = useState(null);
  const [flash, setFlash] = useState(null);
  const isMobile = useIsMobile();
  const [sheetTable, setSheetTable] = useState(null);
  const [sheetPick, setSheetPick] = useState([]);
  const [sheetQuery, setSheetQuery] = useState("");
  const [sheetGroup, setSheetGroup] = useState("all");
  const [rulesOpen, setRulesOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);
  const [roomW, setRoomW] = useState(18);
  const [roomH, setRoomH] = useState(14);
  const [tablePos, setTablePos] = useState({});
  const [guestCard, setGuestCard] = useState(null);   // id del invitado cuya ficha está abierta
  const [addForm, setAddForm] = useState(null);       // {name, group, status, table}
  const openSheet = (tid) => { setSheetTable(tid); setSheetPick([]); setSheetQuery(""); setSheetGroup("all"); track("seating_demo_sheet_opened"); };
  const closeSheet = () => { setSheetTable(null); setSheetPick([]); };

  useEffect(() => {
    if (!sheetTable && !rulesOpen && !sizeOpen && !guestCard && !addForm) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => { if (e.key === "Escape") { setSheetTable(null); setRulesOpen(false); setSizeOpen(false); setGuestCard(null); setAddForm(null); } };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [sheetTable, rulesOpen, sizeOpen, guestCard, addForm]);
  const djTableId = tables[tables.length - 1].id;

  useEffect(() => {
    const prev = document.title;
    document.title = "Organizador de mesas · Tu Boda Organizada";
    track("seating_demo_opened");
    return () => { document.title = prev; };
  }, []);

  function track(name, payload = {}) { try { trackProductEvent(name, { source: "seating_demo_page", ...payload }); } catch (e) {} }
  const say = (text, tone = "warn", ms = 2600) => { setFlash({ text, tone }); setTimeout(() => setFlash(null), ms); };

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
  useEffect(() => {
    if (isMobile && seatedCount === guests.length && !alerts.length) say(`¡Listo! Los ${guests.length} tienen lugar y se respetan todas las reglas.`, "ok", 3800);
  }, [seatedCount === guests.length && !alerts.length]);
  const capacityTotal = tables.reduce((s, t) => s + t.capacity, 0);
  const visibleGuests = guests.filter((g) =>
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
    setSeats(autoAssign(guests, tables, rules, djTableId));
    setSelected(null); setOpenTable(null);
    track("seating_demo_auto");
  };

  const addTable = () => {
    if (tables.length >= 9) return say("En la demo hay un máximo de 9 mesas. En la plataforma no hay límite.", "info");
    setTables((ts) => [...ts, { id: ts.length + 1, capacity: 8 }]);
    track("seating_demo_add_table");
  };

  const reset = () => { setRoomW(18); setRoomH(14); setTablePos({}); setGuests(INITIAL_GUESTS); setTables(makeTables(6)); setSeats({}); setRules(INITIAL_RULES); setSelected(null); setOpenTable(null); track("seating_demo_reset"); };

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
      : seatedCount === guests.length
        ? { tone: "ok", text: `¡Listo! Los ${guests.length} invitados tienen lugar y se respetan todas las reglas.` }
        : selected
          ? { tone: "info", text: `Tocá la mesa donde querés sentar a ${byId[selected].name}.` }
          : { tone: "info", text: "Tocá un invitado de la lista y después una mesa, o probá el orden automático." };

  const companionsOf = (gid) => guests.filter((g) => g.plusOf === gid);
  const moveGuest = (gid, tid) => {
    const t = tables.find((x) => x.id === tid);
    if (!t) return;
    const party = [gid, ...companionsOf(gid).map((c) => c.id)];
    const others = (tableGuests[tid] || []).filter((g) => !party.includes(g.id)).length;
    const free = t.capacity - others;
    if (free <= 0) { say(`La mesa ${tid} ya está completa (${t.capacity}/${t.capacity}).`); return; }
    const moving = party.slice(0, free);
    setSeats((s) => { const n = { ...s }; moving.forEach((id) => { n[id] = tid; }); return n; });
    if (moving.length < party.length) say(`En la Mesa ${tid} solo había lugar para ${moving.length} de ${party.length}. El resto quedó donde estaba.`, "info", 3200);
    track("seating_demo_guest_moved", { party: party.length });
  };
  const moveTable = (tid, p) => { setTablePos((tp) => ({ ...tp, [tid]: p })); track("seating_demo_table_moved"); };
  const openGuest = (gid) => { setGuestCard(gid); track("seating_demo_guest_card"); };
  const canvasProps = { tablePos, onMoveTable: moveTable, onGuestClick: openGuest, onMoveGuest: moveGuest };

  const saveNewGuest = () => {
    const name = (addForm?.name || "").trim();
    if (!name) return say("Escribí el nombre del invitado.", "info");
    const id = `n${Date.now()}`;
    const plus = addForm.plus || 0;
    const party = [{ id, name, group: addForm.group, status: addForm.status, quiet: false }];
    for (let i = 1; i <= plus; i++) party.push({ id: `${id}p${i}`, name: `${name} +${i}`, group: addForm.group, status: addForm.status, quiet: false, plusOf: id });
    setGuests((gs) => [...gs, ...party]);
    if (addForm.table) {
      const t = tables.find((x) => x.id === addForm.table);
      if (t && t.capacity - (tableGuests[t.id] || []).length >= party.length) setSeats((s) => { const n = { ...s }; party.forEach((g) => { n[g.id] = t.id; }); return n; });
    }
    track("seating_demo_guest_added", { seated: !!addForm.table, plus });
    setAddForm(null);
    say(`${name}${plus ? ` y ${plus === 1 ? "su acompañante" : `sus ${plus} acompañantes`}` : ""} ${plus ? "se sumaron" : "se sumó"} a tu lista${addForm.table ? ` en la Mesa ${addForm.table}` : ""}.`, "ok", 2800);
  };
  const freeOf = (tid) => { const t = tables.find((x) => x.id === tid); return t ? t.capacity - (tableGuests[tid] || []).length : 0; };
  const openAdd = (table = null) => { setSheetTable(null); setAddForm({ name: "", group: "amigos", status: "ok", table, plus: 0 }); track("seating_demo_add_guest_opened"); };

  const cardG = guestCard ? byId[guestCard] : null;
  const guestSheet = cardG && (
    <div className="sdp-sheet-wrap" onClick={() => setGuestCard(null)}>
      <div className="sdp-sheet guest-card" role="dialog" aria-label={`Ficha de ${cardG.name}`} onClick={(e) => e.stopPropagation()}>
        <div className="sdp-sheet-handle" />
        <div className="guest-card-head" style={{ "--g": GROUPS[cardG.group].color }}>
          <i>{initials(cardG.name)}</i>
          <div><b>{cardG.name}{cardG.quiet ? " 🤫" : ""}</b><small>{GROUPS[cardG.group].label}{seats[cardG.id] ? ` · Mesa ${seats[cardG.id]}` : " · Sin mesa"}</small></div>
          <button type="button" onClick={() => setGuestCard(null)} aria-label="Cerrar">×</button>
        </div>
        {cardG.plusOf && byId[cardG.plusOf] && <p className="plus-note">👥 Acompañante de <b>{byId[cardG.plusOf].name}</b></p>}
        {companionsOf(cardG.id).length > 0 && <p className="plus-note">👥 Va con {companionsOf(cardG.id).length === 1 ? "1 acompañante" : `${companionsOf(cardG.id).length} acompañantes`}: se mueven juntos de mesa.</p>}
        <div className="guest-card-status">
          {[["ok", "Confirmado"], ["pending", "Pendiente"]].map(([k, l]) => (
            <button key={k} type="button" className={cardG.status === k ? `is-on is-${k}` : ""} onClick={() => setGuests((gs) => gs.map((g) => (g.id === cardG.id || g.plusOf === cardG.id) ? { ...g, status: k } : g))}>{l}</button>
          ))}
        </div>
        {(() => {
          const ruleMates = rules.filter(([a, b]) => a === cardG.id || b === cardG.id).map(([a, b]) => byId[a === cardG.id ? b : a]?.name).filter(Boolean);
          return (ruleMates.length > 0 || cardG.quiet) && (
            <p className="guest-card-note">⚠️ {ruleMates.length ? `No se sienta con ${ruleMates.join(", ")}.` : ""}{cardG.quiet ? " Pidió estar lejos del DJ." : ""}</p>
          );
        })()}
        <span className="guest-card-label">Mover a otra mesa · deslizá →</span>
        <div className="guest-card-tables">
          {tables.map((t) => {
            const list = tableGuests[t.id] || [];
            const here = seats[cardG.id] === t.id;
            const full = !here && list.length >= t.capacity;
            const ids = list.map((g) => g.id);
            const clash = rules.some(([a, b]) => (a === cardG.id && ids.includes(b)) || (b === cardG.id && ids.includes(a))) || (cardG.quiet && t.id === djTableId);
            return (
              <button key={t.id} type="button" disabled={full || here} className={`${here ? "is-here" : ""}${clash ? " is-clash" : ""}`}
                onClick={() => { moveGuest(cardG.id, t.id); }}>
                <span className="guest-card-mini">{Array.from({ length: t.capacity }).map((_, i) => <em key={i} className={i < list.length ? "on" : ""} style={{ transform: `rotate(${(i / t.capacity) * 360}deg) translateY(-19px)` }} />)}<b>{t.id}</b></span>
                <strong>Mesa {t.id}</strong>
                <small>{here ? "Está acá" : full ? "Completa" : `${list.length}/${t.capacity}`}{clash && !here ? " · ⚠️" : ""}</small>
              </button>
            );
          })}
        </div>
        <div className="guest-card-actions">
          {seats[cardG.id] && <button type="button" onClick={() => { const party = [cardG.id, ...companionsOf(cardG.id).map((c) => c.id)]; setSeats((st) => { const n = { ...st }; party.forEach((x) => delete n[x]); return n; }); }}>Quitar de la mesa</button>}
          <button type="button" className="is-danger" onClick={() => { const id = cardG.id; const party = [id, ...companionsOf(id).map((c) => c.id)]; setGuestCard(null); setSeats((s) => { const n = { ...s }; party.forEach((x) => delete n[x]); return n; }); setGuests((gs) => gs.filter((g) => !party.includes(g.id))); setRules((r) => r.filter(([a, b]) => !party.includes(a) && !party.includes(b))); }}>{companionsOf(cardG.id).length ? "Eliminar con acompañantes" : "Eliminar invitado"}</button>
        </div>
      </div>
    </div>
  );

  const addSheet = addForm && (
    <div className="sdp-sheet-wrap" onClick={() => setAddForm(null)}>
      <div className="sdp-sheet" role="dialog" aria-label="Sumar invitado" onClick={(e) => e.stopPropagation()}>
        <div className="sdp-sheet-handle" />
        <div className="sdp-sheet-head">
          <div><b>➕ Sumar invitado</b><small>{guests.length} invitados en la lista</small></div>
          <button type="button" onClick={() => setAddForm(null)} aria-label="Cerrar">×</button>
        </div>
        <input className="sdp-search" autoFocus placeholder="Nombre y apellido" value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} onKeyDown={(e) => e.key === "Enter" && saveNewGuest()} />
        <span className="guest-card-label">Grupo</span>
        <div className="sdp-sheet-groups">
          {Object.entries(GROUPS).map(([k, g]) => <button key={k} type="button" className={addForm.group === k ? "is-on" : ""} style={{ "--g": g.color }} onClick={() => setAddForm({ ...addForm, group: k })}>{g.label}</button>)}
        </div>
        <span className="guest-card-label">Estado</span>
        <div className="guest-card-status">
          {[["ok", "Confirmado"], ["pending", "Pendiente"]].map(([k, l]) => <button key={k} type="button" className={addForm.status === k ? `is-on is-${k}` : ""} onClick={() => setAddForm({ ...addForm, status: k })}>{l}</button>)}
        </div>
        <span className="guest-card-label">¿Va acompañado/a?</span>
        <div className="plus-row">
          <div className="plus-options">
            {[0, 1, 2, 3].map((n) => <button key={n} type="button" className={(addForm.plus || 0) === n ? "is-on" : ""} onClick={() => setAddForm({ ...addForm, plus: n, table: addForm.table && freeOf(addForm.table) < n + 1 ? null : addForm.table })}>{n === 0 ? "Solo/a" : `+${n}`}</button>)}
          </div>
          <div className="salon-stepper">
            <button type="button" onClick={() => setAddForm({ ...addForm, plus: Math.max(0, (addForm.plus || 0) - 1) })} aria-label="Menos acompañantes">−</button>
            <b>{(addForm.plus || 0) + 1} {(addForm.plus || 0) ? "personas" : "persona"}</b>
            <button type="button" onClick={() => { const n = Math.min(8, (addForm.plus || 0) + 1); setAddForm({ ...addForm, plus: n, table: addForm.table && freeOf(addForm.table) < n + 1 ? null : addForm.table }); }} aria-label="Más acompañantes">+</button>
          </div>
        </div>
        {(addForm.plus || 0) > 0 && <p className="plus-note">Se agregan como "{(addForm.name || "Nombre").trim() || "Nombre"} +1"{addForm.plus > 1 ? `, +2…` : ""} y se mueven juntos de mesa.</p>}
        <span className="guest-card-label">Sentar en</span>
        <div className="sdp-sheet-groups">
          <button type="button" className={!addForm.table ? "is-on" : ""} style={{ "--g": "#1A1A14" }} onClick={() => setAddForm({ ...addForm, table: null })}>Sin mesa</button>
          {tables.map((t) => { const n = (tableGuests[t.id] || []).length; return <button key={t.id} type="button" disabled={t.capacity - n < (addForm.plus || 0) + 1} className={addForm.table === t.id ? "is-on" : ""} style={{ "--g": "#4A5E3A" }} onClick={() => setAddForm({ ...addForm, table: t.id })}>Mesa {t.id} · {n}/{t.capacity}</button>; })}
        </div>
        <button type="button" className="sdp-sheet-cta" onClick={saveNewGuest}>{(addForm.plus || 0) ? `Agregar ${(addForm.plus || 0) + 1} personas` : "Agregar a la lista"}</button>
      </div>
    </div>
  );

  const LockedStrip = () => (
    <button type="button" className="salon-lock" onClick={() => { setSizeOpen(true); track("seating_demo_locked_strip"); }}>
      <span className="salon-lock-title">🔒 Con el organizador completo diseñás tu salón real</span>
      <span className="salon-lock-items">Forma del salón (L, U, oval) · mesas redondas, cuadradas, rectangulares e imperiales · medidas de cada mesa · estilos de decoración · pista, barra, torta y mobiliario</span>
      <span className="salon-lock-more">Ver qué incluye →</span>
    </button>
  );

  const sizeSheet = sizeOpen && (
    <div className="sdp-sheet-wrap" onClick={() => setSizeOpen(false)}>
      <div className="sdp-sheet salon-size" role="dialog" aria-label="Medidas del salón" onClick={(e) => e.stopPropagation()}>
        <div className="sdp-sheet-handle" />
        <div className="sdp-sheet-head">
          <div><b>📐 Medidas del salón</b><small>Las mesas se reacomodan solas</small></div>
          <button type="button" onClick={() => setSizeOpen(false)} aria-label="Cerrar">×</button>
        </div>
        <div className="salon-size-presets">
          {[["Íntimo", 12, 10], ["Mediano", 18, 14], ["Grande", 26, 20]].map(([l, w, h]) => (
            <button key={l} type="button" className={roomW === w && roomH === h ? "is-on" : ""} onClick={() => { setRoomW(w); setRoomH(h); setTablePos({}); track("seating_demo_size_preset", { preset: l }); }}>{l}<small>{w} × {h} m</small></button>
          ))}
        </div>
        {[["Ancho", roomW, setRoomW], ["Largo", roomH, setRoomH]].map(([l, v, set]) => (
          <div key={l} className="salon-size-row">
            <span>{l}</span>
            <div className="salon-stepper">
              <button type="button" onClick={() => { set(Math.max(10, v - 1)); setTablePos({}); }} aria-label={`Menos ${l}`}>−</button>
              <b>{v} m</b>
              <button type="button" onClick={() => { set(Math.min(40, v + 1)); setTablePos({}); }} aria-label={`Más ${l}`}>+</button>
            </div>
          </div>
        ))}
        <div className="salon-size-locked">
          <span className="salon-size-locked-title">🔒 En el organizador completo también podés</span>
          <div className="salon-size-chips">
            {["Salón en L, U u oval", "Mesas imperiales", "Mesas rectangulares", "Mesas cuadradas", "Medidas de cada mesa", "Capacidad por mesa", "8 estilos de decoración", "Pista, barra y torta", "Mobiliario y decoración", "Guardar varias versiones"].map((c) => (
              <button key={c} type="button" onClick={() => { say(`"${c}" está en el organizador completo 🔒`, "info"); track("seating_demo_locked_click", { feature: c }); }}>🔒 {c}</button>
            ))}
          </div>
          <button type="button" className="sdp-sheet-cta" onClick={() => buy("seating_demo_size_sheet")}>Desbloquear el diseñador completo · USD {PURCHASE_PRICE_USD} →</button>
        </div>
      </div>
    </div>
  );

  // ---------- Versión celular: mesas primero + panel inferior para sentar varios a la vez ----------
  if (isMobile) {
    const sheetT = sheetTable ? tables.find((t) => t.id === sheetTable) : null;
    const sheetList = sheetT ? tableGuests[sheetT.id] : [];
    const freeSeats = sheetT ? sheetT.capacity - sheetList.length : 0;
    const sheetCandidates = guests.filter((g) => !seats[g.id] &&
      (sheetGroup === "all" || g.group === sheetGroup) &&
      (!sheetQuery || g.name.toLowerCase().includes(sheetQuery.toLowerCase())));
    const conflictWith = (gid) => {
      if (!sheetT) return null;
      const here = [...sheetList.map((g) => g.id), ...sheetPick.filter((x) => x !== gid)];
      const rule = rules.find(([a, b]) => (a === gid && here.includes(b)) || (b === gid && here.includes(a)));
      if (rule) return `no se sienta con ${byId[rule[0] === gid ? rule[1] : rule[0]].name}`;
      if (sheetT.id === djTableId && byId[gid].quiet) return "pidió estar lejos del DJ";
      return null;
    };
    const togglePick = (gid) => setSheetPick((p) => p.includes(gid) ? p.filter((x) => x !== gid) : (p.length >= freeSeats ? p : [...p, gid]));
    const seatPicked = () => {
      if (!sheetPick.length) return;
      setSeats((s) => { const n = { ...s }; sheetPick.forEach((gid) => { n[gid] = sheetT.id; }); return n; });
      track("seating_demo_guest_seated", { count: sheetPick.length, mode: "mobile_sheet" });
      closeSheet();
    };
    const firstAlert = alerts[0];
    const toast = flash
      ? flash
      : firstAlert
        ? { tone: "warn", text: firstAlert.text, table: firstAlert.table }
        : null;

    return (
      <div className="sdp sdp-m">
        <header className="sdp-header">
          <button type="button" className="sdp-back" onClick={() => { track("seating_demo_back"); closeDemoMesas(); }}>← Volver</button>
          <span className="sdp-badge">Demo · 10% de la app</span>
        </header>

        <div className="sdp-m-bar">
          <div className="sdp-m-count">
            <span><b>{seatedCount}</b>/{guests.length} sentados</span>
            <div className="sdp-progress"><i style={{ width: `${(seatedCount / guests.length) * 100}%` }} /></div>
          </div>
          <button type="button" className="sdp-m-auto" onClick={runAuto}>✨ Ordenar</button>
        </div>

        <main className="sdp-m-main">
          <p className="sdp-m-hint">👆 <b>Tocá una mesa</b> para sentar invitados · <b>arrastrala</b> para moverla.</p>
          <div className="sdp-m-tools">
            <button type="button" className="is-strong" onClick={() => openAdd()}>➕ Invitado</button>
            <button type="button" onClick={addTable}>+ Mesa</button>
            <button type="button" onClick={() => { setRulesOpen(true); track("seating_demo_rules_opened"); }}>⚠️ <b>{rules.length}</b></button>
            <button type="button" onClick={reset} aria-label="Reiniciar">↺</button>
          </div>

          <section className="sdp-m-room">
            <SalonCanvas compact {...canvasProps} roomW={roomW} roomH={roomH} tables={tables} tableGuests={tableGuests} djTableId={djTableId} alertTables={alertTables}
              onTableClick={openSheet} onOpenSize={() => { setSizeOpen(true); track("seating_demo_size_opened"); }} />
            <LockedStrip />
            <div className="sdp-legend">
              {Object.entries(GROUPS).map(([k, g]) => <span key={k}><i style={{ background: g.color }} />{g.label}</span>)}
            </div>
          </section>

          <section className="sdp-card sdp-full">
            <p className="sdp-m-percent"><b>Esto es apenas un 10% de la app.</b> Las mesas son una parte del módulo de Invitados.</p>
            <h2>El otro 90%: lo que tenés en tu cuenta</h2>
            <ul>
              <li>Tu lista real de invitados con confirmaciones y restricciones</li>
              <li>Mesas redondas, rectangulares e imperiales con las medidas de tu salón</li>
              <li>Presupuesto, proveedores, checklist y cronograma del día</li>
              <li>Banda Sonora de Boda: tu guion musical con IA</li>
              <li>Guía para novios y 9 recursos Excel</li>
            </ul>
            <a className="sdp-m-wa" href={NO_CARD_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" onClick={() => track("no_card_whatsapp_click", { placement: "seating_demo_mobile" })}>¿No tenés tarjeta? Escribinos por WhatsApp</a>
          </section>
        </main>

        {toast && !sheetTable && !rulesOpen && !sizeOpen && !guestCard && !addForm && (
          <div className={`sdp-m-toast is-${toast.tone}`} role="status">
            <span>{toast.tone === "warn" ? "⚠️ " : toast.tone === "ok" ? "🎉 " : "👉 "}{toast.text}</span>
            {toast.table && <button type="button" onClick={() => openSheet(toast.table)}>Ver</button>}
          </div>
        )}

        <footer className="sdp-m-buybar">
          <button type="button" onClick={() => buy("seating_demo_mobile_bar")}>Organizar mi boda · USD {PURCHASE_PRICE_USD} · pago único →</button>
        </footer>

        {sheetT && (
          <div className="sdp-sheet-wrap" onClick={closeSheet}>
            <div className="sdp-sheet" role="dialog" aria-label={`Sentar invitados en la mesa ${sheetT.id}`} onClick={(e) => e.stopPropagation()}>
              <div className="sdp-sheet-handle" />
              <div className="sdp-sheet-head">
                <div><b>Mesa {sheetT.id}</b><small>{sheetList.length}/{sheetT.capacity} · {freeSeats > 0 ? `${freeSeats} lugares libres` : "completa"}{sheetT.id === djTableId ? " · junto al DJ" : ""}</small></div>
                <button type="button" onClick={closeSheet} aria-label="Cerrar">×</button>
              </div>

              {sheetList.length > 0 && (
                <div className="sdp-sheet-seated">
                  {sheetList.map((g) => (
                    <span key={g.id} style={{ "--g": GROUPS[g.group].color }}><button type="button" className="sdp-chip-name" onClick={() => { setSheetTable(null); openGuest(g.id); }}>{g.name}</button><button type="button" onClick={() => unseat(g.id)} aria-label={`Quitar a ${g.name}`}>×</button></span>
                  ))}
                </div>
              )}

              {freeSeats > 0 ? (<>
                <div className="sdp-sheet-searchrow">
                  <input className="sdp-search" type="search" placeholder="Buscar invitado…" value={sheetQuery} onChange={(e) => setSheetQuery(e.target.value)} />
                  <button type="button" onClick={() => openAdd(sheetT.id)}>➕ Nuevo</button>
                </div>
                <div className="sdp-sheet-groups">
                  {[["all", "Todos", "#1A1A14"], ...Object.entries(GROUPS).map(([k, g]) => [k, g.label.replace("Familia de la ", "Fam. ").replace("Familia del ", "Fam. "), g.color])].map(([k, label, color]) => (
                    <button key={k} type="button" className={sheetGroup === k ? "is-on" : ""} style={{ "--g": color }} onClick={() => setSheetGroup(k)}>{label}</button>
                  ))}
                </div>
                <div className="sdp-sheet-list">
                  {sheetCandidates.length === 0 && <p className="sdp-empty">{guests.length === seatedCount ? "Todos tienen mesa ✓" : "No hay invitados sin mesa con ese filtro."}</p>}
                  {sheetCandidates.map((g) => {
                    const on = sheetPick.includes(g.id);
                    const warn = conflictWith(g.id);
                    const blocked = !on && sheetPick.length >= freeSeats;
                    return (
                      <button key={g.id} type="button" className={`sdp-sheet-row${on ? " is-on" : ""}${blocked ? " is-blocked" : ""}`} style={{ "--g": GROUPS[g.group].color }} onClick={() => togglePick(g.id)}>
                        <span className="sdp-check">{on ? "✓" : ""}</span>
                        <i>{initials(g.name)}</i>
                        <span className="sdp-guest-name">{g.name}{g.quiet ? " 🤫" : ""}<small>{warn ? <em>⚠️ {warn}</em> : GROUPS[g.group].label}</small></span>
                        <span className={`sdp-status is-${g.status}`}>{g.status === "ok" ? "Confirmado" : "Pendiente"}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="sdp-sheet-foot">
                  <button type="button" className="sdp-sheet-cta" disabled={!sheetPick.length} onClick={seatPicked}>
                    {sheetPick.length ? `Sentar ${sheetPick.length} en Mesa ${sheetT.id}` : `Elegí hasta ${freeSeats} invitados`}
                  </button>
                </div>
              </>) : (
                <p className="sdp-sheet-full">Esta mesa está completa. Quitá a alguien para hacer lugar.</p>
              )}
            </div>
          </div>
        )}

        {sizeSheet}
        {guestSheet}
        {addSheet}
        {rulesOpen && (
          <div className="sdp-sheet-wrap" onClick={() => setRulesOpen(false)}>
            <div className="sdp-sheet" role="dialog" aria-label="Reglas de conflicto" onClick={(e) => e.stopPropagation()}>
              <div className="sdp-sheet-handle" />
              <div className="sdp-sheet-head">
                <div><b>⚠️ Reglas de conflicto</b><small>Quién no puede compartir mesa</small></div>
                <button type="button" onClick={() => setRulesOpen(false)} aria-label="Cerrar">×</button>
              </div>
              <div className="sdp-rules">
                {rules.map(([a, b], i) => (
                  <span key={`${a}-${b}`} className="sdp-rule">{byId[a].name} <em>✕</em> {byId[b].name}
                    <button type="button" aria-label="Quitar regla" onClick={() => setRules((r) => r.filter((_, j) => j !== i))}>🗑</button>
                  </span>
                ))}
                <span className="sdp-rule is-soft">🤫 Abuela Rosa, Nonna Pía y Abuelo Raúl: lejos del DJ</span>
              </div>
              <div className="sdp-rule-form">
                <p>Agregar regla nueva</p>
                <select value={ruleForm?.a || ""} onChange={(e) => setRuleForm({ ...(ruleForm || {}), a: e.target.value })} aria-label="Invitado A">
                  <option value="">Elegir invitado…</option>
                  {guests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <span className="sdp-rule-x">no se sienta con</span>
                <select value={ruleForm?.b || ""} onChange={(e) => setRuleForm({ ...(ruleForm || {}), b: e.target.value })} aria-label="Invitado B">
                  <option value="">Elegir invitado…</option>
                  {guests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
                <button type="button" className="sdp-btn is-primary" onClick={addRule}>Agregar regla</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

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
            <div><strong>{seatedCount} de {guests.length}</strong><small>invitados sentados</small></div>
            <div className="sdp-stats-meta">{Math.round((seatedCount / guests.length) * 100)}% · {tables.length} mesas · {capacityTotal} lugares</div>
          </div>
          <div className="sdp-progress"><i style={{ width: `${(seatedCount / guests.length) * 100}%` }} /></div>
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
                    {guests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                  </select>
                  <span className="sdp-rule-x">no se sienta con</span>
                  <select value={ruleForm.b} onChange={(e) => setRuleForm({ ...ruleForm, b: e.target.value })} aria-label="Invitado B">
                    <option value="">Elegir invitado…</option>
                    {guests.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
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
                <h2>Invitados <span className="sdp-pill">{guests.length - seatedCount} sin mesa</span></h2>
                <button type="button" className="sdp-link" onClick={() => openAdd()}>➕ Sumar</button>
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
                {visibleGuests.length === 0 && <p className="sdp-empty">{onlyUnseated && seatedCount === guests.length ? "Todos tienen mesa ✓" : "No hay invitados con ese filtro."}</p>}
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
            <SalonCanvas {...canvasProps} roomW={roomW} roomH={roomH} tables={tables} tableGuests={tableGuests} djTableId={djTableId} alertTables={alertTables} picking={!!selected}
              onTableClick={(tid) => clickTable(tid)} onTableDrop={(tid, gid) => gid && clickTable(tid, gid)} onOpenSize={() => { setSizeOpen(true); track("seating_demo_size_opened"); }} />
            {openTable && (
              <div className="sdp-pop is-inline">
                <div><b>Mesa {openTable}</b><button type="button" onClick={() => setOpenTable(null)} aria-label="Cerrar">×</button></div>
                {tableGuests[openTable].length === 0 ? <p>Vacía. Elegí un invitado de la lista y tocá la mesa.</p> : tableGuests[openTable].map((g) => (
                  <span key={g.id} className="sdp-pop-row"><i style={{ background: GROUPS[g.group].color }} />{g.name}<button type="button" onClick={() => unseat(g.id)}>Quitar</button></span>
                ))}
              </div>
            )}
            <LockedStrip />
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
      {sizeSheet}
      {guestSheet}
      {addSheet}
    </div>
  );
}
