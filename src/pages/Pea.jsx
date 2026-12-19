import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { usePea } from '../lib/usePea'
import { performancesParPeriode, comparaisonIndices, filtrerPeriode, DEBUT_SUIVI } from '../lib/pea'
import { C, fmtEur, fmtEurSigne, fmtPct, fmtDate, couleurSigne } from '../lib/format'
import MenuProfil from '../components/MenuProfil'
import { PieChart, Pie, Cell, ResponsiveContainer, AreaChart, Area, LineChart, Line, YAxis, Tooltip } from 'recharts'
import { IconNotebook, IconPlus, IconRefresh } from '@tabler/icons-react'

// Palette camembert — on prend la couleur N pour la position N
const COULEURS_CAMEMBERT = ['#2563EB', '#16A34A', '#94A3B8', '#DC2626', '#F59E0B', '#8B5CF6']

const COURBES = [
  { cle: 'pea',      label: 'PEA',       couleur: C.blue },
  { cle: 'sp500',    label: 'S&P 500',   couleur: C.red },
  { cle: 'dowJones', label: 'Dow Jones', couleur: '#F59E0B' },
  { cle: 'cac40',    label: 'CAC 40',    couleur: '#8B5CF6' },
]

const carte = { background: C.surface, borderRadius: 16, boxShadow: '0 1px 4px rgba(15,27,60,.06)', padding: '16px 18px', marginBottom: 14 }
const bulle = { background: C.navy, borderRadius: 10, padding: '8px 14px', boxShadow: '0 4px 16px rgba(0,0,0,.25)', color: '#fff', fontSize: 12 }

function Vide({ children }) {
  return <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: C.muted }}>{children}</div>
}

function BulleEvolution({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div style={bulle}>
      <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', marginBottom: 2 }}>{fmtDate(p.date)}</div>
      <div style={{ fontSize: 15, fontWeight: 700 }}>{fmtEur(p.valeur)}</div>
      <div style={{ color: 'rgba(255,255,255,.7)', marginTop: 2 }}>Versé : {fmtEur(p.apports, 0)}</div>
    </div>
  )
}

function BulleIndices({ active, payload }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div style={bulle}>
      <div style={{ fontSize: 11, color: 'rgba(255,255,255,.5)', marginBottom: 2 }}>{fmtDate(p.date)}</div>
      {COURBES.filter(c => p[c.cle] != null).map(c => (
        <div key={c.cle}>{c.label} <b>{fmtPct(p[c.cle] - 100, 1)}</b></div>
      ))}
    </div>
  )
}

function Filtres({ actif, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 4 }}>
      {['1M', '6M', '1A', 'Tout'].map(f => (
        <button key={f} onClick={() => onChange(f)}
          style={{ fontSize: 12, padding: '4px 10px', borderRadius: 14, border: 'none', cursor: 'pointer', background: f === actif ? C.blue : C.bg, color: f === actif ? 'white' : C.textSub, fontWeight: 600, fontFamily: 'inherit' }}>
          {f}
        </button>
      ))}
    </div>
  )
}

function WidgetPerf({ titre, pct, onClick }) {
  return (
    <button onClick={onClick}
      style={{ background: 'linear-gradient(135deg, #1A2F5E 0%, #2E4A8C 100%)', border: 'none', textAlign: 'left', cursor: 'pointer', borderRadius: 16, padding: '14px 16px', position: 'relative', minHeight: 88, display: 'flex', flexDirection: 'column', fontFamily: 'inherit' }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 0.5, textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)', marginBottom: 6 }}>{titre}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: pct == null ? 'rgba(255,255,255,0.4)' : couleurSigne(pct, true) }}>{pct == null ? '—' : fmtPct(pct)}</div>
      <div style={{ position: 'absolute', bottom: 10, right: 10, width: 26, height: 26, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ color: 'white', fontSize: 14 }}>›</span>
      </div>
    </button>
  )
}

