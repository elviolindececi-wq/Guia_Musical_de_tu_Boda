// Google Analytics 4 (G-97451T2R00) + Microsoft Clarity funnel & customer-separation analytics
export const GA4_MEASUREMENT_ID = "G-97451T2R00";
export const KNOWN_CUSTOMER_KEY = "ceci_known_customer_v1";

const PRODUCT_ITEM = Object.freeze({
  item_id: "tu-boda-organizada-usd37",
  item_name: "Tu Boda Organizada · El Sistema de Ceci",
  item_brand: "El Violín de Ceci",
  item_category: "Producto Digital Bodas",
  price: 37,
  quantity: 1,
});

const APP_MODULES = new Set([
  "home",
  "start",
  "tools",
  "budget",
  "vendors",
  "guests",
  "salon-design",
  "timeline",
  "checklist-boda",
  "guia",
  "guia-novios",
  "form",
  "generating",
  "results",
  "account",
]);

const VIEW_META = {
  landing: { path: "/landing", title: "Tu Boda Organizada · Landing", surface: "landing" },
  "guided-discovery": { path: "/recorrido-guiado", title: "Tu Boda Organizada · Recorrido Guiado", surface: "guided_discovery" },
  auth: { path: "/ingresar", title: "Tu Boda Organizada · Acceso Clientas", surface: "auth" },
  locked: { path: "/acceso-requerido", title: "Tu Boda Organizada · Acceso Requerido", surface: "locked" },
  "free-choice": { path: "/demo/inicio", title: "Tu Boda Organizada · Demo Inicio", surface: "demo" },
  home: { path: "/app/inicio", title: "App · Inicio", surface: "app_customer" },
  start: { path: "/app/mi-ruta", title: "App · Mi Ruta", surface: "app_customer" },
  tools: { path: "/app/herramientas", title: "App · Herramientas", surface: "app_customer" },
  budget: { path: "/app/presupuesto", title: "App · Presupuesto", surface: "app_customer" },
  vendors: { path: "/app/proveedores", title: "App · Proveedores", surface: "app_customer" },
  guests: { path: "/app/invitados", title: "App · Invitados", surface: "app_customer" },
  "salon-design": { path: "/app/salon", title: "App · Diseño del Salón", surface: "app_customer" },
  timeline: { path: "/app/cronograma", title: "App · Cronograma", surface: "app_customer" },
  "checklist-boda": { path: "/app/checklist", title: "App · Checklist", surface: "app_customer" },
  guia: { path: "/app/musica", title: "App · Guía Musical", surface: "app_customer" },
  "guia-novios": { path: "/app/guia-completa", title: "App · Guía Completa", surface: "app_customer" },
  form: { path: "/app/test-musical", title: "App · Test Musical", surface: "app_customer" },
  generating: { path: "/app/generando-propuesta", title: "App · Generando Propuesta", surface: "app_customer" },
  results: { path: "/app/propuesta-musical", title: "App · Propuesta Musical", surface: "app_customer" },
  account: { path: "/app/cuenta", title: "App · Mi Cuenta", surface: "app_customer" },
};

let currentContext = {
  user_type: "prospect",
  app_surface: "landing",
  app_module: "",
};

let lastTrackedVirtualPath = "";
let customerLoginTrackedForSession = false;

export function isKnownCustomerBrowser() {
  if (typeof window === "undefined") return false;
  try {
    return (
      localStorage.getItem(KNOWN_CUSTOMER_KEY) === "1" ||
      Boolean(localStorage.getItem("ceci_purchase_email"))
    );
  } catch {
    return false;
  }
}

export function markKnownCustomer() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KNOWN_CUSTOMER_KEY, "1");
  } catch {}
}

export function resolveAnalyticsContext({ view, user, demo, accessStatus }) {
  const isPaidCustomer = Boolean(user && !demo && accessStatus === "granted");
  const isKnownCustomer = isPaidCustomer || isKnownCustomerBrowser();
  const user_type = isPaidCustomer
    ? "customer"
    : demo
      ? "demo_user"
      : isKnownCustomer
        ? "customer"
        : "prospect";

  const meta = VIEW_META[view] || {
    path: `/${view || "landing"}`,
    title: `Tu Boda Organizada · ${view || "Inicio"}`,
    surface: user && !demo ? "app_customer" : "landing",
  };

  let app_surface = meta.surface;
  if (demo && APP_MODULES.has(view)) {
    app_surface = "demo";
  } else if (user && !demo && accessStatus === "denied") {
    app_surface = "locked";
  }

  const app_module = APP_MODULES.has(view) ? view : "";

  return {
    user_type,
    app_surface,
    app_module,
    page_path: demo && APP_MODULES.has(view) ? `/demo/${view}` : meta.path,
    page_title: meta.title,
    isPaidCustomer,
  };
}

