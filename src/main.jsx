import { StrictMode, lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { currentSubpage, restoreLandingScroll } from './nav.js'

// /admin → panel para habilitar accesos pagados por otra vía (transferencia, etc.)
const AdminPanel = lazy(() => import('./AdminPanel.jsx'))
// /demo-mesas → demo completa del organizador de mesas (para la landing y anuncios)
const SeatingDemoPage = lazy(() => import('./modules/SeatingDemoPage.jsx'))
// /historia-de-ceci → miniblog con la historia real de Ceci
const StoryPage = lazy(() => import('./modules/StoryPage.jsx'))
const isAdminRoute = /^\/admin\/?$/.test(window.location.pathname)

function Root() {
  const [sub, setSub] = useState(() => currentSubpage())

  useEffect(() => {
    const sync = () => {
      const next = currentSubpage()
      setSub((prev) => {
        if (prev && !next) setTimeout(restoreLandingScroll, 0)
        if (!prev && next) window.scrollTo({ top: 0, behavior: 'instant' })
        return next
      })
    }
    window.addEventListener('popstate', sync)
    window.addEventListener('tbo:navigate', sync)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('tbo:navigate', sync)
    }
  }, [])

  return <>
    <div style={sub ? { display: 'none' } : undefined}><App /></div>
    {sub === 'demo' && <Suspense fallback={null}><SeatingDemoPage /></Suspense>}
    {sub === 'historia' && <Suspense fallback={null}><StoryPage /></Suspense>}
  </>
}

// Con la hoja principal en carga no bloqueante (ver vite.config.js), esperamos a que esté lista antes de montar
// para que la app nunca aparezca sin estilos. En desarrollo (sin el link diferido) monta enseguida.
function cssReady() {
  const link = document.getElementById('tbo-main-css')
  if (!link || link.rel === 'stylesheet' || document.documentElement.classList.contains('tbo-css')) return Promise.resolve()
  return new Promise((resolve) => {
    window.__tboCssDone = resolve
    link.addEventListener('error', resolve, { once: true })
    setTimeout(resolve, 8000)
  })
}

cssReady().then(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdminRoute
      ? <Suspense fallback={null}><AdminPanel /></Suspense>
      : <Root />}
  </StrictMode>,
))
