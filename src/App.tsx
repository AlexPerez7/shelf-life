import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { ItemsProvider } from './contexts/ItemsContext'
import { ListsProvider } from './contexts/ListsContext'
import { BottomNav } from './components/BottomNav'
import { Home } from './pages/Home'
import { Library } from './pages/Library'
import { AddGame } from './pages/AddGame'
import { Dashboard } from './pages/Dashboard'
import { GameDetail } from './pages/GameDetail'
import { Lists } from './pages/Lists'
import { ListDetail } from './pages/ListDetail'
import { Timeline } from './pages/Timeline'
import { SteamImport } from './pages/SteamImport'
import { SteamCallback } from './pages/SteamCallback'
import { Login } from './pages/Login'

// URLs anteriores a las secciones (/game/:id, /add...): favoritos y la PWA
// instalada pueden seguir apuntando ahí.
function LegacyGameRedirect() {
  const { id } = useParams<{ id: string }>()
  return <Navigate to={`/games/${id}`} replace />
}

function LegacyRedirect({ to }: { to: string }) {
  const { search } = useLocation()
  return <Navigate to={`${to}${search}`} replace />
}

function App() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-400">
        Cargando...
      </div>
    )
  }

  if (!session) {
    return <Login />
  }

  return (
    <ItemsProvider>
      <ListsProvider>
        <div className="min-h-screen">
          <Routes>
            <Route path="/" element={<Navigate to="/games" replace />} />
            <Route path="/games" element={<Library />} />
            <Route path="/games/home" element={<Home />} />
            <Route path="/games/add" element={<AddGame />} />
            <Route path="/games/steam-import" element={<SteamImport />} />
            <Route path="/games/steam-import/callback" element={<SteamCallback />} />
            <Route path="/games/:id" element={<GameDetail />} />
            <Route path="/game/:id" element={<LegacyGameRedirect />} />
            <Route path="/home" element={<LegacyRedirect to="/games/home" />} />
            <Route path="/add" element={<LegacyRedirect to="/games/add" />} />
            <Route path="/steam-import" element={<LegacyRedirect to="/games/steam-import" />} />
            <Route
              path="/steam-import/callback"
              element={<LegacyRedirect to="/games/steam-import/callback" />}
            />
            <Route path="/lists" element={<Lists />} />
            <Route path="/lists/:id" element={<ListDetail />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/timeline" element={<Timeline />} />
            <Route path="*" element={<Navigate to="/games" replace />} />
          </Routes>
          <BottomNav />
        </div>
      </ListsProvider>
    </ItemsProvider>
  )
}

export default App
