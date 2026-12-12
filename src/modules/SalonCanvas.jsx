import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { GROUPS, initials } from "./seatingData.js";

// Lienzo del salón con medidas reales (metros), zoom (botones, pellizco y rueda) y desplazamiento con el dedo.
const FOOT = 3.0;        // metros que ocupa una mesa redonda con sus sillas
const GAP = 0.9;         // pasillo mínimo entre mesas

export function layoutTables(W, H, tables) {
  const top = H * 0.42;                 // debajo de la mesa principal y la pista
  const usableW = W - 1.2;
  const usableH = H - top - 0.6;
  const cols = Math.max(1, Math.floor((usableW + GAP) / (FOOT + GAP)));
  const rows = Math.ceil(tables.length / cols);
  const neededH = rows * FOOT + (rows - 1) * GAP;
  const tooSmall = neededH > usableH + 0.01;
  const stepY = rows > 1 ? Math.max(FOOT + GAP * 0.4, Math.min(FOOT + GAP * 2, (usableH - FOOT) / (rows - 1))) : 0;
  const pos = {};
  tables.forEach((t, i) => {
    const r = Math.floor(i / cols);
    const inRow = Math.min(cols, tables.length - r * cols);
    const rowW = inRow * FOOT + (inRow - 1) * GAP;
    const x0 = (W - rowW) / 2 + FOOT / 2;
    const c = i % cols;
    pos[t.id] = { x: x0 + c * (FOOT + GAP), y: top + FOOT / 2 + r * stepY };
  });
  return { pos, tooSmall, cols };
}

