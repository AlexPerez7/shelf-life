import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { GamesProvider } from './contexts/GamesContext'
import { ListsProvider } from './contexts/ListsContext'
import { MediaProvider } from './contexts/MediaContext'
import { ToastProvider } from './contexts/ToastContext'
import { ConfirmProvider } from './contexts/ConfirmContext'
import { ScrollManager } from './components/ScrollManager'
import { SessionTimerProvider } from './contexts/SessionTimerContext'
import { TimerBanner } from './components/TimerBanner'
import { PendingSyncIndicator } from './components/PendingSyncIndicator'
import { UpdatePrompt } from './components/UpdatePrompt'
import { Hub } from './pages/Hub'
import { asset } from './lib/appUrl'
import { gamesPaths } from './trackers/juegos/paths'
import { trackerForPath } from './trackers/trackers'

// El inicio (elegir tracker) va en el bundle principal; cada tracker y el
// resto de las pantallas se cargan bajo demanda para que el primer arranque
// en mobile (red lenta) descargue lo mínimo. Con el inicio ya pintado, los
// trackers se precargan en un momento libre (ver `PreloadTrackers`), así al
// tocar uno no hay que esperar su módulo.
const loadGames = () => import('./trackers/juegos/GamesTracker')
const loadScreen = () => import('./trackers/pantalla/ScreenTracker')
const loadBooks = () => import('./trackers/libros/BooksTracker')
const GamesTracker = lazy(() => loadGames().then((m) => ({ default: m.GamesTracker })))
const ScreenTracker = lazy(() => loadScreen().then((m) => ({ default: m.ScreenTracker })))
const BooksTracker = lazy(() => loadBooks().then((m) => ({ default: m.BooksTracker })))
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })))
const UpdatePassword = lazy(() =>
  import('./pages/UpdatePassword').then((m) => ({ default: m.UpdatePassword }))
)
const SharedList = lazy(() => import('./pages/SharedList').then((m) => ({ default: m.SharedList })))
const Lists = lazy(() => import('./pages/Lists').then((m) => ({ default: m.Lists })))
const ListDetail = lazy(() => import('./pages/ListDetail').then((m) => ({ default: m.ListDetail })))
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })))
const Onboarding = lazy(() => import('./pages/Onboarding').then((m) => ({ default: m.Onboarding })))

/**
 * Descarga los tres trackers cuando el navegador está libre, salvo con el
 * ahorro de datos activado. Ya están en el precache del service worker: esto
 * solo evita evaluar el módulo recién al tocar.
 */
function PreloadTrackers() {
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    if (connection?.saveData) return
    const run = () => {
      for (const load of [loadGames, loadScreen, loadBooks]) load().catch(() => {})
    }
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(run, { timeout: 4000 })
      return () => cancelIdleCallback(id)
    }
    const id = setTimeout(run, 1500)
    return () => clearTimeout(id)
  }, [])
  return null
}

/**
 * Mientras se carga un tracker: el fondo de su tema (no el de la marca), para
 * que el cambio se sienta continuo. El propio tracker toma el relevo al montar.
 */
function TrackerFallback() {
  const { pathname } = useLocation()
  const tracker = trackerForPath(pathname)
  useEffect(() => {
    if (!tracker) return
    document.body.dataset.theme = tracker
    return () => {
      delete document.body.dataset.theme
    }
  }, [tracker])
  return <div className="min-h-dvh" aria-hidden="true" />
}

function SplashScreen() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <img
        src={asset('icons/icon-192.png')}
        alt=""
        className="h-20 w-20 animate-pulse rounded-3xl shadow-lg shadow-black/40"
      />
      <span className="sr-only">Cargando...</span>
    </div>
  )
}

/**
 * Rutas de antes de separar los trackers (la app era solo de juegos): links
 * guardados o una PWA instalada con la versión vieja siguen funcionando.
 */
