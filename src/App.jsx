import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import SplashScreen from './pages/SplashScreen'
import Login from './pages/Login'
import Register from './pages/Register'
import Patrimoine from './pages/Patrimoine'
import Saisie from './pages/Saisie'
import Historique from './pages/Historique'
import Pea from './pages/Pea'
import AjouterOrdre from './pages/AjouterOrdre'
import CarnetOrdres from './pages/CarnetOrdres'
import PerformancesPea from './pages/PerformancesPea'
import GainsPea from './pages/GainsPea'


// Chaque page s'ouvre en haut, même si la précédente était défilée
function RetourEnHaut() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) return null

  return (
    <BrowserRouter>
      <RetourEnHaut />
      <Routes>
        <Route path="/" element={!session ? <SplashScreen /> : <Navigate to="/patrimoine" />} />
        <Route path="/login" element={!session ? <Login /> : <Navigate to="/patrimoine" />} />
        <Route path="/register" element={!session ? <Register /> : <Navigate to="/patrimoine" />} />
        <Route path="/patrimoine" element={session ? <Patrimoine /> : <Navigate to="/" />} />
        <Route path="/saisie" element={session ? <Saisie /> : <Navigate to="/" />} />
        <Route path="/historique" element={session ? <Historique /> : <Navigate to="/" />} />
        <Route path="/pea" element={session ? <Pea /> : <Navigate to="/" />} />
        <Route path="/pea/ajouter" element={session ? <AjouterOrdre /> : <Navigate to="/" />} />
        <Route path="/pea/carnet-ordres" element={session ? <CarnetOrdres /> : <Navigate to="/" />} />
        <Route path="/pea/performances/mois" element={session ? <PerformancesPea vue="mois" /> : <Navigate to="/" />} />
        <Route path="/pea/performances/annees" element={session ? <PerformancesPea vue="annees" /> : <Navigate to="/" />} />
        <Route path="/pea/gains" element={session ? <GainsPea /> : <Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}