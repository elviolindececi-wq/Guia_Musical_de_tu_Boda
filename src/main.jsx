import { StrictMode, lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { isDemoMesasPath, restoreLandingScroll } from './nav.js'

// /admin → panel para habilitar accesos pagados por otra vía (transferencia, etc.)
const AdminPanel = lazy(() => import('./AdminPanel.jsx'))
// /demo-mesas → demo completa del organizador de mesas (para la landing y anuncios)
const SeatingDemoPage = lazy(() => import('./modules/SeatingDemoPage.jsx'))
const isAdminRoute = /^\/admin\/?$/.test(window.location.pathname)

function Root() {
  const [demo, setDemo] = useState(() => isDemoMesasPath())

  useEffect(() => {
    const sync = () => {
      const next = isDemoMesasPath()
      setDemo((prev) => {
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
    <div style={demo ? { display: 'none' } : undefined}><App /></div>
    {demo && <Suspense fallback={null}><SeatingDemoPage /></Suspense>}
  </>
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdminRoute
      ? <Suspense fallback={null}><AdminPanel /></Suspense>
      : <Root />}
  </StrictMode>,
)
