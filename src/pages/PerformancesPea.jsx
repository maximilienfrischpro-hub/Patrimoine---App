import { useNavigate } from 'react-router-dom'
import { usePea } from '../lib/usePea'
import { performancesParPeriode } from '../lib/pea'
import { C, fmtPct, fmtDate, couleurSigne } from '../lib/format'
import EnTeteSimple from '../components/EnTeteSimple'

export default function PerformancesPea({ vue }) {
  const navigate = useNavigate()
  const { loading, error, avertissement, donnees } = usePea()
  const parMois = vue === 'mois'
  const periodes = performancesParPeriode(donnees?.serie ?? [], parMois ? 7 : 4).reverse()
  const debut = donnees?.serie[0]?.date

  // Les mois sont regroupés par année, comme le carnet d'ordres l'est par mois
  const groupes = parMois
    ? Object.entries(periodes.reduce((a, p) => { (a[p.periode.slice(0, 4)] ??= []).push(p); return a }, {}))
        .sort((a, b) => b[0].localeCompare(a[0]))
    : [['', periodes]]

  const libelle = p => parMois
    ? fmtDate(p.periode + '-01', { month: 'long' }).replace(/^./, c => c.toUpperCase())
    : p.periode

  // Première et dernière périodes rarement complètes : on le dit
  const note = (p, dansListe) => {
    if (dansListe === 0) return 'En cours'
    if (debut && debut.startsWith(p.periode) && debut !== `${p.periode}${parMois ? '-01' : '-01-01'}`) return `Depuis le ${fmtDate(debut, { day: 'numeric', month: 'long' })}`
    return ''
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, fontFamily: 'Inter, system-ui, sans-serif', maxWidth: 430, margin: '0 auto' }}>
      <EnTeteSimple titre={parMois ? 'Performances mensuelles' : 'Performances annuelles'}
        sousTitre="Hors effet de tes versements" onRetour={() => navigate('/pea')} />
      <div style={{ padding: '16px 16px 60px' }}>
        {(loading || error || avertissement || periodes.length === 0) && (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: error ? C.red : C.muted, fontSize: 14 }}>
            {loading ? 'Chargement...' : error || avertissement || 'Ajoute un premier ordre pour voir tes performances'}
          </div>
        )}
        {!loading && groupes.map(([annee, liste]) => liste.length > 0 && (
          <div key={annee} style={{ marginBottom: 18 }}>
            {annee && <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: 1, marginBottom: 8, paddingLeft: 2 }}>{annee}</div>}
            <div style={{ background: C.surface, borderRadius: 16, boxShadow: '0 1px 4px rgba(15,27,60,.06)', overflow: 'hidden' }}>
              {liste.map((p, i) => {
                const n = note(p, periodes.indexOf(p))
                return (
                  <div key={p.periode} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: i === liste.length - 1 ? 'none' : `1px solid ${C.border}` }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{libelle(p)}</div>
                      {n && <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{n}</div>}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: couleurSigne(p.pct) }}>{fmtPct(p.pct)}</div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
