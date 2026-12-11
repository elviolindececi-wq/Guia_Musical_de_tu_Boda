import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

// /admin → panel para habilitar accesos pagados por otra vía (transferencia, etc.)
const AdminPanel = lazy(() => import('./AdminPanel.jsx'))
const isAdminRoute = /^\/admin\/?$/.test(window.location.pathname)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdminRoute
      ? <Suspense fallback={null}><AdminPanel /></Suspense>
      : <App />}
  </StrictMode>,
)