export default function Pea() {
  const navigate = useNavigate()
  const { loading, refreshing, error, avertissement, donnees, rafraichir } = usePea()
  const [filtre, setFiltre] = useState('1M')
  const [filtreIndices, setFiltreIndices] = useState('Tout')
  const [profile, setProfile] = useState(null)
  const [menuOuvert, setMenuOuvert] = useState(false)

  useEffect(() => {
    supabase.from('profiles').select('*').maybeSingle().then(({ data }) => setProfile(data))
  }, [])

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter, system-ui, sans-serif', color: C.textSub }}>
        Chargement...
      </div>
    )
  }

  const { serie, positions, cash, gains, historique } = donnees ?? { serie: [], positions: [], cash: 0, gains: { totalVentes: 0, totalDividendes: 0, totalRemboursements: 0 }, historique: {} }
  const totalTitres = positions.reduce((s, p) => s + p.valeur, 0)
  const total = totalTitres + cash
  const variationJour = positions.reduce((s, p) => s + p.variationJour, 0)
  const variationPct = total - variationJour > 0 ? (variationJour / (total - variationJour)) * 100 : 0
  const gainTotal = positions.reduce((s, p) => s + p.latent, 0) + gains.totalVentes + gains.totalDividendes + gains.totalRemboursements
  const sansCours = positions.filter(p => !p.cours)

  // Le week-end et les jours fériés, la variation est celle de la dernière séance
  const maintenant = new Date().toLocaleDateString('sv-SE')
  const seance = positions.map(p => p.cours?.date).filter(Boolean).sort().at(-1)
  const libelleJour = !seance || seance === maintenant ? "aujourd'hui" : `le ${fmtDate(seance, { day: 'numeric', month: 'long' })}`

  const perf = longueur => serie.length
    ? performancesParPeriode(serie, longueur).find(p => p.periode === maintenant.slice(0, longueur))?.pct ?? 0
    : null

  const evolution = filtrerPeriode(serie, filtre)
  const comparaison = comparaisonIndices(filtrerPeriode(serie.filter(p => p.date >= DEBUT_SUIVI), filtreIndices), historique)
  const derniere = comparaison.at(-1)
  const camembert = positions.filter(p => p.valeur > 0)

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: 'Inter, system-ui, sans-serif', maxWidth: 430, margin: '0 auto', paddingBottom: 160 }}>

      {/* Header */}
      <div style={{ padding: '52px 16px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 14, color: C.textSub }}>Bonjour, {profile?.prenom || 'Max'} 👋</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: C.text }}>Mon PEA</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={rafraichir} disabled={refreshing} aria-label="Actualiser les cours"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted, padding: 4 }}>
            <IconRefresh size={20} stroke={1.75} style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
          </button>
          <button onClick={() => setMenuOuvert(true)} aria-label="Ouvrir le menu profil"
            style={{ width: 38, height: 38, borderRadius: '50%', background: C.blue, border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 15 }}>
            {profile?.prenom?.[0] || 'M'}
          </button>
        </div>
      </div>

      <div style={{ padding: '8px 16px 0' }}>

        {error && (
          <div style={{ background: '#FEE2E2', border: `1px solid ${C.red}`, borderRadius: 12, padding: '12px 16px', fontSize: 13, color: C.red, marginBottom: 14 }}>
            {error}
          </div>
        )}

        {!error && (avertissement || sansCours.length > 0) && (
          <div style={{ background: '#FEF3C7', border: '1px solid #F59E0B', borderRadius: 12, padding: '12px 16px', fontSize: 13, color: '#92400E', marginBottom: 14 }}>
            {avertissement || `Cours introuvable pour ${sansCours.map(p => p.nom || p.ticker).join(', ')} : non compté dans la valorisation totale.`}
          </div>
        )}

        {/* Hero — Valorisation totale */}
        <div style={{ background: 'linear-gradient(135deg, #1A2F5E 0%, #2E4A8C 100%)', borderRadius: 20, padding: '20px 20px 18px', marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)', marginBottom: 4 }}>
            Valorisation totale
          </div>
          <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1, color: 'white', marginBottom: 6 }}>
            {fmtEur(total)}
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: couleurSigne(variationJour, true) }}>
            {fmtPct(variationPct)} · {fmtEurSigne(variationJour)} {libelleJour}
          </div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 8 }}>
            Dont {fmtEur(cash)} d'espèces
          </div>
        </div>

        {/* Performance vs Indices */}
        <div style={carte}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>PEA vs Indices</div>
            <Filtres actif={filtreIndices} onChange={setFiltreIndices} />
          </div>
          <div style={{ fontSize: 11, color: C.muted, margin: '6px 0 12px' }}>
            {comparaison.length >= 2 && `Depuis le ${fmtDate(comparaison[0].date, { day: 'numeric', month: 'long', year: 'numeric' })}, `}hors effet de tes versements
          </div>
          {comparaison.length >= 2 ? (
            <>
              <div style={{ height: 120 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={comparaison} margin={{ top: 4, right: 2, left: 2, bottom: 4 }}>
                    <YAxis hide domain={['dataMin', 'dataMax']} />
                    {[...COURBES].reverse().map(c => (
                      <Line key={c.cle} type="monotone" dataKey={c.cle} stroke={c.couleur} strokeWidth={c.cle === 'pea' ? 2.5 : 1.5} dot={false} isAnimationActive={false} />
                    ))}
                    <Tooltip content={<BulleIndices />} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
                {COURBES.filter(c => derniere[c.cle] != null).map(c => (
                  <div key={c.cle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.textSub }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: c.couleur }} />{c.label}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginTop: 2 }}>{fmtPct(derniere[c.cle] - 100, 1)}</div>
                  </div>
                ))}
              </div>
            </>
          ) : <Vide>Pas encore assez de données</Vide>}
        </div>

        {/* Widgets Performance du mois + de l'année */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <WidgetPerf titre="Perf. du mois" pct={perf(7)} onClick={() => navigate('/pea/performances/mois')} />
          <WidgetPerf titre="Perf. de l'année" pct={perf(4)} onClick={() => navigate('/pea/performances/annees')} />
        </div>

        {/* Évolution */}
        <div style={carte}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Évolution</div>
            <Filtres actif={filtre} onChange={setFiltre} />
          </div>
          {evolution.length >= 2 ? (
            <div style={{ height: 110 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolution} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradPea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={C.blue} stopOpacity={0.25} />
                      <stop offset="100%" stopColor={C.blue} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={['dataMin', 'dataMax']} />
                  <Area type="monotone" dataKey="valeur" stroke={C.blue} strokeWidth={2.5} fill="url(#gradPea)" dot={false} activeDot={{ r: 4, fill: C.blue }} isAnimationActive={false} />
                  <Tooltip content={<BulleEvolution />} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <Vide>Pas encore assez de données</Vide>}
        </div>

        {/* Plus-values et dividendes */}
        <button onClick={() => navigate('/pea/gains')}
          style={{ ...carte, width: '100%', border: 'none', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>Plus-values et dividendes</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>Gain total depuis l'origine</div>
          </div>
          <div style={{ fontSize: 15, fontWeight: 800, color: couleurSigne(gainTotal) }}>{fmtEurSigne(gainTotal)}</div>
          <span style={{ fontSize: 18, color: C.muted }}>›</span>
        </button>

        {/* Label Portefeuille */}
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: C.muted, padding: '8px 4px', marginBottom: 8 }}>
          Portefeuille
        </div>

        {/* Camembert — % à droite en gras, comme l'allocation Patrimoine */}
        {camembert.length > 0 && (
          <div style={{ ...carte, display: 'flex', gap: 16, alignItems: 'center' }}>
            <div style={{ width: 84, height: 84, flexShrink: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={camembert} dataKey="valeur" cx="50%" cy="50%" innerRadius={24} outerRadius={40} strokeWidth={2} isAnimationActive={false}>
                    {camembert.map((p, i) => <Cell key={p.ticker} fill={COULEURS_CAMEMBERT[i % COULEURS_CAMEMBERT.length]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              {camembert.map((p, i) => (
                <div key={p.ticker} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: COULEURS_CAMEMBERT[i % COULEURS_CAMEMBERT.length], flexShrink: 0 }} />
                  <span style={{ fontSize: 12, color: C.textSub, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nom || p.ticker}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{(p.valeur / totalTitres * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Liste des positions */}
        <div style={{ background: C.surface, borderRadius: 16, boxShadow: '0 1px 4px rgba(15,27,60,.06)', overflow: 'hidden' }}>
          {positions.length === 0 ? (
            <div style={{ padding: '24px 16px', textAlign: 'center', color: C.muted, fontSize: 13 }}>
              Aucune position — ajoutez vos premiers ordres
            </div>
          ) : positions.map((p, i) => (
            <div key={p.ticker} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderBottom: i === positions.length - 1 ? 'none' : `1px solid ${C.border}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: C.text, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {p.nom || p.ticker}
                  {p.aCompleter && <span style={{ fontSize: 10, fontWeight: 700, color: '#92400E', background: '#FEF3C7', borderRadius: 8, padding: '2px 7px', whiteSpace: 'nowrap' }}>À compléter</span>}
                </div>
                <div style={{ fontSize: 12, color: C.textSub, marginTop: 2 }}>
                  {p.quantite} parts · PRU {fmtEur(p.pru)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{p.cours ? fmtEur(p.valeur) : '—'}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: p.cours ? couleurSigne(p.pct) : C.muted }}>
                  {p.cours ? fmtPct(p.pct) : 'Cours indisponible'}
                </div>
              </div>
            </div>
          ))}
        </div>

      </div>

      {/* Barre fixe en bas */}
      <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, zIndex: 40 }}>

        {/* Boutons Carnet d'ordres + Ajouter */}
        <div style={{ padding: '12px 16px 8px', display: 'flex', gap: 10, background: `linear-gradient(to top, ${C.bg} 80%, transparent)` }}>
          <button onClick={() => navigate('/pea/carnet-ordres')}
            style={{ flex: 1, background: C.surface, border: `0.5px solid ${C.border}`, borderRadius: 14, padding: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 14, fontWeight: 700, color: C.text, cursor: 'pointer', boxShadow: '0 1px 4px rgba(15,27,60,.08)', fontFamily: 'Inter, system-ui, sans-serif' }}>
            <IconNotebook size={18} stroke={1.75} />
            Carnet d'ordres
          </button>
          <button onClick={() => navigate('/pea/ajouter')} aria-label="Ajouter un ordre"
            style={{ width: 52, height: 52, borderRadius: 14, background: C.navy, border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer', boxShadow: '0 6px 20px rgba(15,27,60,.4)' }}>
            <IconPlus size={22} color="#fff" stroke={2} />
          </button>
        </div>

        {/* Nav basse — même style que Patrimoine */}
        <div style={{ background: C.surface, borderTop: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-around', padding: '10px 0 16px' }}>
          {[
            { id: 'patrimoine', icon: '📊', label: 'Patrimoine', action: () => navigate('/patrimoine') },
            { id: 'pea',        icon: '📈', label: 'PEA',        action: () => {} },
            { id: 'immo',       icon: '🏠', label: 'Immo',       action: () => navigate('/patrimoine', { state: { onglet: 'immo' } }) },
            { id: 'objectifs',  icon: '🎯', label: 'Objectifs',  action: () => navigate('/patrimoine', { state: { onglet: 'objectifs' } }) },
          ].map(tab => (
            <button key={tab.id} onClick={tab.action}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '0 12px' }}>
              <span style={{ fontSize: 22 }}>{tab.icon}</span>
              <span style={{ fontSize: 10, fontWeight: 600, color: tab.id === 'pea' ? C.blue : C.muted }}>
                {tab.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {menuOuvert && <MenuProfil profile={profile} onFermer={() => setMenuOuvert(false)} />}

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}