export function getAnalyticsContext() {
  return currentContext;
}

export function syncAnalyticsIdentity({ view, user, demo, accessStatus }) {
  const resolved = resolveAnalyticsContext({ view, user, demo, accessStatus });
  currentContext = {
    user_type: resolved.user_type,
    app_surface: resolved.app_surface,
    app_module: resolved.app_module,
  };

  if (resolved.isPaidCustomer) {
    markKnownCustomer();
  }

  try {
    if (typeof window !== "undefined" && typeof window.gtag === "function") {
      window.gtag("set", "user_properties", {
        user_type: resolved.user_type,
      });
    }
  } catch {}

  try {
    if (typeof window !== "undefined" && typeof window.clarity === "function") {
      window.clarity("set", "user_type", resolved.user_type);
      window.clarity("set", "app_surface", resolved.app_surface);
      if (resolved.app_module) {
        window.clarity("set", "app_module", resolved.app_module);
      }
    }
  } catch {}

  if (resolved.isPaidCustomer && !customerLoginTrackedForSession) {
    customerLoginTrackedForSession = true;
    sendGa4Event("login", { method: "supabase_email" });
    sendGa4Event("customer_session_active", {
      app_module: resolved.app_module || "home",
    });
  }

  return resolved;
}

export function sendGa4Event(name, payload = {}) {
  if (typeof window === "undefined") return;
  const enriched = {
    user_type: currentContext.user_type,
    app_surface: currentContext.app_surface,
    ...(currentContext.app_module ? { app_module: currentContext.app_module } : {}),
    ...(payload.source && !payload.cta_source ? { cta_source: String(payload.source) } : {}),
    ...payload,
    transport_type: "beacon",
  };

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, enriched);
    }
  } catch {}
}

export function trackVirtualPageView({ view, user, demo, accessStatus }) {
  const resolved = syncAnalyticsIdentity({ view, user, demo, accessStatus });
  const key = `${resolved.page_path}|${resolved.user_type}`;
  if (lastTrackedVirtualPath === key) return resolved;
  lastTrackedVirtualPath = key;

  try {
    if (typeof window !== "undefined" && typeof window.gtag === "function") {
      window.gtag("event", "page_view", {
        page_title: resolved.page_title,
        page_path: resolved.page_path,
        page_location: `${window.location.origin}${resolved.page_path}${window.location.search || ""}`,
        user_type: resolved.user_type,
        app_surface: resolved.app_surface,
        ...(resolved.app_module ? { app_module: resolved.app_module } : {}),
      });
    }
  } catch {}

  if (resolved.app_surface === "landing") {
    sendGa4Event("landing_view", {
      landing_section: "hero",
    });
  } else if (resolved.app_module) {
    sendGa4Event("app_module_opened", {
      app_module: resolved.app_module,
    });
  }

  return resolved;
}

// TikTok Pixel (DCIKKRBC77UDDHDBG8B0, cargado en index.html). La compra (CompletePayment) la registra Hotmart.
function currentPriceUsd() {
  return Date.now() < Date.parse("2027-01-01T00:00:00-03:00") ? 27 : 37;
}
export function trackTikTok(event, extra = {}) {
  try {
    if (typeof window === "undefined" || !window.ttq || typeof window.ttq.track !== "function") return;
    const value = currentPriceUsd();
    window.ttq.track(event, {
      contents: [{ content_id: "tu-boda-organizada", content_type: "product", content_name: "Tu Boda Organizada", quantity: 1, price: value }],
      value,
      currency: "USD",
      ...extra,
    });
  } catch (e) {}
}

export function trackViewItem(section = "offer_price") {
  sendGa4Event("view_item", {
    currency: "USD",
    value: 37,
    landing_section: section,
    items: [PRODUCT_ITEM],
  });
  trackTikTok("ViewContent");
}

export function trackBeginCheckout(source = "landing_cta") {
  sendGa4Event("begin_checkout", {
    currency: "USD",
    value: 37,
    cta_source: source,
    items: [PRODUCT_ITEM],
  });
  trackTikTok("InitiateCheckout");
}

export function trackGenerateLead(source = "landing_free_guide") {
  sendGa4Event("generate_lead", {
    currency: "USD",
    value: 0,
    lead_type: "free_guide_12p",
    cta_source: source,
  });
}
