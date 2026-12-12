import { useEffect, useMemo, useRef, useState } from "react";
import { GROUPS, GUESTS, INITIAL_RULES, initials, autoAssign } from "./seatingData.js";
import { openDemoMesas } from "../nav.js";
import "./SeatingDemoPage.css";
import "./LandingSeatingDemo.css";

// Vista previa en la landing: las mesas se llenan solas y un botón abre la demo completa.
export default function LandingSeatingDemo({ trackEvent }) {
  const order = useMemo(() => {
    const tables = [1, 2, 3, 4].map((id) => ({ id, capacity: 6 }));
    const seats = autoAssign(GUESTS, tables, INITIAL_RULES, 99);
    return GUESTS.filter((g) => seats[g.id]).map((g) => [g, seats[g.id]]);
  }, []);
  const [n, setN] = useState(0);
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => setN((x) => (x >= order.length + 8 ? 0 : x + 1)), 220);
    return () => clearInterval(id);
  }, [visible, order.length]);

  const shown = order.slice(0, Math.min(n, order.length));
  const per = { 1: [], 2: [], 3: [], 4: [] };
  shown.forEach(([g, t]) => per[t].push(g));

  const open = (source) => {
    try { trackEvent?.("seating_demo_cta_clicked", { source }); } catch (e) {}
    openDemoMesas(source);
  };

  return (
    <div className="lsd" ref={ref}>
      <button type="button" className="lsd-stage" onClick={() => open("landing_preview")} aria-label="Abrir la demo del organizador de mesas">
        <div className="lsd-count"><b>{shown.length}</b>/{order.length} invitados sentados</div>
        <div className="sdp-preview-tables">
          {[1, 2, 3, 4].map((tid) => (
            <div key={tid} className="sdp-table is-mini">
              {Array.from({ length: 6 }).map((_, i) => {
                const g = per[tid][i];
                const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
                return <span key={i} className={`sdp-seat${g ? " is-taken" : ""}`} style={{ left: `${50 + Math.cos(ang) * 39}%`, top: `${50 + Math.sin(ang) * 39}%`, background: g ? GROUPS[g.group].color : undefined }}>{g ? initials(g.name) : ""}</span>;
              })}
              <span className="sdp-table-top"><b>Mesa {tid}</b><small>{per[tid].length}/6</small></span>
            </div>
          ))}
        </div>
        <div className="lsd-tags">
          <span>👥 40 invitados de ejemplo</span>
          <span>⚠️ Reglas: quién no se sienta con quién</span>
          <span>✨ Orden automático</span>
        </div>
      </button>

      <div className="lsd-cta">
        <button type="button" className="landing-v11-primary lsd-open" onClick={() => open("landing_button")}>Probar el organizador de mesas →</button>
        <small>Gratis, sin registrarte. Y esto es apenas un 10% de lo que hace la app.</small>
      </div>
    </div>
  );
}