function LegacyRedirect({ to }: { to: (params: Record<string, string | undefined>) => string }) {
  const params = useParams()
  const { search } = useLocation()
  return <Navigate to={`${to(params)}${search}`} replace />
}

const legacyRoutes: [string, (p: Record<string, string | undefined>) => string][] = [
  ['/home', () => gamesPaths.discover],
  ['/add', () => gamesPaths.add],
  ['/game/:id', (p) => gamesPaths.game(p.id ?? '')],
  ['/lists', () => gamesPaths.lists],
  ['/lists/:id', (p) => gamesPaths.list(p.id ?? '')],
  ['/dashboard', () => gamesPaths.stats],
  ['/timeline', () => gamesPaths.diary],
  ['/steam-import', () => gamesPaths.steamImport],
  ['/steam-import/callback', () => gamesPaths.steamCallback],
]

const ONBOARDING_KEY = 'shelflife_onboarding_seen'

function App() {
  const { session, loading, recovering, finishRecovery } = useAuth()
  const location = useLocation()
  const [onboardingSeen, setOnboardingSeen] = useState(
    () => localStorage.getItem(ONBOARDING_KEY) === 'true'
  )

  // GamesProvider/MediaProvider/ListsProvider quedan siempre montados (aunque no haya
  // sesión todavía) para que su listener de onAuthStateChange esté
  // suscripto ANTES de que el login dispare el evento SIGNED_IN. Si en
  // cambio solo se montaran después de que `session` pasa a ser verdadero,
  // se pierden ese evento inicial y la primera consulta puede dispararse
  // en la ventana en que el cliente de Supabase todavía no terminó de
  // adjuntar el token nuevo, trayendo listas vacías hasta refrescar.
  let content
  if (location.pathname.startsWith('/compartir/')) {
    // Lista compartida: pública, no requiere sesión ni onboarding.
    content = (
      <Suspense fallback={<SplashScreen />}>
        <Routes>
          <Route path="/compartir/:id" element={<SharedList />} />
        </Routes>
      </Suspense>
    )
  } else if (loading) {
    content = <SplashScreen />
  } else if (session && recovering) {
    content = (
      <Suspense fallback={<SplashScreen />}>
        <UpdatePassword onDone={finishRecovery} />
      </Suspense>
    )
  } else if (!session) {
    content = (
      <Suspense fallback={<SplashScreen />}>
        {!onboardingSeen ? (
          <Onboarding
            onFinish={() => {
              localStorage.setItem(ONBOARDING_KEY, 'true')
              setOnboardingSeen(true)
            }}
          />
        ) : (
          <Login />
        )}
      </Suspense>
    )
  } else {
    content = (
      <div className="min-h-dvh">
        <ScrollManager />
        <PreloadTrackers />
        {/* Cada tracker tiene sus propias rutas y su barra inferior; el
            inicio (/) es donde se elige a cuál entrar. */}
        <Suspense fallback={<TrackerFallback />}>
          <Routes>
            <Route path="/" element={<Hub />} />
            <Route path="/juegos/*" element={<GamesTracker />} />
            <Route path="/pantalla/*" element={<ScreenTracker />} />
            <Route path="/libros/*" element={<BooksTracker />} />
            <Route path="/ajustes" element={<Settings />} />
            <Route path="/listas" element={<Lists />} />
            <Route path="/listas/:id" element={<ListDetail />} />
            {legacyRoutes.map(([path, to]) => (
              <Route key={path} path={path} element={<LegacyRedirect to={to} />} />
            ))}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <TimerBanner />
        <PendingSyncIndicator />
        <UpdatePrompt />
      </div>
    )
  }

  return (
    <ToastProvider>
      <ConfirmProvider>
        <GamesProvider>
          <MediaProvider>
            <ListsProvider>
              <SessionTimerProvider>{content}</SessionTimerProvider>
            </ListsProvider>
          </MediaProvider>
        </GamesProvider>
      </ConfirmProvider>
    </ToastProvider>
  )
}

export default App
