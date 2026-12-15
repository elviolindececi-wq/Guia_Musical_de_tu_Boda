import { useEffect } from "react";
import { buildHotmartCheckoutUrl, buildUltimosDetallesUrl, trackProductEvent, PURCHASE_PRICE_USD } from "../App.jsx";
import { trackBeginCheckout } from "../analytics.js";
import { closeHistoria } from "../nav.js";
import "./StoryPage.css";

// /historia-de-ceci — miniblog: la historia real de Ceci detrás de Tu Boda Organizada.
export default function StoryPage() {
  const track = (name, payload = {}) => { try { trackProductEvent(name, { source: "ceci_story_page", ...payload }); } catch (e) {} };

  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Lo que vi detrás de más de 100 bodas · El Violín de Ceci";
    track("ceci_story_viewed");
    return () => { document.title = previousTitle; };
  }, []);

  const buy = () => {
    const source = "landing_miniblog";
    track("buy_cta_clicked", { cta_source: source });
    track("checkout_started", { cta_source: source });
    try { trackBeginCheckout(source); } catch (e) {}
    const url = buildHotmartCheckoutUrl();
    setTimeout(() => { window.location.href = url; }, 160);
  };

  return <div className="stp">
    <header className="stp-header">
      <button type="button" className="stp-back" onClick={() => { track("ceci_story_back"); closeHistoria(); }}>← Volver</button>
      <div className="stp-brand"><span>El Violín de Ceci</span><b>Tu Boda Organizada</b></div>
      <span className="stp-header-spacer" aria-hidden="true" />
    </header>

    <article className="stp-article">
      <h2>Lo que vi detrás de más de 100 bodas (y lo que ninguna novia te cuenta antes de casarse)</h2>
      <p>Cuando tocás el violín en la entrada de una boda, todo el mundo ve el momento perfecto: las flores, la música, las lágrimas de emoción. Pero yo también veo lo que pasa 15 minutos antes detrás de la puerta.</p>
      <p>Vi novias revisando el celular desesperadas buscando un presupuesto perdido en WhatsApp. Vi parejas discutiendo la noche anterior por una mesa mal armada. Y después de acompañar tantos casamientos —y sentarme a entrevistar a más de 100 novias reales— entendí que casi todas repetían las mismas frases:</p>
      <div className="stp-quotes">
        <blockquote>"Sentía que tenía todo en la cabeza y el día antes no sabía si el DJ tenía la canción correcta."</blockquote>
        <blockquote>"Empecé anotando precios en chats y cuando quise acordar ya me había pasado del presupuesto."</blockquote>
        <blockquote>"No podía pagar una Wedding Planner, pero tampoco quería improvisar el día más importante de mi vida."</blockquote>
      </div>
      <p>El problema nunca es falta de ganas. Es querer sostener más de 100 decisiones, pagos, proveedores, invitados y canciones repartidas entre capturas de pantalla, notas del celular y planillas sueltas.</p>
      <p>Por eso armamos Tu Boda Organizada · El Sistema de Ceci: una app pensada exactamente a partir de lo que esas +100 novias nos dijeron que ojalá hubieran tenido desde el día uno. En un solo lugar ves cuánto llevás gastado en tiempo real, qué falta pagar, cómo quedan tus mesas, el cronograma minuto a minuto y hasta la música de cada momento de tu ceremonia.</p>
      <p>No necesitás gastar miles de dólares para organizar tu boda con calma y sin olvidos. Solo necesitás un sistema que te saque el peso de la cabeza para que ese día estés presente, tranquila y disfrutando cada segundo.</p>

      <div className="stp-actions">
        <button type="button" className="stp-primary" onClick={buy}>Quiero organizar mi boda · USD {PURCHASE_PRICE_USD} →</button>
        <a
          className="stp-upsell"
          href={buildUltimosDetallesUrl()}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => { e.currentTarget.href = buildUltimosDetallesUrl(); track("ultimos_detalles_clicked"); }}
        >También quiero sumar Los Últimos Detalles →</a>
      </div>
    </article>
  </div>;
}