export default function SalonCanvas({
  roomW, roomH, tables, tableGuests, djTableId, alertTables, picking,
  onTableClick, onTableDrop, onOpenSize, compact = false,
  tablePos = {}, onMoveTable, onGuestClick, onMoveGuest,
}) {
  const viewRef = useRef(null);
  const [fitPpm, setFitPpm] = useState(30);
  const [zoom, setZoom] = useState(compact ? 1.5 : 1);
  const [dragPos, setDragPos] = useState(null);   // {tid, x, y} mientras se arrastra una mesa
  const [ghost, setGhost] = useState(null);       // {gid, name, color, x, y, overTid} mientras se arrastra un invitado
  const drag = useRef(null);
  const centered = useRef(false);
  const anchor = useRef(null);
  const pinch = useRef(null);

  const { pos: autoPos, tooSmall } = useMemo(() => layoutTables(roomW, roomH, tables), [roomW, roomH, tables]);
  const clampX = (x) => Math.max(FOOT / 2, Math.min(roomW - FOOT / 2, x));
  const clampY = (y) => Math.max(FOOT / 2, Math.min(roomH - FOOT / 2, y));
  const posOf = (tid) => {
    if (dragPos && dragPos.tid === tid) return dragPos;
    const c = tablePos[tid];
    return c ? { x: clampX(c.x), y: clampY(c.y) } : autoPos[tid];
  };
  const ppm = fitPpm * zoom;

  // Escala para que el salón entero entre de ancho en la vista.
  useLayoutEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - 16;
      const maxH = compact ? window.innerHeight * 0.58 : 560;
      setFitPpm(Math.max(8, Math.min(w / roomW, (maxH - 16) / roomH)));
      if (compact && !centered.current) {
        centered.current = true;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
          el.scrollTop = Math.max(0, (el.scrollHeight - el.clientHeight) * 0.45);
        }));
      }
    };
    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [roomW, roomH, compact]);

  // Arrastrar mesas (mover) e invitados (cambiar de mesa). Un toque sin movimiento = clic.
  const onPointerDown = (e, tid) => {
    if (e.button !== undefined && e.button !== 0) return;
    const seatEl = e.target.closest("[data-gid]");
    const gid = seatEl?.dataset.gid;
    const p = posOf(tid);
    drag.current = { tid, gid, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false, pid: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const onPointerMove = (e) => {
    const d = drag.current; if (!d || d.pid !== e.pointerId) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 7) return;
    d.moved = true;
    if (d.gid) {
      const under = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tid]");
      const g = guestInfo(d.gid);
      setGhost({ gid: d.gid, name: g?.name || "", color: g?.color, x: e.clientX, y: e.clientY, overTid: under ? Number(under.dataset.tid) : null });
    } else if (onMoveTable) {
      setDragPos({ tid: d.tid, x: clampX(d.ox + dx / ppm), y: clampY(d.oy + dy / ppm) });
    }
  };
  const onPointerUp = (e) => {
    const d = drag.current; if (!d || d.pid !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) {
      if (d.gid && onGuestClick) onGuestClick(d.gid); else onTableClick(d.tid);
      return;
    }
    if (d.gid) {
      const target = ghost?.overTid ?? (document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tid]")?.dataset.tid);
      setGhost(null);
      if (target && Number(target) !== d.tid && onMoveGuest) onMoveGuest(d.gid, Number(target));
    } else if (dragPos && onMoveTable) {
      onMoveTable(d.tid, { x: dragPos.x, y: dragPos.y });
      setDragPos(null);
    }
  };
  const onPointerCancel = () => { drag.current = null; setGhost(null); setDragPos(null); };
  const guestInfo = (gid) => {
    for (const t of tables) { const g = (tableGuests[t.id] || []).find((x) => x.id === gid); if (g) return { name: g.name, color: GROUPS[g.group].color }; }
    return null;
  };

  // Mantener el punto de foco al cambiar el zoom.
  useLayoutEffect(() => {
    const el = viewRef.current; const a = anchor.current;
    if (!el || !a) return;
    el.scrollLeft = a.mx * fitPpm * zoom - a.cx + 8;
    el.scrollTop = a.my * fitPpm * zoom - a.cy + 8;
    anchor.current = null;
  }, [zoom, fitPpm]);

  const zoomTo = (next, cx, cy) => {
    const el = viewRef.current;
    const z = Math.max(1, Math.min(3.2, +next.toFixed(3)));
    if (!el || z === zoom) return;
    const px = cx ?? el.clientWidth / 2; const py = cy ?? el.clientHeight / 2;
    anchor.current = { cx: px, cy: py, mx: (el.scrollLeft + px - 8) / ppm, my: (el.scrollTop + py - 8) / ppm };
    setZoom(z);
  };

  // Pellizco con dos dedos y rueda/trackpad con Ctrl (listeners no pasivos).
  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onStart = (e) => { if (e.touches.length === 2) { const r = el.getBoundingClientRect(); pinch.current = { d: dist(e.touches), z: zoomRef.current, cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top }; } };
    const onMove = (e) => { if (pinch.current && e.touches.length === 2) { e.preventDefault(); zoomToRef.current(pinch.current.z * dist(e.touches) / pinch.current.d, pinch.current.cx, pinch.current.cy); } };
    const onEnd = (e) => { if (e.touches.length < 2) pinch.current = null; };
    const onWheel = (e) => { if (!e.ctrlKey) return; e.preventDefault(); const r = el.getBoundingClientRect(); zoomToRef.current(zoomRef.current * (e.deltaY < 0 ? 1.12 : 0.89), e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => { el.removeEventListener("touchstart", onStart); el.removeEventListener("touchmove", onMove); el.removeEventListener("touchend", onEnd); el.removeEventListener("wheel", onWheel); };
  }, []);
  const zoomRef = useRef(zoom); zoomRef.current = zoom;
  const zoomToRef = useRef(zoomTo); zoomToRef.current = zoomTo;

  const tablePx = FOOT * ppm;
  const seatFont = Math.max(0, Math.min(13, tablePx * 0.085));
  const dance = { w: Math.min(roomW * 0.34, 7), h: Math.min(roomH * 0.2, 5) };

  return (
    <div className={`salon-cv${picking ? " is-picking" : ""}`}>
      <div className="salon-cv-bar">
        <button type="button" className="salon-cv-size" onClick={onOpenSize}>📐 {compact ? `${roomW} × ${roomH} m` : `Salón: ${roomW} m × ${roomH} m`}</button>
        <div className="salon-cv-zoom">
          <button type="button" onClick={() => zoomTo(zoom / 1.35)} disabled={zoom <= 1} aria-label="Alejar">−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => zoomTo(zoom * 1.35)} disabled={zoom >= 3.2} aria-label="Acercar">+</button>
          <button type="button" className="is-fit" onClick={() => setZoom(1)} disabled={zoom === 1}>Ver todo</button>
        </div>
      </div>

      <div className="salon-cv-view" ref={viewRef}>
        <div className="salon-cv-room" style={{ width: roomW * ppm, height: roomH * ppm, backgroundSize: `${ppm}px ${ppm}px` }}>
          <span className="salon-cv-dim is-w">{roomW} m</span>
          <span className="salon-cv-dim is-h">{roomH} m</span>
          <div className="salon-cv-el is-head" style={{ left: (roomW / 2) * ppm, top: 0.9 * ppm, width: Math.min(8, roomW * 0.42) * ppm, height: 0.9 * ppm, fontSize: Math.max(8, Math.min(13, ppm * 0.42)) }}>Mesa principal</div>
          <div className="salon-cv-el is-dance" style={{ left: (roomW / 2) * ppm, top: (2.1 + dance.h / 2) * ppm, width: dance.w * ppm, height: dance.h * ppm, fontSize: Math.max(8, Math.min(13, ppm * 0.42)) }}>Pista</div>
          <div className="salon-cv-el is-dj" style={{ left: (roomW - 1.1) * ppm, top: (roomH - 0.7) * ppm, fontSize: Math.max(7, Math.min(12, ppm * 0.38)) }}>🎧 DJ</div>
          <div className="salon-cv-el is-bar" style={{ left: 1.3 * ppm, top: (roomH - 0.7) * ppm, fontSize: Math.max(7, Math.min(12, ppm * 0.38)) }}>Barra</div>

          {tables.map((t) => {
            const p = posOf(t.id); if (!p) return null;
            const list = tableGuests[t.id] || [];
            const full = list.length >= t.capacity;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                data-tid={t.id}
                className={`sdp-table salon-cv-table${full ? " is-full" : ""}${alertTables.has(t.id) ? " is-alert" : ""}${ghost?.overTid === t.id ? " is-drop" : ""}${dragPos?.tid === t.id ? " is-dragging" : ""}`}
                style={{ left: p.x * ppm, top: p.y * ppm, width: tablePx }}
                onPointerDown={(e) => onPointerDown(e, t.id)}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onTableClick(t.id); } }}
                onDragOver={onTableDrop ? (e) => e.preventDefault() : undefined}
                onDrop={onTableDrop ? (e) => { e.preventDefault(); onTableDrop(t.id, e.dataTransfer.getData("text/plain")); } : undefined}
                aria-label={`Mesa ${t.id}, ${list.length} de ${t.capacity}`}
              >
                {Array.from({ length: t.capacity }).map((_, i) => {
                  const g = list[i];
                  const ang = (i / t.capacity) * Math.PI * 2 - Math.PI / 2;
                  return <span key={i} data-gid={g ? g.id : undefined} className={`sdp-seat${g ? " is-taken" : ""}${ghost?.gid && g?.id === ghost.gid ? " is-lifted" : ""}`} title={g?.name}
                    style={{ left: `${50 + Math.cos(ang) * 39}%`, top: `${50 + Math.sin(ang) * 39}%`, background: g ? GROUPS[g.group].color : undefined, fontSize: seatFont }}>{g && seatFont >= 6 ? initials(g.name) : ""}</span>;
                })}
                <span className="sdp-table-top" style={{ fontSize: Math.max(7, Math.min(14, tablePx * 0.11)) }}>
                  <b>Mesa {t.id}</b><small>{list.length}/{t.capacity}</small>
                </span>
                {t.id === djTableId && tablePx > 70 && <span className="salon-cv-djtag">junto al DJ</span>}
              </div>
            );
          })}
        </div>
      </div>
      {ghost && (
        <div className="salon-cv-ghost" style={{ left: ghost.x, top: ghost.y, background: ghost.color }}>
          {ghost.name}{ghost.overTid ? ` → Mesa ${ghost.overTid}` : ""}
        </div>
      )}
      <p className="salon-cv-help">{tooSmall && !Object.keys(tablePos).length ? "⚠️ Con estas medidas las mesas quedan muy apretadas. Probá un salón más grande." : compact ? "Arrastrá una mesa para moverla · Tocá un invitado para ver su ficha o arrastralo a otra mesa · Pellizcá para hacer zoom" : "Arrastrá las mesas para moverlas · Arrastrá un invitado a otra mesa o tocalo para ver su ficha · Ctrl + rueda para zoom"}</p>
    </div>
  );
}
