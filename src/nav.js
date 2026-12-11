// Navegación mínima entre la landing (/) y la demo de mesas (/demo-mesas)
// sin recargar la página ni perder la posición de scroll.
export const DEMO_MESAS_PATH = "/demo-mesas";
const SCROLL_KEY = "tbo_landing_scroll_y";

export function isDemoMesasPath(pathname = window.location.pathname) {
  return /^\/demo-mesas\/?$/.test(pathname);
}

export function openDemoMesas(source = "landing") {
  try { sessionStorage.setItem(SCROLL_KEY, String(window.scrollY || 0)); } catch (e) {}
  const url = DEMO_MESAS_PATH + window.location.search;
  window.history.pushState({ tboFromLanding: true, source }, "", url);
  window.dispatchEvent(new Event("tbo:navigate"));
}

export function closeDemoMesas() {
  if (window.history.state?.tboFromLanding) {
    window.history.back();
    return;
  }
  // Entró directo al link de la demo: lo llevamos a la sección de mesas de la landing.
  try { sessionStorage.setItem(SCROLL_KEY, "anchor:landing-salon-demo"); } catch (e) {}
  window.history.pushState({}, "", "/" + window.location.search);
  window.dispatchEvent(new Event("tbo:navigate"));
}

export function restoreLandingScroll() {
  let saved = null;
  try { saved = sessionStorage.getItem(SCROLL_KEY); sessionStorage.removeItem(SCROLL_KEY); } catch (e) {}
  if (!saved) return;
  let tries = 0;
  const attempt = () => {
    tries += 1;
    if (saved.startsWith("anchor:")) {
      const el = document.getElementById(saved.slice(7));
      if (el) { el.scrollIntoView({ block: "start", behavior: "instant" }); return; }
    } else {
      const y = Number(saved) || 0;
      if (document.documentElement.scrollHeight >= y + window.innerHeight * 0.5 || tries > 30) {
        window.scrollTo({ top: y, behavior: "instant" });
        return;
      }
    }
    if (tries <= 30) setTimeout(attempt, 100);
  };
  requestAnimationFrame(attempt);
}
