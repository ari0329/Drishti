import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import { AppProvider } from './context/AppContext'
import { SettingsProvider } from './context/SettingsContext'
import AlertOperations from './pages/AlertOperations'
import Dashboard from './pages/Dashboard'
import DeparturePlanner from './pages/DeparturePlanner'
import Profile from './pages/Profile'
import RouteAnalysis from './pages/RouteAnalysis'
import Settings from './pages/Settings'
import TripMonitoring from './pages/TripMonitoring'
import Welcome from './pages/Welcome'
import { useApp } from './context/useApp'

// Pages need the commuter's own journey; without one, start at the Welcome page.
function RequireJourney({ children }) {
  const { userProfile } = useApp()
  return userProfile ? children : <Navigate to="/welcome" replace />
}

export default function App() {
  return (
    <SettingsProvider>
      <AppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/welcome" element={<Welcome />} />
            <Route
              element={
                <RequireJourney>
                  <AppLayout />
                </RequireJourney>
              }
            >
              <Route path="/" element={<Dashboard />} />
              <Route path="/route-analyzer" element={<RouteAnalysis />} />
              <Route path="/departure-planner" element={<DeparturePlanner />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/trip-monitoring" element={<TripMonitoring />} />
              <Route path="/alert-operations" element={<AlertOperations />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AppProvider>
    </SettingsProvider>
  )
}
